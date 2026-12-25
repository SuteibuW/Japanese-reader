// Reads Japanese pages with NDLOCR-Lite (National Diet Library, Japan, CC BY 4.0), converted to run in a browser.
importScripts('Batch%201/ort.wasm.min.js');
const dir = new URL('./', location.href).href, S = {}; let chars, engine;
ort.env.wasm.wasmPaths = dir + 'Batch%201/'; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency > 2 ? navigator.hardwareConcurrency - 1 : 2) : 1; ort.env.logLevel = 'error';
// the folders these files were uploaded in
const WHERE = { layout: 'Batch%201', line100: 'Batch%202', line30: 'Batch%203' };
const SIZE = { layout: 11.7e6, line30: 10.7e6, line100: 13.6e6 }, got = {};
const tell = () => { const t = Object.values(SIZE).reduce((a, b) => a + b), n = Object.entries(got).reduce((a, [k, v]) => a + Math.min(v, SIZE[k]), 0); postMessage({ load: Math.min(1, n / t) }) };
const net = k => S[k] ||= (async () => {
  const r = await fetch(`${WHERE[k]}/ndl-${k}.onnx`); if (!r.ok) throw new Error('missing'); const rd = r.body.getReader(), parts = []; let n = 0;
  for (; ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got[k] = n; tell() }
  const b = new Uint8Array(n); let o = 0; for (const p of parts) { b.set(p, o); o += p.length }
  ort.env.wasm.wasmBinary = await (engine ||= fetch('Batch%201/ort-wasm.gz').then(async r => { if (!r.ok) throw new Error('missing'); return new Response((await r.blob()).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() }).catch(e => { engine = null; throw e }));
  return ort.InferenceSession.create(b, { executionProviders: ['wasm'], graphOptimizationLevel: 'all', extra: { session: { disable_quant_qdq: '1' } } });
})().catch(e => { delete S[k]; throw e });
const ready = () => Promise.all([net('layout'), net('line30'), net('line100'), chars ||= fetch('Batch%201/ndl-chars.json').then(r => r.json())]);
const canvas = (w, h) => { const c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; return [c, g] };

async function layout(bmp) {
  const s = await net('layout'), N = 800, m = Math.max(bmp.width, bmp.height), [, g] = canvas(N, N); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.drawImage(bmp, 0, 0, bmp.width * N / m, bmp.height * N / m);
  const d = g.getImageData(0, 0, N, N).data, x = new Float32Array(3 * N * N), mean = [.485, .456, .406], sd = [.229, .224, .225];
  for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) x[c * N * N + i] = (d[i * 4 + c] / 255 - mean[c]) / sd[c];
  const o = await s.run({ images: new ort.Tensor('float32', x, [1, 3, N, N]), orig_target_sizes: new ort.Tensor('int64', BigInt64Array.from([800n, 800n]), [1, 2]) });
  const k = m / N, out = [], L = o.labels.data, B = o.boxes.data, P = o.scores.data, C = o.char_count.data;
  for (let i = 0; i < P.length; i++) { const cls = Number(L[i]) - 1; if (P[i] <= .25) continue; const lim = (v, z) => Math.max(0, Math.min(z, Math.trunc(v * k))), b = { cls, p: P[i], n: Math.round(Number(C[i])), x0: lim(B[i * 4], bmp.width), y0: lim(B[i * 4 + 1], bmp.height), x1: lim(B[i * 4 + 2], bmp.width), y1: lim(B[i * 4 + 3], bmp.height) }; if (b.x1 - b.x0 > 2 && b.y1 - b.y0 > 2) out.push(b) }
  // a line found twice is kept once, as the larger box
  const area = b => (b.x1 - b.x0) * (b.y1 - b.y0), keep = [];
  for (const b of out.sort((a, c) => area(c) - area(a))) { const line = isLine(b); if (!keep.some(a => (line ? isLine(a) : a.cls === b.cls) && Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)) > area(b) * .8)) keep.push(b) }
  return keep;
}
const isLine = b => b.cls >= 1 && b.cls <= 5 || b.cls === 16;

