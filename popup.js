const NS = "ylc";
const $ = (id) => document.getElementById(id);
const statusEl = $("status");
const countEl = $("count");
const scannedAtEl = $("scannedAt");
const outputEl = $("output");
const maxSourcesEl = $("maxSources");
const scanBtn = $("scanBtn");
const copyBtn = $("copyBtn");
const clearBtn = $("clearBtn");
const notebooklmBtn = $("notebooklmBtn");
const LS_MAX_SOURCES_KEY = "ylc.maxSources";

function setStatus(text) { statusEl.textContent = text; }
function fmtTime(ts) {
  if (!ts) return "-";
  try { return new Date(ts).toLocaleTimeString(); } catch { return "-"; }
}

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs?.[0] || null;
}

async function sendToContent(tabId, message) {
  return await chrome.tabs.sendMessage(tabId, message);
}

function isYouTubeUrl(url) {
  const u = String(url || "");
  return u.startsWith("https://www.youtube.com/") || u.startsWith("https://youtube.com/") ||
         u.startsWith("https://m.youtube.com/") || u.startsWith("https://youtu.be/");
}

async function ensureYouTubeContentScript(tabId) {
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
    return true;
  } catch { return false; }
}

async function ensureNotebookLmContentScript(tabId) {
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ["notebooklm-content.js"] });
    return true;
  } catch { return false; }
}

function renderResult(res) {
  const links = res?.links || [];
  countEl.textContent = String(links.length);
  scannedAtEl.textContent = fmtTime(res?.scannedAt);
  outputEl.value = links.map((l) => l.url).join("\n");
  copyBtn.disabled = links.length === 0;
  notebooklmBtn.disabled = links.length === 0;
}

async function findOrOpenNotebookLmTab() {
  const tabs = await chrome.tabs.query({ url: ["https://notebooklm.google.com/*"] });
  if (tabs?.length) return tabs[0];
  return await chrome.tabs.create({ url: "https://notebooklm.google.com/", active: true });
}

async function activateTab(tab) {
  if (!tab?.id) return;
  try { await chrome.tabs.update(tab.id, { active: true }); } catch { /* ignore */ }
  try { if (typeof tab.windowId === "number") { await chrome.windows.update(tab.windowId, { focused: true }); } } catch { /* ignore */ }
}

async function scanNow() {
  setStatus("Taranıyor…");
  copyBtn.disabled = true;
  const tab = await getActiveTab();
  if (!tab?.id) {
    setStatus("Aktif sekme bulunamadı.");
    renderResult({ links: [], scannedAt: 0 });
    return;
  }
  if (!isYouTubeUrl(tab.url)) {
    setStatus("YouTube sayfası açın (www.youtube.com).");
    renderResult({ links: [], scannedAt: 0 });
    return;
  }
  try {
    const res = await sendToContent(tab.id, { ns: NS, type: "SCAN_NOW" });
    if (!res?.ok) throw new Error("bad_response");
    renderResult(res);
    setStatus(`Bitti: ${res.links.length} link`);
  } catch {
    setStatus("Hazırlanıyor…");
    const injected = await ensureYouTubeContentScript(tab.id);
    if (!injected) {
      setStatus("İzin/enjeksiyon hatası. Sayfayı yenileyip tekrar deneyin.");
      renderResult({ links: [], scannedAt: 0 });
      return;
    }
    try {
      const res2 = await sendToContent(tab.id, { ns: NS, type: "SCAN_NOW" });
      if (!res2?.ok) throw new Error("bad_response_2");
      renderResult(res2);
      setStatus(`Bitti: ${res2.links.length} link`);
    } catch {
      setStatus("Link yakalanamadı. YouTube sekmesini yenileyip tekrar tara.");
      renderResult({ links: [], scannedAt: 0 });
    }
  }
}

async function loadCache() {
  const tab = await getActiveTab();
  if (!tab?.id) return;
  try {
    const res = await sendToContent(tab.id, { ns: NS, type: "GET_CACHE" });
    if (res?.ok) renderResult(res);
  } catch { /* ignore */ }
}

async function clearNow() {
  setStatus("Temizleniyor…");
  renderResult({ links: [], scannedAt: Date.now() });
  const tab = await getActiveTab();
  if (tab?.id) {
    try { await sendToContent(tab.id, { ns: NS, type: "CLEAR_CACHE" }); } catch { /* ignore */ }
  }
  setStatus("Sayfa Temizlendi.");
}

function getMaxSources() {
  const raw = String(maxSourcesEl?.value || "").trim();
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n <= 0) return Infinity;
  return n;
}

function applyLimit(text, maxSources) {
  const lines = String(text || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const limited = lines.slice(0, maxSources);
  return { text: limited.join("\n"), total: lines.length, limited: limited.length };
}

async function copyAll() {
  const maxSources = getMaxSources();
  const { text, total, limited } = applyLimit(outputEl.value || "", maxSources);
  if (!text.trim()) return;
  try {
    await navigator.clipboard.writeText(text);
    setStatus(total > limited ? `Kopyalandı: ${limited} / ${total} link` : `Kopyalandı: ${limited} link`);
  } catch {
    try {
      // Fallback
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setStatus(total > limited ? `Kopyalandı: ${limited} / ${total} link` : `Kopyalandı: ${limited} link`);
    } catch {
      setStatus("Kopyalama başarısız (izin/clipboard).");
    }
  }
}

async function sendToNotebookLm() {
  const maxSources = getMaxSources();
  const { text, total, limited } = applyLimit(outputEl.value || "", maxSources);
  if (!text.trim()) return;
  try { await navigator.clipboard.writeText(text); } catch { /* ignore */ }
  setStatus("NotebookLM açılıyor…");
  const tab = await findOrOpenNotebookLmTab();
  await activateTab(tab);
  if (!tab?.id) { setStatus("NotebookLM sekmesi açılamadı."); return; }
  const limitedStr = total > limited ? `NotebookLM'e gönderildi: ${limited} / ${total} link` : `NotebookLM'e gönderildi: ${limited} link`;
  try {
    await chrome.tabs.sendMessage(tab.id, { ns: NS, type: "NOTEBOOKLM_IMPORT", text });
    setStatus(limitedStr);
  } catch {
    const injected = await ensureNotebookLmContentScript(tab.id);
    if (injected) {
      try {
        await chrome.tabs.sendMessage(tab.id, { ns: NS, type: "NOTEBOOKLM_IMPORT", text });
        setStatus(limitedStr);
        return;
      } catch { /* ignore */ }
    }
    setStatus("NotebookLM'de Ctrl+V ile yapıştırın.");
  }
}

scanBtn.addEventListener("click", () => scanNow());
copyBtn.addEventListener("click", () => copyAll());
if (clearBtn) clearBtn.addEventListener("click", () => clearNow());
notebooklmBtn.addEventListener("click", () => sendToNotebookLm());

document.addEventListener("DOMContentLoaded", async () => {
  setStatus("Hazır");
  try {
    const saved = localStorage.getItem(LS_MAX_SOURCES_KEY);
    if (saved && maxSourcesEl) maxSourcesEl.value = saved;
  } catch { /* ignore */ }
  if (maxSourcesEl) {
    maxSourcesEl.addEventListener("input", () => {
      try { localStorage.setItem(LS_MAX_SOURCES_KEY, String(maxSourcesEl.value || "")); } catch { /* ignore */ }
    });
  }
  await loadCache();
});
