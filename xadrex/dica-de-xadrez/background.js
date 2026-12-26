let creating = null;
async function ensureOffscreen() {
  const ctxs = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] });
  if (ctxs.length) return;
  if (!creating) creating = chrome.offscreen.createDocument({ url: "offscreen.html", reasons: ["WORKERS"], justification: "Rodar o Stockfish em um Worker" }).finally(() => (creating = null));
  await creating;
}

async function sendCmd(tabId, cmd) {
  try { return await chrome.tabs.sendMessage(tabId, { type: "cmd", cmd }); }
  catch {
    await chrome.scripting.executeScript({ target: { tabId }, files: ["snap.js", "content.js"] });
    return await chrome.tabs.sendMessage(tabId, { type: "cmd", cmd });
  }
}
async function activeTab() { return (await chrome.tabs.query({ active: true, currentWindow: true }))[0]; }

chrome.commands.onCommand.addListener(async (cmd) => {
  const t = await activeTab();
  if (t) sendCmd(t.id, cmd).catch(() => {});
});

chrome.runtime.onMessage.addListener((m, sender, send) => {
  if (m.target === "offscreen") return;
  (async () => {
    try {
      if (m.type === "shot") {
        const url = await chrome.tabs.captureVisibleTab(sender.tab.windowId, { format: "png" });
        send({ ok: true, url });
      } else if (m.type === "read") {
        await ensureOffscreen();
        send(await chrome.runtime.sendMessage({ target: "offscreen", type: "read", gray: m.gray, marks: m.marks, prev: m.prev, force: m.force }));
      } else if (m.type === "engine") {
        await ensureOffscreen();
        send(await chrome.runtime.sendMessage({ target: "offscreen", type: "analyse", rows: m.rows, turn: m.turn, movetime: m.movetime }));
      } else if (m.type === "cmd") {
        const t = await activeTab();
        if (!t) throw new Error("Nenhuma aba ativa.");
        send({ ok: true, ...(await sendCmd(t.id, m.cmd)) });
      }
    } catch (e) { send({ ok: false, error: e.message || String(e) }); }
  })();
  return true;
});