async function readLine(bmp, b, half) {
  const run = async (k, W) => {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, H = 24, [, g] = canvas(W, H);
    // halve in steps first, so thin strokes survive the reduction
    let src = bmp, sx = b.x0, sy = b.y0, sw = w, sh = h; const up = b.v;
    if (half !== undefined) { if (up) { sh = h / 2; sy += half * sh } else { sw = w / 2; sx += half * sw } }
    const [c, q] = canvas(up ? Math.ceil(sh) : Math.ceil(sw), up ? Math.ceil(sw) : Math.ceil(sh)); if (up) { q.translate(0, c.height); q.rotate(-Math.PI / 2) } q.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);
    g.drawImage(c, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data, x = new Float32Array(3 * W * H);
    for (let i = 0; i < W * H; i++) for (let j = 0; j < 3; j++) x[j * W * H + i] = d[i * 4 + 2 - j] / 127.5 - 1;
    const s = await net(k), o = (await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, H, W]) }))[s.outputNames[0]], V = o.dims[2], T = o.dims[1], cs = await chars; let t = '', conf = 0, n = 0;
    for (let i = 0; i < T; i++) { let a = 0, mx = -1e9, sum = 0; const at = i * V; for (let j = 0; j < V; j++) { const v = o.data[at + j]; if (v > mx) { mx = v; a = j } } if (!a) break; for (let j = 0; j < V; j++) sum += Math.exp(o.data[at + j] - mx); conf += 1 / sum; n++; t += cs[a - 1] }
    return { t: t.replace(/ ?([、。]) ?/g, '$1'), c: n ? conf / n : 0 };
  };
  let r; if (b.n === 3 && half === undefined) { r = await run('line30', 256); if (r.t.length < 25) return r }
  r = await run('line100', 768); if (r.t.length < 98 || half !== undefined) return r;
  const p = await readLine(bmp, b, 0), q = await readLine(bmp, b, 1); return { t: p.t + q.t, c: (p.c + q.c) / 2 };
}

