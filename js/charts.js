/* ============================================================
   InterviewPro — Graphiques SVG légers (sans dépendance)
   Une seule série par graphique : une seule couleur d'accent,
   info-bulle au survol, axes et grilles discrets.
   ============================================================ */
window.IP = window.IP || {};

IP.charts = (() => {
  const NS = "http://www.w3.org/2000/svg";
  // Couleurs lues dans le thème actif (clair ou sombre)
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  let ACCENT, GRID, FILL, RING;
  function readTheme() {
    ACCENT = css("--chart-line"); GRID = css("--chart-grid"); FILL = css("--chart-fill"); RING = css("--chart-ring");
  }

  function el(tag, attrs = {}, parent) {
    const n = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
    if (parent) parent.appendChild(n);
    return n;
  }

  function tooltip(container) {
    let tip = container.querySelector(".chart-tip");
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "chart-tip";
      container.appendChild(tip);
    }
    return {
      show(html, x, y) {
        tip.innerHTML = html;
        tip.style.left = x + "px";
        tip.style.top = y + "px";
        tip.classList.add("visible");
      },
      hide() { tip.classList.remove("visible"); }
    };
  }

  function scoreClass(score) { return score >= 75 ? "good" : score >= 50 ? "warn" : "bad"; }
  function scoreColor(score) {
    return css(score >= 75 ? "--good" : score >= 50 ? "--warn" : "--bad");
  }

  /* ---------- Jauge circulaire (score global) ---------- */
  function gauge(container, score) {
    readTheme();
    container.innerHTML = "";
    const size = 200, r = 84, c = 2 * Math.PI * r;
    const svg = el("svg", { viewBox: `0 0 ${size} ${size}`, class: "gauge", role: "img", "aria-label": `Score ${score} sur 100` }, container);
    el("circle", { cx: 100, cy: 100, r, fill: "none", stroke: GRID, "stroke-width": 14 }, svg);
    const arc = el("circle", {
      cx: 100, cy: 100, r, fill: "none", stroke: scoreColor(score), "stroke-width": 14,
      "stroke-linecap": "round", "stroke-dasharray": c, "stroke-dashoffset": c,
      transform: "rotate(-90 100 100)", class: "gauge-arc"
    }, svg);
    const t = el("text", { x: 100, y: 102, "text-anchor": "middle", class: "gauge-value" }, svg);
    t.textContent = score;
    const s = el("text", { x: 100, y: 128, "text-anchor": "middle", class: "gauge-sub" }, svg);
    s.textContent = "/ 100";
    requestAnimationFrame(() => requestAnimationFrame(() => arc.setAttribute("stroke-dashoffset", c * (1 - score / 100))));
  }

  /* ---------- Courbe d'évolution ---------- */
  function line(container, points, { yMax = 100, format = (p) => p.score } = {}) {
    readTheme();
    container.innerHTML = "";
    container.classList.add("chart-wrap");
    if (!points.length) { container.innerHTML = '<p class="empty-chart">Pas encore de données.</p>'; return; }
    const W = 640, H = 240, m = { t: 16, r: 18, b: 30, l: 36 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, class: "chart", role: "img", "aria-label": "Évolution du score global" }, container);
    const x = (i) => m.l + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
    const y = (v) => m.t + ih - (v / yMax) * ih;

    [0, 25, 50, 75, 100].forEach((v) => {
      el("line", { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: GRID }, svg);
      const lbl = el("text", { x: m.l - 8, y: y(v) + 4, "text-anchor": "end", class: "axis" }, svg);
      lbl.textContent = v;
    });

    const d = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.score)}`).join(" ");
    const area = `${d} L${x(points.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
    const gid = "g" + Math.random().toString(36).slice(2, 8);
    const defs = el("defs", {}, svg);
    const lg = el("linearGradient", { id: gid, x1: 0, x2: 0, y1: 0, y2: 1 }, defs);
    el("stop", { offset: "0%", "stop-color": ACCENT, "stop-opacity": 0.28 }, lg);
    el("stop", { offset: "100%", "stop-color": ACCENT, "stop-opacity": 0 }, lg);
    el("path", { d: area, fill: `url(#${gid})` }, svg);
    el("path", { d, fill: "none", stroke: ACCENT, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);

    if (points.length <= 24) points.forEach((p, i) => el("circle", { cx: x(i), cy: y(p.score), r: 4, fill: ACCENT, stroke: RING, "stroke-width": 2 }, svg));

    const step = Math.max(1, Math.ceil(points.length / 6));
    points.forEach((p, i) => {
      if (i % step === 0 || i === points.length - 1) {
        const t = el("text", { x: x(i), y: H - 8, "text-anchor": "middle", class: "axis" }, svg);
        t.textContent = new Date(p.date).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
      }
    });

    const cross = el("line", { y1: m.t, y2: m.t + ih, stroke: css("--border-strong"), "stroke-dasharray": "3 3", visibility: "hidden" }, svg);
    const dot = el("circle", { r: 5, fill: ACCENT, stroke: RING, "stroke-width": 2, visibility: "hidden" }, svg);
    const tip = tooltip(container);
    const hit = el("rect", { x: m.l, y: m.t, width: iw, height: ih, fill: "transparent" }, svg);
    hit.addEventListener("mousemove", (e) => {
      const box = svg.getBoundingClientRect();
      const px = ((e.clientX - box.left) / box.width) * W;
      let idx = points.length === 1 ? 0 : Math.round(((px - m.l) / iw) * (points.length - 1));
      idx = Math.max(0, Math.min(points.length - 1, idx));
      const p = points[idx];
      cross.setAttribute("x1", x(idx)); cross.setAttribute("x2", x(idx));
      dot.setAttribute("cx", x(idx)); dot.setAttribute("cy", y(p.score));
      cross.setAttribute("visibility", "visible"); dot.setAttribute("visibility", "visible");
      const cb = container.getBoundingClientRect();
      tip.show(`<strong>${format(p)}/100</strong><span>${IP.util.escape(p.label || "")}</span><span>${new Date(p.date).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}</span>`,
        (x(idx) / W) * box.width + (box.left - cb.left), (y(p.score) / H) * box.height + (box.top - cb.top));
    });
    hit.addEventListener("mouseleave", () => {
      cross.setAttribute("visibility", "hidden"); dot.setAttribute("visibility", "hidden"); tip.hide();
    });
  }

  /* ---------- Barres horizontales ---------- */
  function hbars(container, items, { max = 100, suffix = "" } = {}) {
    container.innerHTML = "";
    if (!items.length) { container.innerHTML = '<p class="empty-chart">Pas encore de données.</p>'; return; }
    const list = document.createElement("div");
    list.className = "hbars";
    items.forEach((it) => {
      const row = document.createElement("div");
      row.className = "hbar-row";
      row.title = `${it.label} : ${it.value}${suffix}${it.note ? " — " + it.note : ""}`;
      row.innerHTML = `
        <div class="hbar-label">${IP.util.escape(it.label)}</div>
        <div class="hbar-track"><div class="hbar-fill" style="width:0%"></div></div>
        <div class="hbar-value">${it.value}${suffix}</div>`;
      list.appendChild(row);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        row.querySelector(".hbar-fill").style.width = Math.max(2, (it.value / max) * 100) + "%";
      }));
    });
    container.appendChild(list);
  }

  /* ---------- Radar (5 critères) ---------- */
  function radar(container, values, labels) {
    readTheme();
    container.innerHTML = "";
    container.classList.add("chart-wrap");
    const W = 460, H = 300, cx = W / 2, cy = H / 2 + 4, R = 96, n = labels.length;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, class: "chart radar", role: "img", "aria-label": "Radar des compétences" }, container);
    const pt = (i, v) => {
      const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
      return [cx + Math.cos(a) * R * v, cy + Math.sin(a) * R * v];
    };
    [0.25, 0.5, 0.75, 1].forEach((lv) => {
      el("polygon", { points: labels.map((_, i) => pt(i, lv).join(",")).join(" "), fill: "none", stroke: GRID }, svg);
    });
    labels.forEach((lbl, i) => {
      const [x2, y2] = pt(i, 1);
      el("line", { x1: cx, y1: cy, x2, y2, stroke: GRID }, svg);
      const [lx, ly] = pt(i, 1.24);
      const t = el("text", { x: lx, y: ly + 4, "text-anchor": Math.abs(lx - cx) < 10 ? "middle" : lx > cx ? "start" : "end", class: "axis radar-label" }, svg);
      t.textContent = `${lbl} · ${values[i]}`;
    });
    const poly = el("polygon", {
      points: values.map((v, i) => pt(i, v / 100).join(",")).join(" "),
      fill: FILL, stroke: ACCENT, "stroke-width": 2, "stroke-linejoin": "round"
    }, svg);
    poly.style.transformOrigin = `${cx}px ${cy}px`;
    poly.classList.add("radar-poly");
    values.forEach((v, i) => {
      const [x, y] = pt(i, v / 100);
      const c = el("circle", { cx: x, cy: y, r: 4, fill: ACCENT, stroke: RING, "stroke-width": 2 }, svg);
      const title = el("title", {}, c);
      title.textContent = `${labels[i]} : ${v}/100`;
    });
  }

  /* ---------- Mini barres (score par question) ---------- */
  function columns(container, items) {
    readTheme();
    container.innerHTML = "";
    container.classList.add("chart-wrap");
    if (!items.length) return;
    const W = 640, H = 200, m = { t: 14, r: 10, b: 28, l: 30 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, class: "chart", role: "img", "aria-label": "Score par question" }, container);
    const y = (v) => m.t + ih - (v / 10) * ih;
    [0, 5, 10].forEach((v) => {
      el("line", { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: GRID }, svg);
      const t = el("text", { x: m.l - 8, y: y(v) + 4, "text-anchor": "end", class: "axis" }, svg);
      t.textContent = v;
    });
    const slot = iw / items.length;
    const bw = Math.min(46, slot - 10);
    const tip = tooltip(container);
    items.forEach((it, i) => {
      const x = m.l + slot * i + (slot - bw) / 2;
      const h = Math.max(2, (it.value / 10) * ih);
      const bar = el("rect", { x, y: m.t + ih - h, width: bw, height: h, rx: 4, fill: scoreColor(it.value * 10), class: "col-bar" }, svg);
      const lbl = el("text", { x: x + bw / 2, y: H - 9, "text-anchor": "middle", class: "axis" }, svg);
      lbl.textContent = it.short;
      const hit = el("rect", { x: m.l + slot * i, y: m.t, width: slot, height: ih, fill: "transparent" }, svg);
      hit.addEventListener("mousemove", () => {
        const box = svg.getBoundingClientRect(), cb = container.getBoundingClientRect();
        tip.show(`<strong>${it.value}/10</strong><span>${IP.util.escape(it.label)}</span>`,
          ((x + bw / 2) / W) * box.width + (box.left - cb.left), ((m.t + ih - h) / H) * box.height + (box.top - cb.top));
        bar.setAttribute("opacity", "0.85");
      });
      hit.addEventListener("mouseleave", () => { tip.hide(); bar.setAttribute("opacity", "1"); });
    });
  }

  return { gauge, line, hbars, radar, columns, scoreColor, scoreClass };
})();
