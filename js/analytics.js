/* ============================================================
   InterviewPro — Indicateurs et statistiques
   ============================================================ */
window.IP = window.IP || {};

IP.analytics = (() => {
  function wordCount(text) {
    return (text || "").trim().split(/\s+/).filter(Boolean).length;
  }

  function countFillers(text, lang = "fr") {
    const t = " " + (text || "").toLowerCase().replace(/[.,;:!?…"«»()]/g, " ") + " ";
    const list = IP.config.fillerWords[lang] || IP.config.fillerWords.fr;
    let n = 0;
    list.forEach((w) => {
      const re = new RegExp("\\s" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?=\\s)", "g");
      n += (t.match(re) || []).length;
    });
    return n;
  }

  /* Indicateurs d'une session terminée */
  function sessionMetrics(turns, durationSec, lang) {
    const answered = turns.filter((t) => (t.answer || "").trim());
    const totalWords = answered.reduce((s, t) => s + wordCount(t.answer), 0);
    const fillerCount = answered.reduce((s, t) => s + countFillers(t.answer, lang), 0);
    const voiceTurns = answered.filter((t) => t.mode === "voice" && t.speakingSec > 3);
    const voiceWords = voiceTurns.reduce((s, t) => s + wordCount(t.answer), 0);
    const voiceSec = voiceTurns.reduce((s, t) => s + t.speakingSec, 0);
    const respTimes = answered.map((t) => t.responseSec || 0).filter(Boolean);
    return {
      duration: Math.round(durationSec),
      answered: answered.length,
      totalWords,
      avgWords: answered.length ? Math.round(totalWords / answered.length) : 0,
      fillerCount,
      wpm: voiceSec ? Math.round(voiceWords / (voiceSec / 60)) : null,
      voiceShare: answered.length ? Math.round((answered.filter((t) => t.mode === "voice").length / answered.length) * 100) : 0,
      avgResponseSec: respTimes.length ? Math.round(respTimes.reduce((a, b) => a + b, 0) / respTimes.length) : 0
    };
  }

  /* Statistiques globales sur l'historique */
  function globalStats(sessions) {
    const done = sessions.filter((s) => s.report);
    const scores = done.map((s) => s.report.globalScore);
    const byDomain = {};
    done.forEach((s) => {
      const d = s.setup.domain;
      (byDomain[d] = byDomain[d] || []).push(s.report.globalScore);
    });
    const crit = {};
    IP.config.criteria.forEach((c) => {
      const vals = done.map((s) => s.report.criteria?.[c.id]).filter((v) => typeof v === "number");
      crit[c.id] = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
    });
    const chronological = done.slice().sort((a, b) => a.date - b.date);
    const last5 = chronological.slice(-5).map((s) => s.report.globalScore);
    const first5 = chronological.slice(0, 5).map((s) => s.report.globalScore);
    const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
    const categories = {};
    done.forEach((s) => s.turns.forEach((t) => {
      if (typeof t.evaluation?.score !== "number") return;
      const c = t.category || "Autre";
      (categories[c] = categories[c] || []).push(t.evaluation.score);
    }));
    const catList = Object.entries(categories)
      .map(([k, v]) => ({ category: k, avg: mean(v), n: v.length }))
      .filter((c) => c.n >= 1)
      .sort((a, b) => a.avg - b.avg);

    return {
      count: done.length,
      avg: Math.round(mean(scores)),
      best: scores.length ? Math.max(...scores) : 0,
      totalTime: done.reduce((s, x) => s + (x.metrics?.duration || 0), 0),
      totalQuestions: done.reduce((s, x) => s + x.turns.length, 0),
      progression: chronological.length >= 2 ? Math.round(mean(last5) - mean(first5)) : 0,
      timeline: chronological.map((s) => ({ date: s.date, score: s.report.globalScore, label: s.setup.role })),
      byDomain: Object.entries(byDomain).map(([d, v]) => ({
        id: d,
        label: (IP.domains.find((x) => x.id === d) || { label: d }).label,
        icon: (IP.domains.find((x) => x.id === d) || { icon: "•" }).icon,
        avg: Math.round(mean(v)),
        n: v.length
      })).sort((a, b) => b.avg - a.avg),
      criteria: crit,
      weakest: catList.slice(0, 4),
      strongest: catList.slice(-3).reverse(),
      avgFillers: done.length ? Math.round(mean(done.map((s) => s.metrics?.fillerCount || 0))) : 0
    };
  }

  return { wordCount, countFillers, sessionMetrics, globalStats };
})();
