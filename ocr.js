// Reads the words on a scanned page with Tesseract, on this device.
const Ocr = (() => {
  let lib, w, lang, onP;
  const load = () => lib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'ocr/tesseract.min.js'; s.onload = ok; s.onerror = () => { lib = null; no(new Error('The page reader did not load. Check your connection and try again.')) }; document.head.append(s) });
  async function worker(l) {
    await load(); if (w && lang === l) return w; if (w) await w.terminate(); w = null;
    const at = p => new URL('ocr/' + p, document.baseURI).href;
    w = await Tesseract.createWorker(l, 1, { workerPath: at('worker.min.js'), corePath: at('').replace(/\/$/, ''), langPath: at('').replace(/\/$/, ''), logger: m => { if (m.status === 'recognizing text') onP?.(m.progress) } }); lang = l; return w;
  }
  // Gaps between printed lines show up as pale rows (horizontal text) or pale columns (vertical text)
  function look(bmp) {
    const k = Math.min(1, 1000 / Math.max(bmp.width, bmp.height)), W = Math.round(bmp.width * k), H = Math.round(bmp.height * k), c = new OffscreenCanvas(W, H), g = c.getContext('2d'); g.drawImage(bmp, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data, v = new Uint8Array(W * H), h = new Uint32Array(256); for (let i = 0; i < v.length; i++) h[v[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10]++;
    let sum = 0, sb = 0, wb = 0, best = 0, th = 128; for (let i = 0; i < 256; i++) sum += i * h[i]; for (let i = 0; i < 256; i++) { wb += h[i]; if (!wb || wb === v.length) continue; sb += i * h[i]; const a = sb / wb, b = (sum - sb) / (v.length - wb), s = wb * (v.length - wb) * (a - b) ** 2; if (s > best) { best = s; th = i } }
    const r = new Float32Array(H), q = new Float32Array(W); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (v[y * W + x] <= th) { r[y]++; q[x]++ }
    const pale = a => { let i = 0, j = a.length - 1; while (i < j && !a[i]) i++; while (j > i && !a[j]) j--; const m = a.slice(i, j + 1), avg = m.reduce((x, y) => x + y, 0) / m.length; return m.filter(x => x < avg * .12).length / m.length };
    return pale(q) > pale(r);
  }
  async function read(blob, dir, prog) {
    onP = prog; const bmp = await createImageBitmap(blob), vert = dir === 'v' || dir !== 'h' && look(bmp), wk = await worker(vert ? 'jpn_vert' : 'jpn');
    await wk.setParameters({ tessedit_pageseg_mode: vert ? '5' : '3', preserve_interword_spaces: '1' });
    const { data } = await wk.recognize(blob, {}, { blocks: true, text: true }), L = [];
    for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) { const t = l.text.replace(/\s+$/g, '').replace(/([^\x00-\x7f])\s+(?=[^\x00-\x7f])/g, '$1').replace(/([^\x00-\x7f])\s+(?=[^\x00-\x7f])/g, '$1').trim(), x = l.bbox; if (t) L.push({ t, th: vert ? x.x1 - x.x0 : x.y1 - x.y0, s: vert ? x.y0 : x.x0, e: vert ? x.y1 : x.x1, c: l.confidence }) }
    if (!L.length) return []; const med = L.map(l => l.th).sort((a, b) => a - b)[Math.floor(L.length * .6)], keep = L.filter(l => l.c > 25 && (l.t.match(/\s{2,}/g) || []).length < 2 && l.th > med * .62 && !/^[\d\s\-–—]{1,5}$/.test(l.t)); if (!keep.length) return [];
    const left = Math.min(...keep.map(l => l.s)), edge = Math.max(...keep.map(l => l.e)), P = []; let full = false;
    for (const l of keep) { const ind = l.s > left + med * .6 && l.s < left + med * 2.6 || /^[「『（]/.test(l.t); if (full && !ind) P[P.length - 1] += l.t; else P.push((l.s > left + med * .6 && l.s < left + med * 2.6 ? '　' : '') + l.t); full = l.e > edge - med * 2.6 }
    return P;
  }
  const stop = async () => { const x = w; w = null; lang = null; await x?.terminate() };
  return { read, stop };
})();
