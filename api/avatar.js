/* ============================================================
   InterviewPro — Génération du visage réaliste du recruteur (IA)
   1. Un modèle d'image Gemini (« Nano Banana ») crée un portrait
      photoréaliste d'un recruteur fictif.
   2. Un modèle texte Gemini repère la bouche sur l'image, pour
      animer les lèvres quand le recruteur parle.

   POST /api/avatar { gender: "femme"|"homme", seed } -> { image, mimeType, landmarks }
   ============================================================ */
const { API_BASE, makeLimiter, clientIp, cors, send, readJson, listModels, version, bestTextModel } = require("./_shared");

const limited = makeLimiter(Number(process.env.AVATAR_RATE_LIMIT || 6), 60 * 60 * 1000);
const PREFERRED_IMAGE = ["gemini-3.1-flash-image", "gemini-3.1-flash-lite-image", "gemini-2.5-flash-image", "gemini-3-pro-image"];

async function pickImageModel(key) {
  if (process.env.GEMINI_IMAGE_MODEL) return process.env.GEMINI_IMAGE_MODEL;
  const ids = (await listModels(key).catch(() => [])).filter((m) => m.methods.includes("generateContent")).map((m) => m.id).filter((n) => /image/.test(n) && /^gemini/.test(n));
  return PREFERRED_IMAGE.find((m) => ids.includes(m)) || ids.sort((a, b) => version(b) - version(a))[0] || PREFERRED_IMAGE[0];
}

const LOOKS = {
  femme: ["a woman in her early 30s with dark curly hair tied back, warm brown skin", "a woman in her 40s with shoulder-length straight brown hair, light skin", "a woman in her late 30s with braided black hair, dark skin", "a woman in her 30s with short black hair, East Asian features"],
  homme: ["a man in his late 30s with short black hair and a neatly trimmed beard, dark skin", "a man in his 40s with short brown hair, clean-shaven, light skin", "a man in his early 30s with short curly hair, olive skin", "a man in his 40s with salt-and-pepper hair, North African features"]
};

function prompt(gender, seed) {
  const looks = LOOKS[gender] || LOOKS.femme;
  const look = looks[Math.abs(seed | 0) % looks.length];
  return `Photorealistic professional headshot of a friendly corporate recruiter: ${look}, wearing elegant business attire. ` +
    `Front-facing, looking straight into the camera, head and shoulders centered in a square frame, face filling the middle third. ` +
    `Relaxed, kind, confident expression, lips gently closed with a subtle smile, eyes open. ` +
    `Soft cinematic studio lighting with a subtle violet and cyan rim light, dark modern office background softly blurred (bokeh). ` +
    `High-end DSLR photo, 85mm lens, natural skin texture, sharp focus. No text, no watermark, no logo.`;
}

async function generateImage(key, model, text) {
  for (const modalities of [["IMAGE"], ["TEXT", "IMAGE"]]) {
    const r = await fetch(`${API_BASE}/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text }] }], generationConfig: { responseModalities: modalities, imageConfig: { aspectRatio: "1:1" } } })
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok) {
      const part = (d.candidates?.[0]?.content?.parts || []).find((p) => p.inlineData?.data);
      if (part) return part.inlineData;
      throw new Error("Aucune image renvoyée");
    }
    if (r.status !== 400) throw new Error(d.error?.message || `HTTP ${r.status}`);
  }
  throw new Error("Génération d'image refusée");
}

async function findMouth(key, img) {
  const model = await bestTextModel(key);
  const schema = {
    type: "OBJECT",
    properties: {
      mouthX: { type: "NUMBER" }, mouthY: { type: "NUMBER" }, mouthWidth: { type: "NUMBER" },
      chinY: { type: "NUMBER" }, eyesY: { type: "NUMBER" }
    },
    required: ["mouthX", "mouthY", "mouthWidth", "chinY", "eyesY"]
  };
  const r = await fetch(`${API_BASE}/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [
        { text: "Locate on this portrait, as fractions of the image width/height (0 to 1, origin top-left): the center of the line between the lips (mouthX, mouthY), the mouth width (mouthWidth), the bottom of the chin (chinY) and the vertical position of the eyes (eyesY). Answer in JSON." },
        { inlineData: img }
      ] }],
      generationConfig: { temperature: 0, responseMimeType: "application/json", responseSchema: schema }
    })
  });
  const d = await r.json();
  const t = d.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  const L = JSON.parse(t);
  const ok = (v, a, b) => typeof v === "number" && v >= a && v <= b;
  if (!ok(L.mouthX, 0.25, 0.75) || !ok(L.mouthY, 0.3, 0.9) || !ok(L.mouthWidth, 0.03, 0.4) || !ok(L.chinY, L.mouthY, 1)) throw new Error("Repères invalides");
  return L;
}

module.exports = async function handler(req, res) {
  if (!cors(req, res)) return send(res, 403, { error: { message: "Origine non autorisée" } });
  if (req.method === "OPTIONS") { res.statusCode = 204; return res.end(); }
  const key = process.env.GEMINI_API_KEY;
  if (req.method !== "POST") return send(res, 405, { error: { message: "Méthode non autorisée" } });
  if (!key) return send(res, 503, { error: { message: "IA intégrée non configurée sur le serveur" } });
  if (limited(clientIp(req))) return send(res, 429, { error: { message: "Limite de générations d'avatar atteinte, réessayez plus tard." } });

  let body = {};
  try { body = await readJson(req, 4096); } catch (_) {}
  const gender = body.gender === "homme" ? "homme" : "femme";
  try {
    const model = await pickImageModel(key);
    const img = await generateImage(key, model, prompt(gender, Number(body.seed) || Date.now()));
    let landmarks = null;
    try { landmarks = await findMouth(key, img); } catch (_) {}
    return send(res, 200, { image: img.data, mimeType: img.mimeType || "image/png", landmarks, model });
  } catch (e) {
    if (/quota|limit: 0|429/i.test(e.message)) return send(res, 429, { error: { message: "Avatar indisponible : la création d'images par l'API n'est pas gratuite chez Google (quota 0)." } });
    return send(res, 502, { error: { message: "Avatar indisponible : " + String(e.message).replace(/AIza[0-9A-Za-z_\-]{20,}/g, "***") } });
  }
};
