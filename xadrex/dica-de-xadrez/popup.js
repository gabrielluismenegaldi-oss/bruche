const $ = (s) => document.querySelector(s);
const cmd = (c) => chrome.runtime.sendMessage({ type: "cmd", cmd: c });
async function refresh() {
  const r = await cmd("status");
  const s = $("#status");
  if (!r || !r.ok) { s.textContent = "Não dá para usar nesta página (abra uma página comum)."; s.className = "st warn"; return; }
  if (r.blocked) { s.textContent = "Bloqueado: esta é uma página de partidas online."; s.className = "st warn"; return; }
  s.textContent = r.on ? "Ligada nesta aba." : "Desligada nesta aba."; s.className = "st";
  $("#bToggle").textContent = r.on ? "Desligar nesta aba" : "Ligar nesta aba";
}
$("#bToggle").onclick = async () => { await cmd("toggle"); window.close(); };
$("#bArea").onclick = async () => { await cmd("area"); window.close(); };
$("#bNow").onclick = async () => { await cmd("now"); window.close(); };
$("#bSave").onclick = async () => {
  await chrome.storage.local.set({ time: +$("#time").value, auto: $("#auto").checked });
  $("#bSave").textContent = "Salvo ✓"; setTimeout(() => ($("#bSave").textContent = "Salvar"), 1200);
};
(async () => {
  const c = await chrome.storage.local.get(["time", "auto"]);
  chrome.storage.local.remove(["apiKey", "model"]); if (c.time) $("#time").value = c.time; $("#auto").checked = c.auto !== false;
  refresh();
})();
