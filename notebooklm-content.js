(() => {
  const EXTENSION_NS = "ylc";

  function isVisible(el) {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    if (style.visibility === "hidden" || style.display === "none") return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function norm(s) { return (s || "").trim().toLowerCase(); }

  function clickBestAddSourceButton() {
    const candidates = [...document.querySelectorAll('button, [role="button"], a[role="button"]')].filter(isVisible);
    const re = /(add\s+source|add\s+sources|add\s+source\s*\+|kaynak\s+ekle|kaynak\s+ekleme|source)/i;
    for (const el of candidates) {
      const label = el.getAttribute("aria-label") || el.getAttribute("title") || el.getAttribute("data-tooltip") || el.textContent || "";
      if (re.test(label)) {
        try { el.click(); return true; } catch { /* ignore */ }
      }
    }
    return false;
  }

  function dispatchInputEvents(el) {
    try {
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    } catch { /* ignore */ }
  }

  function fillEditable(target, text) {
    if (!target || !isVisible(target)) return false;
    const tag = (target.tagName || "").toLowerCase();
    const isInput = tag === "input" || tag === "textarea";
    const isContentEditable = !isInput && (target.isContentEditable || target.getAttribute("contenteditable") === "true");
    try { target.focus(); } catch { /* ignore */ }
    if (isInput) { target.value = text; dispatchInputEvents(target); return true; }
    if (isContentEditable) { target.textContent = text; dispatchInputEvents(target); return true; }
    return false;
  }

  function findBestPasteTarget() {
    const all = [...document.querySelectorAll("textarea, input[type='text'], input:not([type])")].filter(isVisible);
    const scored = all.map((el) => {
      const placeholder = norm(el.getAttribute("placeholder") || "");
      const aria = norm(el.getAttribute("aria-label") || "");
      const name = norm(el.getAttribute("name") || "");
      const id = norm(el.getAttribute("id") || "");
      const hay = `${placeholder} ${aria} ${name} ${id}`;
      let score = 0;
      if (/(url|link|source|kaynak|bağlantı)/i.test(hay)) score += 5;
      if (/(paste|yapıştır)/i.test(hay)) score += 3;
      if (el.tagName.toLowerCase() === "textarea") score += 1;
      return { el, score };
    }).sort((a, b) => b.score - a.score);
    if (scored[0]) return scored[0].el;
    const ce = [...document.querySelectorAll("[contenteditable='true']")].filter(isVisible);
    return ce[0] || null;
  }

  function toast(message) {
    try {
      const id = "__ylc_toast";
      const existing = document.getElementById(id);
      if (existing) existing.remove();
      const el = document.createElement("div");
      el.id = id;
      el.textContent = message;
      el.style.position = "fixed";
      el.style.right = "14px";
      el.style.bottom = "14px";
      el.style.zIndex = "2147483647";
      el.style.padding = "10px 12px";
      el.style.borderRadius = "12px";
      el.style.background = "rgba(15, 22, 41, 0.92)";
      el.style.color = "#e6e9f2";
      el.style.border = "1px solid rgba(255,255,255,0.12)";
      el.style.font = "13px/1.4 system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif";
      el.style.maxWidth = "320px";
      el.style.boxShadow = "0 10px 25px rgba(0,0,0,0.35)";
      document.documentElement.appendChild(el);
      window.setTimeout(() => el.remove(), 4500);
    } catch { /* ignore */ }
  }

  async function importLinks(text) {
    clickBestAddSourceButton();
    await new Promise((r) => setTimeout(r, 600));
    const target = findBestPasteTarget();
    const ok = fillEditable(target, text);
    if (ok) { toast("Linkler NotebookLM alanına yerleştirildi. Gerekirse 'Add/Import' ile onaylayın."); }
    else { toast("Alan bulunamadı. Linkler panoda olmalı; Ctrl+V ile yapıştırın."); }
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg !== "object") return;
    if (msg.ns !== EXTENSION_NS) return;
    if (msg.type === "NOTEBOOKLM_IMPORT") {
      const text = String(msg.text || "").trim();
      if (!text) { sendResponse({ ok: false, error: "empty" }); return true; }
      importLinks(text).then(() => sendResponse({ ok: true })).catch(() => sendResponse({ ok: false, error: "failed" }));
      return true;
    }
  });
})();
