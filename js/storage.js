/* ============================================================
   InterviewPro — Persistance (localStorage + IndexedDB)
   - Paramètres et historique des sessions : localStorage
   - Enregistrements vidéo : IndexedDB (trop volumineux pour localStorage)
   ============================================================ */
window.IP = window.IP || {};

IP.storage = (() => {
  const K = IP.config.storageKeys;

  const defaultSettings = {
    apiKey: "",
    model: IP.config.defaultModel,
    voiceName: "",
    voiceRate: 1,
    recruiterName: "Alex",
    handsFree: true,
    recordVideo: false,
    instantFeedback: true,
    followUps: true,
    userName: "",
    theme: "",
    fontScale: 1,
    reduceMotion: false,
    recruiterGender: "femme",
    realtime: true
  };

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      console.warn("Lecture impossible", key, e);
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error("Écriture impossible", key, e);
      return false;
    }
  }

  /* ---------- Paramètres ---------- */
  function getSettings() {
    const s = Object.assign({}, defaultSettings, readJSON(K.settings, {}));
    if (!s.model || IP.config.retiredModels.includes(s.model)) s.model = IP.config.defaultModel;
    return s;
  }
  function saveSettings(patch) {
    const s = Object.assign(getSettings(), patch);
    writeJSON(K.settings, s);
    return s;
  }

  /* ---------- Sessions ---------- */
  function getSessions() {
    const list = readJSON(K.sessions, []);
    return Array.isArray(list) ? list.sort((a, b) => b.date - a.date) : [];
  }
  function getSession(id) {
    return getSessions().find((s) => s.id === id) || null;
  }
  function saveSession(session) {
    const list = getSessions().filter((s) => s.id !== session.id);
    list.push(session);
    return writeJSON(K.sessions, list);
  }
  function deleteSession(id) {
    writeJSON(K.sessions, getSessions().filter((s) => s.id !== id));
    deleteVideo(id).catch(() => {});
  }
  function clearSessions() {
    getSessions().forEach((s) => deleteVideo(s.id).catch(() => {}));
    writeJSON(K.sessions, []);
  }
  function importSessions(arr) {
    if (!Array.isArray(arr)) throw new Error("Format invalide");
    const valid = arr.filter((s) => s && s.id && s.date && Array.isArray(s.turns));
    const map = new Map(getSessions().map((s) => [s.id, s]));
    valid.forEach((s) => map.set(s.id, s));
    writeJSON(K.sessions, [...map.values()]);
    return valid.length;
  }

  /* ---------- Vidéos (IndexedDB) ---------- */
  let dbPromise = null;
  function db() {
    if (!("indexedDB" in window)) return Promise.reject(new Error("IndexedDB indisponible"));
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open("interviewpro", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("videos");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return dbPromise;
  }
  function tx(mode, fn) {
    return db().then((d) => new Promise((resolve, reject) => {
      const t = d.transaction("videos", mode);
      const store = t.objectStore("videos");
      const req = fn(store);
      t.oncomplete = () => resolve(req && req.result);
      t.onerror = () => reject(t.error);
    }));
  }
  const saveVideo = (id, blob) => tx("readwrite", (s) => s.put(blob, id));
  const getVideo = (id) => tx("readonly", (s) => s.get(id));
  const deleteVideo = (id) => tx("readwrite", (s) => s.delete(id));

  return {
    getSettings, saveSettings,
    getSessions, getSession, saveSession, deleteSession, clearSessions, importSessions,
    saveVideo, getVideo, deleteVideo
  };
})();
