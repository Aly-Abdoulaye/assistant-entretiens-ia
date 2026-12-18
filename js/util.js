/* ============================================================
   InterviewPro — Utilitaires
   ============================================================ */
window.IP = window.IP || {};

IP.util = {
  escape(str) {
    return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  },
  $(sel, root = document) { return root.querySelector(sel); },
  $$(sel, root = document) { return [...root.querySelectorAll(sel)]; },
  uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); },
  fmtDuration(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h) return `${h} h ${String(m).padStart(2, "0")}`;
    if (m) return `${m} min ${String(s).padStart(2, "0")}`;
    return `${s} s`;
  },
  clock(sec) {
    return `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
  },
  fmtDate(ts) {
    return new Date(ts).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });
  },
  download(filename, content, type = "application/json") {
    const blob = content instanceof Blob ? content : new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  },
  toast(message, type = "info") {
    const box = document.getElementById("toasts");
    const t = document.createElement("div");
    t.className = `toast toast-${type}`;
    t.textContent = message;
    box.appendChild(t);
    setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 300); }, 4200);
  },
  confirm(title, text, yesLabel = "Confirmer") {
    const dlg = document.getElementById("confirm");
    document.getElementById("confirm-title").textContent = title;
    document.getElementById("confirm-text").textContent = text;
    document.getElementById("confirm-yes").textContent = yesLabel;
    return new Promise((resolve) => {
      dlg.addEventListener("close", () => resolve(dlg.returnValue === "yes"), { once: true });
      dlg.showModal();
    });
  }
};
