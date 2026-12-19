/* ============================================================
   InterviewPro — Conversation vocale en temps réel (Gemini Live API)
   Voix à voix : le micro est envoyé en continu (PCM 16 kHz), le
   recruteur répond avec sa propre voix (PCM 24 kHz), on peut lui
   couper la parole, et les deux voix sont transcrites en direct.
   Avec l'IA intégrée, le navigateur reçoit un jeton temporaire
   (/api/live-token) : la clé de l'application reste sur le serveur.
   ============================================================ */
window.IP = window.IP || {};

IP.live = (() => {
  const WS_BASE = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.";
  const TOOLS = [{
    functionDeclarations: [
      { name: "set_question", description: "À appeler juste avant de poser chaque question principale du plan, avec son numéro (à partir de 1).",
        parameters: { type: "OBJECT", properties: { index: { type: "INTEGER" } }, required: ["index"] } },
      { name: "end_interview", description: "À appeler une seule fois, après avoir remercié le candidat et conclu l'entretien." }
    ]
  }];
  const VOICES = { femme: "Kore", homme: "Charon" };

  function supported() {
    return !!(window.WebSocket && window.AudioContext && window.AudioWorkletNode && navigator.mediaDevices?.getUserMedia);
  }
  function available() {
    return supported() && IP.ai.mode() !== "offline";
  }

  const WORKLET = `
    class Capture extends AudioWorkletProcessor {
      process(inputs) {
        const ch = inputs[0] && inputs[0][0];
        if (ch) this.port.postMessage(ch.slice(0));
        return true;
      }
    }
    registerProcessor("ip-capture", Capture);`;

  function b64FromBytes(bytes) {
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function bytesFromB64(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function ownKeyLiveModel(apiKey) {
    const d = await fetch(`${IP.config.apiBase}/models?pageSize=300`, { headers: { "x-goog-api-key": apiKey } }).then((r) => r.json()).catch(() => ({}));
    const v = (n) => parseFloat((n.match(/\d+(\.\d+)?/) || [0])[0]);
    const live = (d.models || []).filter((m) => (m.supportedGenerationMethods || []).includes("bidiGenerateContent"))
      .map((m) => m.name.replace("models/", "")).filter((n) => !/translate|tts|image/.test(n))
      .sort((a, b) => (/preview|exp/.test(a) - /preview|exp/.test(b)) || v(b) - v(a));
    return live[0] || "gemini-3.1-flash-live-preview";
  }

  /**
   * Démarre une session. onEvent reçoit :
   *  ai-text {text} · user-text {text} · ai-turn-end · interrupted · speaking {on}
   *  tool {name, args} · close {reason} · error {message}
   */
  async function start({ system, gender = "femme", micStream, onEvent = () => {} }) {
    const voice = VOICES[gender] || VOICES.femme;
    const st = IP.storage.getSettings();
    let urls = [], model;

    if (st.apiKey) {
      model = await ownKeyLiveModel(st.apiKey);
      urls = [`${WS_BASE}v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(st.apiKey)}`];
    } else {
      const r = await fetch(IP.ai.proxyBase() + "/live-token", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ systemInstruction: system, voice })
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.token) throw new Error(d.error?.message || "Session temps réel indisponible");
      model = d.model;
      urls = (d.versions || ["v1beta", "v1alpha"]).map((v) => `${WS_BASE}${v}.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(d.token)}`);
    }

    const setupMsg = {
      setup: {
        model: `models/${model}`,
        generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
        systemInstruction: { parts: [{ text: system }] },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        tools: TOOLS
      }
    };

    /* ---------- Connexion (essai des versions d'API) ---------- */
    let ws = null, lastErr = "";
    for (const url of urls) {
      try { ws = await connect(url, setupMsg); break; }
      catch (e) { lastErr = e.message; }
    }
    if (!ws) throw new Error("Connexion temps réel impossible" + (lastErr ? ` (${lastErr})` : ""));

    /* ---------- Lecture de la voix du recruteur ---------- */
    const out = new AudioContext({ sampleRate: 24000 });
    const outGain = out.createGain();
    const outAn = out.createAnalyser();
    outAn.fftSize = 512;
    outGain.connect(outAn); outAn.connect(out.destination);
    let nextTime = 0, sources = new Set(), speaking = false;
    const setSpeaking = (on) => { if (on !== speaking) { speaking = on; onEvent({ type: "speaking", on }); } };

    function play(b64, mime) {
      const rate = Number((/rate=(\d+)/.exec(mime || "") || [])[1]) || 24000;
      const bytes = bytesFromB64(b64);
      const pcm = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength >> 1);
      const buf = out.createBuffer(1, pcm.length, rate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 32768;
      const src = out.createBufferSource();
      src.buffer = buf;
      src.connect(outGain);
      const t = Math.max(out.currentTime + 0.03, nextTime);
      src.start(t);
      nextTime = t + buf.duration;
      sources.add(src);
      setSpeaking(true);
      src.onended = () => { sources.delete(src); if (!sources.size) setSpeaking(false); };
    }
    function flushAudio() {
      sources.forEach((s) => { try { s.stop(); } catch (_) {} });
      sources.clear(); nextTime = 0; setSpeaking(false);
    }

    /* ---------- Micro -> PCM 16 kHz ---------- */
    const inCtx = new AudioContext();
    await inCtx.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" })));
    const stream = micStream || await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    const ownStream = !micStream;
    const srcNode = inCtx.createMediaStreamSource(stream);
    const inAn = inCtx.createAnalyser();
    inAn.fftSize = 512;
    const node = new AudioWorkletNode(inCtx, "ip-capture");
    srcNode.connect(inAn); srcNode.connect(node);
    const silent = inCtx.createGain(); silent.gain.value = 0; node.connect(silent); silent.connect(inCtx.destination);
    const ratio = inCtx.sampleRate / 16000;
    let pending = [], pendingLen = 0, muted = false, carry = 0;
    node.port.onmessage = (e) => {
      if (muted || ws.readyState !== 1) return;
      const f = e.data;
      const outLen = Math.floor((f.length - carry) / ratio);
      const pcm = new Int16Array(Math.max(0, outLen));
      for (let i = 0; i < outLen; i++) {
        const v = f[Math.floor(carry + i * ratio)] || 0;
        pcm[i] = Math.max(-1, Math.min(1, v)) * 0x7fff;
      }
      carry = (carry + outLen * ratio) - f.length;
      if (carry < 0) carry = 0;
      pending.push(pcm); pendingLen += pcm.length;
      if (pendingLen >= 1600) {
        const all = new Int16Array(pendingLen); let o = 0;
        pending.forEach((p) => { all.set(p, o); o += p.length; });
        pending = []; pendingLen = 0;
        send({ realtimeInput: { audio: { mimeType: "audio/pcm;rate=16000", data: b64FromBytes(new Uint8Array(all.buffer)) } } });
      }
    };

    function send(obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); }

    /* ---------- Messages du serveur ---------- */
    let closed = false;
    ws.onmessage = async (ev) => {
      let msg;
      try { msg = JSON.parse(typeof ev.data === "string" ? ev.data : await ev.data.text()); } catch (_) { return; }
      const sc = msg.serverContent;
      if (sc) {
        if (sc.interrupted) { flushAudio(); onEvent({ type: "interrupted" }); }
        (sc.modelTurn?.parts || []).forEach((p) => { if (p.inlineData?.data) play(p.inlineData.data, p.inlineData.mimeType); });
        if (sc.outputTranscription?.text) onEvent({ type: "ai-text", text: sc.outputTranscription.text });
        if (sc.inputTranscription?.text) onEvent({ type: "user-text", text: sc.inputTranscription.text });
        if (sc.turnComplete) onEvent({ type: "ai-turn-end" });
      }
      if (msg.toolCall?.functionCalls?.length) {
        const responses = msg.toolCall.functionCalls.map((fc) => {
          onEvent({ type: "tool", name: fc.name, args: fc.args || {} });
          return { id: fc.id, name: fc.name, response: { result: "ok" } };
        });
        send({ toolResponse: { functionResponses: responses } });
      }
      if (msg.goAway) onEvent({ type: "warning", message: "La session temps réel arrive à sa durée maximale." });
    };
    ws.onclose = (e) => {
      if (closed) return;
      closed = true;
      cleanup();
      onEvent({ type: "close", reason: e.reason || (e.code === 1000 ? "" : "Connexion interrompue (" + e.code + ")") });
    };
    ws.onerror = () => {};

    function rms(an) {
      const d = new Uint8Array(an.fftSize);
      an.getByteTimeDomainData(d);
      let s = 0;
      for (let i = 0; i < d.length; i++) { const v = (d[i] - 128) / 128; s += v * v; }
      return Math.min(1, Math.sqrt(s / d.length) * 4);
    }

    function cleanup() {
      try { node.port.onmessage = null; node.disconnect(); srcNode.disconnect(); } catch (_) {}
      if (ownStream) stream.getTracks().forEach((t) => t.stop());
      flushAudio();
      inCtx.close().catch(() => {});
      out.close().catch(() => {});
    }

    return {
      model,
      sendText(text) { send({ clientContent: { turns: [{ role: "user", parts: [{ text }] }], turnComplete: true } }); },
      sendVideoFrame(b64) { send({ realtimeInput: { video: { mimeType: "image/jpeg", data: b64 } } }); },
      setMuted(on) { muted = !!on; if (on) { pending = []; pendingLen = 0; } },
      setPaused(on) { muted = !!on; if (on) { flushAudio(); out.suspend(); } else out.resume(); },
      isSpeaking: () => speaking,
      outLevel: () => rms(outAn),
      /* Timbre de la voix (0 = grave, 1 = aigu) : choisit la forme de bouche « o » ou « a » */
      outCentroid: () => {
        const f = new Uint8Array(outAn.frequencyBinCount);
        outAn.getByteFrequencyData(f);
        let sum = 0, wsum = 0;
        for (let i = 2; i < f.length * 0.5; i++) { sum += f[i]; wsum += f[i] * i; }
        return sum ? Math.min(1, (wsum / sum) / (f.length * 0.25)) : 0.5;
      },
      inLevel: () => (muted ? 0 : rms(inAn)),
      stop() { if (closed) return; closed = true; try { ws.close(1000); } catch (_) {} cleanup(); }
    };
  }

  function connect(url, setupMsg) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      const timer = setTimeout(() => { try { ws.close(); } catch (_) {} reject(new Error("délai dépassé")); }, 12000);
      ws.onopen = () => ws.send(JSON.stringify(setupMsg));
      ws.onmessage = async (ev) => {
        let msg;
        try { msg = JSON.parse(typeof ev.data === "string" ? ev.data : await ev.data.text()); } catch (_) { return; }
        if (msg.setupComplete) { clearTimeout(timer); ws.onmessage = null; ws.onclose = null; resolve(ws); }
      };
      ws.onclose = (e) => { clearTimeout(timer); reject(new Error(e.reason || "fermée (" + e.code + ")")); };
      ws.onerror = () => {};
    });
  }

  return { supported, available, start };
})();