// Reading order: cut the page at its widest gaps. Vertical text goes right to left, horizontal text top to bottom.
function order(L) {
  const vert = l => l.v, most = a => a.filter(vert).length * 2 > a.length;
  const gaps = (a, lo, hi) => { const s = [...a].sort((p, q) => p[lo] - q[lo]), cut = []; let end = s[0][hi], g = [s[0]]; const out = [g]; for (const l of s.slice(1)) { if (l[lo] >= end) { cut.push(l[lo] - end); out.push(g = []) } g.push(l); end = Math.max(end, l[hi]) } return { out, max: Math.max(0, ...cut), cut } };
  const thick = a => { const t = a.map(l => Math.min(l.x1 - l.x0, l.y1 - l.y0)).sort((p, q) => p - q); return t[t.length >> 1] };
  const go = a => {
    if (a.length < 2) return a; const v = most(a), th = thick(a), slim = a.map(l => { const w = l.x1 - l.x0, h = l.y1 - l.y0, m = Math.min(w, h) * .12; return { l, x0: l.x0 + m, x1: l.x1 - m, y0: l.y0 + m, y1: l.y1 - m } });
    const X = gaps(slim, 'x0', 'x1'), Y = gaps(slim, 'y0', 'y1'), wrap = (g, rev) => (rev ? [...g.out].reverse() : g.out).flatMap(p => go(p.map(s => s.l)));
    // across the lines first (columns, page halves), then along them
    const side = v ? Y : X, along = v ? X : Y;
    if (side.out.length > 1 && side.max > th * .7 && side.out.every(p => p.length > 1 || a.length < 4)) return wrap(split2(side), false);
    const wide = along.out.length > 1 && split2(along); if (wide) return wrap(wide, v);
    if (side.out.length > 1) return wrap(split2(side), false);
    return [...a].sort((p, q) => v ? q.x1 - p.x1 : p.y0 - q.y0);
  };
  // only the widest gap is cut each time
  const split2 = g => { const i = g.cut.indexOf(g.max) + 1; return { out: [g.out.slice(0, i).flat(), g.out.slice(i).flat()] } };
  return go(L);
}
function paragraphs(L, blocks) {
  const P = []; let prev = null; const v = l => l.v, s = l => v(l) ? l.y0 : l.x0, e = l => v(l) ? l.y1 : l.x1, th = l => { const t = v(l) ? l.x1 - l.x0 : l.y1 - l.y0; return l.t.length > 5 ? Math.min(t, (e(l) - s(l)) / l.t.length * 1.15) : t };
  // lines on a curved page have tall boxes, so size is judged by character spacing; very short lines are given the benefit of the doubt
  const alike = (a, b) => a.t.length < 5 || b.t.length < 5 || Math.abs(th(a) - th(b)) < Math.max(th(a), th(b)) * .3;
  const near = (l, i) => [L[i - 2], L[i - 1], L[i + 1], L[i + 2]].filter(k => k && k.cls !== 16 && v(k) === v(l) && Math.min(e(k), e(l)) - Math.max(s(k), s(l)) > 0 && alike(k, l) && Math.abs((v(l) ? k.x0 + k.x1 - l.x0 - l.x1 : k.y0 + k.y1 - l.y0 - l.y1) / 2) < th(l) * 5);
  L.forEach((l, i) => {
    if (l.cls === 16) { if (prev?.cls === 16 && v(prev) === v(l) && alike(prev, l)) P[P.length - 1] += l.t; else P.push('# ' + l.t); prev = l; return }
    const nb = near(l, i), size = th(l) * .85, top = Math.min(s(l), ...nb.map(s)), end = Math.max(e(l), ...nb.map(e)), ind = s(l) > top + size * .55 && s(l) < top + size * 2.4, talk = /^[「『（(【〈《●○■□◆・①-⑳]/.test(l.t);
    const same = prev && prev.cls === l.cls && v(prev) === v(l) && alike(prev, l);
    const done = /[。」』！？!?…]$/.test(prev?.t || ''), long = prev && e(prev) - s(prev) > th(prev) * 7;
    if (same && !ind && (done ? prev.full && !talk : prev.full || long)) P[P.length - 1] += (/[A-Za-z0-9]$/.test(prev.t) && /^[A-Za-z0-9]/.test(l.t) ? ' ' : '') + l.t; else P.push((ind && !talk ? '　' : '') + l.t);
    l.full = nb.length > 0 && e(l) > end - size * 1.9; prev = l;
  });
  return P;
}
onmessage = async ({ data: { id, blob, only } }) => {
  try {
    await ready(); const bmp = await createImageBitmap(blob); postMessage({ id, p: .05 });
    const t0 = performance.now(), all = await layout(bmp), t1 = performance.now(); let L = all.filter(isLine); if (only === 'v' || only === 'h') { const k = L.filter(l => (l.y1 - l.y0 > (l.x1 - l.x0) * .8) === (only === 'v')); if (k.length) L = k }
    // a box about as wide as it is tall follows the direction of the rest of the page
    const w = l => l.x1 - l.x0, h = l => l.y1 - l.y0, sure = L.filter(l => Math.max(w(l), h(l)) > Math.min(w(l), h(l)) * 2.2), V = sure.filter(l => h(l) > w(l)).length * 2 > sure.length; for (const l of L) l.v = sure.includes(l) ? h(l) > w(l) : V;
    for (let i = 0; i < L.length; i++) { const r = await readLine(bmp, L[i]); L[i].t = r.t.trim(); L[i].c = r.c; postMessage({ id, p: .1 + .9 * (i + 1) / L.length }) }
    L = L.filter(l => l.t && l.c > .35); postMessage({ id, out: L.length ? paragraphs(order(L)) : [], threads: ort.env.wasm.numThreads, ms: [t1 - t0, performance.now() - t1], L });
  } catch (e) { postMessage({ id, err: e?.message === 'missing' || /fetch/i.test(e?.message || '') ? 'The page reader could not be downloaded. Check your connection and try again.' : 'This page could not be read on this device. ' + (e?.message || '').slice(0, 120) }) }
};
