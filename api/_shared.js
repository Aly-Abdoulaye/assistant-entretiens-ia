/* Outils communs aux fonctions serverless (préfixe _ : pas exposé comme route). */
const API_BASE = "https://generativelanguage.googleapis.com";

function makeLimiter(limit, windowMs) {
  const hits = new Map();
  return function limited(ip) {
    const now = Date.now();
    const e = hits.get(ip) || { count: 0, start: now };
    if (now - e.start > windowMs) { e.count = 0; e.start = now; }
    e.count++;
    hits.set(ip, e);
    if (hits.size > 5000) for (const [k, v] of hits) if (now - v.start > windowMs) hits.delete(k);
    return e.count > limit;
  };
}

function clientIp(req) {
  return String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "?").split(",")[0].trim();
}

function cors(req, res) {
  const origin = req.headers.origin;
  const list = (process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (origin && list.length && !list.includes(origin)) return false;
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }
  return true;
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

async function readJson(req, max) {
  if (req.body !== undefined) return typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
  let data = "";
  for await (const chunk of req) {
    data += chunk;
    if (data.length > max) throw new Error("TOO_LARGE");
  }
  return JSON.parse(data || "{}");
}

/* Liste des modèles disponibles pour la clé, mise en cache 1 h. */
let cache = { at: 0, models: [] };
async function listModels(key) {
  if (Date.now() - cache.at < 3600e3 && cache.models.length) return cache.models;
  const r = await fetch(`${API_BASE}/v1beta/models?pageSize=300`, { headers: { "x-goog-api-key": key } });
  const d = await r.json();
  const models = (d.models || []).map((m) => ({ id: m.name.replace("models/", ""), methods: m.supportedGenerationMethods || [] }));
  if (models.length) cache = { at: Date.now(), models };
  return models;
}

const version = (n) => parseFloat((n.match(/\d+(\.\d+)?/) || [0])[0]);

module.exports = { API_BASE, makeLimiter, clientIp, cors, send, readJson, listModels, version };

/* Meilleur modèle texte disponible (repli si le modèle préféré est retiré). */
const PREFERRED_TEXT = ["gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-3-flash-preview"];
const NON_TEXT_RE = /image|tts|audio|live|embedding|computer|robotics|translate/;
async function bestTextModel(key) {
  const models = await listModels(key).catch(() => []);
  const ids = models.filter((m) => m.methods.includes("generateContent")).map((m) => m.id).filter((n) => /^gemini-\d/.test(n) && !NON_TEXT_RE.test(n));
  const p = PREFERRED_TEXT.find((m) => ids.includes(m));
  if (p) return p;
  const stable = ids.filter((n) => !/preview|exp/.test(n)).sort((a, b) => version(b) - version(a));
  return stable.find((n) => /flash/.test(n) && !/lite/.test(n)) || stable[0] || ids[0] || PREFERRED_TEXT[0];
}
module.exports.bestTextModel = bestTextModel;
module.exports.NON_TEXT_RE = NON_TEXT_RE;
