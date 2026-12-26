// Lógica central: orientação, vez, validação, motor Stockfish e explicação.
import { Chess } from "./chess.js";

export const GLYPH = { K: "♚", Q: "♛", R: "♜", B: "♝", N: "♞", P: "♟" };

// A imagem não diz de que lado o tabuleiro está: deduz pela posição dos peões e dos reis.
export function guessOrientation(rows) {
  const acc = { w: [0, 0], b: [0, 0] };
  rows.forEach((row, r) => [...row].forEach((p) => {
    if (!/[pPkK]/.test(p)) return;
    const a = acc[p === p.toUpperCase() ? "w" : "b"], peso = /k/i.test(p) ? 3 : 1;
    a[0] += r * peso; a[1] += peso;
  }));
  if (!acc.w[1] || !acc.b[1]) return "white";
  return acc.w[0] / acc.w[1] >= acc.b[0] / acc.b[1] ? "white" : "black";
}

// Se o tabuleiro mudou por um lance, devolve de quem é a vez agora.
export function turnFromChange(before, after) {
  if (!before) return null;
  let n = 0; const arrived = new Set();
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const a = before[r][f], b = after[r][f];
    if (a === b) continue;
    n++;
    if (b !== ".") arrived.add(b === b.toUpperCase() ? "w" : "b");
  }
  if (n < 2 || n > 4 || arrived.size !== 1) return null;
  return arrived.has("w") ? "b" : "w";
}

// Casas destacadas (último lance) vistas na imagem: [{r, f}] na ordem da tela.
export function turnFromHighlight(shown, marks) {
  if (!marks || marks.length !== 2) return null;
  const pieces = marks.map((m) => shown[m.r][m.f]);
  const full = pieces.filter((p) => p !== ".");
  if (full.length !== 1) return null;
  return full[0] === full[0].toUpperCase() ? "b" : "w";
}

export function rowsToFen(rows, turn = "w") {
  const place = rows.map((r) => r.replace(/\.+/g, (m) => m.length)).join("/");
  let cs = "";
  if (rows[7][4] === "K") { if (rows[7][7] === "R") cs += "K"; if (rows[7][0] === "R") cs += "Q"; }
  if (rows[0][4] === "k") { if (rows[0][7] === "r") cs += "k"; if (rows[0][0] === "r") cs += "q"; }
  return `${place} ${turn} ${cs || "-"} - 0 1`;
}

export function fenToRows(fen) {
  return fen.split(" ")[0].split("/").map((r) => r.replace(/\d/g, (d) => ".".repeat(+d)));
}

// gira o tabuleiro 180° (quando a IA leu a orientação invertida)
export const rotateRows = (rows) => rows.slice().reverse().map((r) => [...r].reverse().join(""));

export function validate(fen) {
  const place = fen.split(" ")[0] || "";
  const cnt = (c) => (place.match(new RegExp(c, "g")) || []).length;
  if (cnt("K") !== 1 || cnt("k") !== 1) return { ok: false, error: "Preciso de exatamente um rei de cada cor." };
  const ranks = place.split("/");
  if (ranks.length !== 8) return { ok: false, error: "FEN inválida." };
  if (/[Pp]/.test(ranks[0] + ranks[7])) return { ok: false, error: "Há peão na primeira ou na última fileira (leitura errada)." };
  let chess;
  try { chess = new Chess(fen); } catch (e) { return { ok: false, error: "Posição inválida: " + (e.message || e) }; }
  // o lado que NÃO joga não pode estar em xeque
  const other = fen.replace(/ (w|b) /, (_, t) => (t === "w" ? " b " : " w ")).replace(/ [^ ]+ \d+ \d+$/, " - 0 1");
  try { if (new Chess(other).inCheck?.() ?? new Chess(other).isCheck()) return { ok: false, error: "Posição ilegal: o rei de quem não joga está em xeque." }; } catch {}
  if (chess.isGameOver()) return { ok: true, chess, over: chess.isCheckmate() ? "Xeque-mate: não há lance a jogar." : "A partida terminou (empate)." };
  return { ok: true, chess };
}

