(() => {
  if (window.__dicaXadrez) return;
  window.__dicaXadrez = true;

  // Sites de partidas online: a extensão não funciona neles (é para estudo).
  const BLOCK = ["chess.com", "lichess.org", "chess24.com", "chesskid.com", "chessbase.com", "playchess.com", "chessclub.com", "gameknot.com", "chess.org", "chessarena.com", "playok.com", "papergames.io", "freechess.org", "chess.net"];
  const hostName = location.hostname.replace(/^www\./, "");
  const blocked = BLOCK.some((d) => hostName === d || hostName.endsWith("." + d));

  const cfg = { auto: true, time: 1500 };
  const st = { side: null, on: false, rect: null, rows: null, orient: "white", turn: "w", turnSet: false, force: null, last: null, doubt: 0, fen: null, lines: null, sel: 0, busy: false, seq: 0, ref: null, prev: null, needBase: false, err: "", msg: "", timer: null };
  let host, root;
  const $ = (s) => root.querySelector(s);

  const send = (m) => new Promise((res) => {
    try { chrome.runtime.sendMessage(m, (r) => res(r || { ok: false, error: (chrome.runtime.lastError && chrome.runtime.lastError.message) || "sem resposta" })); }
    catch (e) { res({ ok: false, error: "A extensão foi atualizada: recarregue a página." }); }
  });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const loadImg = (url) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Falha ao ler a captura de tela.")); i.src = url; });
  const rectKey = () => "rect:" + location.origin;
  // cor escolhida no painel; sem escolha, a das peças de baixo (travada na primeira leitura)
  const mine = () => st.side || (st.orient === "black" ? "b" : "w");
  // fileiras das peças ainda completas = início de partida (normal ou de cabeça para baixo)
  const isStart = (rows) => rows[0] === "rnbqkbnr" && rows[7] === "RNBQKBNR";
  const isFlippedStart = (rows) => rows[0] === "RNBKQBNR" && rows[7] === "rnbkqbnr";
  const flip = (rows) => rows.slice().reverse().map((r) => [...r].reverse().join(""));

  function build() {
    if (host) return;
    host = document.createElement("div");
    host.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none";
    root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>
#ov{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none}
#hud{position:fixed;right:12px;bottom:12px;width:250px;background:#262421f2;color:#ecebe8;font:13px/1.4 system-ui,sans-serif;border-radius:10px;padding:8px 10px;pointer-events:auto;box-shadow:0 4px 18px #0009}
#hud button{font:inherit;color:#ecebe8;background:#3b3834;border:1px solid #55514b;border-radius:6px;padding:3px 7px;cursor:pointer}#hud button:hover{border-color:#81b64c}
#stat{color:#a09d97;font-size:12px;min-height:16px}#best{margin:2px 0}#alts div{padding:2px 4px;border-radius:4px;cursor:pointer;color:#a09d97;font-size:12px}#alts div:hover,#alts div.on{background:#3b3834;color:#ecebe8}
#expl{margin:6px 0 0;font-size:12px}#expl:empty{display:none}#btns{display:flex;gap:4px;margin-top:6px;flex-wrap:wrap}#bOff{margin-left:auto}
#mid{display:flex;gap:6px;align-items:flex-start}#alts{flex:1}#sides{display:flex;flex-direction:column;gap:4px}#hud #sides button{width:32px;height:32px;padding:0;font-size:18px;line-height:1;display:flex;align-items:center;justify-content:center}#hud #sides button.on{background:#81b64c;border-color:#81b64c;color:#fff}
#sel{position:fixed;inset:0;background:#0004;cursor:crosshair;pointer-events:auto}#tip{position:fixed;top:12px;left:50%;transform:translateX(-50%);background:#262421;color:#fff;padding:8px 12px;border-radius:8px;font:13px system-ui,sans-serif}
#selbox{position:fixed;border:2px solid #4ade80;background:#4ade8022}</style>
<svg id="ov"></svg>
<div id="hud" hidden><div id="stat"></div><div id="best"></div><div id="mid"><div id="alts"></div><div id="sides"><button id="bW" title="Jogo de brancas (clique de novo para desmarcar)"><span style="color:#fff">♚</span></button><button id="bB" title="Jogo de pretas (clique de novo para desmarcar)"><span style="color:#000;background:#d8d6d2;border-radius:3px;padding:0 2px">♚</span></button></div></div><div id="expl"></div>
<div id="btns"><button id="bArea" title="Escolher a área do tabuleiro">⌖ Área</button><button id="bFlip" title="Use se o tabuleiro foi lido de cabeça para baixo">⟲</button><button id="bNow" title="Mostrar o meu lance agora (seta →)">↻</button><button id="bExp" title="Explicar o lance">💬</button><button id="bOff" title="Desligar">×</button></div></div>
<div id="sel" hidden><div id="tip">Arraste em volta das 64 casas do tabuleiro · Esc cancela</div><div id="selbox" hidden></div></div>`;
    document.documentElement.appendChild(host);
    $("#bArea").onclick = startSelect;
    $("#bNow").onclick = () => analyze(true);
    $("#bOff").onclick = turnOff;
    $("#bFlip").onclick = () => { if (!st.rows) return; st.rows = st.rows.slice().reverse().map((r) => [...r].reverse().join("")); st.orient = st.orient === "white" ? "black" : "white"; st.force = st.orient; st.last = st.rows; st.turn = mine(); runEngine().catch(fail); };
    $("#bExp").onclick = explain;
    const choose = (c) => {
      st.side = st.side === c ? null : c; chrome.storage.local.set({ side: st.side });
      st.last = null; st.turnSet = false; st.lines = null; hud(); draw(); analyze();
    };
    $("#bW").onclick = () => choose("w");
    $("#bB").onclick = () => choose("b");
    $("#alts").onclick = (e) => { const d = e.target.closest("[data-i]"); if (d && st.lines) { st.sel = +d.dataset.i; $("#expl").textContent = ""; draw(); hud(); } };
    addEventListener("scroll", draw, { passive: true });
    addEventListener("resize", draw);
  }

  const rectView = () => ({ x: st.rect.x - scrollX, y: st.rect.y - scrollY, w: st.rect.w, h: st.rect.h });
  const svgEl = (t, a) => { const e = document.createElementNS("http://www.w3.org/2000/svg", t); for (const k in a) e.setAttribute(k, a[k]); return e; };

  function draw() {
    if (!host) return;
    const ov = $("#ov"); ov.textContent = "";
    if (!st.on || !st.rect || !st.lines || st.err) return;
    const u = st.lines[st.sel].pv[0], R = rectView(), sw = R.w / 8, sh = R.h / 8, white = st.orient === "white";
    const sq = (s) => { const f = "abcdefgh".indexOf(s[0]), r = +s[1]; return { x: R.x + (white ? f : 7 - f) * sw, y: R.y + (white ? 8 - r : r - 1) * sh }; };
    const a = sq(u.slice(0, 2)), b = sq(u.slice(2, 4));
    ov.append(svgEl("rect", { x: a.x, y: a.y, width: sw, height: sh, fill: "#22c55e", "fill-opacity": ".5" }));
    ov.append(svgEl("rect", { x: b.x, y: b.y, width: sw, height: sh, fill: "#f59e0b", "fill-opacity": ".5" }));
    const x1 = a.x + sw / 2, y1 = a.y + sh / 2, x2 = b.x + sw / 2, y2 = b.y + sh / 2, d = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / d, uy = (y2 - y1) / d;
    const head = sw * 0.42, w = sw * 0.17, tx = x2 - ux * head * 0.55, ty = y2 - uy * head * 0.55, sx = x1 + ux * sw * 0.2, sy = y1 + uy * sh * 0.2;
    ov.append(svgEl("line", { x1: sx, y1: sy, x2: tx, y2: ty, stroke: "#f59e0b", "stroke-width": w, "stroke-linecap": "round", opacity: ".85" }));
    const px = -uy, py = ux;
    ov.append(svgEl("polygon", { points: `${x2 + ux * head * 0.45},${y2 + uy * head * 0.45} ${tx + px * head * 0.55},${ty + py * head * 0.55} ${tx - px * head * 0.55},${ty - py * head * 0.55}`, fill: "#f59e0b", opacity: ".9" }));
  }

  function hud() {
    if (!host) return;
    $("#hud").hidden = !st.on;
    $("#bW").classList.toggle("on", st.side === "w"); $("#bB").classList.toggle("on", st.side === "b");
    $("#stat").textContent = st.msg; $("#stat").style.color = st.err ? "#ff8a80" : "#a09d97";
    if (st.lines && !st.err) {
      const L = st.lines[st.sel];
      $("#best").innerHTML = `<b style="font-size:19px;color:#f59e0b">${L.san}</b> <span style="color:#a09d97">${L.text}</span> <small style="color:#a09d97">· seu lance</small>`;
      $("#alts").innerHTML = st.lines.map((l, i) => `<div data-i="${i}" class="${i === st.sel ? "on" : ""}">${i + 1}. <b>${l.san}</b> ${l.text}</div>`).join("");
    } else { $("#best").textContent = ""; $("#alts").textContent = ""; }
  }
  const setMsg = (t, err) => { st.msg = t; st.err = err ? t : ""; hud(); draw(); };
  const fail = (e) => { st.lines = null; setMsg(e.message || String(e), true); st.needBase = true; };

  // ---------- captura ----------
  async function shot(hide) {
    if (hide) { host.style.visibility = "hidden"; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); await sleep(60); }
    let r;
    try { r = await send({ type: "shot" }); } finally { if (hide) host.style.visibility = "visible"; }
    if (!r.ok) throw new Error(r.error);
    return loadImg(r.url);
  }
  const toCanvas = (img, R, w, h) => {
    const k = img.width / innerWidth, c = document.createElement("canvas");
    c.width = w; c.height = h;
    const x = c.getContext("2d"); x.imageSmoothingQuality = "high";
    x.drawImage(img, R.x * k, R.y * k, R.w * k, R.h * k, 0, 0, w, h);
    return c;
  };
  const gray = (cv) => { const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data, g = new Uint8Array(d.length / 4); for (let i = 0; i < g.length; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; return g; };
  const changed = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 40) n++; return n > 12; };

  // casas com cor diferente das demais da mesma cor = destaque do último lance
  function highlights(cv) {
    const d = cv.getContext("2d").getImageData(0, 0, 256, 256).data, sq = [];
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const cs = [[3, 3], [28, 3], [3, 28], [28, 28], [16, 2], [2, 16]].map(([x, y]) => ((r * 32 + y) * 256 + f * 32 + x) * 4);
      const med = [0, 1, 2].map((k) => cs.map((i) => d[i + k]).sort((a, b) => a - b)[3]);
      sq.push({ r, f, c: med });
    }
    const out = [];
    for (const par of [0, 1]) {
      const g = sq.filter((s) => (s.r + s.f) % 2 === par), base = [0, 1, 2].map((k) => g.map((s) => s.c[k]).sort((a, b) => a - b)[16]);
      for (const s of g) if (Math.hypot(...s.c.map((v, k) => v - base[k])) > 35) out.push({ r: s.r, f: s.f });
    }
    return out;
  }

  // ---------- análise ----------
  async function analyze(myTurn) {
    if (st.busy || !st.rect) return;
    st.busy = true; const my = ++st.seq;
    try {
      st.lines = null; setMsg("Lendo o tabuleiro…");
      const img = await shot(true), cv = toCanvas(img, rectView(), 256, 256);
      const g = gray(cv); let bin = "";
      for (let i = 0; i < g.length; i += 8192) bin += String.fromCharCode.apply(null, g.subarray(i, i + 8192));
      const rd = await send({ type: "read", gray: btoa(bin), marks: highlights(cv), prev: st.last, force: st.force });
      if (!rd.ok) throw new Error(rd.error);
      if (my !== st.seq) return;
      // tabuleiro travado ao contrário numa partida nova: desvira
      if (isFlippedStart(rd.rows)) { rd.rows = flip(rd.rows); rd.orient = rd.orient === "white" ? "black" : "white"; }
      st.force = rd.orient; // mantém o mesmo lado embaixo durante a partida
      const same = st.last && st.last.join() === rd.rows.join();
      st.rows = rd.rows; st.last = rd.rows; st.orient = rd.orient; st.doubt = rd.doubt;
      if (!same) st.turnSet = false;
      if (myTurn) { st.turn = mine(); st.turnSet = true; }
      else if (!st.turnSet && rd.turn) st.turn = rd.turn;
      else if (!st.turnSet && !same) st.turn = mine();
      if (!myTurn && isStart(rd.rows) && rd.rows.slice(2, 6).every((r) => r === "........")) st.turn = "w"; // posição inicial: brancas começam
      await runEngine();
    } catch (e) { fail(e); }
    finally { st.busy = false; }
  }
  async function runEngine(retried) {
    if (st.turn !== mine()) { // vez do adversário: não calcula nem mostra nada
      st.lines = null; st.needBase = true; $("#expl").textContent = "";
      setMsg("Vez do adversário. Se for a sua, aperte →.");
      return;
    }
    setMsg("Calculando…");
    const r = await send({ type: "engine", rows: st.rows, turn: st.turn, movetime: cfg.time });
    if (!r.ok) throw new Error(r.error);
    if (r.error && /quem não joga/.test(r.error) && !retried) { st.turn = st.turn === "w" ? "b" : "w"; return runEngine(true); }
    st.fen = r.fen; st.needBase = true;
    $("#expl").textContent = "";
    if (r.error) { st.lines = null; setMsg(r.error + " Use ⟲.", true); return; }
    st.lines = r.lines; st.sel = 0; setMsg(st.doubt ? "Fiquei em dúvida em " + st.doubt + " casa(s): confira a posição." : ""); draw(); hud();
  }
  function explain() {
    if (st.lines) $("#expl").textContent = $("#expl").textContent ? "" : st.lines[st.sel].why;
  }

  // ---------- automático ----------
  async function tick() {
    if (!st.on || !st.rect || !cfg.auto || st.busy || document.hidden) return;
    try {
      const img = await shot(false), sig = gray(toCanvas(img, rectView(), 64, 64));
      const prev = st.prev; st.prev = sig;
      if (st.needBase) { st.ref = sig; st.needBase = false; return; }
      if (!st.ref) { await analyze(); return; }
      if (!changed(sig, st.ref)) return;
      if (st.lines) { st.lines = null; draw(); hud(); }      // tira as setas antigas já na primeira mudança
      if (prev && !changed(sig, prev)) await analyze();       // só analisa quando a imagem parou de mudar
    } catch (e) { /* tenta de novo no próximo ciclo */ }
  }

  // ---------- escolher a área ----------
  async function refine(rough) {
    const img = await shot(true), k = img.width / innerWidth, m = Math.round(Math.max(rough.w, rough.h) * 0.06);
    const ex = Math.max(0, rough.x - m), ey = Math.max(0, rough.y - m), ew = Math.min(innerWidth - ex, rough.w + 2 * m), eh = Math.min(innerHeight - ey, rough.h + 2 * m);
    const cv = document.createElement("canvas"); cv.width = Math.round(ew * k); cv.height = Math.round(eh * k);
    cv.getContext("2d").drawImage(img, ex * k, ey * k, ew * k, eh * k, 0, 0, cv.width, cv.height);
    const r = snapBoard(gray(cv), cv.width, cv.height, { x: (rough.x - ex) * k, y: (rough.y - ey) * k, w: rough.w * k, h: rough.h * k });
    const out = { x: ex + r.x / k, y: ey + r.y / k, w: r.w / k, h: r.h / k };
    const off = Math.max(Math.abs(out.x - rough.x), Math.abs(out.y - rough.y), Math.abs(out.w - rough.w), Math.abs(out.h - rough.h));
    return off > Math.max(rough.w, rough.h) * 0.12 ? rough : out;
  }
  function startSelect() {
    build(); st.on = true; st.lines = null; draw(); hud();
    const sel = $("#sel"), box = $("#selbox"); let a = null;
    sel.hidden = false; box.hidden = true;
    const done = () => { sel.hidden = true; removeEventListener("keydown", key, true); };
    const key = (e) => { if (e.key === "Escape") done(); };
    addEventListener("keydown", key, true);
    sel.onpointerdown = (e) => { a = [e.clientX, e.clientY]; box.hidden = false; try { sel.setPointerCapture(e.pointerId); } catch {} };
    sel.onpointermove = (e) => { if (!a) return; const x = Math.min(a[0], e.clientX), y = Math.min(a[1], e.clientY); Object.assign(box.style, { left: x + "px", top: y + "px", width: Math.abs(e.clientX - a[0]) + "px", height: Math.abs(e.clientY - a[1]) + "px" }); };
    sel.onpointerup = async (e) => {
      if (!a) return;
      const rough = { x: Math.min(a[0], e.clientX), y: Math.min(a[1], e.clientY), w: Math.abs(e.clientX - a[0]), h: Math.abs(e.clientY - a[1]) };
      a = null; done();
      if (rough.w < 40 || rough.h < 40) { setMsg("Área pequena demais. Tente de novo."); return; }
      try {
        setMsg("Ajustando a grade…");
        const r = await refine(rough);
        st.rect = { x: r.x + scrollX, y: r.y + scrollY, w: r.w, h: r.h }; st.ref = null; st.prev = null; st.turnSet = false; st.force = null; st.last = null;
        chrome.storage.local.set({ [rectKey()]: st.rect });
        await analyze();
      } catch (er) { fail(er); }
    };
  }

  // ---------- liga / desliga ----------
  async function turnOn() {
    build(); st.on = true; st.force = null; st.last = null; st.turnSet = false;
    if (!st.rect) { const s = await chrome.storage.local.get(rectKey()); st.rect = s[rectKey()] || null; }
    clearInterval(st.timer); st.timer = setInterval(tick, 800);
    if (!st.rect) { setMsg("Escolha a área do tabuleiro."); startSelect(); } else { st.ref = null; await analyze(); }
  }
  function turnOff() { st.on = false; st.lines = null; clearInterval(st.timer); if (host) { $("#sel").hidden = true; draw(); hud(); } }

  // seta → : mostra o meu lance agora
  addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" || !st.on || !st.rect || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const t = e.composedPath()[0];
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return; // digitando
    setTimeout(() => analyze(true), 350); // espera a página terminar de atualizar o tabuleiro
  }, true);

  chrome.runtime.onMessage.addListener((m, _s, respond) => {
    if (m.type !== "cmd") return;
    if (m.cmd === "status") { respond({ blocked, on: st.on }); return; }
    if (blocked) { build(); st.on = true; setMsg("Bloqueado: esta extensão não funciona em sites de partidas online.", true); respond({ blocked, on: false }); return; }
    if (m.cmd === "toggle") (st.on ? turnOff() : turnOn());
    else if (m.cmd === "area") startSelect();
    else if (m.cmd === "now") { st.on ? analyze() : turnOn(); }
    respond({ blocked, on: st.on });
  });
  chrome.storage.local.get(["auto", "time", "side"]).then((c) => { st.side = c.side || null; if (c.auto === false) cfg.auto = false; if (c.time) cfg.time = c.time; });
  chrome.storage.onChanged.addListener((ch) => { if (ch.auto) cfg.auto = ch.auto.newValue !== false; if (ch.time) cfg.time = ch.time.newValue || 1500; });
})();
