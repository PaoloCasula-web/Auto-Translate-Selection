// Background (service worker) – translation proxy + defaults

const DEFAULTS = {
  endpoint: "https://libretranslate.com/translate", // change if you host your own
  apiKey: "",                                       // optional for paid/self-hosted
  source: "auto",
  targetList: ["en", "it", "es", "de", "fr"]
};

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.sync.get(Object.keys(DEFAULTS));
  await chrome.storage.sync.set({ ...DEFAULTS, ...existing });
});

// Handle translation requests from content script
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    if (msg?.type === "ATS_TRANSLATE") {
      try {
        const conf = await chrome.storage.sync.get(DEFAULTS);
        const translated = await translateViaLibre({
          endpoint: conf.endpoint,
          apiKey: conf.apiKey,
          q: msg.text,
          source: msg.source || conf.source || "auto",
          target: msg.target
        });
        sendResponse({ ok: true, translated });
      } catch (err) {
        sendResponse({ ok: false, error: err.message || String(err) });
      }
    } else if (msg?.type === "ATS_GET_CONFIG") {
      const conf = await chrome.storage.sync.get(DEFAULTS);
      sendResponse({ ok: true, config: conf });
    }
  })();
  return true; // async
});

// --- Swap this function to use another API if you prefer --- //
async function translateViaLibre({ endpoint, apiKey, q, source, target }) {
  const body = {
    q,
    source,
    target,
    format: "text"
  };
  if (apiKey) body.api_key = apiKey;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status}: ${txt || "Translate failed"}`);
  }
  const data = await res.json();
  // LibreTranslate returns { translatedText: "..." }
  if (data?.translatedText) return data.translatedText;
  // Some forks use array shape; be tolerant:
  if (Array.isArray(data) && data[0]?.translatedText) return data[0].translatedText;
  throw new Error("Unexpected response from translation API");
}
