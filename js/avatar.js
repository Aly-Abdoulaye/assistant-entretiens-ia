/* ============================================================
   InterviewPro — Avatar humain réaliste (portrait généré par IA)
   - Génération : /api/avatar (clé cachée côté serveur) ou clé perso.
   - Animation canvas : respiration, micro-mouvements de tête et
     ouverture de la bouche synchronisée sur le volume de la voix.
   ============================================================ */
window.IP = window.IP || {};

IP.avatar = (() => {
  const KEY = "ip.avatar.v1";
  const DEFAULT_LM = { mouthX: 0.5, mouthY: 0.66, mouthWidth: 0.14, chinY: 0.8, eyesY: 0.45 };
  let data = load();
  let img = null;
  const views = new Set();
  let levelSource = () => 0;
  let synthetic = false;
  let raf = 0;

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (_) { return null; }
  }
  function has() { return !!(data && data.dataUrl); }
  function get() { return data; }
  function clear() { data = null; img = null; localStorage.removeItem(KEY); notify(); }

  function endpoint() {
    const p = IP.ai.proxyBase && IP.ai.proxyBase();
    return p ? p + "/avatar" : "";
  }

  /* Réduit l'image en JPEG 512 px pour la garder dans le navigateur. */
  function compress(src) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => {
        const c = document.createElement("canvas");
        c.width = c.height = 512;
        const s = Math.min(im.width, im.height);
        c.getContext("2d").drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 512, 512);
        resolve(c.toDataURL("image/jpeg", 0.88));
      };
      im.onerror = () => reject(new Error("Image illisible"));
      im.src = src;
    });
  }

  /* Visages fournis avec l'application (assets/avatars) : aucun appel à l'IA. */
  function builtin(gender) {
    const b = (IP.config.builtinAvatars || {})[gender];
    return b && b.src ? b : null;
  }
  function useBuiltin(gender) {
    const b = builtin(gender) || builtin(gender === "homme" ? "femme" : "homme");
    if (!b) return false;
    data = { dataUrl: b.src, visemes: b.visemes || null, blink: b.blink || null, landmarks: Object.assign({}, DEFAULT_LM, b.landmarks || {}), gender, builtin: true, date: Date.now() };
    localStorage.removeItem(KEY);
    img = null;
    notify();
    return true;
  }

  /* Photo importée par l'utilisateur (portrait généré dans l'app Gemini, par exemple). */
  async function importPhoto(file, gender) {
    if (!/^image\//.test(file.type)) throw new Error("Choisissez une image (JPG, PNG ou WebP)");
    const raw = await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = () => reject(r.error); r.readAsDataURL(file); });
    const dataUrl = await compress(raw);
    let landmarks = null;
    if (IP.ai.isOnline()) {
      try { landmarks = await IP.ai.locateMouth(dataUrl.split(",")[1], "image/jpeg"); } catch (_) {}
    }
    data = { dataUrl, landmarks: Object.assign({}, DEFAULT_LM, landmarks || {}), gender, imported: true, date: Date.now() };
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (_) { throw new Error("Image trop lourde pour être enregistrée"); }
    img = null;
    notify();
    return { located: !!landmarks };
  }

  async function generate(gender) {
    const url = endpoint();
    const st = IP.storage.getSettings();
    let out;
    if (url && IP.ai.mode() === "builtin") {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ gender, seed: Math.floor(Math.random() * 1e6) }) });
      out = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(out.error?.message || "Avatar indisponible");
    } else if (st.apiKey) {
      out = await IP.ai.generatePortrait(gender);
    } else {
      throw new Error("La génération de l'avatar nécessite l'IA (intégrée ou votre clé)");
    }
    const dataUrl = await compress(`data:${out.mimeType || "image/png"};base64,${out.image}`);
    data = { dataUrl, landmarks: Object.assign({}, DEFAULT_LM, out.landmarks || {}), gender, date: Date.now() };
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (_) {}
    img = null;
    notify();
    return data;
  }

  function ensureImg() {
    if (!has()) return null;
    if (!img) {
      img = new Image();
      img.onerror = () => { if (data && data.builtin) { data = null; img = null; notify(); } };
      img.src = data.dataUrl;
    }
    return img.complete && img.naturalWidth ? img : null;
  }

  /* ---------- Rendu ---------- */
  const jaw = document.createElement("canvas");
  let smooth = 0, t0 = performance.now();

  /* Visèmes : vraies photos de la même personne, bouche dans différentes positions.
     On ne fond que la zone bouche/menton (masque flou) pour un rendu photographique. */
  const VISEMES = ["half", "a", "o"];
  let vis = { key: null, imgs: {}, w: { half: 0, a: 0, o: 0 }, target: "closed", nextSwitch: 0 };
  let spectrumSource = () => 0.5;
  const defaultSpeaking = () => synthetic || !!(window.speechSynthesis && window.speechSynthesis.speaking);
  let speakingSource = defaultSpeaking;

  /* Clignement des yeux (photo « yeux fermés » de la même personne, si fournie) */
  const eyeC = document.createElement("canvas"), eyeTmp = document.createElement("canvas");
  let blinkImg = null, blinkKey = "", eyeKey = "", nextBlink = performance.now() + 2500, blinkStart = 0;
  function drawBlink(ctx, W, H, L) {
    const src = data && data.blink;
    if (!src) return;
    if (blinkKey !== src) { blinkKey = src; blinkImg = new Image(); blinkImg.src = src; }
    if (!blinkImg.complete || !blinkImg.naturalWidth) return;
    const now = performance.now();
    if (now > nextBlink) { blinkStart = now; nextBlink = now + 2500 + Math.random() * 3500; }
    const e = now - blinkStart;
    const a = e < 60 ? e / 60 : e < 110 ? 1 : e < 190 ? 1 - (e - 110) / 80 : 0;
    if (a <= 0.01) return;
    const k = `${W}:${L.eyesY}`;
    if (k !== eyeKey) {
      eyeKey = k; eyeC.width = W; eyeC.height = H;
      const m = eyeC.getContext("2d");
      m.filter = `blur(${(W * 0.012).toFixed(1)}px)`;
      m.fillStyle = "#000";
      m.beginPath(); m.ellipse(L.mouthX * W, L.eyesY * H, W * 0.17, H * 0.055, 0, 0, Math.PI * 2); m.fill();
    }
    eyeTmp.width = W; eyeTmp.height = H;
    const t = eyeTmp.getContext("2d");
    t.drawImage(blinkImg, 0, 0, W, H);
    t.globalCompositeOperation = "destination-in";
    t.drawImage(eyeC, 0, 0);
    ctx.globalAlpha = a; ctx.drawImage(eyeTmp, 0, 0); ctx.globalAlpha = 1;
  }
  const maskC = document.createElement("canvas"), tmpC = document.createElement("canvas");
  let maskKey = "";

  function visemeImgs() {
    const v = data && data.visemes;
    if (!v) return null;
    const key = JSON.stringify(v);
    if (vis.key !== key) {
      vis.key = key; vis.imgs = {};
      VISEMES.forEach((k) => { if (v[k]) { const i = new Image(); i.src = v[k]; vis.imgs[k] = i; } });
    }
    const ready = VISEMES.filter((k) => vis.imgs[k] && vis.imgs[k].complete && vis.imgs[k].naturalWidth);
    return ready.length ? ready : null;
  }

  function buildMask(W, H, L) {
    const key = `${W}x${H}:${L.mouthX},${L.mouthY},${L.mouthWidth},${L.chinY}`;
    if (key === maskKey) return;
    maskKey = key;
    maskC.width = W; maskC.height = H;
    const m = maskC.getContext("2d");
    m.clearRect(0, 0, W, H);
    const mx = L.mouthX * W, my = L.mouthY * H, mw = L.mouthWidth * W, cy = L.chinY * H;
    const rx = mw * 1.3, top = my - mw * 0.5, bottom = cy + mw * 0.55;
    m.filter = `blur(${Math.max(3, mw * 0.22).toFixed(1)}px)`;
    m.fillStyle = "#000";
    m.beginPath();
    m.ellipse(mx, (top + bottom) / 2, rx, (bottom - top) / 2, 0, 0, Math.PI * 2);
    m.fill();
    m.filter = "none";
  }

  /* Le volume est normalisé par le pic récent (voix forte ou faible = même amplitude de bouche) */
  let peak = 0.15, lastShape = "closed";
  function nextShape(norm) {
    // Pauses entre les mots : bouche fermée
    if (norm < 0.14) return "closed";
    const c = spectrumSource();
    let pool;
    if (norm < 0.35) pool = ["half", "half", "closed", "o"];
    else if (norm < 0.65) pool = ["half", "a", "o", c < 0.34 ? "o" : "a"];
    else pool = ["a", "a", "o", "half", c < 0.34 ? "o" : "a"];
    pool = pool.filter((k) => k === "closed" || vis.imgs[k]);
    // Jamais deux fois la même forme de suite : la bouche bouge en continu
    const choices = pool.filter((k) => k !== lastShape);
    const pick = (choices.length ? choices : pool)[Math.floor(Math.random() * (choices.length || pool.length))] || "closed";
    lastShape = pick;
    return pick;
  }

  function drawVisemes(ctx, W, H) {
    const L = data.landmarks || DEFAULT_LM;
    buildMask(W, H, L);
    const now = performance.now();
    const raw = Math.max(0, Math.min(1, levelSource() || 0));
    peak = Math.max(raw, peak * 0.996, 0.08);
    const talking = speakingSource();
    if (now >= vis.nextSwitch) {
      let norm = raw / peak;
      // Voix de synthèse du navigateur : pas de volume mesurable, on simule le rythme des syllabes
      if (talking && raw < 0.02 && synthetic) norm = 0.2 + Math.random() * 0.8;
      if (talking && raw < 0.02 && !synthetic) norm = 0.3 + Math.random() * 0.7;
      vis.target = talking || raw > 0.06 ? nextShape(norm) : "closed";
      if (vis.target === "closed") lastShape = "closed";
      // Rythme des syllabes : une nouvelle forme toutes les 80-140 ms
      vis.nextSwitch = now + 80 + Math.random() * 60;
    }
    tmpC.width = W; tmpC.height = H;
    const tc = tmpC.getContext("2d");
    VISEMES.forEach((k) => {
      const goal = vis.target === k ? 1 : 0;
      vis.w[k] += (goal - vis.w[k]) * 0.5;
      const w = vis.w[k];
      const im = vis.imgs[k];
      if (w < 0.02 || !im || !im.complete || !im.naturalWidth) return;
      tc.globalCompositeOperation = "source-over";
      tc.clearRect(0, 0, W, H);
      tc.drawImage(im, 0, 0, W, H);
      tc.globalCompositeOperation = "destination-in";
      tc.drawImage(maskC, 0, 0);
      ctx.globalAlpha = Math.min(1, w);
      ctx.drawImage(tmpC, 0, 0);
      ctx.globalAlpha = 1;
    });
  }

  function draw(canvas) {
    const ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;
    const im = ensureImg();
    ctx.clearRect(0, 0, W, H);
    if (!im) return;
    const t = (performance.now() - t0) / 1000;
    let lvl = Math.max(0, Math.min(1, levelSource() || 0));
    if (synthetic) lvl = Math.max(lvl, 0.25 + 0.35 * Math.abs(Math.sin(t * 9.3) * Math.sin(t * 3.7 + 1)));
    smooth += (lvl - smooth) * (lvl > smooth ? 0.55 : 0.25);
    const reduce = document.documentElement.classList.contains("reduce-motion");

    ctx.save();
    if (!reduce) {
      const breath = Math.sin(t * 1.3) * 0.004;
      const sway = Math.sin(t * 0.45) * 0.006 + (smooth > 0.05 ? Math.sin(t * 2.1) * 0.004 * smooth : 0);
      ctx.translate(W / 2, H * 0.9);
      ctx.rotate(sway);
      ctx.scale(1.02 + breath, 1.02 + breath);
      ctx.translate(-W / 2, -H * 0.9 + Math.sin(t * 1.3) * 1.2);
    }
    ctx.drawImage(im, 0, 0, W, H);

    const L = data.landmarks || DEFAULT_LM;
    const d = Math.pow(smooth, 0.8) * 0.02 * H;
    if (visemeImgs()) {
      drawVisemes(ctx, W, H);
      drawBlink(ctx, W, H, L);
    } else if (d > 0.6) {
      const mx = L.mouthX * W, my = L.mouthY * H, mw = L.mouthWidth * W;
      // Intérieur de la bouche
      const rx = mw * 0.47, ry = d / 2 + 0.5;
      const g = ctx.createRadialGradient(mx, my + d / 2, 0, mx, my + d / 2, rx);
      g.addColorStop(0, "rgba(38,12,12,0.95)");
      g.addColorStop(0.7, "rgba(72,26,26,0.9)");
      g.addColorStop(1, "rgba(120,58,55,0.55)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(mx, my + d / 2, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      if (d > 4) {
        ctx.fillStyle = "rgba(225,215,205,0.35)";
        ctx.beginPath();
        ctx.ellipse(mx, my + d * 0.18, rx * 0.7, Math.max(1, d * 0.16), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Mâchoire (lèvre inférieure + menton) déplacée vers le bas, bords fondus
      const jw = Math.round(mw * 2.6), y0 = Math.round(my), jh = Math.round(Math.min(H - y0, (L.chinY - L.mouthY) * H + H * 0.05));
      const x0 = Math.round(mx - jw / 2);
      if (jw > 4 && jh > 4) {
        jaw.width = jw; jaw.height = jh;
        const j = jaw.getContext("2d");
        j.clearRect(0, 0, jw, jh);
        const sx = im.naturalWidth / W, sy = im.naturalHeight / H;
        j.drawImage(im, x0 * sx, y0 * sy, jw * sx, jh * sy, 0, 0, jw, jh);
        j.globalCompositeOperation = "destination-in";
        // Masque en forme de mâchoire : étroit au niveau des lèvres, plus large au menton, bords flous
        const cx = jw / 2, lip = mw * 0.36, f = Math.max(2, mw * 0.16);
        j.filter = `blur(${f.toFixed(1)}px)`;
        j.fillStyle = "#000";
        j.beginPath();
        j.moveTo(cx - lip, -f * 2);
        j.lineTo(cx + lip, -f * 2);
        j.bezierCurveTo(cx + lip * 1.15, jh * 0.25, cx + jw * 0.36, jh * 0.45, cx + jw * 0.3, jh * 0.72);
        j.quadraticCurveTo(cx, jh * 0.98, cx - jw * 0.3, jh * 0.72);
        j.bezierCurveTo(cx - jw * 0.36, jh * 0.45, cx - lip * 1.15, jh * 0.25, cx - lip, -f * 2);
        j.closePath();
        j.fill();
        j.filter = "none";
        j.globalCompositeOperation = "source-over";
        ctx.drawImage(jaw, x0, y0 + d);
      }
    }
    ctx.restore();
  }

  function loop() {
    raf = requestAnimationFrame(loop);
    views.forEach((c) => { if (c.isConnected && c.offsetParent !== null) draw(c); });
  }

  function mount(canvas) {
    canvas.width = canvas.height = 512;
    views.add(canvas);
    if (!raf) loop();
  }

  function notify() {
    document.documentElement.classList.toggle("has-avatar", has());
    document.dispatchEvent(new CustomEvent("avatar:change"));
  }

  function setLevelSource(fn) { levelSource = typeof fn === "function" ? fn : () => 0; }
  function setSynthetic(on) { synthetic = !!on; }
  function setSpeakingSource(fn) { speakingSource = typeof fn === "function" ? fn : defaultSpeaking; }
  function setSpectrumSource(fn) { spectrumSource = typeof fn === "function" ? fn : () => 0.5; }

  // Premier lancement : visage fourni avec l'application, s'il existe
  if (!data) {
    let st = {};
    try { st = JSON.parse(localStorage.getItem(IP.config.storageKeys.settings) || "{}"); } catch (_) {}
    if (!st.avatarDisabled) {
      const b = builtin(st.recruiterGender || "femme");
      if (b) data = { dataUrl: b.src, visemes: b.visemes || null, blink: b.blink || null, landmarks: Object.assign({}, DEFAULT_LM, b.landmarks || {}), gender: st.recruiterGender || "femme", builtin: true };
    }
  }

  notify();
  return { has, get, clear, generate, mount, setLevelSource, setSynthetic, setSpectrumSource, setSpeakingSource, useBuiltin, builtin, importPhoto };
})();