// notação em português: R(ei) D(ama) T(orre) B(ispo) C(avalo)
export const ptSan = (s) => s.replace(/^[KQRN]/, (m) => ({ K: "R", Q: "D", R: "T", N: "C" })[m]).replace(/=([QRBN])/g, (_, p) => "=" + ({ Q: "D", R: "T", B: "B", N: "C" })[p]);
export function uciToSan(fen, uci) {
  const c = new Chess(fen);
  const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  return ptSan(m.san);
}
export function pvToSan(fen, pv, max = 5) {
  const c = new Chess(fen), out = [];
  for (const u of pv.slice(0, max)) {
    try { out.push(ptSan(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san)); } catch { break; }
  }
  return out;
}

export function parseInfo(line) {
  if (!line.startsWith("info") || !/ pv /.test(line)) return null;
  const g = (re) => (line.match(re) || [])[1];
  const mp = +(g(/ multipv (\d+)/) || 1), depth = +g(/ depth (\d+)/);
  const cp = g(/ score cp (-?\d+)/), mate = g(/ score mate (-?\d+)/);
  const pv = line.split(" pv ")[1].trim().split(" ");
  return { multipv: mp, depth, cp: cp != null ? +cp : null, mate: mate != null ? +mate : null, pv };
}

// pontuação do ponto de vista das brancas -> texto
export function scoreText(l, turn) {
  const k = turn === "w" ? 1 : -1;
  if (l.mate != null) { const m = l.mate * k; return m > 0 ? `Mate em ${m} (brancas)` : `Mate em ${-m} (pretas)`; }
  const v = (l.cp * k) / 100;
  return (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(1).replace(".", ",");
}

// Motor: worker com a interface do Stockfish.js (postMessage / onmessage)
export class Engine {
  constructor(worker) {
    this.w = worker; this.cb = null;
    const on = (e) => { const line = typeof e === "string" ? e : e.data; if (this.cb) this.cb(String(line)); };
    worker.onmessage = on;
    this.ready = new Promise((res) => {
      this.cb = (l) => { if (l.startsWith("uciok")) { setTimeout(() => this.w.postMessage("isready"), 0); } if (l.startsWith("readyok")) { this.cb = null; res(); } };
      worker.postMessage("uci");
    });
  }
  async analyse(fen, { movetime = 1500, multipv = 3, searchmoves } = {}) {
    await this.ready;
    const best = {};
    return new Promise((res) => {
      this.cb = (l) => {
        const i = parseInfo(l);
        if (i) best[i.multipv] = i;
        if (l.startsWith("bestmove")) { this.cb = null; res(Object.values(best).sort((a, b) => a.multipv - b.multipv)); }
      };
      this.w.postMessage("ucinewgame");
      this.w.postMessage(`setoption name MultiPV value ${multipv}`);
      this.w.postMessage(`position fen ${fen}`);
      this.w.postMessage(`go movetime ${movetime}` + (searchmoves ? " searchmoves " + searchmoves.join(" ") : ""));
    });
  }
  stop() { this.w.postMessage("stop"); }
}

const historico = [];

export async function analyseFen(engine, fen, opts) {
  const turn = fen.split(" ")[1];
  const lines = await engine.analyse(fen, opts);
  let ordem = lines;
  if (lines.length) {
    const { line, acc } = fairPlay(lines, historico);
    historico.push(acc);
    ordem = [line, ...lines.filter((l) => l !== line)];
  }
  return ordem.map((l) => ({ ...l, san: uciToSan(fen, l.pv[0]), pvSan: pvToSan(fen, l.pv), text: scoreText(l, turn), why: explainLine(fen, l, turn) }));
}

// ---------- explicação do lance (calculada aqui, sem IA externa) ----------
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const NAME = { p: "o peão", n: "o cavalo", b: "o bispo", r: "a torre", q: "a dama", k: "o rei" };
const play = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const squares = (c) => c.board().flat().filter(Boolean);

export function explainLine(fen, line, turn) {
  const c = new Chess(fen), u = line.pv[0], from = u.slice(0, 2), to = u.slice(2, 4);
  const me = turn, foe = me === "w" ? "b" : "w";
  const wasAttacked = c.isAttacked(from, foe), wasDefended = c.isAttacked(from, me), victim = c.get(to);
  const m = play(c, u), why = [];
  if (c.isCheckmate()) return "É xeque-mate: a partida acaba neste lance.";
  if (line.mate != null) why.push(line.mate > 0 ? `Começa um mate forçado em ${line.mate}.` : "Não há como evitar o mate; este lance resiste mais.");
  if (m.san.startsWith("O-O")) why.push("O roque protege o seu rei e coloca a torre em jogo.");
  if (m.promotion) why.push(`O peão é promovido e vira ${NAME[m.promotion].slice(2)}.`);
  const hanging = c.isAttacked(to, foe);
  if (victim) {
    if (!hanging) why.push(`Captura ${NAME[victim.type]} em ${to} sem que dê para recapturar.`);
    else if (VAL[victim.type] > VAL[m.piece]) why.push(`Ganha material: troca ${NAME[m.piece]} por ${NAME[victim.type]}.`);
    else why.push(`Captura ${NAME[victim.type]} em ${to}.`);
  }
  if (c.inCheck()) why.push("Dá xeque, e o adversário é obrigado a responder.");
  // peças que a peça movida passa a atacar (valiosas ou desprotegidas)
  const hits = squares(c).filter((s) => s.color === foe && s.type !== "k" && c.attackers(s.square, me).includes(to) && (VAL[s.type] > VAL[m.piece] || !c.isAttacked(s.square, foe)));
  const all = hits.map((s) => `${NAME[s.type]} de ${s.square}`);
  if (all.length + (c.inCheck() ? 1 : 0) >= 2 && all.length) why.push(`É um ataque duplo: ${c.inCheck() ? "o rei e " : ""}${all.join(" e ")}.`);
  else if (all.length) why.push(`Passa a ameaçar ${all[0]}.`);
  if (!victim && wasAttacked && !hanging && m.piece !== "k" && !wasDefended) why.push(`Tira ${NAME[m.piece]} do ataque.`);
  const home = me === "w" ? "1" : "8";
  if (!why.length && "nb".includes(m.piece) && from[1] === home) why.push(`Desenvolve ${NAME[m.piece]}, colocando mais uma peça em jogo.`);
  if (!why.length && m.piece === "p" && /^[de][45]$/.test(to)) why.push("Ocupa o centro e abre espaço para as suas peças.");
  if (!why.length) why.push(`Melhora a posição d${NAME[m.piece]}.`);
  if (line.pv[1]) {
    try {
      const fenAfter = c.fen();
      const reply = ptSan(play(new Chess(fenAfter), line.pv[1]).san);
      why.push(`Resposta mais provável do adversário: ${reply}.`);
    } catch {}
  }
  return why.join(" ");
}

const winPct = (l) => l.mate != null ? (l.mate > 0 ? 100 : 0) : 100 / (1 + Math.exp(-0.00368208 * l.cp));
export const moveAccuracy = (best, l) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * Math.max(0, winPct(best) - winPct(l))) - 3.1669));

export const ALVO = 82.5;
// lines: ordenadas da melhor para a pior. hist: precisões dos lances anteriores.
export function fairPlay(lines, hist, rnd = Math.random) {
  const best = lines[0];
  if (best.mate != null && best.mate > 0 && best.mate <= 2) return { line: best, acc: 100 }; // mate na cara: todo mundo vê
  const media = hist.length ? hist.reduce((a, b) => a + b, 0) / hist.length : ALVO;
  const desejo = ALVO + (ALVO - media) * 4 + (rnd() - 0.5) * 50;
  // nunca entrega a partida: descarta capivaradas e lances que levam mate
  const cand = lines.map((l) => ({ line: l, acc: moveAccuracy(best, l) }))
    .filter((c, i) => i === 0 || (c.acc >= 18 && !(c.line.mate != null && c.line.mate < 0)));
  cand.sort((a, b) => Math.abs(a.acc - desejo) - Math.abs(b.acc - desejo));
  return cand[0];
}
