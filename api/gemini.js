/* ============================================================
   InterviewPro — Relais sécurisé vers Google Gemini
   Fonction serverless (Vercel). La clé API reste côté serveur,
   dans la variable d'environnement GEMINI_API_KEY : elle n'est
   jamais envoyée au navigateur ni écrite dans le dépôt.

   GET  /api/gemini  -> { ready: true|false }   (l'IA intégrée est-elle disponible ?)
   POST /api/gemini  -> { model, payload }      (payload = corps generateContent)
   ============================================================ */

const API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const PREFERRED_MODELS = ["gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-3-flash-preview", "gemini-3.1-pro-preview"];
const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash";
const TEXT_MODEL_RE = /^gemini-[0-9][\w.-]*$/;
const NON_TEXT_RE = /image|tts|audio|live|embedding|computer|robotics|translate/;

// Liste des modèles réellement disponibles pour la clé (mise en cache 1 h),
// pour remplacer automatiquement un modèle retiré par Google.
let modelCache = { at: 0, list: [] };
async function availableModels(key) {
  if (Date.now() - modelCache.at < 3600e3 && modelCache.list.length) return modelCache.list;
  try {
    const r = await fetch(`${API_BASE}/models?pageSize=200`, { headers: { "x-goog-api-key": key } });
    const d = await r.json();
    const list = (d.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent"))
      .map((m) => m.name.replace("models/", ""))
      .filter((n) => TEXT_MODEL_RE.test(n) && !NON_TEXT_RE.test(n));
    if (list.length) modelCache = { at: Date.now(), list };
    return list;
  } catch (_) { return modelCache.list; }
}
function bestModel(list) {
  const p = PREFERRED_MODELS.find((m) => list.includes(m));
  if (p) return p;
  const v = (n) => parseFloat((n.match(/\d+(\.\d+)?/) || [0])[0]);
  const stable = list.filter((n) => !/preview|exp/.test(n)).sort((a, b) => v(b) - v(a));
  return stable.find((n) => /flash/.test(n) && !/lite/.test(n)) || stable[0] || list[0] || null;
}
const MAX_BODY_BYTES = 4 * 1024 * 1024; // documents joints (PDF scanné, photo de CV)

// Limite d'usage par adresse IP (en mémoire, par instance du serveur).
const RATE_LIMIT = Number(process.env.RATE_LIMIT || 60);            // requêtes...
const RATE_WINDOW_MS = Number(process.env.RATE_WINDOW_MIN || 60) * 60 * 1000; // ...par fenêtre
const hits = new Map();

function rateLimited(ip) {
  const now = Date.now();
  const entry = hits.get(ip) || { count: 0, start: now };
  if (now - entry.start > RATE_WINDOW_MS) { entry.count = 0; entry.start = now; }
  entry.count++;
  hits.set(ip, entry);
  if (hits.size > 5000) { for (const [k, v] of hits) if (now - v.start > RATE_WINDOW_MS) hits.delete(k); }
  return entry.count > RATE_LIMIT;
}

// Origines autorisées (séparées par des virgules). Vide = même site uniquement + toutes origines tolérées.
function allowedOrigin(origin) {
  const list = (process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!origin) return true;
  if (!list.length) return true;
  return list.includes(origin);
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  if (req.body !== undefined) return typeof req.body === "string" ? req.body : JSON.stringify(req.body);
  let data = "";
  for await (const chunk of req) {
    data += chunk;
    if (data.length > MAX_BODY_BYTES) throw new Error("TOO_LARGE");
  }
  return data;
}

module.exports = async function handler(req, res) {
  const origin = req.headers.origin;
  if (!allowedOrigin(origin)) return send(res, 403, { error: { message: "Origine non autorisée" } });
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }
  if (req.method === "OPTIONS") { res.statusCode = 204; return res.end(); }

  const key = process.env.GEMINI_API_KEY;
  if (req.method === "GET") return send(res, 200, { ready: !!key });
  if (req.method !== "POST") return send(res, 405, { error: { message: "Méthode non autorisée" } });
  if (!key) return send(res, 503, { error: { message: "IA intégrée non configurée sur le serveur" } });

  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "?").split(",")[0].trim();
  if (rateLimited(ip)) {
    return send(res, 429, { error: { message: "Limite d'utilisation atteinte, réessayez plus tard ou ajoutez votre propre clé." } });
  }

  let body;
  try {
    const raw = await readBody(req);
    if (raw.length > MAX_BODY_BYTES) throw new Error("TOO_LARGE");
    body = JSON.parse(raw || "{}");
  } catch (e) {
    return send(res, e.message === "TOO_LARGE" ? 413 : 400, { error: { message: "Requête invalide" } });
  }

  let model = typeof body.model === "string" && TEXT_MODEL_RE.test(body.model) && !NON_TEXT_RE.test(body.model) && !/pro/.test(body.model)
    ? body.model : DEFAULT_MODEL;
  const p = body.payload || {};
  // On ne relaie que les champs utiles, pour éviter les détournements.
  const payload = {
    systemInstruction: p.systemInstruction,
    contents: p.contents,
    generationConfig: {
      ...(p.generationConfig || {}),
      maxOutputTokens: Math.min(Number(p.generationConfig?.maxOutputTokens) || 4096, 4096)
    }
  };
  if (!Array.isArray(payload.contents)) return send(res, 400, { error: { message: "Requête invalide" } });

  const call = (m) => fetch(`${API_BASE}/models/${encodeURIComponent(m)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify(payload)
  });

  try {
    let upstream = await call(model);
    if (upstream.status === 404) {
      // Modèle retiré ou inconnu : on bascule sur le meilleur modèle disponible.
      const next = bestModel(await availableModels(key));
      if (next && next !== model) { model = next; upstream = await call(model); }
    }
    const text = await upstream.text();
    res.statusCode = upstream.status;
    res.setHeader("X-Model-Used", model);
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    // Ne jamais renvoyer d'information sur la clé en cas d'erreur.
    if (!upstream.ok) {
      let msg = "Erreur du service IA";
      try { msg = JSON.parse(text)?.error?.message || msg; } catch (_) {}
      msg = msg.replace(/AIza[0-9A-Za-z_\-]{20,}/g, "***");
      return res.end(JSON.stringify({ error: { message: msg } }));
    }
    return res.end(text);
  } catch (e) {
    return send(res, 502, { error: { message: "Service IA injoignable" } });
  }
};
