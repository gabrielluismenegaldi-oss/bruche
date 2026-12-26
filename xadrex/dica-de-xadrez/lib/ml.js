// Reconhecedor de peças: rede neural pequena rodando em JavaScript puro, sem internet.
export const CLASSES = ".PNBRQKpnbrqk";

export function loadModel(buf) {
  const n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const data = new Float32Array(buf.slice(4 + n));
  let o = 0;
  const take = (k) => data.subarray(o, (o += k));
  return head.map(([type, i, c]) => ({ type, i, c, w: take(type === "conv" ? i * c * 9 : i * c), b: take(c) }));
}

// conv 3x3 (borda zero) + ReLU + maxpool 2x2
function conv(x, S, L) {
  const { i: I, c: C, w, b } = L, P = S + 2, pad = new Float32Array(P * P * I);
  for (let k = 0; k < I; k++) for (let y = 0; y < S; y++) pad.set(x.subarray(k * S * S + y * S, k * S * S + (y + 1) * S), k * P * P + (y + 1) * P + 1);
  const H = S / 2, out = new Float32Array(C * H * H), acc = new Float32Array(S * S);
  for (let c = 0; c < C; c++) {
    acc.fill(b[c]);
    for (let k = 0; k < I; k++) {
      const base = (c * I + k) * 9;
      for (let t = 0; t < 9; t++) {
        const v = w[base + t], off = k * P * P + ((t / 3) | 0) * P + (t % 3);
        for (let y = 0; y < S; y++) for (let X = 0, p = off + y * P, q = y * S; X < S; X++) acc[q + X] += v * pad[p + X];
      }
    }
    for (let y = 0; y < H; y++) for (let X = 0; X < H; X++) {
      const q = 2 * y * S + 2 * X;
      out[c * H * H + y * H + X] = Math.max(0, acc[q], acc[q + 1], acc[q + S], acc[q + S + 1]);
    }
  }
  return out;
}

function dense(x, L, relu) {
  const { i: I, c: C, w, b } = L, out = new Float32Array(C);
  for (let c = 0; c < C; c++) {
    let s = b[c];
    for (let k = 0, r = c * I; k < I; k++) s += w[r + k] * x[k];
    out[c] = relu ? Math.max(0, s) : s;
  }
  return out;
}

export function classify(model, sq) { // sq: Float32Array 32x32 em [-0.5, 0.5]
  let x = sq, S = 32, d = 0;
  const nd = model.filter((l) => l.type === "fc").length;
  for (const L of model) {
    if (L.type === "conv") { x = conv(x, S, L); S /= 2; }
    else x = dense(x, L, ++d < nd);
  }
  const m = Math.max(...x), e = Array.from(x, (v) => Math.exp(v - m)), t = e.reduce((a, v) => a + v, 0);
  return e.map((v) => v / t);
}

// gray: 256x256 (tabuleiro inteiro). Devolve as 8 linhas como aparecem na imagem.
export function readBoard(model, gray) {
  const rows = [], sq = new Float32Array(1024);
  let doubt = 0;
  for (let r = 0; r < 8; r++) {
    let s = "";
    for (let f = 0; f < 8; f++) {
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) sq[y * 32 + x] = gray[(r * 32 + y) * 256 + f * 32 + x] / 255 - 0.5;
      const p = classify(model, sq), k = p.indexOf(Math.max(...p));
      if (p[k] < 0.6) doubt++;
      s += CLASSES[k];
    }
    rows.push(s);
  }
  return { rows, doubt };
}
