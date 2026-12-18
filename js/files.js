/* ============================================================
   InterviewPro — Import de fichiers (CV, offre d'emploi)
   PDF (pdf.js), Word .docx (mammoth), texte (.txt, .md, .rtf),
   images ou PDF scannés : lecture du texte par l'IA (Gemini).
   ============================================================ */
window.IP = window.IP || {};

IP.files = (() => {
  const MAX_SIZE = 10 * 1024 * 1024;
  const ACCEPT = ".pdf,.docx,.txt,.md,.rtf,.odt,.png,.jpg,.jpeg,.webp";
  let pdfjs = null;

  async function loadPdfJs() {
    if (pdfjs) return pdfjs;
    const base = new URL("js/vendor/", location.href).href;
    pdfjs = await import(base + "pdf.min.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = base + "pdf.worker.min.mjs";
    return pdfjs;
  }

  async function readPdf(file) {
    let lib;
    try { lib = await loadPdfJs(); }
    catch (e) { throw new Error("Lecture PDF impossible en ouvrant le fichier index.html directement : utilisez la version en ligne."); }
    const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const pages = [];
    for (let i = 1; i <= Math.min(doc.numPages, 15); i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      let line = "", out = [], lastY = null;
      for (const it of content.items) {
        const y = it.transform ? Math.round(it.transform[5]) : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 2) { out.push(line); line = ""; }
        line += it.str + (it.hasEOL ? "\n" : "");
        lastY = y;
      }
      out.push(line);
      pages.push(out.join("\n"));
    }
    return pages.join("\n\n");
  }

  async function readDocx(file) {
    if (!window.mammoth) throw new Error("Lecteur Word indisponible");
    const res = await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return res.value;
  }

  function toBase64(file) {
    if (file.size > 3 * 1024 * 1024) return Promise.reject(new Error("Pour une lecture par l'IA, le fichier doit faire moins de 3 Mo"));
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(",")[1]);
      r.onerror = () => reject(r.error);
      r.readAsDataURL(file);
    });
  }

  function clean(text) {
    return String(text || "").replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/[ \t]{2,}/g, " ").trim();
  }

  /** Extrait le texte d'un fichier. onStatus(msg) informe de l'avancement. */
  async function extract(file, onStatus = () => {}) {
    if (file.size > MAX_SIZE) throw new Error("Fichier trop volumineux (10 Mo maximum)");
    const name = file.name.toLowerCase();
    const ext = name.split(".").pop();
    let text = "";
    if (ext === "pdf" || file.type === "application/pdf") {
      onStatus("Lecture du PDF…");
      text = clean(await readPdf(file));
      if (text.length < 40) {
        // PDF scanné (image) : on demande à l'IA de lire le document.
        onStatus("PDF scanné : lecture par l'IA…");
        text = clean(await IP.ai.readDocument(await toBase64(file), "application/pdf"));
      }
    } else if (ext === "docx") {
      onStatus("Lecture du document Word…");
      text = clean(await readDocx(file));
    } else if (/^(png|jpe?g|webp)$/.test(ext) || file.type.startsWith("image/")) {
      onStatus("Lecture de l'image par l'IA…");
      text = clean(await IP.ai.readDocument(await toBase64(file), file.type || "image/" + (ext === "jpg" ? "jpeg" : ext)));
    } else if (ext === "rtf") {
      text = clean((await file.text()).replace(/\\par[d]?/g, "\n").replace(/\{\\[^}]*\}|\\[a-z]+-?\d* ?|[{}]/gi, ""));
    } else if (ext === "doc") {
      throw new Error("Ancien format .doc non pris en charge : enregistrez le fichier en .docx ou en PDF");
    } else {
      text = clean(await file.text());
    }
    if (!text) throw new Error("Aucun texte trouvé dans ce fichier");
    return text.slice(0, 12000);
  }

  return { extract, ACCEPT };
})();
