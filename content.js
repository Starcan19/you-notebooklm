(() => {
  const EXTENSION_NS = "ylc";

  let cache = { links: [], scannedAt: 0 };

  function isYouTubeHost(hostname) {
    const h = hostname.toLowerCase();
    return h === "youtube.com" || h.endsWith(".youtube.com") || h === "youtu.be";
  }

  function extractVideoId(u) {
    if (!isYouTubeHost(u.hostname)) return null;
    const host = u.hostname.toLowerCase();
    const path = u.pathname || "/";
    if (host === "youtu.be") {
      const id = path.replace(/^\/+/, "").split("/")[0];
      return id && id.length >= 6 ? id : null;
    }
    if (path.startsWith("/watch")) {
      const v = u.searchParams.get("v");
      return v && v.length >= 6 ? v : null;
    }
    const shorts = path.match(/^\/shorts\/([^/?#]+)/);
    if (shorts?.[1]) return shorts[1];
    const embed = path.match(/^\/embed\/([^/?#]+)/);
    if (embed?.[1]) return embed[1];
    const live = path.match(/^\/live\/([^/?#]+)/);
    if (live?.[1]) return live[1];
    return null;
  }

  function canonicalize(u) {
    const out = new URL("https://www.youtube.com/watch");
    out.searchParams.set("v", extractVideoId(u));
    return out.toString();
  }

  function normalizeYouTubeUrl(href) {
    if (!href) return null;
    if (href.startsWith("javascript:")) return null;
    if (href.startsWith("#")) return null;
    let u;
    try {
      u = new URL(href, window.location.href);
    } catch {
      return null;
    }
    if (!isYouTubeHost(u.hostname)) return null;
    const id = extractVideoId(u);
    if (!id) return null;
    return canonicalize(u);
  }

  function getChannelFromPath(path) {
    const m = path.match(/^\/(@[^/]+|c\/[^/]+|channel\/[^/]+)/);
    return m ? "/" + m[1] : null;
  }

  function getTargetChannel() {
    const fromPath = getChannelFromPath(window.location.pathname);
    if (fromPath) return fromPath;
    
    if (window.location.pathname.startsWith("/watch") || window.location.pathname.startsWith("/shorts/") || window.location.pathname.startsWith("/live/")) {
      const ownerLink = document.querySelector('ytd-video-owner-renderer a[href^="/@"], ytd-video-owner-renderer a[href^="/channel/"], ytd-video-owner-renderer a[href^="/c/"], #owner a[href^="/@"], ytd-reel-channel-bar-renderer a[href^="/@"], ytd-reel-channel-bar-renderer a[href^="/channel/"]');
      if (ownerLink) return getChannelFromPath(ownerLink.getAttribute("href") || "");
    }
    return null;
  }

  function getVideoChannel(a) {
    const renderer = a.closest('ytd-rich-item-renderer, ytd-compact-video-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-playlist-video-renderer, ytd-reel-item-renderer');
    if (!renderer) return null;
    const cLink = renderer.querySelector('ytd-channel-name a[href]');
    if (cLink) return getChannelFromPath(cLink.getAttribute("href") || "");
    
    const pageChan = getChannelFromPath(window.location.pathname);
    if (pageChan) return pageChan;
    
    return null;
  }

  function scanPage() {
    const out = new Map();
    const targetChannel = getTargetChannel();
    
    if (targetChannel && (window.location.pathname.startsWith("/watch") || window.location.pathname.startsWith("/shorts/") || window.location.pathname.startsWith("/live/"))) {
      const normalizedCurrent = normalizeYouTubeUrl(window.location.href);
      if (normalizedCurrent) {
        out.set(normalizedCurrent, { url: normalizedCurrent, source: "current" });
      }
    }

    const anchors = document.querySelectorAll("a[href]");
    for (const a of anchors) {
      const href = a.getAttribute("href") || "";
      const normalized = normalizeYouTubeUrl(href);
      if (!normalized) continue;
      
      if (targetChannel) {
        const isMainPlayer = a.closest('#player-container, #player-container-inner, #player');
        if (!isMainPlayer) {
          const videoChan = getVideoChannel(a);
          if (!videoChan || videoChan !== targetChannel) {
            continue;
          }
        }
      }

      if (!out.has(normalized)) {
        out.set(normalized, { url: normalized, source: "a[href]" });
      }
    }
    const links = [...out.values()].sort((a, b) => a.url.localeCompare(b.url));
    cache = { links, scannedAt: Date.now() };
    return cache;
  }

  let debounceTimer = 0;
  function scheduleRescan() {
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      try { scanPage(); } catch { /* ignore */ }
    }, 500);
  }

  try {
    new MutationObserver(() => scheduleRescan())
      .observe(document.documentElement, { subtree: true, childList: true, attributes: true });
  } catch { /* ignore */ }

  try { scanPage(); } catch { /* ignore */ }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg !== "object") return;
    if (msg.ns !== EXTENSION_NS) return;
    if (msg.type === "GET_CACHE") {
      sendResponse({ ok: true, ...cache });
      return true;
    }
    if (msg.type === "SCAN_NOW") {
      const res = scanPage();
      sendResponse({ ok: true, ...res });
      return true;
    }
    if (msg.type === "CLEAR_CACHE") {
      cache = { links: [], scannedAt: Date.now() };
      sendResponse({ ok: true, ...cache });
      return true;
    }
  });
})();
