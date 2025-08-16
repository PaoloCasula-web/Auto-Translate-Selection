const DEFAULTS = {
  endpoint: "https://libretranslate.com/translate",
  apiKey: "",
  source: "auto",
  targetList: ["en", "it", "es", "de", "fr"]
};

async function load() {
  const conf = await chrome.storage.sync.get(DEFAULTS);
  document.getElementById("endpoint").value = conf.endpoint;
  document.getElementById("apiKey").value = conf.apiKey || "";
  document.getElementById("source").value = conf.source || "auto";
  document.getElementById("targets").value = (conf.targetList || DEFAULTS.targetList).join(",");
}

async function save() {
  const endpoint = document.getElementById("endpoint").value.trim();
  const apiKey = document.getElementById("apiKey").value.trim();
  const source = document.getElementById("source").value.trim() || "auto";
  const targets = document.getElementById("targets").value.trim()
    .split(",").map(s => s.trim()).filter(Boolean);

  await chrome.storage.sync.set({
    endpoint: endpoint || DEFAULTS.endpoint,
    apiKey,
    source,
    targetList: targets.length ? targets : DEFAULTS.targetList
  });
  alert("Saved!");
}

document.getElementById("save").addEventListener("click", save);
load();
