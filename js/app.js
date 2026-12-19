/* ============================================================
   InterviewPro — Contrôleur principal de l'application
   ============================================================ */
(() => {
  const { $, $$, escape: esc, toast, uid, fmtDuration, fmtDate, clock, download, confirm } = IP.util;

  const TIPS = [
    "Préparez trois histoires au format STAR (Situation, Tâche, Action, Résultat) : une réussite, une difficulté surmontée et un travail d'équipe. Elles répondent à la majorité des questions comportementales.",
    "Chiffrez vos réussites : « j'ai réduit les délais de 20 % » marque bien plus qu'« j'ai amélioré les délais ».",
    "Une bonne réponse dure entre 1 et 2 minutes à l'oral. Au-delà, le recruteur décroche ; en deçà, il manque de matière.",
    "Un silence de deux secondes avant de répondre n'est pas un défaut : c'est le signe que vous réfléchissez.",
    "Renseignez-vous sur l'entreprise : activité, valeurs, actualités récentes. Citez-en une pendant l'entretien.",
    "Pour le point faible, choisissez un vrai défaut non rédhibitoire et expliquez ce que vous faites concrètement pour progresser.",
    "Préparez deux questions à poser à la fin : sur l'équipe, les objectifs du poste ou l'intégration. Cela montre votre intérêt.",
    "Souriez, même au téléphone : cela s'entend dans la voix et rend votre discours plus chaleureux.",
    "Reformulez une question complexe avant d'y répondre : vous gagnez du temps et montrez votre écoute.",
    "Terminez chaque réponse par ce que vous avez appris ou ce que vous apporteriez au poste."
  ];

  /* ---------------- État ---------------- */
  const state = {
    setup: {
      domain: "informatique", customDomain: "", role: "", company: "", level: "junior",
      count: 5, type: "mixte", style: "bienveillant", jobOffer: "", cv: "", language: "fr"
    },
    step: 1,
    plan: null,
    session: null,
    live: null,
    currentReport: null,
    currentVideoUrl: null,
    preview: null,
    tipIndex: Math.floor(Math.random() * TIPS.length)
  };

  /* ============================================================
     THÈME, CONFORT
     ============================================================ */
  function applyComfort() {
    const st = IP.storage.getSettings();
    const theme = st.theme || "dark";
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.setProperty("--font-scale", st.fontScale || 1);
    document.documentElement.classList.toggle("reduce-motion", !!st.reduceMotion);
    $('meta[name="theme-color"]').setAttribute("content", theme === "dark" ? "#05060d" : "#f6f5f1");
  }
  $("#btn-theme").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    IP.storage.saveSettings({ theme: next });
    applyComfort();
    rerenderCharts();
  });
  function rerenderCharts() {
    const active = $(".screen.active")?.id;
    if (active === "screen-stats") renderStats();
    if (active === "screen-report" && state.currentReport) renderReport(state.currentReport, state.currentVideoUrl);
  }

  /* ============================================================
     NAVIGATION
     ============================================================ */
  const NAV_OF = { home: "home", setup: "train", plan: "train", interview: "train", analyzing: "train", report: "history", history: "history", stats: "stats" };

  function show(screen) {
    $$(".screen").forEach((s) => s.classList.remove("active"));
    $(`#screen-${screen}`).classList.add("active");
    const nav = NAV_OF[screen];
    $$(".nav-item, .bottom-nav button").forEach((t) => t.classList.toggle("active", t.dataset.nav === nav));
    if (screen !== "plan") stopPreview();
    window.scrollTo({ top: 0, behavior: "smooth" });
    $("#main").focus({ preventScroll: true });
  }

  async function navigate(target) {
    if (state.live && !state.live.finished) {
      const ok = await confirm("Quitter l'entretien ?", "L'entretien en cours sera abandonné et ne sera pas enregistré.", "Quitter");
      if (!ok) return;
      abortInterview();
    }
    if (target === "home") { renderHome(); show("home"); }
    else if (target === "history") { renderHistory(); show("history"); }
    else if (target === "stats") { renderStats(); show("stats"); }
    else { goStep(1); show("setup"); }
  }
  $$("[data-nav]").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); navigate(b.dataset.nav); }));

  /* ============================================================
     ACCUEIL
     ============================================================ */
  function greeting() {
    const h = new Date().getHours();
    const name = IP.storage.getSettings().userName;
    const base = h >= 5 && h < 18 ? "Bonjour" : "Bonsoir";
    return `${base}${name ? " " + name : ""} 👋`;
  }

  function renderHome() {
    $("#home-greeting").textContent = greeting();
    const sessions = IP.storage.getSessions().filter((s) => s.report);
    const st = IP.analytics.globalStats(sessions);
    $("#home-stats").innerHTML = `
      <div class="panel-head"><h3>Votre parcours</h3><button class="link-btn" data-go="stats">Détails →</button></div>
      ${st.count ? `
      <div class="mini-stats">
        <div class="mini-stat"><div class="v">${st.count}</div><div class="l">Entretiens</div></div>
        <div class="mini-stat"><div class="v">${st.avg}</div><div class="l">Score moyen /100</div></div>
        <div class="mini-stat"><div class="v">${st.best}</div><div class="l">Meilleur score</div></div>
        <div class="mini-stat"><div class="v">${fmtDuration(st.totalTime)}</div><div class="l">Entraînement</div></div>
      </div>` : `<p class="empty-mini">Vos statistiques apparaîtront ici après votre premier entretien. Chaque séance vous rapproche du poste visé 💪</p>`}`;
    const recent = sessions.slice(0, 3);
    $("#home-recent").innerHTML = recent.length ? recent.map((s) => {
      const d = IP.domains.find((x) => x.id === s.setup.domain) || { icon: "•" };
      return `<div class="recent-item" data-id="${s.id}" tabindex="0" role="button">
        <span class="r-score ${IP.charts.scoreClass(s.report.globalScore)}">${s.report.globalScore}</span>
        <div><div class="r-title">${esc(s.roleTitle)}</div><div class="r-meta">${d.icon} ${esc(fmtDate(s.date))}</div></div>
      </div>`;
    }).join("") : `<p class="empty-mini">Aucun entretien pour l'instant. Lancez-vous, c'est sans risque !</p>`;
    $$("#home-recent .recent-item").forEach((el) => {
      const open = () => openReport(el.dataset.id);
      el.addEventListener("click", open);
      el.addEventListener("keydown", (e) => e.key === "Enter" && open());
    });
    $$("#home-stats [data-go]").forEach((b) => b.addEventListener("click", () => navigate(b.dataset.go)));
    $("#home-tip").textContent = TIPS[state.tipIndex % TIPS.length];
  }
  $("#btn-next-tip").addEventListener("click", () => { state.tipIndex++; $("#home-tip").textContent = TIPS[state.tipIndex % TIPS.length]; });
  $("#btn-quick").addEventListener("click", async () => {
    const last = IP.storage.getSessions()[0];
    if (last) {
      fillSetupForm(Object.assign({}, last.setup, { count: 3 }));
      await preparePlan();
    } else {
      fillSetupForm(Object.assign({}, state.setup, { count: 3 }));
      goStep(1); show("setup");
      toast("Choisissez votre domaine et votre poste : l'entraînement express comptera 3 questions.", "info");
    }
  });

  /* ============================================================
     CONFIGURATION (ASSISTANT EN 3 ÉTAPES)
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
    $("#level-seg").innerHTML = IP.levels.map((l) => `<button type="button" role="radio" data-level="${l.id}">${esc(l.label)}</button>`).join("");

    $$("[data-domain]").forEach((b) => b.addEventListener("click", () => {
      selectDomain(b.dataset.domain);
      if (b.dataset.domain !== "autre") setTimeout(() => goStep(2), 180);
      else $("#custom-domain").focus();
    }));
    $$("[data-type]").forEach((b) => b.addEventListener("click", () => selectOne("type", b.dataset.type)));
    $$("[data-style]").forEach((b) => b.addEventListener("click", () => selectOne("style", b.dataset.style)));
    $$("[data-level]").forEach((b) => b.addEventListener("click", () => selectOne("level", b.dataset.level)));
    selectDomain(state.setup.domain);
    selectOne("type", state.setup.type);
    selectOne("style", state.setup.style);
    selectOne("level", state.setup.level);
    /* Joindre un fichier (CV, offre) : clic ou glisser-déposer */
    $$(".dropzone").forEach((dz) => {
      const input = dz.querySelector("input[type=file]");
      const target = $("#" + dz.dataset.target);
      input.accept = IP.files.ACCEPT;
      const handle = async (file) => {
        if (!file) return;
        const label = dz.querySelector(".dz-file");
        dz.classList.add("loading");
        dz.classList.remove("done", "error");
        label.classList.remove("hidden");
        label.textContent = "⏳ " + file.name;
        try {
          const text = await IP.files.extract(file, (msg) => { label.textContent = "⏳ " + msg; });
          target.value = text;
          target.dispatchEvent(new Event("input"));
          dz.classList.add("done");
          label.textContent = `✅ ${file.name} · ${text.split(/\s+/).length} mots importés`;
          toast("Fichier importé : vous pouvez relire et corriger le texte.", "success");
        } catch (err) {
          console.warn(err);
          dz.classList.add("error");
          label.textContent = "⚠️ " + err.message;
          toast(err.message, "error");
        } finally {
          dz.classList.remove("loading");
          input.value = "";
        }
      };
      dz.addEventListener("click", (e) => { if (e.target !== input) input.click(); });
      dz.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
      input.addEventListener("change", () => handle(input.files[0]));
      ["dragenter", "dragover"].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add("drag"); }));
      ["dragleave", "drop"].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove("drag"); }));
      dz.addEventListener("drop", (e) => handle(e.dataTransfer.files[0]));
    });
    ["#role", "#company", "#custom-domain", "#count", "#language", "#job-offer", "#cv"].forEach((sel) => $(sel).addEventListener("input", () => { readSetup(); renderSummary(); }));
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
    $("#role-chips").innerHTML = (d.roles || []).slice(0, 5).map((r) => `<button type="button" class="chip">${esc(r)}</button>`).join("");
    $$("#role-chips .chip").forEach((c) => c.addEventListener("click", () => { $("#role").value = c.textContent; readSetup(); renderSummary(); }));
    renderSummary();
  }

  function selectOne(kind, id) {
    state.setup[kind] = id;
    if (kind === "level") $("#level").value = id;
    $$(`[data-${kind}]`).forEach((b) => {
      const on = b.dataset[kind] === id;
      b.classList.toggle("selected", on);
      b.setAttribute("aria-checked", on);
    });
    renderSummary();
  }

  function readSetup() {
    Object.assign(state.setup, {
      role: $("#role").value.trim(),
      company: $("#company").value.trim(),
      customDomain: $("#custom-domain").value.trim(),
      level: $("#level").value || state.setup.level,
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
    $("#count").value = String(setup.count);
    $("#job-offer").value = setup.jobOffer || "";
    $("#cv").value = setup.cv || "";
    $("#language").value = setup.language || "fr";
    selectDomain(setup.domain);
    selectOne("level", setup.level);
    selectOne("type", setup.type);
    selectOne("style", setup.style);
  }

  function renderSummary() {
    const s = state.setup;
    const d = IP.domains.find((x) => x.id === s.domain);
    const rows = [
      ["Domaine", `${d.icon} ${s.domain === "autre" ? (s.customDomain || "À préciser") : d.label}`],
      ["Poste", s.role || "—"],
      ["Entreprise", s.company || "—"],
      ["Niveau", IP.levels.find((l) => l.id === s.level)?.label],
      ["Type", IP.interviewTypes.find((t) => t.id === s.type)?.label],
      ["Recruteur", IP.styles.find((x) => x.id === s.style)?.label],
      ["Durée", `${s.count} questions`],
      ["Personnalisation", [s.jobOffer && "offre d'emploi", s.cv && "CV"].filter(Boolean).join(" + ") || "—"]
    ];
    $("#setup-summary").innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("");
  }

  function validateStep(n) {
    readSetup();
    if (n === 1 && state.setup.domain === "autre" && !state.setup.customDomain) {
      toast("Précisez votre domaine pour continuer.", "warning"); $("#custom-domain").focus(); return false;
    }
    if (n === 2 && !state.setup.role) {
      toast("Indiquez le poste visé (ou cliquez sur une suggestion).", "warning"); $("#role").focus(); return false;
    }
    return true;
  }

  function goStep(n) {
    state.step = n;
    $$(".wizard-step").forEach((s) => s.classList.toggle("hidden", Number(s.dataset.step) !== n));
    $$("#stepper li").forEach((li) => {
      const k = Number(li.dataset.step);
      li.classList.toggle("current", k === n);
      li.classList.toggle("done", k < n);
    });
    $("#btn-prev").style.visibility = n === 1 ? "hidden" : "visible";
    $("#btn-next").classList.toggle("hidden", n === 3);
    $("#btn-prepare").classList.toggle("hidden", n !== 3);
    if (n === 2) setTimeout(() => $("#role").focus(), 50);
    renderSummary();
  }

  $("#btn-next").addEventListener("click", () => { if (validateStep(state.step)) goStep(state.step + 1); });
  $("#btn-prev").addEventListener("click", () => goStep(Math.max(1, state.step - 1)));
  $$("#stepper li").forEach((li) => li.addEventListener("click", () => { const k = Number(li.dataset.step); if (k < state.step) goStep(k); }));
  $("#role").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("#btn-next").click(); } });

  $("#setup-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (state.step !== 3) { $("#btn-next").click(); return; }
    if (!validateStep(1)) return goStep(1);
    if (!validateStep(2)) return goStep(2);
    await preparePlan();
  });

  function setBusy(btn, busy, label) {
    btn.disabled = busy;
    const sp = btn.querySelector(".spinner");
    const lb = btn.querySelector(".btn-label");
    if (sp) sp.classList.toggle("hidden", !busy);
    if (lb && label) lb.textContent = label;
  }

  async function preparePlan() {
    const btn = $("#btn-prepare");
    setBusy(btn, true, IP.ai.isOnline() ? "Le recruteur prépare vos questions…" : "Préparation…");
    $("#btn-plan-regen").disabled = true;
    try {
      state.plan = await IP.ai.generatePlan(state.setup);
      state.plan.source = IP.ai.isOnline() ? "ia" : "offline";
    } catch (err) {
      console.error(err);
      toast(err.code === "RATE_LIMIT" ? `${err.message}. L'entretien continue en mode hors ligne (questions types). Réessayez demain ou ajoutez votre propre clé dans ⚙️ Paramètres.` : `IA indisponible (${err.message}). Passage en mode hors ligne.`, "warning");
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
     SALLE D'ATTENTE
     ============================================================ */
  function renderPlan() {
    const p = state.plan, s = state.setup;
    const domain = IP.domains.find((d) => d.id === s.domain);
    $("#plan-title").textContent = p.roleTitle || s.role;
    $("#plan-meta").textContent = [
      `${domain.icon} ${s.customDomain || domain.label}`,
      IP.levels.find((l) => l.id === s.level).label,
      `${p.questions.length} questions`,
      p.source === "ia" ? "Questions générées par l'IA" : "Mode hors ligne"
    ].join(" · ");
    const reveal = $("#plan-reveal").checked;
    $("#plan-list").innerHTML = p.questions.map((q) => `
      <li><div>
        <span class="eyebrow">${esc(q.category)}</span>
        <p class="q ${reveal ? "" : "blur"}">${esc(q.question)}</p>
        ${reveal ? `<span class="tip">💡 ${esc(q.tip)}</span>` : ""}
      </div></li>`).join("");
    const st = IP.storage.getSettings();
    $("#opt-handsfree").checked = st.handsFree;
    $("#opt-record").checked = st.recordVideo;
    $("#opt-feedback").checked = st.instantFeedback;
    $("#opt-followups").checked = st.followUps;
    const stt = $("#dev-stt");
    stt.querySelector("em").textContent = IP.stt.supported ? "Disponible" : "Non supportée (Chrome/Edge)";
    stt.className = "device " + (IP.stt.supported ? "ok" : "ko");
    if (!IP.stt.supported) { $("#opt-handsfree").checked = false; $("#opt-handsfree").disabled = true; }
    const rtOk = IP.live.available() && p.source === "ia";
    $("#opt-realtime").checked = rtOk && st.realtime !== false;
    $("#opt-realtime").disabled = !rtOk;
    $("#realtime-row").title = rtOk ? "" : (IP.live.supported() ? "Disponible uniquement avec l'IA" : "Navigateur non compatible (utilisez Chrome, Edge ou Firefox récent)");
    syncRealtimeOptions();
    ensureAvatar();
  }

  function syncRealtimeOptions() {
    const rt = $("#opt-realtime").checked;
    // En temps réel, la conversation est naturelle : pas de dictée ni de retour après chaque réponse.
    ["handsfree", "feedback", "followups"].forEach((id) => $(`#opt-${id}`).closest(".switch-row").classList.toggle("hidden", rt));
  }
  $("#opt-realtime").addEventListener("change", (e) => { IP.storage.saveSettings({ realtime: e.target.checked }); syncRealtimeOptions(); });

  /* Génère le visage du recruteur en arrière-plan la première fois */
  let avatarPromise = null;
  function ensureAvatar() {
    if (IP.avatar.has() || avatarPromise || IP.storage.getSettings().avatarDisabled) return;
    if (IP.avatar.useBuiltin(IP.storage.getSettings().recruiterGender || "femme")) return;
    if (!IP.ai.isOnline()) return;
    avatarPromise = IP.avatar.generate(IP.storage.getSettings().recruiterGender || "femme")
      .then(() => toast("Le visage de votre recruteur est prêt ✨", "success"))
      .catch((err) => console.warn("Avatar :", err.message))
      .finally(() => { avatarPromise = null; });
  }

  $("#plan-reveal").addEventListener("change", renderPlan);
  $("#btn-plan-back").addEventListener("click", () => { goStep(3); show("setup"); });
  $("#btn-plan-regen").addEventListener("click", preparePlan);
  ["handsfree:handsFree", "record:recordVideo", "feedback:instantFeedback", "followups:followUps"].forEach((pair) => {
    const [id, key] = pair.split(":");
    $(`#opt-${id}`).addEventListener("change", (e) => IP.storage.saveSettings({ [key]: e.target.checked }));
  });
  $("#btn-start").addEventListener("click", startInterview);

  /* Test caméra + micro (aperçu + vumètre) */
  function setDevice(id, ok, text) {
    const el = $(id);
    el.className = "device " + (ok ? "ok" : "ko");
    el.querySelector("em").textContent = text;
  }

  async function startPreview() {
    stopPreview();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      const v = $("#preview-video");
      v.srcObject = stream;
      v.classList.remove("hidden");
      $("#preview-off").classList.add("hidden");
      setDevice("#dev-cam", stream.getVideoTracks().length > 0, "Fonctionne ✓");
      setDevice("#dev-mic", stream.getAudioTracks().length > 0, "Parlez pour tester…");
      const AC = window.AudioContext || window.webkitAudioContext;
      let ctx = null, raf = 0, heard = false;
      if (AC) {
        ctx = new AC();
        const src = ctx.createMediaStreamSource(stream);
        const an = ctx.createAnalyser();
        an.fftSize = 512;
        src.connect(an);
        const data = new Uint8Array(an.fftSize);
        const bars = $$("#mic-meter i");
        const loop = () => {
          an.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) { const x = (data[i] - 128) / 128; sum += x * x; }
          const level = Math.min(1, Math.sqrt(sum / data.length) * 6);
          bars.forEach((b, i) => {
            const on = level > i / bars.length;
            b.classList.toggle("on", on);
            b.style.height = on ? `${6 + i * 2.5}px` : "4px";
          });
          if (level > 0.25 && !heard) { heard = true; setDevice("#dev-mic", true, "Fonctionne ✓"); }
          raf = requestAnimationFrame(loop);
        };
        loop();
      }
      state.preview = { stream, ctx, stop: () => cancelAnimationFrame(raf) };
    } catch (err) {
      console.warn(err);
      setDevice("#dev-cam", false, "Accès refusé");
      setDevice("#dev-mic", false, "Accès refusé");
      toast("Caméra ou micro inaccessibles. Vous pourrez répondre par écrit.", "warning");
    }
  }

  function stopPreview() {
    if (!state.preview) return;
    state.preview.stop();
    state.preview.stream.getTracks().forEach((t) => t.stop());
    if (state.preview.ctx) state.preview.ctx.close().catch(() => {});
    state.preview = null;
    $("#preview-video").srcObject = null;
    $("#preview-video").classList.add("hidden");
    $("#preview-off").classList.remove("hidden");
    $$("#mic-meter i").forEach((b) => { b.classList.remove("on"); b.style.height = "4px"; });
  }

  $("#btn-test-devices").addEventListener("click", startPreview);
  $("#btn-hear").addEventListener("click", () => {
    const name = IP.storage.getSettings().recruiterName || "Alex";
    IP.tts.speak(`Bonjour, je suis ${name}. Je serai votre recruteur aujourd'hui. Installez-vous confortablement.`, state.setup.language);
    $("#dev-voice").classList.add("ok");
  });

  /* Respiration guidée : 4 cycles de 4 s d'inspiration / 4 s d'expiration */
  let breatheTimer = null;
  function stopBreathing(label) {
    clearInterval(breatheTimer); breatheTimer = null;
    $("#breathe").classList.remove("in");
    $("#breathe-text").textContent = label || "Prêt ?";
    $("#btn-breathe").textContent = label ? "🌬️ Recommencer" : "🌬️ Lancer la respiration guidée";
  }
  $("#btn-breathe").addEventListener("click", () => {
    if (breatheTimer) return stopBreathing();
    let phase = 0;
    $("#btn-breathe").textContent = "⏹ Arrêter";
    const tick = () => {
      if (phase >= 8) return stopBreathing("Bravo 🌿");
      const inhale = phase % 2 === 0;
      $("#breathe").classList.toggle("in", inhale);
      $("#breathe-text").textContent = inhale ? "Inspirez" : "Expirez";
      phase++;
    };
    tick();
    breatheTimer = setInterval(tick, 4000);
  });

  /* ============================================================
     ENTRETIEN LIVE
     ============================================================ */
  function setRecruiter(mode, text) {
    const r = $("#recruiter");
    ["speaking", "thinking", "listening"].forEach((m) => r.classList.toggle(m, mode === m));
    $("#ai-dot").className = "status-dot " + (mode || "");
    const name = IP.storage.getSettings().recruiterName || "Alex";
    const labels = { speaking: "parle…", listening: "vous écoute", thinking: "réfléchit à votre réponse…", idle: "attend votre réponse" };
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
    $("#call-progress-label").textContent = `Question ${n} sur ${total}${L.followUp ? " · relance" : ""}`;
    $("#call-steps").innerHTML = state.plan.questions.map((_, i) => `<i class="${i < L.qIndex ? "done" : i === L.qIndex ? "current" : ""}"></i>`).join("");
  }

  async function startInterview() {
    stopPreview();
    if (breatheTimer) stopBreathing();
    const st = IP.storage.getSettings();
    const opts = {
      camera: $("#opt-camera").checked,
      record: $("#opt-record").checked,
      handsFree: $("#opt-handsfree").checked && IP.stt.supported,
      feedback: $("#opt-feedback").checked,
      followUps: $("#opt-followups").checked,
      realtime: $("#opt-realtime").checked && IP.live.available() && state.plan.source === "ia"
    };
    state.session = {
      id: uid(), date: Date.now(),
      setup: JSON.parse(JSON.stringify(state.setup)),
      roleTitle: state.plan.roleTitle || state.setup.role,
      source: state.plan.source,
      model: state.plan.source === "ia" ? st.model : null,
      turns: [], hasVideo: false
    };
    state.live = { qIndex: 0, followUp: null, seconds: 0, timer: null, busy: false, paused: false, answerMode: "text", turnStart: 0, opts, finished: false };

    $("#transcript").innerHTML = "";
    $("#answer").value = "";
    updateCount();
    $("#call-role").textContent = state.session.roleTitle;
    $("#recruiter-name").textContent = `${st.recruiterName || "Alex"} · ${st.recruiterGender === "homme" ? "Recruteur" : "Recruteuse"}${state.setup.company ? " · " + state.setup.company : ""}`;
    $("#mode-label").textContent = state.plan.source === "ia" ? `IA · ${st.model}` : "Mode hors ligne";
    document.body.classList.toggle("rt-mode", opts.realtime);
    $("#q-hint").classList.add("hidden");
    $("#pause-overlay").classList.add("hidden");
    $("#ctrl-pause").classList.remove("on");
    $("#calm-note").textContent = state.setup.style === "exigeant" ? "Restez calme et structuré, vous en êtes capable." : "Prenez votre temps, il n'y a pas de limite.";
    show("interview");

    startTimer();
    $("#call-timer").textContent = "00:00";
    if (opts.camera) await startCamera(opts.record);
    else updateCameraUI();

    updateProgress();
    if (opts.realtime) { startRealtime(); return; }
    startClassicIntro();
  }

  async function startClassicIntro() {
    if (!state.live) return;
    const intro = state.plan.intro || "Bonjour et bienvenue, commençons l'entretien.";
    addAI(intro);
    await say(intro);
    if (!state.live || state.live.finished || state.live.paused) return;
    askQuestion(currentQuestion());
  }

  /* ============================================================
     ENTRETIEN EN TEMPS RÉEL (voix à voix, Gemini Live)
     ============================================================ */
  async function startRealtime() {
    const L = state.live;
    const st = IP.storage.getSettings();
    L.rt = { session: null, utter: [], aiBuf: "", userBuf: "", aiEl: null, userEl: null, q: 0, frameTimer: 0, ending: false, userStart: 0 };
    $("#mode-label").innerHTML = `<span class="live-badge">TEMPS RÉEL</span>`;
    $("#q-category").textContent = "Conversation en temps réel";
    $("#q-text").textContent = "Connexion au recruteur…";
    $("#btn-send .btn-label").textContent = "Envoyer le texte";
    setRecruiter("thinking", "Connexion à l'appel…");
    try {
      const session = await IP.live.start({
        system: IP.ai.liveSystemPrompt(state.setup, state.plan),
        gender: st.recruiterGender || "femme",
        onEvent: onRealtimeEvent
      });
      if (!state.live || state.live !== L || L.finished) { session.stop(); return; }
      L.rt.session = session;
      IP.avatar.setLevelSource(() => session.outLevel());
      IP.avatar.setSpectrumSource(() => session.outCentroid());
      IP.avatar.setSpeakingSource(() => session.isSpeaking());
      startRtMeter();
      $("#q-text").textContent = "Parlez naturellement : le recruteur vous entend en continu. Vous pouvez lui couper la parole.";
      session.sendText("(Le candidat vient de rejoindre l'appel vidéo. Présente-toi et commence l'entretien.)");
      if (IP.camera.isOn()) startFrames();
    } catch (err) {
      console.error(err);
      toast(`Temps réel indisponible (${err.message}). Passage en mode classique.`, "warning");
      L.opts.realtime = false;
      L.rt = null;
      document.body.classList.remove("rt-mode");
      $("#mode-label").textContent = `IA · ${st.model}`;
      startClassicIntro();
    }
  }

  function rtFlush(role) {
    const R = state.live && state.live.rt;
    if (!R) return;
    if (role === "ai" && R.aiBuf.trim()) {
      R.utter.push({ role: "ai", text: R.aiBuf.trim(), q: R.q });
      if (R.aiEl) R.aiEl.classList.remove("live-partial");
      R.aiBuf = ""; R.aiEl = null;
    }
    if (role === "user" && R.userBuf.trim()) {
      R.utter.push({ role: "user", text: R.userBuf.trim(), q: R.q, sec: Math.round((Date.now() - (R.userStart || Date.now())) / 1000) });
      if (R.userEl) R.userEl.classList.remove("live-partial");
      R.userBuf = ""; R.userEl = null; R.userStart = 0;
    }
  }

  function onRealtimeEvent(ev) {
    const L = state.live;
    if (!L || !L.rt || L.finished) return;
    const R = L.rt;
    const name = IP.storage.getSettings().recruiterName || "Alex";
    switch (ev.type) {
      case "ai-text":
        rtFlush("user");
        R.aiBuf += ev.text;
        if (!R.aiEl) { R.aiEl = addMessage("ai", `<b>${esc(name)}</b><span></span>`); R.aiEl.classList.add("live-partial"); }
        R.aiEl.querySelector("span").textContent = R.aiBuf.trim();
        $("#transcript").scrollTop = $("#transcript").scrollHeight;
        break;
      case "user-text":
        rtFlush("ai");
        if (!R.userStart) R.userStart = Date.now();
        R.userBuf += ev.text;
        if (!R.userEl) { R.userEl = addMessage("user", `<b>Vous · à l'oral</b><span></span>`); R.userEl.classList.add("live-partial"); }
        R.userEl.querySelector("span").textContent = R.userBuf.trim();
        $("#transcript").scrollTop = $("#transcript").scrollHeight;
        break;
      case "ai-turn-end":
        rtFlush("ai");
        if (R.ending) setTimeout(() => finishInterview(), 600);
        break;
      case "interrupted":
        rtFlush("ai");
        break;
      case "speaking":
        if (!L.paused) setRecruiter(ev.on ? "speaking" : "listening", ev.on ? null : `${name} vous écoute… parlez quand vous voulez`);
        if (!ev.on && R.ending) setTimeout(() => finishInterview(), 600);
        break;
      case "tool":
        if (ev.name === "set_question") {
          const i = Math.max(0, Math.min(state.plan.questions.length - 1, (Number(ev.args.index) || 1) - 1));
          R.q = i; L.qIndex = i;
          updateProgress();
          const q = state.plan.questions[i];
          $("#q-category").textContent = q.category;
          $("#q-text").textContent = q.question;
          $("#q-hint").textContent = "💡 " + (q.tip || "Structurez votre réponse : contexte, action, résultat.");
        } else if (ev.name === "end_interview") {
          R.ending = true;
          if (!R.session.isSpeaking()) setTimeout(() => finishInterview(), 1500);
          setTimeout(() => finishInterview(), 15000);
        }
        break;
      case "warning":
        toast(ev.message, "warning");
        break;
      case "close":
        if (!L.finished) {
          if (ev.reason) toast(`Appel terminé : ${ev.reason}`, "warning");
          R.session = null;
          finishInterview();
        }
        break;
    }
  }

  /* Le recruteur « voit » le candidat : une image de la webcam toutes les 4 s */
  function startFrames() {
    const R = state.live && state.live.rt;
    if (!R || R.frameTimer) return;
    const c = document.createElement("canvas");
    R.frameTimer = setInterval(() => {
      const v = $("#webcam");
      if (!R.session || !IP.camera.isOn() || !v.videoWidth || state.live?.paused) return;
      const w = 320, h = Math.round(320 * v.videoHeight / v.videoWidth);
      c.width = w; c.height = h;
      c.getContext("2d").drawImage(v, 0, 0, w, h);
      R.session.sendVideoFrame(c.toDataURL("image/jpeg", 0.6).split(",")[1]);
    }, 4000);
  }

  /* Vumètre du candidat en temps réel (anneau vert autour de la vignette) */
  function startRtMeter() {
    const R = state.live.rt;
    const tick = () => {
      if (!state.live || state.live.rt !== R || !R.session) return;
      const lvl = R.session.inLevel();
      $("#pip").classList.toggle("speaking-user", lvl > 0.12);
      const wrap = $("#recruiter .orb-wrap");
      if (wrap) wrap.style.setProperty("--lvl", R.session.isSpeaking() ? R.session.outLevel().toFixed(2) : lvl.toFixed(2));
      R.meterRaf = requestAnimationFrame(tick);
    };
    tick();
  }

  function stopRealtime() {
    const R = state.live && state.live.rt;
    if (!R) return;
    clearInterval(R.frameTimer);
    cancelAnimationFrame(R.meterRaf);
    rtFlush("ai"); rtFlush("user");
    if (R.session) { R.session.stop(); R.session = null; }
    IP.avatar.setLevelSource(null);
    IP.avatar.setSpectrumSource(null);
    IP.avatar.setSpeakingSource(null);
    $("#pip").classList.remove("speaking-user");
  }

  /* Transforme la conversation en questions / réponses évaluables */
  function rtBuildTurns(R) {
    // 1. Fusion des prises de parole consécutives d'une même personne
    const merged = [];
    R.utter.forEach((u) => {
      const last = merged[merged.length - 1];
      if (last && last.role === u.role) { last.text += " " + u.text; last.sec = (last.sec || 0) + (u.sec || 0); if (u.role === "ai") last.q = u.q; }
      else merged.push({ ...u });
    });
    // 2. Chaque réponse du candidat est associée à ce que le recruteur vient de dire
    const turns = [];
    let prevQ = -1;
    merged.forEach((u, i) => {
      if (u.role !== "user" || !u.text.trim()) return;
      const ai = merged[i - 1] && merged[i - 1].role === "ai" ? merged[i - 1] : null;
      const qi = ai ? ai.q : u.q;
      const q = state.plan.questions[qi] || {};
      turns.push({
        category: q.category || "Échange", question: ai ? ai.text : "(début de l'appel)", tip: q.tip || "", keyPoints: q.keyPoints || [],
        isFollowUp: qi === prevQ, answer: u.text.trim(), mode: "voice",
        speakingSec: Math.round(IP.analytics.wordCount(u.text) / 2.3), responseSec: u.sec || 0, hintUsed: false
      });
      prevQ = qi;
    });
    return turns;
  }

  async function rtEvaluate(turns) {
    $("#analyzing-step").textContent = `Analyse de vos ${turns.length} réponses…`;
    try {
      const evs = await IP.ai.evaluateMany(state.setup, turns);
      turns.forEach((t, i) => { t.evaluation = evs[i]; });
      return turns;
    } catch (err) {
      console.warn("Évaluation groupée impossible :", err.message);
      if (err.code === "RATE_LIMIT") toast(`${err.message} : évaluation simplifiée utilisée.`, "warning");
    }
    for (const t of turns) {
      try {
        if (!t.evaluation) t.evaluation = await IP.ai.__offlineEval(state.setup, t, false);
      } catch (_) {}
      t.evaluation.offline = true;
      t.evaluation.followUp = "";
    }
    return turns;
  }


  function startTimer() {
    clearInterval(state.live.timer);
    state.live.timer = setInterval(() => {
      if (!state.live || state.live.paused) return;
      state.live.seconds++;
      $("#call-timer").textContent = clock(state.live.seconds);
    }, 1000);
  }

  async function startCamera(record) {
    try {
      const stream = await IP.camera.start(record);
      $("#webcam").srcObject = stream;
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
    return L.followUp || state.plan.questions[L.qIndex];
  }

  function say(text) {
    return IP.tts.speak(text, state.setup.language, {
      onStart: () => { setRecruiter("speaking"); IP.avatar.setSynthetic(true); },
      onEnd: () => { IP.avatar.setSynthetic(false); if (state.live && !state.live.finished && !IP.stt.isListening()) setRecruiter("idle"); }
    });
  }

  async function askQuestion(q, preface) {
    const L = state.live;
    updateProgress();
    $("#q-category").textContent = q.isFollowUp ? `${q.category} · Relance` : q.category;
    $("#q-text").textContent = q.question;
    $("#q-hint").classList.add("hidden");
    $("#ctrl-hint").classList.remove("on");
    $("#q-hint").textContent = "💡 " + (q.tip || "Structurez votre réponse : contexte, action, résultat.");
    const isLast = !q.isFollowUp && L.qIndex === state.plan.questions.length - 1;
    $("#btn-send .btn-label").textContent = isLast ? "Envoyer et terminer" : "Envoyer ma réponse";
    if (preface) addAI(preface);
    addAI(q.question);
    L.asked = true;
    await say(preface ? `${preface} ${q.question}` : q.question);
    if (!state.live || L.finished || L.busy || L.paused) return;
    L.turnStart = Date.now();
    IP.stt.resetTimer();
    L.answerMode = "text";
    if (L.opts.handsFree) startListening();
    else $("#answer").focus();
  }

  /* ---------- Vumètre : l'orbe réagit à la voix du candidat ---------- */
  const meter = { stream: null, ctx: null, raf: 0 };
  async function startMeter() {
    if (meter.stream || !navigator.mediaDevices?.getUserMedia) return;
    try {
      meter.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      meter.ctx = new AC();
      const an = meter.ctx.createAnalyser();
      an.fftSize = 512;
      meter.ctx.createMediaStreamSource(meter.stream).connect(an);
      const data = new Uint8Array(an.fftSize);
      const wrap = $("#recruiter .orb-wrap");
      let smooth = 0;
      const loop = () => {
        an.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) { const x = (data[i] - 128) / 128; sum += x * x; }
        const lvl = IP.stt.isListening() ? Math.min(1, Math.sqrt(sum / data.length) * 5) : 0;
        smooth = smooth * 0.7 + lvl * 0.3;
        wrap.style.setProperty("--lvl", smooth.toFixed(3));
        meter.raf = requestAnimationFrame(loop);
      };
      loop();
    } catch (e) { console.warn("Vumètre indisponible", e); }
  }
  function stopMeter() {
    cancelAnimationFrame(meter.raf);
    if (meter.stream) meter.stream.getTracks().forEach((t) => t.stop());
    if (meter.ctx) meter.ctx.close().catch(() => {});
    meter.stream = meter.ctx = null;
    const wrap = $("#recruiter .orb-wrap");
    if (wrap) wrap.style.setProperty("--lvl", 0);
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
    if (ok && state.live) { state.live.answerMode = "voice"; startMeter(); }
  }

  function updateMicUI(on) {
    $("#btn-mic").classList.toggle("active", on);
    $("#btn-mic").setAttribute("aria-pressed", on);
    $("#listening-label").classList.toggle("hidden", !on);
    $("#pip").classList.toggle("speaking-user", on);
    if (state.live && !state.live.finished && !state.live.busy && !state.live.paused) setRecruiter(on ? "listening" : "idle");
  }

  $("#btn-mic").addEventListener("click", () => {
    const R = state.live && state.live.rt;
    if (R && R.session) {
      R.muted = !R.muted;
      R.session.setMuted(R.muted);
      $("#btn-mic").classList.toggle("active", !R.muted);
      $("#btn-mic").setAttribute("aria-pressed", !R.muted);
      toast(R.muted ? "Micro coupé : le recruteur ne vous entend plus." : "Micro réactivé.", "info");
      return;
    }
    if (IP.stt.isListening()) IP.stt.stop();
    else startListening();
  });

  function updateCount() {
    const n = IP.analytics.wordCount($("#answer").value);
    $("#answer-count").textContent = `${n} mot${n > 1 ? "s" : ""}`;
  }
  $("#answer").addEventListener("input", updateCount);
  $("#answer").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submitAnswer(false); }
  });

  /* ---------- Contrôles d'appel ---------- */
  $("#ctrl-cam").addEventListener("click", async () => {
    if (!IP.camera.hasStream()) await startCamera(false);
    else IP.camera.toggleVideo();
    updateCameraUI();
  });
  $("#ctrl-voice").addEventListener("click", () => {
    if (state.live && state.live.rt) { toast("En temps réel, la voix du recruteur fait partie de la conversation.", "info"); return; }
    const on = !IP.tts.isEnabled();
    IP.tts.setEnabled(on);
    $("#ctrl-voice").classList.toggle("off", !on);
    toast(on ? "Voix du recruteur activée." : "Voix du recruteur coupée : les questions restent affichées.", "info");
    if (!on && state.live) setRecruiter("idle");
  });
  $("#ctrl-repeat").addEventListener("click", () => {
    if (!state.live || state.live.busy || state.live.paused) return;
    if (state.live.rt) { state.live.rt.session?.sendText("(Le candidat demande de répéter ou reformuler ta dernière question.)"); return; }
    IP.stt.stop();
    say(currentQuestion().question);
  });
  $("#ctrl-hint").addEventListener("click", () => {
    const hidden = $("#q-hint").classList.toggle("hidden");
    $("#ctrl-hint").classList.toggle("on", !hidden);
    if (state.live) state.live.hintUsed = true;
  });
  $("#ctrl-pause").addEventListener("click", () => togglePause(true));
  $("#btn-resume").addEventListener("click", () => togglePause(false));

  function togglePause(pause) {
    const L = state.live;
    if (!L || L.finished || L.paused === pause) return;
    L.paused = pause;
    $("#pause-overlay").classList.toggle("hidden", !pause);
    $("#ctrl-pause").classList.toggle("on", pause);
    if (L.rt) {
      L.rt.session?.setPaused(pause);
      if (pause) { L.pausedAt = Date.now(); setRecruiter("idle", "Entretien en pause"); $("#btn-resume").focus(); }
      else { setRecruiter("listening"); L.rt.session?.sendText("(Le candidat revient de sa pause. Reprends l'entretien là où vous en étiez.)"); }
      return;
    }
    if (pause) {
      IP.stt.stop(); IP.tts.stop();
      L.pausedAt = Date.now();
      setRecruiter("idle", "Entretien en pause");
      $("#btn-resume").focus();
    } else {
      if (L.turnStart && L.pausedAt) L.turnStart += Date.now() - L.pausedAt;
      setRecruiter("idle");
      // Si la pause est intervenue avant que la question soit posée en entier, on la repose
      if (!L.busy && !L.turnStart) askQuestion(currentQuestion());
      else $("#answer").focus();
    }
  }

  $("#ctrl-end").addEventListener("click", async () => {
    if (!state.live || state.live.finished) return;
    if (state.live.rt) {
      const said = state.live.rt.utter.some((u) => u.role === "user") || state.live.rt.userBuf.trim();
      const ok = await confirm("Terminer l'entretien ?", said ? "Le bilan sera calculé sur la conversation jusqu'ici." : "Vous n'avez encore rien dit : rien ne sera enregistré.", said ? "Terminer et voir mon bilan" : "Quitter");
      if (!ok) return;
      if (said) finishInterview(); else { abortInterview(); renderHome(); show("home"); }
      return;
    }
    const answered = state.session.turns.filter((t) => t.answer).length;
    if (!answered) {
      const ok = await confirm("Quitter l'entretien ?", "Vous n'avez répondu à aucune question : rien ne sera enregistré. Vous pourrez recommencer quand vous voulez.", "Quitter");
      if (ok) { abortInterview(); renderHome(); show("home"); }
      return;
    }
    const ok = await confirm("Terminer l'entretien ?", `Vous avez répondu à ${answered} question(s). Le bilan sera calculé sur ces réponses.`, "Terminer et voir mon bilan");
    if (ok) finishInterview();
  });
  $("#btn-send").addEventListener("click", () => submitAnswer(false));
  $("#btn-skip").addEventListener("click", () => submitAnswer(true));

  /* Raccourcis clavier pendant l'entretien */
  document.addEventListener("keydown", (e) => {
    if (!state.live || state.live.finished || !$("#screen-interview").classList.contains("active")) return;
    if (e.target.matches("textarea, input, select") || e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector("dialog[open]")) return;
    const map = { m: "#btn-mic", r: "#ctrl-repeat", h: "#ctrl-hint", c: "#ctrl-cam", p: state.live.paused ? "#btn-resume" : "#ctrl-pause" };
    const sel = map[e.key.toLowerCase()];
    if (sel) { e.preventDefault(); $(sel).click(); }
  });

  /* ---------- Envoi d'une réponse ---------- */
  async function submitAnswer(skip) {
    skip = skip === true;
    const L = state.live;
    if (L && L.rt) {
      if (!L.rt.session) return;
      if (skip) { L.rt.session.sendText("(Le candidat préfère passer cette question. Passe à la suivante.)"); return; }
      const t = $("#answer").value.trim();
      if (!t) { toast("En temps réel, parlez simplement : le recruteur vous entend. Le texte sert si vous préférez écrire.", "info"); return; }
      rtFlush("ai");
      L.rt.userBuf = t; L.rt.userStart = Date.now();
      L.rt.userEl = addMessage("user", `<b>Vous · par écrit</b><span>${esc(t)}</span>`);
      rtFlush("user");
      L.rt.session.sendText(t);
      $("#answer").value = ""; updateCount();
      return;
    }
    if (!L || L.busy || L.finished || L.paused) return;
    const text = $("#answer").value.trim();
    if (!skip && !text) { toast("Votre réponse est vide. Écrivez ou dictez-la, ou cliquez sur « Passer ».", "warning"); return; }

    IP.stt.stop();
    IP.tts.stop();
    L.busy = true;
    const q = currentQuestion();
    const turn = {
      category: q.category, question: q.question, tip: q.tip, keyPoints: q.keyPoints || [],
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
    setBusy($("#btn-send"), true);
    $("#btn-skip").disabled = true;

    if (skip) {
      addMessage("user", `<b>Vous</b><em>Question passée</em>`);
      turn.evaluation = { score: 0, reaction: "Pas de souci, passons à la suite.", feedback: "Question passée sans réponse.", strengths: [], improvements: ["Préparez une réponse à ce type de question."], idealAnswer: turn.tip || "", followUp: "" };
    } else {
      addMessage("user", `<b>Vous${turn.mode === "voice" ? " · à l'oral" : ""}</b>${esc(text)}`);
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
      if (!state.live || L.finished) return;
      if (L.opts.feedback) renderEvalMessage(turn.evaluation);
    }
    state.session.turns.push(turn);
    setBusy($("#btn-send"), false);
    $("#btn-skip").disabled = false;
    L.busy = false;
    L.turnStart = 0;

    const ev = turn.evaluation;
    if (!skip && ev.followUp && L.opts.followUps && !turn.isFollowUp) {
      L.followUp = { category: q.category, question: ev.followUp, tip: q.tip, keyPoints: q.keyPoints, isFollowUp: true };
      if (!L.paused) askQuestion(L.followUp, ev.reaction);
      return;
    }
    L.followUp = null;
    L.qIndex++;
    if (L.qIndex >= state.plan.questions.length) { finishInterview(ev.reaction); return; }
    if (!L.paused) askQuestion(state.plan.questions[L.qIndex], ev.reaction);
  }

  function renderEvalMessage(ev) {
    addMessage("eval", `
      <div class="eval-head"><strong>💬 Retour du coach</strong><span class="score-chip ${IP.charts.scoreClass(ev.score * 10)}">${ev.score}/10</span></div>
      <div>${esc(ev.feedback)}</div>
      ${ev.improvements?.length ? `<ul>${ev.improvements.slice(0, 2).map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : ""}`);
  }

  function stopLiveMedia() {
    IP.stt.stop();
    IP.tts.stop();
    IP.avatar.setSynthetic(false);
    document.body.classList.remove("rt-mode");
    stopMeter();
    if (state.live) clearInterval(state.live.timer);
  }

  function abortInterview() {
    stopRealtime();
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
    const R = L.rt;
    if (R) stopRealtime();
    L.finished = true;
    stopLiveMedia();
    if (lastReaction) addAI(lastReaction);

    const videoBlob = await IP.camera.stopRecording();
    IP.camera.stop();
    $("#webcam").srcObject = null;
    $("#pip-rec").classList.add("hidden");
    show("analyzing");
    $("#analyzing-step").textContent = state.session.source === "ia" ? "Le recruteur rédige votre bilan personnalisé…" : "Calcul de votre bilan…";

    const s = state.session;
    if (R) {
      s.realtime = true;
      s.turns = await rtEvaluate(rtBuildTurns(R));
      $("#analyzing-step").textContent = "Le recruteur rédige votre bilan personnalisé…";
      if (!s.turns.length) {
        toast("Aucune réponse n'a été entendue : rien n'a été enregistré.", "warning");
        IP.camera.stop();
        state.live = null;
        renderHome(); show("home");
        return;
      }
    }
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
     BILAN
     ============================================================ */
  function banner(score, prev) {
    let emoji, title, text;
    if (score >= 75) { emoji = "🏆"; title = "Excellent travail !"; text = "Vous êtes prêt à briller en entretien. Continuez à vous entraîner pour garder ce niveau."; }
    else if (score >= 50) { emoji = "🌱"; title = "Vous êtes sur la bonne voie."; text = "Quelques ajustements et vous serez prêt. Concentrez-vous sur les axes ci-dessous."; }
    else { emoji = "💪"; title = "Chaque entraînement compte."; text = "C'est en s'exerçant qu'on progresse. Suivez le plan d'action et refaites une session."; }
    if (typeof prev === "number") {
      const d = score - prev;
      text += d > 0 ? ` +${d} points par rapport à votre précédent entretien dans ce domaine 🎉` : d < 0 ? ` (${d} points par rapport à la dernière fois : c'est normal de fluctuer.)` : "";
    }
    return `<div class="report-banner"><span class="emoji">${emoji}</span><div><strong>${title}</strong><p>${esc(text)}</p></div></div>`;
  }

  function openReport(id) {
    const s = IP.storage.getSession(id);
    if (s) { renderReport(s); show("report"); }
  }

  async function renderReport(s, videoUrl) {
    state.currentReport = s;
    const r = s.report, m = s.metrics || {};
    const domain = IP.domains.find((d) => d.id === s.setup.domain) || { icon: "", label: s.setup.domain };
    const crit = IP.config.criteria;
    const list = (arr, cls) => `<ul class="${cls}">${(arr || []).map((x) => `<li><span>${esc(x)}</span></li>`).join("") || "<li>—</li>"}</ul>`;
    const prev = IP.storage.getSessions().filter((x) => x.report && x.id !== s.id && x.setup.domain === s.setup.domain && x.date < s.date)[0];

    $("#report").innerHTML = `
      ${banner(r.globalScore, prev?.report.globalScore)}
      <div class="report-grid">
        <div class="card report-hero">
          <span class="eyebrow">Score de préparation</span>
          <div id="r-gauge"></div>
          <span class="verdict ${IP.charts.scoreClass(r.globalScore)}">${esc(r.verdict)}</span>
          <p class="muted small">${r.globalScore >= 75 ? "Vous êtes prêt pour le vrai entretien." : r.globalScore >= 50 ? "Encore un peu d'entraînement et ce sera parfait." : "Refaites une session après avoir suivi le plan d'action."}</p>
        </div>
        <div class="card report-main">
          <span class="eyebrow">Bilan d'entretien · ${esc(fmtDate(s.date))}</span>
          <h2>${esc(s.roleTitle)}${s.setup.company ? ` <span class="muted">· ${esc(s.setup.company)}</span>` : ""}</h2>
          <p class="muted small">${domain.icon} ${esc(s.setup.customDomain || domain.label)} · ${esc(IP.levels.find((l) => l.id === s.setup.level)?.label || "")} · ${esc(IP.interviewTypes.find((t) => t.id === s.setup.type)?.label || "")} · ${s.source === "ia" ? "Évalué par l'IA (" + esc(s.model || "") + ")" : "Évaluation hors ligne"}</p>
          <p class="report-summary">${esc(r.summary)}</p>
          <div class="metric-grid">
            <div class="metric"><div class="v">${fmtDuration(m.duration)}</div><div class="l">Durée de l'entretien</div></div>
            <div class="metric"><div class="v">${m.answered ?? 0}/${s.turns.length}</div><div class="l">Réponses données</div></div>
            <div class="metric"><div class="v">${m.avgWords ?? 0}</div><div class="l">Mots par réponse</div></div>
            <div class="metric"><div class="v">${m.avgResponseSec ? fmtDuration(m.avgResponseSec) : "—"}</div><div class="l">Temps de réponse moyen</div></div>
            <div class="metric"><div class="v">${m.wpm ?? "—"}</div><div class="l">Débit oral (mots/min)</div></div>
            <div class="metric"><div class="v">${m.fillerCount ?? 0}</div><div class="l">Mots de remplissage</div></div>
            <div class="metric"><div class="v">${m.voiceShare ?? 0} %</div><div class="l">Réponses à l'oral</div></div>
            <div class="metric"><div class="v">${m.totalWords ?? 0}</div><div class="l">Mots au total</div></div>
          </div>
          <div class="report-actions">
            <button class="btn btn-primary" data-act="retry">↻ Refaire cet entretien</button>
            <button class="btn btn-soft" data-act="new">＋ Nouvel entretien</button>
            <button class="btn btn-ghost" data-act="print">Exporter en PDF</button>
            <button class="btn btn-ghost" data-act="json">JSON</button>
            ${s.hasVideo ? `<button class="btn btn-ghost" data-act="video">Télécharger la vidéo</button>` : ""}
          </div>
        </div>
      </div>

      <div class="report-row three">
        <div class="card panel"><h3>💪 Ce qui a bien fonctionné</h3>${list(r.strengths, "list-good")}</div>
        <div class="card panel"><h3>🎯 À travailler</h3>${list(r.improvements, "list-bad")}</div>
        <div class="card panel"><h3>🧭 Votre plan d'action</h3>${list(r.recommendations, "list-reco")}</div>
      </div>
      <div class="report-row">
        <div class="card panel"><h3>🧠 Vos compétences</h3><div id="r-radar"></div></div>
        <div class="card panel"><h3>📊 Score par question</h3><div id="r-columns"></div></div>
      </div>
      <div class="card panel video-review hidden" id="r-video" style="margin-top:16px"><h3>🎬 Revoir ma prestation</h3><video controls playsinline></video></div>
      <div class="card panel" style="margin-top:16px">
        <h3>🗒 Détail de vos réponses</h3>
        ${s.turns.map((t, i) => {
          const ev = t.evaluation || {};
          return `
          <details class="qa">
            <summary>
              <span class="score-chip ${IP.charts.scoreClass((ev.score || 0) * 10)}">${ev.score ?? 0}/10</span>
              <span class="q"><span class="cat">${i + 1}. ${esc(t.category)}${t.isFollowUp ? '<span class="followup-tag">RELANCE</span>' : ""}</span>${esc(t.question)}</span>
              <span class="muted small">${t.mode === "voice" ? "🎙️" : "⌨️"} ${t.responseSec ? fmtDuration(t.responseSec) : ""}</span>
            </summary>
            <div class="qa-body">
              <div class="block"><h5>Votre réponse</h5>${t.answer ? esc(t.answer) : "<em>Pas de réponse</em>"}</div>
              <div class="block"><h5>Analyse</h5>${esc(ev.feedback || "")}
                ${ev.strengths?.length ? `<ul class="list-good" style="margin-top:8px">${ev.strengths.map((x) => `<li><span>${esc(x)}</span></li>`).join("")}</ul>` : ""}
                ${ev.improvements?.length ? `<ul class="list-bad" style="margin-top:8px">${ev.improvements.map((x) => `<li><span>${esc(x)}</span></li>`).join("")}</ul>` : ""}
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
    state.currentVideoUrl = url || null;
    if (url) {
      $("#r-video").classList.remove("hidden");
      $("#r-video video").src = url;
    }
  }

  async function reportAction(act) {
    const s = state.currentReport;
    if (act === "new") { state.plan = null; goStep(1); show("setup"); }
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
     HISTORIQUE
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
      box.innerHTML = `<div class="card empty"><div class="big">🗂️</div><p>${none ? "Aucun entretien pour le moment. Votre premier entraînement vous attend !" : "Aucun résultat pour ces filtres."}</p>${none ? '<button class="btn btn-primary" data-go="train">Commencer un entretien</button>' : ""}</div>`;
      const go = box.querySelector("[data-go]");
      if (go) go.addEventListener("click", () => navigate("train"));
      return;
    }
    box.innerHTML = list.map((s) => {
      const d = IP.domains.find((x) => x.id === s.setup.domain) || { icon: "•", label: s.setup.domain };
      return `
      <div class="card h-item" data-id="${s.id}" tabindex="0" role="button">
        <div class="h-score ${IP.charts.scoreClass(s.report.globalScore)}">${s.report.globalScore}</div>
        <div>
          <div class="h-title">${esc(s.roleTitle)}${s.setup.company ? ` <span class="muted">· ${esc(s.setup.company)}</span>` : ""}</div>
          <div class="h-meta">
            <span>${d.icon} ${esc(s.setup.customDomain || d.label)}</span>
            <span>${esc(fmtDate(s.date))}</span>
            <span>${fmtDuration(s.metrics?.duration)}</span>
            <span>${s.turns.length} questions</span>
            <span>${esc(s.report.verdict)}</span>
            ${s.hasVideo ? "<span>🎬 vidéo</span>" : ""}
          </div>
        </div>
        <div class="h-actions">
          <button class="btn btn-soft btn-sm" data-open="${s.id}">Voir le bilan</button>
          <button class="icon-btn" data-del="${s.id}" title="Supprimer" aria-label="Supprimer">🗑</button>
        </div>
      </div>`;
    }).join("");

    $$("#history-list .h-item").forEach((el) => {
      el.addEventListener("click", (e) => { if (!e.target.closest("[data-del]")) openReport(el.dataset.id); });
      el.addEventListener("keydown", (e) => { if (e.key === "Enter") openReport(el.dataset.id); });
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
    } catch (err) { toast("Fichier invalide : " + err.message, "error"); }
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
     PROGRESSION (STATISTIQUES)
     ============================================================ */
  function renderStats() {
    const sessions = IP.storage.getSessions();
    const st = IP.analytics.globalStats(sessions);
    const box = $("#stats");
    if (!st.count) {
      box.innerHTML = `<div class="card empty"><div class="big">📈</div><p>Votre courbe de progression apparaîtra après votre premier entretien.</p><button class="btn btn-primary" data-go="train">Commencer un entretien</button></div>`;
      box.querySelector("[data-go]").addEventListener("click", () => navigate("train"));
      return;
    }
    const prog = st.progression;
    const byDate = new Map(sessions.map((s) => [s.date, s]));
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
        <div class="card panel"><h3>Évolution du score global</h3><div id="s-line"></div></div>
        <div class="card panel"><h3>Compétences moyennes</h3><div id="s-radar"></div></div>
      </div>
      <div class="stats-grid">
        <div class="card panel"><h3>Score moyen par domaine</h3><div id="s-domains"></div></div>
        <div class="card panel"><h3>Thèmes à travailler en priorité</h3><div id="s-weak"></div>
          <p class="muted small" style="margin-top:12px">Moyenne de vos notes par catégorie de question (sur 10). Mots de remplissage par entretien : <strong>${st.avgFillers}</strong> en moyenne.</p></div>
      </div>
      <div class="card panel">
        <h3>Toutes les sessions</h3>
        <div style="overflow-x:auto"><table class="table">
          <thead><tr><th>Date</th><th>Poste</th><th>Domaine</th><th class="num">Questions</th><th class="num">Durée</th><th class="num">Score</th></tr></thead>
          <tbody>${st.timeline.slice().reverse().map((p) => {
            const s = byDate.get(p.date);
            const d = IP.domains.find((x) => x.id === s.setup.domain);
            return `<tr><td>${esc(fmtDate(s.date))}</td><td>${esc(s.roleTitle)}</td><td>${d ? d.icon + " " + esc(d.label) : ""}</td><td class="num">${s.turns.length}</td><td class="num">${fmtDuration(s.metrics?.duration)}</td><td class="num"><strong>${s.report.globalScore}</strong></td></tr>`;
          }).join("")}</tbody>
        </table></div>
      </div>`;
    IP.charts.line($("#s-line"), st.timeline);
    const crit = IP.config.criteria;
    IP.charts.radar($("#s-radar"), crit.map((c) => st.criteria[c.id]), crit.map((c) => c.label));
    IP.charts.hbars($("#s-domains"), st.byDomain.map((d) => ({ label: `${d.icon} ${d.label}`, value: d.avg, note: `${d.n} entretien(s)` })));
    IP.charts.hbars($("#s-weak"), st.weakest.map((c) => ({ label: c.category, value: Math.round(c.avg * 10) / 10, note: `${c.n} réponse(s)` })), { max: 10, suffix: "/10" });
  }

  /* ============================================================
     PARAMÈTRES
     ============================================================ */
  function refreshBadge() {
    const st = IP.storage.getSettings();
    const m = IP.ai.mode();
    $("#ai-status-card").classList.toggle("on", m !== "offline");
    $("#ai-badge").textContent = m === "offline" ? "Mode hors ligne" : "IA connectée";
    $("#ai-badge-sub").textContent = m === "own" ? st.model + " · votre clé" : m === "builtin" ? st.model + " · intégrée" : "IA indisponible";
    $("#mode-hint").innerHTML = m !== "offline"
      ? `✅ IA activée : questions sur mesure et évaluation détaillée.`
      : `Mode hors ligne : questions types et évaluation simplifiée. <a href="#" id="open-settings-link">Activer l'IA</a>`;
    const link = $("#open-settings-link");
    if (link) link.addEventListener("click", (e) => { e.preventDefault(); openSettings(); });
    const info = $("#builtin-ai-info");
    if (info) info.textContent = m === "own" ? "🔑 Vous utilisez votre propre clé (prioritaire sur l'IA intégrée)."
      : m === "builtin" ? "✅ L'IA intégrée est active : aucune clé n'est nécessaire."
      : "⚠️ L'IA intégrée n'est pas joignable ici : ajoutez une clé ou utilisez le mode hors ligne.";
  }
  $("#ai-status-card").addEventListener("click", () => openSettings());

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
    $("#set-username").value = st.userName || "";
    $("#set-rate").value = st.voiceRate;
    $("#rate-val").textContent = `×${Number(st.voiceRate).toFixed(2)}`;
    $("#set-font").value = st.fontScale || 1;
    $("#font-val").textContent = `${Math.round((st.fontScale || 1) * 100)} %`;
    $("#set-motion").checked = !!st.reduceMotion;
    $("#key-status").textContent = "";
    $("#set-gender").value = st.recruiterGender || "femme";
    updateAvatarPreview();
    fillVoices();
    $("#settings").showModal();
  }

  /* ---------- Visage du recruteur ---------- */
  function updateAvatarPreview() {
    const a = IP.avatar.get();
    $("#avatar-preview").classList.toggle("hidden", !a);
    $("#avatar-empty").classList.toggle("hidden", !!a);
    if (a) $("#avatar-preview").src = a.dataUrl;
  }
  document.addEventListener("avatar:change", updateAvatarPreview);
  $("#set-gender").addEventListener("change", (e) => {
    IP.storage.saveSettings({ recruiterGender: e.target.value });
    const a = IP.avatar.get();
    if ((!a || a.builtin) && IP.avatar.builtin(e.target.value)) {
      IP.storage.saveSettings({ avatarDisabled: false });
      IP.avatar.useBuiltin(e.target.value);
    }
  });
  $("#btn-import-avatar").addEventListener("click", () => $("#avatar-file").click());
  $("#avatar-file").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    IP.storage.saveSettings({ avatarDisabled: false });
    $("#avatar-status").textContent = "Préparation du visage…";
    try {
      const r = await IP.avatar.importPhoto(f, $("#set-gender").value);
      $("#avatar-status").textContent = r.located ? "✅ Visage importé, la bouche a été repérée par l'IA pour l'animation." : "✅ Visage importé (animation de la bouche en position standard).";
    } catch (err) { $("#avatar-status").textContent = "⚠️ " + err.message; }
  });
  $("#btn-gen-avatar").addEventListener("click", async () => {
    const btn = $("#btn-gen-avatar");
    const gender = $("#set-gender").value;
    IP.storage.saveSettings({ recruiterGender: gender, avatarDisabled: false });
    setBusy(btn, true, "Création du visage…");
    $("#avatar-status").textContent = "L'IA crée un portrait photoréaliste (10 à 30 secondes)…";
    try {
      await IP.avatar.generate(gender);
      $("#avatar-status").textContent = "✅ Nouveau visage prêt. Il apparaîtra pendant l'entretien.";
    } catch (err) {
      $("#avatar-status").textContent = /quota|limit: 0|429/i.test(err.message)
        ? "⚠️ La création d'images par l'API n'est pas gratuite chez Google (quota 0). Importez plutôt un portrait créé gratuitement dans l'application Gemini, ou activez la facturation."
        : "⚠️ " + err.message;
    } finally { setBusy(btn, false); }
  });
  $("#btn-clear-avatar").addEventListener("click", () => {
    IP.storage.saveSettings({ avatarDisabled: true });
    IP.avatar.clear();
    $("#avatar-status").textContent = "L'orbe IA sera utilisé comme recruteur.";
  });
  IP.avatar.mount($("#avatar-canvas"));
  IP.avatar.mount($("#avatar-canvas-home"));

  $("#btn-settings").addEventListener("click", openSettings);
  $("#set-rate").addEventListener("input", (e) => ($("#rate-val").textContent = `×${Number(e.target.value).toFixed(2)}`));
  $("#set-font").addEventListener("input", (e) => {
    $("#font-val").textContent = `${Math.round(e.target.value * 100)} %`;
    document.documentElement.style.setProperty("--font-scale", e.target.value);
  });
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
    if ($("#settings").returnValue !== "save") { applyComfort(); return; }
    IP.storage.saveSettings({
      apiKey: $("#set-key").value.trim(),
      model: $("#set-model").value || IP.config.defaultModel,
      recruiterName: $("#set-name").value.trim() || "Alex",
      userName: $("#set-username").value.trim(),
      voiceRate: Number($("#set-rate").value),
      voiceName: $("#set-voice").value,
      fontScale: Number($("#set-font").value),
      reduceMotion: $("#set-motion").checked
    });
    applyComfort();
    refreshBadge();
    if ($("#screen-home").classList.contains("active")) renderHome();
    toast("Paramètres enregistrés.", "success");
  });

  /* ============================================================
     DÉMARRAGE
     ============================================================ */
  window.addEventListener("beforeunload", (e) => {
    if (state.live && !state.live.finished) { e.preventDefault(); e.returnValue = ""; }
  });

  /* Effet projecteur : la lumière des cartes suit la souris */
  document.addEventListener("pointermove", (e) => {
    const card = e.target.closest && e.target.closest(".card");
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${e.clientX - r.left}px`);
    card.style.setProperty("--my", `${e.clientY - r.top}px`);
  }, { passive: true });

  applyComfort();
  renderSetupChoices();
  goStep(1);
  refreshBadge();
  IP.ai.detectProxy().then(refreshBadge);
  renderHome();
  if (!IP.stt.supported) $("#btn-mic").title = "Dictée vocale non supportée par ce navigateur (utilisez Chrome ou Edge)";
})();
