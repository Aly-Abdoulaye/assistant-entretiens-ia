/* ============================================================
   InterviewPro — Jeton temporaire pour l'entretien vocal en temps réel
   (Gemini Live API). Le navigateur reçoit un jeton à usage limité,
   valable quelques minutes et verrouillé sur la configuration de
   l'entretien : la vraie clé GEMINI_API_KEY ne quitte jamais le serveur.

   POST /api/live-token { systemInstruction, voice } -> { token, model, versions }
   ============================================================ */
const { API_BASE, makeLimiter, clientIp, cors, send, readJson, listModels, version } = require("./_shared");

const limited = makeLimiter(Number(process.env.LIVE_RATE_LIMIT || 12), 60 * 60 * 1000);
// Outils que le recruteur peut appeler pendant l'appel (suivi de la progression).
const TOOLS = [{
  functionDeclarations: [
    { name: "set_question", description: "À appeler juste avant de poser chaque question principale du plan, avec son numéro (à partir de 1).",
      parameters: { type: "OBJECT", properties: { index: { type: "INTEGER" } }, required: ["index"] } },
    { name: "end_interview", description: "À appeler une seule fois, après avoir remercié le candidat et conclu l'entretien." }
  ]
}];
const VOICES = ["Kore", "Aoede", "Leda", "Zephyr", "Charon", "Puck", "Fenrir", "Orus"];

async function pickLiveModel(key) {
  if (process.env.GEMINI_LIVE_MODEL) return process.env.GEMINI_LIVE_MODEL;
  const models = await listModels(key).catch(() => []);
  const live = models
    .filter((m) => m.methods.includes("bidiGenerateContent") && !/translate|tts|image/.test(m.id))
    .map((m) => m.id);
  // Préférence : modèles stables, puis version la plus récente, "audio natif" / "live".
  live.sort((a, b) => (/preview|exp/.test(a) - /preview|exp/.test(b)) || version(b) - version(a));
  return live[0] || "gemini-3.1-flash-live-preview";
}

module.exports = async function handler(req, res) {
  if (!cors(req, res)) return send(res, 403, { error: { message: "Origine non autorisée" } });
  if (req.method === "OPTIONS") { res.statusCode = 204; return res.end(); }
  const key = process.env.GEMINI_API_KEY;
  if (req.method === "GET") return send(res, 200, { ready: !!key });
  if (req.method !== "POST") return send(res, 405, { error: { message: "Méthode non autorisée" } });
  if (!key) return send(res, 503, { error: { message: "IA intégrée non configurée sur le serveur" } });
  if (limited(clientIp(req))) return send(res, 429, { error: { message: "Limite d'entretiens en temps réel atteinte pour l'heure, réessayez plus tard." } });

  let body;
  try { body = await readJson(req, 40 * 1024); } catch (_) { return send(res, 400, { error: { message: "Requête invalide" } }); }
  const system = String(body.systemInstruction || "").slice(0, 20000);
  const voice = VOICES.includes(body.voice) ? body.voice : "Kore";
  const model = await pickLiveModel(key);

  const now = Date.now();
  const setup = {
    model: `models/${model}`,
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } }
    },
    systemInstruction: { parts: [{ text: system }] },
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    tools: TOOLS
  };
  const tokenReq = {
    uses: 2,
    expireTime: new Date(now + 30 * 60 * 1000).toISOString(),
    newSessionExpireTime: new Date(now + 2 * 60 * 1000).toISOString(),
    bidiGenerateContentSetup: setup
  };

  let lastErr = "";
  for (const ver of ["v1beta", "v1alpha"]) {
    try {
      const r = await fetch(`${API_BASE}/${ver}/auth_tokens`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(tokenReq)
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.name) return send(res, 200, { token: d.name, model, versions: ver === "v1beta" ? ["v1beta", "v1alpha"] : ["v1alpha"] });
      lastErr = (d.error && d.error.message) || `HTTP ${r.status}`;
    } catch (e) { lastErr = e.message; }
  }
  return send(res, 502, { error: { message: "Impossible de créer la session temps réel : " + String(lastErr).replace(/AIza[0-9A-Za-z_\-]{20,}/g, "***") } });
};
