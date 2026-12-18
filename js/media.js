/* ============================================================
   InterviewPro — Voix (synthèse + reconnaissance) & vidéo live
   ============================================================ */
window.IP = window.IP || {};

/* ---------------- Synthèse vocale (Text-to-Speech) ---------------- */
IP.tts = (() => {
  const synth = window.speechSynthesis;
  let enabled = true;
  let voices = [];

  function loadVoices() {
    if (!synth) return [];
    voices = synth.getVoices();
    return voices;
  }
  if (synth) {
    loadVoices();
    synth.onvoiceschanged = () => {
      loadVoices();
      document.dispatchEvent(new CustomEvent("ip:voices"));
    };
  }

  function pickVoice(lang) {
    const { voiceName } = IP.storage.getSettings();
    const prefix = lang === "en" ? "en" : "fr";
    const chosen = voices.find((v) => v.name === voiceName && v.lang.toLowerCase().startsWith(prefix));
    if (chosen) return chosen;
    const candidates = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
    // Préférence pour les voix « naturelles » / en ligne, souvent de meilleure qualité
    return candidates.find((v) => /natural|neural|google|online|premium|enhanced/i.test(v.name)) || candidates[0] || null;
  }

  function speak(text, lang = "fr", { onStart, onEnd } = {}) {
    return new Promise((resolve) => {
      if (!enabled || !synth || !text) { onEnd && onEnd(); return resolve(); }
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const v = pickVoice(lang);
      if (v) u.voice = v;
      u.lang = v ? v.lang : (lang === "en" ? "en-US" : "fr-FR");
      u.rate = Number(IP.storage.getSettings().voiceRate) || 1;
      u.pitch = 1;
      let finished = false;
      const done = () => { if (finished) return; finished = true; clearTimeout(guard); onEnd && onEnd(); resolve(); };
      u.onstart = () => onStart && onStart();
      u.onend = done;
      u.onerror = done;
      // Garde-fou : certains navigateurs ne déclenchent jamais onend
      const guard = setTimeout(done, Math.max(4000, text.length * 110));
      synth.speak(u);
    });
  }

  function stop() { if (synth) synth.cancel(); }
  function setEnabled(v) { enabled = v; if (!v) stop(); }

  return {
    supported: !!synth,
    speak, stop, setEnabled,
    isEnabled: () => enabled,
    voicesFor: (lang) => loadVoices().filter((v) => v.lang.toLowerCase().startsWith(lang === "en" ? "en" : "fr"))
  };
})();

/* ---------------- Reconnaissance vocale (Speech-to-Text) ---------------- */
IP.stt = (() => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  let listening = false;
  let wanted = false;          // l'utilisateur veut écouter (redémarrage auto si coupure)
  let baseText = "";
  let finalText = "";
  let startedAt = 0;
  let speakingMs = 0;
  let handlers = {};

  function create(lang) {
    rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = lang === "en" ? "en-US" : "fr-FR";
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += (finalText ? " " : "") + r[0].transcript.trim();
        else interim += r[0].transcript;
      }
      const text = [baseText, finalText, interim.trim()].filter(Boolean).join(" ");
      handlers.onText && handlers.onText(text);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        wanted = false;
        handlers.onError && handlers.onError("Micro refusé. Autorisez l'accès au micro dans votre navigateur.");
      } else if (e.error === "network") {
        wanted = false;
        handlers.onError && handlers.onError("La dictée vocale nécessite une connexion internet.");
      }
    };
    rec.onend = () => {
      if (startedAt) { speakingMs += Date.now() - startedAt; startedAt = 0; }
      if (wanted) {
        // Chrome coupe la reconnaissance après un silence : on relance
        baseText = [baseText, finalText].filter(Boolean).join(" ");
        finalText = "";
        try { rec.start(); startedAt = Date.now(); return; } catch (_) {}
      }
      listening = false;
      handlers.onState && handlers.onState(false);
    };
  }

  function start(lang, currentText, h) {
    if (!SR) return false;
    handlers = h || {};
    if (listening) return true;
    create(lang);
    baseText = (currentText || "").trim();
    finalText = "";
    wanted = true;
    try {
      rec.start();
      listening = true;
      startedAt = Date.now();
      handlers.onState && handlers.onState(true);
      return true;
    } catch (e) {
      return false;
    }
  }

  function stop() {
    wanted = false;
    if (rec && listening) { try { rec.stop(); } catch (_) {} }
  }

  function resetTimer() { speakingMs = 0; }
  function speakingSeconds() {
    return Math.round((speakingMs + (startedAt ? Date.now() - startedAt : 0)) / 1000);
  }

  return { supported: !!SR, start, stop, isListening: () => listening, resetTimer, speakingSeconds };
})();

/* ---------------- Webcam & enregistrement ---------------- */
IP.camera = (() => {
  let stream = null;
  let recorder = null;
  let chunks = [];
  let videoOn = false;

  async function start(withAudio) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("Caméra non supportée par ce navigateur");
    stop();
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
      audio: withAudio ? { echoCancellation: true, noiseSuppression: true } : false
    });
    videoOn = true;
    return stream;
  }

  function toggleVideo() {
    if (!stream) return false;
    videoOn = !videoOn;
    stream.getVideoTracks().forEach((t) => (t.enabled = videoOn));
    return videoOn;
  }

  function startRecording() {
    if (!stream || !window.MediaRecorder) return false;
    const types = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
    const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t)) || "";
    chunks = [];
    try {
      recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 1_200_000 } : undefined);
    } catch (e) { return false; }
    recorder.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
    recorder.start(1000);
    return true;
  }

  function stopRecording() {
    return new Promise((resolve) => {
      if (!recorder || recorder.state === "inactive") return resolve(null);
      recorder.onstop = () => {
        const blob = chunks.length ? new Blob(chunks, { type: recorder.mimeType || "video/webm" }) : null;
        chunks = [];
        recorder = null;
        resolve(blob);
      };
      recorder.stop();
    });
  }

  function stop() {
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null;
    videoOn = false;
  }

  return {
    start, stop, toggleVideo, startRecording, stopRecording,
    isOn: () => !!stream && videoOn,
    hasStream: () => !!stream,
    isRecording: () => !!recorder && recorder.state === "recording"
  };
})();
