import { Engine, analyseFen, rowsToFen, validate, rotateRows, guessOrientation, turnFromChange, turnFromHighlight } from "./lib/core.js";
import { loadModel, readBoard } from "./lib/ml.js";

let model = null;
async function read({ gray, marks, prev, force }) {
  if (!model) model = loadModel(await (await fetch("lib/weights.bin")).arrayBuffer());
  const { rows: shown, doubt } = readBoard(model, Uint8Array.from(atob(gray), (ch) => ch.charCodeAt(0)));
  const all = shown.join(""), count = (p) => all.split(p).length - 1;
  if (count("K") !== 1 || count("k") !== 1) return { ok: false, error: "Não reconheci um tabuleiro completo aí. Use ⌖ Área e contorne só as 64 casas." };
  const orient = force || guessOrientation(shown);
  const rows = orient === "black" ? rotateRows(shown) : shown;
  const turn = turnFromChange(prev, rows) || turnFromHighlight(shown, marks);
  return { ok: true, rows, orient, turn, doubt };
}

let engine = null, chain = Promise.resolve();
const cache = new Map();

async function analyse({ rows, turn, movetime }) {
  const fen = rowsToFen(rows, turn), v = validate(fen);
  if (!v.ok) return { ok: true, fen, error: v.error };
  if (v.over) return { ok: true, fen, error: v.over };
  const key = fen + "|" + movetime;
  if (cache.has(key)) return { ok: true, fen, lines: cache.get(key) };
  if (!engine) engine = new Engine(new Worker("engine/stockfish-19-lite-single.js"));
  const lines = await analyseFen(engine, fen, { movetime: movetime || 1500, multipv: 3 });
  cache.set(key, lines);
  if (cache.size > 60) cache.delete(cache.keys().next().value);
  return { ok: true, fen, lines };
}

chrome.runtime.onMessage.addListener((m, _s, send) => {
  if (m.target !== "offscreen") return;
  chain = chain.then(() => (m.type === "read" ? read(m) : analyse(m))).then(send, (e) => send({ ok: false, error: e.message || String(e) }));
  return true;
});
