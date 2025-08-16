// Injects a translate bubble when user selects text

let bubble;
let lastSelectionText = "";

const qs = (s, el = document) => el.querySelector(s);

function createBubble() {
  bubble = document.createElement("div");
  bubble.id = "ats-bubble";
  bubble.style.display = "none";
  bubble.innerHTML = `
    <button id="ats-close" title="Close">×</button>
    <div id="ats-row">
      <select id="ats-select" title="Target language"></select>
      <button id="ats-btn">Translate</button>
    </div>
    <div id="ats-output"></div>
  `;
  document.documentElement.appendChild(bubble);

  qs("#ats-close", bubble).addEventListener("click", () => hideBubble());
  qs("#ats-btn", bubble).addEventListener("click", () => doTranslate());
}

async function loadConfigAndPopulateSelect() {
  const res = await chrome.runtime.sendMessage({ type: "ATS_GET_CONFIG" });
  if (!res?.ok) return;

  const { targetList = ["en", "it", "es", "de", "fr"] } = res.config || {};
  const sel = qs("#ats-select", bubble);
  sel.innerHTML = "";
  targetList.forEach(code => {
    const opt = document.createElement("option");
    opt.value = code;
    opt.textContent = code.toUpperCase();
    sel.appendChild(opt);
  });

  // Remember last target per site
  const key = `ats.target.${location.hostname}`;
  const stored = await chrome.storage.sync.get(key);
  if (stored[key] && targetList.includes(stored[key])) {
    sel.value = stored[key];
  }
  sel.addEventListener("change", async () => {
    await chrome.storage.sync.set({ [key]: sel.value });
    // Optional: re-translate on language change if we already have text
    if (lastSelectionText) doTranslate();
  });
}

function showBubbleNearSelection() {
  if (!bubble) createBubble();

  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return;

  const range = sel.getRangeAt(0).cloneRange();
  const rects = range.getBoundingClientRect();
  if (!rects) return;

  const top = rects.bottom + window.scrollY + 8;
  const left = rects.left + window.scrollX;

  bubble.style.top = `${top}px`;
  bubble.style.left = `${left}px`;
  bubble.style.display = "block";

  loadConfigAndPopulateSelect();
  qs("#ats-output", bubble).textContent = "…";
}

function hideBubble() {
  if (bubble) bubble.style.display = "none";
}

async function doTranslate() {
  const sel = window.getSelection();
  const text = sel ? sel.toString().trim() : "";
  if (!text) return;

  lastSelectionText = text;
  const target = qs("#ats-select", bubble)?.value || "en";
  qs("#ats-output", bubble).textContent = "Translating…";

  try {
    const res = await chrome.runtime.sendMessage({
      type: "ATS_TRANSLATE",
      text,
      target
    });
    if (res?.ok) {
      qs("#ats-output", bubble).textContent = res.translated;
    } else {
      qs("#ats-output", bubble).textContent = `Error: ${res?.error || "Failed"}`;
    }
  } catch (e) {
    qs("#ats-output", bubble).textContent = `Error: ${e.message}`;
  }
}

// Show bubble when user finishes a selection (mouse up)
document.addEventListener("mouseup", () => {
  const text = (window.getSelection()?.toString() || "").trim();
  if (text) {
    showBubbleNearSelection();
    // Auto-translate on show (optional). Comment out to require click:
    doTranslate();
  } else {
    hideBubble();
  }
});

// Hide bubble when clicking elsewhere
document.addEventListener("mousedown", (e) => {
  if (!bubble) return;
  if (!bubble.contains(e.target)) {
    // keep if starting a new selection on text
    const selection = window.getSelection();
    if (!selection || selection.toString().trim() === "") hideBubble();
  }
});

// Reposition on scroll/resize if visible and selection exists
window.addEventListener("scroll", () => {
  if (bubble && bubble.style.display === "block") showBubbleNearSelection();
});
window.addEventListener("resize", () => {
  if (bubble && bubble.style.display === "block") showBubbleNearSelection();
});
