const $ = (id) => document.getElementById(id);
let onlyErrors = false;
let query = "";
let entries = [];

function render() {
  const box = $("log");
  box.textContent = "";
  const q = query.trim().toLowerCase();
  const list = entries.filter((e) => {
    if (onlyErrors && e.level === "info") return false;
    if (!q) return true;
    return (e.event + " " + (e.data != null ? JSON.stringify(e.data) : "")).toLowerCase().includes(q);
  }).slice(-2000);
  for (const e of list) {
    const div = document.createElement("div");
    div.className = e.level === "error" ? "e" : e.level === "warn" ? "w" : "";
    div.textContent = `${e.ts.replace("T", " ").slice(0, 19)} [${e.level}] ${e.event}${e.data != null ? " " + JSON.stringify(e.data) : ""}`;
    box.append(div);
  }
  box.scrollTop = box.scrollHeight;
  const errs = entries.filter((e) => e.level === "error").length;
  const warns = entries.filter((e) => e.level === "warn").length;
  const sessions = new Set(entries.map((e) => e.session)).size;
  $("summary").textContent = `${entries.length} entradas · ${errs} erros · ${warns} avisos · ${sessions} sessões`;
}

function load() {
  chrome.storage.local.get({ log: [] }, (res) => { entries = res.log || []; render(); });
}

$("dl").addEventListener("click", () => {
  const content = JSON.stringify({ exportado: new Date().toISOString(), version: chrome.runtime.getManifest().version, ua: navigator.userAgent, entradas: entries }, null, 1);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type: "application/json" }));
  a.download = "registro-figurinhas-com-som-" + new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19) + ".json";
  a.click();
});
$("copy").addEventListener("click", async () => {
  await navigator.clipboard.writeText(JSON.stringify(entries, null, 1));
  $("copy").textContent = "Copiado!";
  setTimeout(() => ($("copy").textContent = "Copiar"), 1500);
});
$("errors").addEventListener("click", () => {
  onlyErrors = !onlyErrors;
  $("errors").classList.toggle("on", onlyErrors);
  $("errors").textContent = onlyErrors ? "Ver tudo" : "Só erros";
  render();
});
$("filter").addEventListener("input", (e) => {
  query = e.target.value;
  render();
});
$("clear").addEventListener("click", () => {
  if (!confirm("Apagar todo o registro?")) return;
  chrome.storage.local.set({ log: [] }, load);
});
chrome.storage.onChanged.addListener((changes) => { if (changes.log) { entries = changes.log.newValue || []; render(); } });
load();
