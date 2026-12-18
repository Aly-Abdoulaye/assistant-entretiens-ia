/* ============================================================
   InterviewPro — Contrôleur principal de l'application
   ============================================================ */
(() => {
  const { $, $$, escape: esc, toast, uid, fmtDuration, fmtDate, clock, download, confirm } = IP.util;

  /* ---------------- État ---------------- */
  const state = {
    setup: {
      domain: "informatique", customDomain: "", role: "", company: "", level: "junior",
      count: 5, type: "mixte", style: "neutre", jobOffer: "", cv: "", language: "fr"
    },
    plan: null,
    session: null,
    live: null,          // état de l'entretien en cours
    currentReport: null  // session affichée dans le bilan
  };

  /* ============================================================
     NAVIGATION
     ============================================================ */
  function show(screen) {
    $$(".screen").forEach((s) => s.classList.remove("active"));
    $(`#screen-${screen}`).classList.add("active");
    const tab = ["history", "stats"].includes(screen) ? screen : "train";
    $$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.nav === tab));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function navigate(target) {
    if (state.live && !state.live.finished) {
      const ok = await confirm("Quitter l'entretien ?", "L'entretien en cours sera abandonné et ne sera pas enregistré.", "Quitter");
      if (!ok) return;
      abortInterview();
    }
    if (target === "history") { renderHistory(); show("history"); }
    else if (target === "stats") { renderStats(); show("stats"); }
    else show(state.plan && $("#screen-plan").classList.contains("active") ? "plan" : "setup");
  }

  $$("[data-nav]").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); navigate(b.dataset.nav); }));

  /* ============================================================
     1. CONFIGURATION
     ============================================================ */
  function renderSetupChoices() {
    $("#domain-grid").innerHTML = IP.domains.map((d) => `
      <button type="button" class="domain-btn" role="radio" data-domain="${d.id}">
        <span class="ico">${d.icon}</span><span>${esc(d.label)}</span>
      </button>`).join("");
    $("#type-grid").innerHTML = IP.interviewTypes.map((t) => `
      <button type="button" class="choice" role="radio" data-type="${t.id}"><strong>${esc(t.label)}</strong><span>${esc(t.desc)}</span></button>`).join("");
    $("#style-grid").innerHTML = IP.styles.map((s) => `
      <button type="button" class="choice" role="radio" data-style="${s.id}"><strong>${s.emoji} ${esc(s.label)}</strong><span>${esc(s.desc)}</span></button>`).join("");
    $("#level").innerHTML = IP.levels.map((l) => `<option value="${l.id}">${esc(l.label)}</option>`).join("");
    $("#level").value = state.setup.level;

    $$("[data-domain]").forEach((b) => b.addEventListener("click", () => selectDomain(b.dataset.domain)));
    $$("[data-type]").forEach((b) => b.addEventListener("click", () => selectOne("type", b.dataset.type)));
    $$("[data-style]").forEach((b) => b.addEventListener("click", () => selectOne("style", b.dataset.style)));
    selectDomain(state.setup.domain);
    selectOne("type", state.setup.type);
    selectOne("style", state.setup.style);
  }

  function selectDomain(id) {
    state.setup.domain = id;
    $$("[data-domain]").forEach((b) => {
      const on = b.dataset.domain === id;
      b.classList.toggle("selected", on);
      b.setAttribute("aria-checked", on);
    });
    $("#custom-domain-wrap").classList.toggle("hidden", id !== "autre");
    const d = IP.domains.find((x) => x.id === id);
    $("#role-suggestions").innerHTML = (d.roles || []).map((r) => `<option value="${esc(r)}">`).join("");
    $("#role").placeholder = d.roles.length ? `Ex. : ${d.roles[0]}` : "Ex. : Chargé de projet";
  }

  function selectOne(kind, id) {
    state.setup[kind] = id;
    $$(`[data-${kind}]`).forEach((b) => {
      const on = b.dataset[kind] === id;
      b.classList.toggle("selected", on);
      b.setAttribute("aria-checked", on);
    });
  }

  function readSetup() {
    Object.assign(state.setup, {
      role: $("#role").value.trim(),
      company: $("#company").value.trim(),
      customDomain: $("#custom-domain").value.trim(),
      level: $("#level").value,
      count: Number($("#count").value),
      jobOffer: $("#job-offer").value.trim(),
      cv: $("#cv").value.trim(),
      language: $("#language").value
    });
    return state.setup;
  }

  function fillSetupForm(setup) {
    Object.assign(state.setup, setup);
    $("#role").value = setup.role || "";
    $("#company").value = setup.company || "";
    $("#custom-domain").value = setup.customDomain || "";
    $("#level").value = setup.level;
    $("#count").value = String(setup.count);
    $("#job-offer").value = setup.jobOffer || "";
    $("#cv").value = setup.cv || "";
    $("#language").value = setup.language || "fr";
    selectDomain(setup.domain);
    selectOne("type", setup.type);
    selectOne("style", setup.style);
  }

  function setBusy(btn, busy, label) {
    btn.disabled = busy;
    const sp = btn.querySelector(".spinner");
    const lb = btn.querySelector(".btn-label");
    if (sp) sp.classList.toggle("hidden", !busy);
    if (lb && label) lb.textContent = label;
  }

  $("#setup-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const setup = readSetup();
    if (!setup.role) { toast("Indiquez le poste visé.", "warning"); $("#role").focus(); return; }
    if (setup.domain === "autre" && !setup.customDomain) { toast("Précisez votre domaine.", "warning"); $("#custom-domain").focus(); return; }
    await preparePlan();
  });

  async function preparePlan() {
    const btn = $("#btn-prepare");
    setBusy(btn, true, IP.ai.isOnline() ? "Le recruteur prépare vos questions…" : "Préparation…");
    $("#btn-plan-regen").disabled = true;
    try {
      state.plan = await IP.ai.generatePlan(state.setup);
      state.plan.source = IP.ai.isOnline() ? "ia" : "offline";
    } catch (err) {
      console.error(err);
      toast(`IA indisponible (${err.message}). Passage en mode hors ligne.`, "warning");
      state.plan = await IP.ai.__offlinePlan(state.setup);
      state.plan.source = "offline";
    } finally {
      setBusy(btn, false, "Préparer mon entretien");
      $("#btn-plan-regen").disabled = false;
    }
    renderPlan();
    show("plan");
  }

  /* ============================================================
     2. PLAN
     ============================================================ */
  function renderPlan() {
    const p = state.plan, s = state.setup;
    const domain = IP.domains.find((d) => d.id === s.domain);
    $("#plan-title").textContent = p.roleTitle || s.role;
    $("#plan-meta").textContent = [
      `${domain.icon} ${s.customDomain || domain.label}`,
      IP.levels.find((l) => l.id === s.level).label,
      IP.interviewTypes.find((t) => t.id === s.type).label,
      `Recruteur ${IP.styles.find((x) => x.id === s.style).label.toLowerCase()}`,
      `${p.questions.length} questions`,
      p.source === "ia" ? "Généré par l'IA" : "Mode hors ligne"
    ].join(" · ");
    const reveal = $("#plan-reveal").checked;
    $("#plan-list").innerHTML = p.questions.map((q) => `
      <li><div>
        <span class="eyebrow">${esc(q.category)}</span>
        <p class="q ${reveal ? "" : "blur"}">${esc(q.question)}</p>
        <span class="tip">💡 ${esc(q.tip)}</span>
      </div></li>`).join("");
    const st = IP.storage.getSettings();
    $("#opt-handsfree").checked = st.handsFree;
    $("#opt-record").checked = st.recordVideo;
    $("#opt-feedback").checked = st.instantFeedback;
    $("#opt-followups").checked = st.followUps;
    if (!IP.stt.supported) {
      $("#opt-handsfree").checked = false;
      $("#opt-handsfree").disabled = true;
    }
  }

  $("#plan-reveal").addEventListener("change", renderPlan);
  $("#btn-plan-back").addEventListener("click", () => show("setup"));
  $("#btn-plan-regen").addEventListener("click", preparePlan);
  ["handsfree:handsFree", "record:recordVideo", "feedback:instantFeedback", "followups:followUps"].forEach((pair) => {
    const [id, key] = pair.split(":");
    $(`#opt-${id}`).addEventListener("change", (e) => IP.storage.saveSettings({ [key]: e.target.checked }));
  });
  $("#btn-start").addEventListener("click", startInterview);

  /* ============================================================
     3. ENTRETIEN LIVE
     ============================================================ */
  function setRecruiter(mode, text) {
    const r = $("#recruiter");
    r.classList.toggle("speaking", mode === "speaking");
    r.classList.toggle("thinking", mode === "thinking");
    const dot = $("#ai-dot");
    dot.className = "status-dot " + (mode || "");
    const name = IP.storage.getSettings().recruiterName || "Alex";
    const labels = { speaking: "parle…", listening: "vous écoute", thinking: "analyse votre réponse…", idle: "attend votre réponse" };
    $("#ai-status").textContent = text || `${name} ${labels[mode] || ""}`;
  }

  function addMessage(role, html) {
    const box = $("#transcript");
    const div = document.createElement("div");
    div.className = `msg msg-${role}`;
    div.innerHTML = html;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
    return div;
  }

  function addAI(text) {
    const name = IP.storage.getSettings().recruiterName || "Alex";
    return addMessage("ai", `<b>${esc(name)}</b>${esc(text)}`);
  }

  function updateProgress() {
    const L = state.live;
    const total = state.plan.questions.length;
    const n = Math.min(L.qIndex + 1, total);
    $("#call-progress-label").textContent = `Question ${n} / ${total}${L.followUp ? " · relance" : ""}`;
    $("#call-progress").style.width = `${(L.qIndex / total) * 100}%`;
  }

  async function startInterview() {
    const st = IP.storage.getSettings();
    const opts = {
      camera: $("#opt-camera").checked,
      record: $("#opt-record").checked,
      handsFree: $("#opt-handsfree").checked && IP.stt.supported,
      feedback: $("#opt-feedback").checked,
      followUps: $("#opt-followups").checked
    };
    state.session = {
      id: uid(),
      date: Date.now(),
      setup: JSON.parse(JSON.stringify(state.setup)),
      roleTitle: state.plan.roleTitle || state.setup.role,
      source: state.plan.source,
      model: state.plan.source === "ia" ? st.model : null,
      turns: [],
      hasVideo: false
    };
    state.live = { qIndex: 0, followUp: null, seconds: 0, timer: null, busy: false, answerMode: "text", turnStart: 0, opts, finished: false };

    $("#transcript").innerHTML = "";
    $("#answer").value = "";
    updateCount();
    $("#call-role").textContent = state.session.roleTitle;
    $("#recruiter-name").textContent = `${st.recruiterName || "Alex"} · Recruteur IA`;
    $("#mode-label").textContent = state.plan.source === "ia" ? `IA · ${st.model}` : "Mode hors ligne";
    $("#q-hint").classList.add("hidden");
    show("interview");

    state.live.timer = setInterval(() => {
      state.live.seconds++;
      $("#call-timer").textContent = clock(state.live.seconds);
    }, 1000);
    $("#call-timer").textContent = "00:00";

    if (opts.camera) await startCamera(opts.record);
    else updateCameraUI();

    updateProgress();
    const intro = state.plan.intro || "Bonjour et bienvenue, commençons l'entretien.";
    const first = currentQuestion();
    addAI(intro);
    await say(intro);
    if (!state.live || state.live.finished) return;
    askQuestion(first);
  }

  async function startCamera(record) {
    try {
      const stream = await IP.camera.start(record);
      const v = $("#webcam");
      v.srcObject = stream;
      if (record && IP.camera.startRecording()) {
        state.session.hasVideo = true;
        $("#pip-rec").classList.remove("hidden");
      }
    } catch (err) {
      console.warn(err);
      toast("Caméra indisponible ou refusée. L'entretien continue sans vidéo.", "warning");
    }
    updateCameraUI();
  }

  function updateCameraUI() {
    const on = IP.camera.isOn();
    $("#webcam").classList.toggle("hidden", !on);
    $("#pip-off").classList.toggle("hidden", on);
    $("#ctrl-cam").classList.toggle("off", !on);
  }

  function currentQuestion() {
    const L = state.live;
    if (L.followUp) return L.followUp;
    return state.plan.questions[L.qIndex];
  }

  function say(text) {
    const lang = state.setup.language;
    return IP.tts.speak(text, lang, {
      onStart: () => setRecruiter("speaking"),
      onEnd: () => state.live && !state.live.finished && setRecruiter("idle")
    });
  }

  async function askQuestion(q, preface) {
    const L = state.live;
    updateProgress();
    $("#q-category").textContent = q.isFollowUp ? `${q.category} · Relance` : q.category;
    $("#q-text").textContent = q.question;
    $("#q-hint").classList.add("hidden");
    $("#q-hint").textContent = "💡 " + (q.tip || "Structurez votre réponse : contexte, action, résultat.");
    const isLast = !q.isFollowUp && L.qIndex === state.plan.questions.length - 1;
    $("#btn-send .btn-label").textContent = isLast ? "Envoyer et terminer" : "Envoyer";
    if (preface) addAI(preface);
    addAI(q.question);
    await say(preface ? `${preface} ${q.question}` : q.question);
    if (!state.live || L.finished || L.busy) return;
    L.turnStart = Date.now();
    IP.stt.resetTimer();
    L.answerMode = "text";
    if (L.opts.handsFree) startListening();
    else $("#answer").focus();
  }

  /* ---------- Micro ---------- */
  function startListening() {
    if (!IP.stt.supported) {
      toast("La dictée vocale n'est pas supportée par ce navigateur. Utilisez Chrome ou Edge, ou répondez par écrit.", "info");
      return;
    }
    IP.tts.stop();
    const ok = IP.stt.start(state.setup.language, $("#answer").value, {
      onText: (t) => { $("#answer").value = t; updateCount(); },
      onState: (on) => updateMicUI(on),
      onError: (m) => toast(m, "error")
    });
    if (ok) state.live && (state.live.answerMode = "voice");
  }

  function updateMicUI(on) {
    $("#btn-mic").classList.toggle("active", on);
    $("#btn-mic").setAttribute("aria-pressed", on);
    $("#listening-label").classList.toggle("hidden", !on);
    $("#pip").classList.toggle("speaking-user", on);
    if (state.live && !state.live.finished && !state.live.busy) setRecruiter(on ? "listening" : "idle");
  }

  $("#btn-mic").addEventListener("click", () => {
    if (IP.stt.isListening()) IP.stt.stop();
    else startListening();
  });

  function updateCount() {
    const n = IP.analytics.wordCount($("#answer").value);
    $("#answer-count").textContent = `${n} mot${n > 1 ? "s" : ""}`;
  }
  $("#answer").addEventListener("input", updateCount);
  $("#answer").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submitAnswer(); }
  });

  /* ---------- Contrôles d'appel ---------- */
  $("#ctrl-cam").addEventListener("click", async () => {
    if (!IP.camera.hasStream()) await startCamera(false);
    else IP.camera.toggleVideo();
    updateCameraUI();
  });
  $("#ctrl-voice").addEventListener("click", () => {
    const on = !IP.tts.isEnabled();
    IP.tts.setEnabled(on);
    $("#ctrl-voice").classList.toggle("off", !on);
    toast(on ? "Voix du recruteur activée." : "Voix du recruteur coupée (texte uniquement).", "info");
    if (!on && state.live) setRecruiter("idle");
  });
  $("#ctrl-repeat").addEventListener("click", () => {
    if (!state.live || state.live.busy) return;
    IP.stt.stop();
    say(currentQuestion().question);
  });
  $("#ctrl-hint").addEventListener("click", () => {
    $("#q-hint").classList.toggle("hidden");
    if (state.live) state.live.hintUsed = true;
  });
  $("#ctrl-end").addEventListener("click", async () => {
    if (!state.live || state.live.finished) return;
    const answered = state.session.turns.filter((t) => t.answer).length;
    if (!answered) {
      const ok = await confirm("Quitter l'entretien ?", "Vous n'avez répondu à aucune question : rien ne sera enregistré.", "Quitter");
      if (ok) { abortInterview(); show("setup"); }
      return;
    }
    const ok = await confirm("Terminer l'entretien ?", `Vous avez répondu à ${answered} question(s). Le bilan sera calculé sur ces réponses.`, "Terminer et voir le bilan");
    if (ok) finishInterview();
  });
  $("#btn-send").addEventListener("click", () => submitAnswer(false));
  $("#btn-skip").addEventListener("click", () => submitAnswer(true));

  /* ---------- Envoi d'une réponse ---------- */
  async function submitAnswer(skip = false) {
    skip = skip === true;
    const L = state.live;
    if (!L || L.busy || L.finished) return;
    const text = $("#answer").value.trim();
    if (!skip && !text) { toast("Votre réponse est vide. Écrivez ou dictez-la, ou cliquez sur « Passer ».", "warning"); return; }

    IP.stt.stop();
    IP.tts.stop();
    L.busy = true;
    const q = currentQuestion();
    const turn = {
      category: q.category,
      question: q.question,
      tip: q.tip,
      keyPoints: q.keyPoints || [],
      isFollowUp: !!q.isFollowUp,
      answer: skip ? "" : text,
      mode: L.answerMode,
      speakingSec: IP.stt.speakingSeconds(),
      responseSec: Math.round((Date.now() - (L.turnStart || Date.now())) / 1000),
      hintUsed: !!L.hintUsed
    };
    L.hintUsed = false;
    $("#answer").value = "";
    updateCount();

    const sendBtn = $("#btn-send");
    setBusy(sendBtn, true);
    $("#btn-skip").disabled = true;

    if (skip) {
      addMessage("user", `<b>Vous</b><em class="muted">Question passée</em>`);
      turn.evaluation = { score: 0, reaction: "Pas de souci, passons à la suite.", feedback: "Question passée sans réponse.", strengths: [], improvements: ["Préparez une réponse à ce type de question."], idealAnswer: turn.tip || "", followUp: "" };
    } else {
      addMessage("user", `<b>Vous ${turn.mode === "voice" ? "🎙️" : "⌨️"}</b>${esc(text)}`);
      setRecruiter("thinking");
      const typing = addMessage("ai", `<span class="typing"><i></i><i></i><i></i></span>`);
      const allowFollowUp = L.opts.followUps && !turn.isFollowUp;
      try {
        turn.evaluation = await IP.ai.evaluateAnswer(state.setup, turn, state.session.turns, allowFollowUp);
      } catch (err) {
        console.error(err);
        toast(`Évaluation IA indisponible (${err.message}) : évaluation simplifiée utilisée.`, "warning");
        turn.evaluation = await IP.ai.__offlineEval(state.setup, turn, allowFollowUp);
        turn.evaluation.offline = true;
      }
      typing.remove();
      if (!state.live || L.finished) return; // entretien abandonné pendant l'analyse
      if (L.opts.feedback) renderEvalMessage(turn.evaluation);
    }
    state.session.turns.push(turn);

    setBusy(sendBtn, false);
    $("#btn-skip").disabled = false;
    L.busy = false;

    // Question suivante : relance éventuelle, sinon question suivante du plan
    const ev = turn.evaluation;
    if (!skip && ev.followUp && L.opts.followUps && !turn.isFollowUp) {
      L.followUp = { category: q.category, question: ev.followUp, tip: q.tip, keyPoints: q.keyPoints, isFollowUp: true };
      askQuestion(L.followUp, ev.reaction);
      return;
    }
    L.followUp = null;
    L.qIndex++;
    if (L.qIndex >= state.plan.questions.length) {
      $("#call-progress").style.width = "100%";
      finishInterview(ev.reaction);
      return;
    }
    askQuestion(state.plan.questions[L.qIndex], ev.reaction);
  }

  function renderEvalMessage(ev) {
    const color = IP.charts.scoreColor(ev.score * 10);
    addMessage("eval", `
      <div class="eval-head"><strong>Retour du coach</strong><span class="score-chip" style="background:${color}">${ev.score}/10</span></div>
      <div>${esc(ev.feedback)}</div>
      ${ev.improvements?.length ? `<ul>${ev.improvements.slice(0, 2).map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : ""}`);
  }

  function stopLiveMedia() {
    IP.stt.stop();
    IP.tts.stop();
    if (state.live) clearInterval(state.live.timer);
  }

  function abortInterview() {
    stopLiveMedia();
    IP.camera.stopRecording().finally(() => IP.camera.stop());
    $("#webcam").srcObject = null;
    $("#pip-rec").classList.add("hidden");
    if (state.live) state.live.finished = true;
    state.live = null;
  }

  async function finishInterview(lastReaction) {
    const L = state.live;
    if (!L || L.finished) return;
    L.finished = true;
    stopLiveMedia();
    if (lastReaction) addAI(lastReaction);

    const videoBlob = await IP.camera.stopRecording();
    IP.camera.stop();
    $("#webcam").srcObject = null;
    $("#pip-rec").classList.add("hidden");
    show("analyzing");
    $("#analyzing-step").textContent = IP.ai.isOnline() && state.session.source === "ia"
      ? "Le recruteur IA rédige votre bilan personnalisé…" : "Calcul de votre bilan…";

    const s = state.session;
    s.metrics = IP.analytics.sessionMetrics(s.turns, L.seconds, s.setup.language);
    try {
      s.report = s.source === "ia" ? await IP.ai.finalReport(s.setup, s.turns, s.metrics) : await IP.ai.__offlineReport(s.setup, s.turns, s.metrics);
    } catch (err) {
      console.error(err);
      toast(`Bilan IA indisponible (${err.message}) : bilan simplifié.`, "warning");
      s.report = await IP.ai.__offlineReport(s.setup, s.turns, s.metrics);
    }

    let videoUrl = null;
    if (videoBlob && videoBlob.size) {
      s.hasVideo = true;
      videoUrl = URL.createObjectURL(videoBlob);
      IP.storage.saveVideo(s.id, videoBlob).catch(() => {
        s.hasVideo = false;
        toast("Vidéo trop volumineuse pour être conservée dans l'historique. Téléchargez-la depuis le bilan.", "warning");
        IP.storage.saveSession(s);
      });
    } else s.hasVideo = false;

    if (!IP.storage.saveSession(s)) toast("Espace de stockage plein : la session n'a pas pu être enregistrée.", "error");
    state.live = null;
    renderReport(s, videoUrl);
    show("report");
    if (s.report.closing) IP.tts.speak(s.report.closing, s.setup.language);
  }

  /* ============================================================
     4. BILAN
     ============================================================ */
  function verdictClass(score) { return score >= 75 ? "good" : score >= 50 ? "warn" : "bad"; }

  async function renderReport(s, videoUrl) {
    state.currentReport = s;
    const r = s.report, m = s.metrics || {};
    const domain = IP.domains.find((d) => d.id === s.setup.domain) || { icon: "", label: s.setup.domain };
    const crit = IP.config.criteria;
    const list = (arr, cls) => `<ul class="${cls}">${(arr || []).map((x) => `<li>${esc(x)}</li>`).join("") || "<li>—</li>"}</ul>`;

    $("#report").innerHTML = `
      <div class="report-grid">
        <div class="card report-hero">
          <span class="eyebrow">Score de préparation</span>
          <div id="r-gauge"></div>
          <span class="verdict ${verdictClass(r.globalScore)}">${esc(r.verdict)}</span>
          <div id="r-radar" style="width:100%"></div>
        </div>
        <div class="card report-main">
          <span class="eyebrow">Bilan d'entretien · ${esc(fmtDate(s.date))}</span>
          <h2>${esc(s.roleTitle)}${s.setup.company ? ` <span class="muted">· ${esc(s.setup.company)}</span>` : ""}</h2>
          <p class="muted small">${domain.icon} ${esc(s.setup.customDomain || domain.label)} · ${esc(IP.levels.find((l) => l.id === s.setup.level)?.label || "")} · ${esc(IP.interviewTypes.find((t) => t.id === s.setup.type)?.label || "")} · ${s.source === "ia" ? "Évalué par l'IA (" + esc(s.model || "") + ")" : "Évaluation hors ligne"}</p>
          <p class="report-summary">${esc(r.summary)}</p>
          <div class="metric-grid">
            <div class="metric"><div class="v">${fmtDuration(m.duration)}</div><div class="l">Durée de l'entretien</div></div>
            <div class="metric"><div class="v">${m.answered ?? 0}/${s.turns.length}</div><div class="l">Réponses données</div></div>
            <div class="metric"><div class="v">${m.avgWords ?? 0}</div><div class="l">Mots par réponse (moy.)</div></div>
            <div class="metric"><div class="v">${m.avgResponseSec ? fmtDuration(m.avgResponseSec) : "—"}</div><div class="l">Temps de réponse (moy.)</div></div>
            <div class="metric"><div class="v">${m.wpm ?? "—"}</div><div class="l">Débit oral (mots/min)</div></div>
            <div class="metric"><div class="v">${m.fillerCount ?? 0}</div><div class="l">Mots de remplissage</div></div>
            <div class="metric"><div class="v">${m.voiceShare ?? 0}%</div><div class="l">Réponses à l'oral</div></div>
            <div class="metric"><div class="v">${m.totalWords ?? 0}</div><div class="l">Mots prononcés / écrits</div></div>
          </div>
          <div class="report-actions">
            <button class="btn btn-primary" data-act="new">＋ Nouvel entretien</button>
            <button class="btn" data-act="retry">↻ Refaire cet entretien</button>
            <button class="btn btn-ghost" data-act="print">🖨 Exporter en PDF</button>
            <button class="btn btn-ghost" data-act="json">⬇ JSON</button>
            ${s.hasVideo ? `<button class="btn btn-ghost" data-act="video">🎬 Télécharger la vidéo</button>` : ""}
          </div>
        </div>
      </div>

      <div class="report-row">
        <div class="card panel"><h3>💪 Points forts</h3>${list(r.strengths, "list-good")}</div>
        <div class="card panel"><h3>🎯 Axes d'amélioration</h3>${list(r.improvements, "list-bad")}</div>
      </div>
      <div class="report-row">
        <div class="card panel"><h3>🧭 Plan d'action recommandé</h3>${list(r.recommendations, "list-reco")}</div>
        <div class="card panel"><h3>📈 Score par question</h3><div id="r-columns"></div></div>
      </div>
      <div class="card panel video-review hidden" id="r-video" style="margin-top:16px"><h3>🎬 Revoir ma prestation</h3><video controls playsinline></video></div>
      <div class="card panel" style="margin-top:16px">
        <h3>🗒 Détail des réponses</h3>
        ${s.turns.map((t, i) => {
          const ev = t.evaluation || {};
          const color = IP.charts.scoreColor((ev.score || 0) * 10);
          return `
          <details class="qa">
            <summary>
              <span class="score-chip" style="background:${color}">${ev.score ?? 0}/10</span>
              <span class="q"><span class="cat">${i + 1}. ${esc(t.category)}${t.isFollowUp ? '<span class="followup-tag">RELANCE</span>' : ""}</span>${esc(t.question)}</span>
              <span class="muted small">${t.mode === "voice" ? "🎙️" : "⌨️"} ${t.responseSec ? fmtDuration(t.responseSec) : ""}</span>
            </summary>
            <div class="qa-body">
              <div class="block"><h5>Votre réponse</h5>${t.answer ? esc(t.answer) : "<em>Pas de réponse</em>"}</div>
              <div class="block"><h5>Analyse</h5>${esc(ev.feedback || "")}
                ${ev.strengths?.length ? `<ul class="list-good" style="margin-top:8px">${ev.strengths.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
                ${ev.improvements?.length ? `<ul class="list-bad" style="margin-top:8px">${ev.improvements.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
              </div>
              ${ev.idealAnswer ? `<div class="block ideal"><h5>Exemple de bonne réponse</h5>${esc(ev.idealAnswer)}</div>` : ""}
            </div>
          </details>`;
        }).join("")}
      </div>`;

    IP.charts.gauge($("#r-gauge"), r.globalScore);
    IP.charts.radar($("#r-radar"), crit.map((c) => r.criteria?.[c.id] ?? 0), crit.map((c) => c.label));
    IP.charts.columns($("#r-columns"), s.turns.map((t, i) => ({ value: t.evaluation?.score ?? 0, short: `Q${i + 1}`, label: t.question })));

    $$("#report [data-act]").forEach((b) => b.addEventListener("click", () => reportAction(b.dataset.act)));

    let url = videoUrl;
    if (!url && s.hasVideo) {
      try { const blob = await IP.storage.getVideo(s.id); if (blob) url = URL.createObjectURL(blob); } catch (_) {}
    }
    if (url) {
      const box = $("#r-video");
      box.classList.remove("hidden");
      box.querySelector("video").src = url;
      state.currentVideoUrl = url;
    } else state.currentVideoUrl = null;
  }

  async function reportAction(act) {
    const s = state.currentReport;
    if (act === "new") { state.plan = null; show("setup"); }
    else if (act === "retry") { fillSetupForm(s.setup); await preparePlan(); }
    else if (act === "print") { $$("#report details.qa").forEach((d) => (d.open = true)); window.print(); }
    else if (act === "json") download(`entretien-${slug(s.roleTitle)}-${new Date(s.date).toISOString().slice(0, 10)}.json`, JSON.stringify(s, null, 2));
    else if (act === "video" && state.currentVideoUrl) {
      const blob = await fetch(state.currentVideoUrl).then((r) => r.blob());
      download(`entretien-${slug(s.roleTitle)}.${blob.type.includes("mp4") ? "mp4" : "webm"}`, blob);
    }
  }

  function slug(t) { return String(t || "session").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40); }

  /* ============================================================
     5. HISTORIQUE
     ============================================================ */
  function renderHistory() {
    const sel = $("#history-domain");
    if (sel.options.length <= 1) IP.domains.forEach((d) => sel.add(new Option(`${d.icon} ${d.label}`, d.id)));
    const q = $("#history-search").value.trim().toLowerCase();
    const dom = sel.value;
    const sort = $("#history-sort").value;
    let list = IP.storage.getSessions().filter((s) => s.report);
    if (dom) list = list.filter((s) => s.setup.domain === dom);
    if (q) list = list.filter((s) => [s.roleTitle, s.setup.role, s.setup.company, s.setup.customDomain].join(" ").toLowerCase().includes(q));
    if (sort === "score-desc") list.sort((a, b) => b.report.globalScore - a.report.globalScore);
    if (sort === "score-asc") list.sort((a, b) => a.report.globalScore - b.report.globalScore);

    const box = $("#history-list");
    if (!list.length) {
      const none = !IP.storage.getSessions().length;
      box.innerHTML = `<div class="card empty"><div class="big">🗂️</div><p>${none ? "Aucun entretien pour le moment. Lancez votre premier entraînement !" : "Aucun résultat pour ces filtres."}</p>${none ? '<button class="btn btn-primary" data-go="train">Commencer un entretien</button>' : ""}</div>`;
      const go = box.querySelector("[data-go]");
      if (go) go.addEventListener("click", () => navigate("train"));
      return;
    }
    box.innerHTML = list.map((s) => {
      const d = IP.domains.find((x) => x.id === s.setup.domain) || { icon: "•", label: s.setup.domain };
      const c = IP.charts.scoreColor(s.report.globalScore);
      return `
      <div class="card h-item" data-id="${s.id}" tabindex="0">
        <div class="h-score" style="color:${c};border-color:${c}">${s.report.globalScore}</div>
        <div>
          <div class="h-title">${esc(s.roleTitle)}${s.setup.company ? ` <span class="muted">· ${esc(s.setup.company)}</span>` : ""}</div>
          <div class="h-meta">
            <span>${d.icon} ${esc(s.setup.customDomain || d.label)}</span>
            <span>📅 ${esc(fmtDate(s.date))}</span>
            <span>⏱ ${fmtDuration(s.metrics?.duration)}</span>
            <span>❓ ${s.turns.length} questions</span>
            <span>${esc(s.report.verdict)}</span>
            ${s.hasVideo ? "<span>🎬 vidéo</span>" : ""}
          </div>
        </div>
        <div class="h-actions">
          <button class="btn btn-ghost" data-open="${s.id}">Voir le bilan</button>
          <button class="icon-btn" data-del="${s.id}" title="Supprimer" aria-label="Supprimer">🗑</button>
        </div>
      </div>`;
    }).join("");

    $$("#history-list .h-item").forEach((el) => {
      const open = () => { const s = IP.storage.getSession(el.dataset.id); if (s) { renderReport(s); show("report"); } };
      el.addEventListener("click", (e) => { if (!e.target.closest("[data-del]")) open(); });
      el.addEventListener("keydown", (e) => { if (e.key === "Enter") open(); });
    });
    $$("#history-list [data-del]").forEach((b) => b.addEventListener("click", async (e) => {
      e.stopPropagation();
      if (await confirm("Supprimer cet entretien ?", "Cette action est définitive.", "Supprimer")) {
        IP.storage.deleteSession(b.dataset.del);
        renderHistory();
        toast("Entretien supprimé.", "success");
      }
    }));
  }

  ["#history-search", "#history-domain", "#history-sort"].forEach((sel) => $(sel).addEventListener("input", renderHistory));
  $("#btn-export").addEventListener("click", () => {
    const list = IP.storage.getSessions();
    if (!list.length) return toast("Aucun entretien à exporter.", "info");
    download(`interviewpro-historique-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(list, null, 2));
  });
  $("#import-file").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const n = IP.storage.importSessions(JSON.parse(await f.text()));
      toast(`${n} entretien(s) importé(s).`, "success");
      renderHistory();
    } catch (err) {
      toast("Fichier invalide : " + err.message, "error");
    }
    e.target.value = "";
  });
  $("#btn-clear").addEventListener("click", async () => {
    if (await confirm("Effacer tout l'historique ?", "Tous les entretiens, bilans et vidéos seront supprimés définitivement.", "Tout effacer")) {
      IP.storage.clearSessions();
      renderHistory();
      toast("Historique effacé.", "success");
    }
  });

  /* ============================================================
     6. STATISTIQUES
     ============================================================ */
  function renderStats() {
    const st = IP.analytics.globalStats(IP.storage.getSessions());
    const box = $("#stats");
    if (!st.count) {
      box.innerHTML = `<div class="card empty"><div class="big">📊</div><p>Vos statistiques apparaîtront après votre premier entretien.</p><button class="btn btn-primary" data-go="train">Commencer un entretien</button></div>`;
      box.querySelector("[data-go]").addEventListener("click", () => navigate("train"));
      return;
    }
    const prog = st.progression;
    box.innerHTML = `
      <div class="kpis">
        <div class="card kpi"><div class="v">${st.count}</div><div class="l">Entretiens réalisés</div></div>
        <div class="card kpi"><div class="v">${st.avg}<span class="muted" style="font-size:1rem">/100</span></div><div class="l">Score moyen</div>
          ${st.count >= 2 ? `<div class="d ${prog >= 0 ? "up" : "down"}">${prog >= 0 ? "▲ +" : "▼ "}${prog} pts de progression</div>` : ""}</div>
        <div class="card kpi"><div class="v">${st.best}</div><div class="l">Meilleur score</div></div>
        <div class="card kpi"><div class="v">${st.totalQuestions}</div><div class="l">Questions travaillées</div></div>
        <div class="card kpi"><div class="v">${fmtDuration(st.totalTime)}</div><div class="l">Temps d'entraînement</div></div>
      </div>
      <div class="stats-grid">
        <div class="card panel"><h3>📈 Évolution du score global</h3><div id="s-line"></div></div>
        <div class="card panel"><h3>🧠 Compétences moyennes</h3><div id="s-radar"></div></div>
      </div>
      <div class="stats-grid">
        <div class="card panel"><h3>🏢 Score moyen par domaine</h3><div id="s-domains"></div></div>
        <div class="card panel"><h3>🎯 Thèmes à travailler en priorité</h3><div id="s-weak"></div>
          <p class="muted small" style="margin-top:12px">Moyenne de vos notes par catégorie de question (sur 10). Mots de remplissage moyens par entretien : <strong>${st.avgFillers}</strong>.</p></div>
      </div>
      <div class="card panel">
        <h3>📋 Tableau des sessions</h3>
        <div style="overflow-x:auto"><table class="table">
          <thead><tr><th>Date</th><th>Poste</th><th>Domaine</th><th class="num">Questions</th><th class="num">Durée</th><th class="num">Score</th></tr></thead>
          <tbody>${st.timeline.slice().reverse().map((p) => {
            const s = IP.storage.getSessions().find((x) => x.date === p.date);
            const d = IP.domains.find((x) => x.id === s.setup.domain);
            return `<tr><td>${esc(fmtDate(s.date))}</td><td>${esc(s.roleTitle)}</td><td>${d ? d.icon + " " + esc(d.label) : ""}</td><td class="num">${s.turns.length}</td><td class="num">${fmtDuration(s.metrics?.duration)}</td><td class="num"><strong>${s.report.globalScore}</strong></td></tr>`;
          }).join("")}</tbody>
        </table></div>
      </div>`;
    IP.charts.line($("#s-line"), st.timeline);
    const crit = IP.config.criteria;
    IP.charts.radar($("#s-radar"), crit.map((c) => st.criteria[c.id]), crit.map((c) => c.label));
    IP.charts.hbars($("#s-domains"), st.byDomain.map((d) => ({ label: `${d.icon} ${d.label}`, value: d.avg, note: `${d.n} entretien(s)` })), { suffix: "" });
    IP.charts.hbars($("#s-weak"), st.weakest.map((c) => ({ label: c.category, value: Math.round(c.avg * 10) / 10, note: `${c.n} réponse(s)` })), { max: 10, suffix: "/10" });
  }

  /* ============================================================
     PARAMÈTRES
     ============================================================ */
  function refreshBadge() {
    const st = IP.storage.getSettings();
    const b = $("#ai-badge");
    b.textContent = st.apiKey ? "IA connectée" : "Hors ligne";
    b.className = "badge " + (st.apiKey ? "badge-ai" : "badge-muted");
    $("#mode-hint").innerHTML = st.apiKey
      ? `✅ IA activée (${esc(st.model)}) : questions personnalisées et évaluation détaillée.`
      : `⚠️ Mode hors ligne : banque de questions et évaluation simplifiée. <a href="#" id="open-settings-link">Ajoutez une clé API Gemini gratuite</a> pour l'IA complète.`;
    const link = $("#open-settings-link");
    if (link) link.addEventListener("click", (e) => { e.preventDefault(); openSettings(); });
  }

  function fillVoices() {
    const sel = $("#set-voice");
    const st = IP.storage.getSettings();
    const voices = IP.tts.voicesFor("fr").concat(IP.tts.voicesFor("en"));
    sel.innerHTML = `<option value="">Automatique (meilleure voix disponible)</option>` +
      voices.map((v) => `<option value="${esc(v.name)}">${esc(v.name)} — ${esc(v.lang)}</option>`).join("");
    sel.value = st.voiceName || "";
  }
  document.addEventListener("ip:voices", fillVoices);

  function openSettings() {
    const st = IP.storage.getSettings();
    $("#set-key").value = st.apiKey;
    $("#set-key").type = "password";
    const models = IP.config.models.slice();
    if (!models.some((m) => m.id === st.model)) models.push({ id: st.model, label: st.model });
    $("#set-model").innerHTML = models.map((m) => `<option value="${esc(m.id)}">${esc(m.label)}</option>`).join("");
    $("#set-model").value = st.model;
    $("#set-name").value = st.recruiterName;
    $("#set-rate").value = st.voiceRate;
    $("#rate-val").textContent = `×${Number(st.voiceRate).toFixed(2)}`;
    $("#key-status").textContent = "";
    fillVoices();
    $("#settings").showModal();
  }

  $("#btn-settings").addEventListener("click", openSettings);
  $("#set-rate").addEventListener("input", (e) => ($("#rate-val").textContent = `×${Number(e.target.value).toFixed(2)}`));
  $("#btn-toggle-key").addEventListener("click", () => ($("#set-key").type = $("#set-key").type === "password" ? "text" : "password"));
  $("#btn-test-key").addEventListener("click", async () => {
    const key = $("#set-key").value.trim();
    const status = $("#key-status");
    if (!key) { status.textContent = "Saisissez une clé."; return; }
    status.textContent = "Vérification…";
    status.style.color = "";
    try {
      const models = await IP.ai.testKey(key);
      status.textContent = `✅ Clé valide · ${models.length} modèles Gemini disponibles.`;
      status.style.color = "var(--good)";
      const current = $("#set-model").value;
      const known = new Set(IP.config.models.map((m) => m.id));
      const extra = models.filter((m) => !known.has(m) && /flash|pro/.test(m) && !/tts|image|audio|live|embedding/.test(m)).slice(0, 12);
      $("#set-model").innerHTML = IP.config.models.filter((m) => models.includes(m.id) || !models.length).concat(extra.map((id) => ({ id, label: id })))
        .map((m) => `<option value="${esc(m.id)}">${esc(m.label)}</option>`).join("");
      if ([...$("#set-model").options].some((o) => o.value === current)) $("#set-model").value = current;
    } catch (err) {
      status.textContent = "❌ " + err.message;
      status.style.color = "var(--bad)";
    }
  });
  $("#btn-test-voice").addEventListener("click", () => {
    IP.storage.saveSettings({ voiceName: $("#set-voice").value, voiceRate: Number($("#set-rate").value) });
    const v = $("#set-voice").value;
    const isEn = v && IP.tts.voicesFor("en").some((x) => x.name === v);
    IP.tts.speak(isEn ? "Hello, I'm your interviewer. Shall we begin?" : "Bonjour, je suis votre recruteur. Êtes-vous prêt à commencer ?", isEn ? "en" : "fr");
  });
  $("#settings").addEventListener("close", () => {
    if ($("#settings").returnValue !== "save") return;
    IP.storage.saveSettings({
      apiKey: $("#set-key").value.trim(),
      model: $("#set-model").value || IP.config.defaultModel,
      recruiterName: $("#set-name").value.trim() || "Alex",
      voiceRate: Number($("#set-rate").value),
      voiceName: $("#set-voice").value
    });
    refreshBadge();
    toast("Paramètres enregistrés.", "success");
  });

  /* ============================================================
     DÉMARRAGE
     ============================================================ */
  window.addEventListener("beforeunload", (e) => {
    if (state.live && !state.live.finished) { e.preventDefault(); e.returnValue = ""; }
  });

  renderSetupChoices();
  refreshBadge();
  if (!IP.stt.supported) $("#btn-mic").title = "Dictée vocale non supportée par ce navigateur (utilisez Chrome ou Edge)";
})();
