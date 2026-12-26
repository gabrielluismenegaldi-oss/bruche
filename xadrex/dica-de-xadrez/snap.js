// Encaixa a grade 8x8 no tabuleiro: recebe uma área aproximada e acha as 9 linhas de casas com precisão de pixel.
function snapBoard(g, W, H, r) {
  const prof = (axis) => {
    const n = axis === "x" ? W : H, P = new Float64Array(n);
    const lo = axis === "x" ? r.y : r.x, ln = axis === "x" ? r.h : r.w, lim = axis === "x" ? H : W;
    const a0 = Math.max(0, Math.round(lo + ln * 0.08)), a1 = Math.min(lim, Math.round(lo + ln * 0.92));
    for (let i = 1; i < n; i++) {
      let s = 0;
      for (let j = a0; j < a1; j++) { const p = axis === "x" ? j * W + i : i * W + j, q = axis === "x" ? p - 1 : p - W; s += Math.abs(g[p] - g[q]); }
      P[i] = s;
    }
    return P;
  };
  const fit = (P, start, len) => {
    const n = P.length, at = (v) => { const i = Math.round(v); let m = 0; for (let d = -1; d <= 1; d++) { const j = i + d; if (j >= 1 && j < n) m = Math.max(m, P[j]); } return m; };
    let best = { score: -1, x0: start, s: len / 8 };
    for (let s = (len / 8) * 0.88; s <= (len / 8) * 1.12; s += 0.25)
      for (let x0 = start - len * 0.07; x0 <= start + len * 0.07; x0 += 0.5) {
        let sc = 0;
        for (let k = 0; k <= 8; k++) sc += (k === 0 || k === 8 ? 0.6 : 1) * at(x0 + k * s);
        if (sc > best.score) best = { score: sc, x0, s };
      }
    // passo fino: posição exata das bordas (sem tolerância); usa o centro do "platô" de melhores resultados
    const ex = (v) => { const i = Math.ceil(v - 1e-9); return i >= 1 && i < n ? P[i] : 0; };
    let top = -1, pts = [];
    for (let s = best.s * 0.99; s <= best.s * 1.01; s += 0.02)
      for (let x0 = best.x0 - 2; x0 <= best.x0 + 2; x0 += 0.1) {
        let sc = 0;
        for (let k = 0; k <= 8; k++) sc += (k === 0 || k === 8 ? 0.6 : 1) * ex(x0 + k * s);
        if (sc > top + 1e-6) { top = sc; pts = [[x0, s]]; } else if (Math.abs(sc - top) <= 1e-6) pts.push([x0, s]);
      }
    return { score: top, x0: pts.reduce((a, p) => a + p[0], 0) / pts.length, s: pts.reduce((a, p) => a + p[1], 0) / pts.length };
  };
  const fx = fit(prof("x"), r.x, r.w), fy = fit(prof("y"), r.y, r.h);
  return { x: fx.x0, y: fy.x0, w: fx.s * 8, h: fy.s * 8 };
}
if (typeof module !== "undefined") module.exports = { snapBoard };
