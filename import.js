// Turns files into pages of text. A page is {p:[paragraphs], s:"ok"|"scan", a:part index, n:page in that part}.
const Importer = (() => {
  const libs = {};
  const script = src => libs[src] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete libs[src]; no(new Error('Part of the app did not load. Check your connection and try again.')) }; document.head.append(s) });

  // ---- order: 第2章 before 第10章, 上 before 下, full-width and kanji numbers understood
  const D = { 〇: 0, 零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const kan = s => { if (!/[十百千]/.test(s)) return [...s].map(c => D[c]).join(''); let t = 0, n = 0; for (const c of s) { if (c in D) n = D[c]; else { t += (n || 1) * { 十: 10, 百: 100, 千: 1000 }[c]; n = 0 } } return String(t + n) };
  const key = f => f.normalize('NFKC').toLowerCase().replace(/\.[a-z]+$/, '').replace(/[〇零一二三四五六七八九十百千]+/g, kan)
    .replace(/(序章|序文|プロローグ|prologue|まえがき|はじめに|目次|表紙|cover)/g, ' 0 $1').replace(/(終章|エピローグ|epilogue|あとがき|おわりに|奥付)/g, ' 99999 $1')
    .replace(/[上前](?=[巻編篇]|\)|$)/g, ' 1 ').replace(/中(?=[巻編篇]|\)|$)/g, ' 2 ').replace(/[下後](?=[巻編篇]|\)|$)/g, ' 3 ').replace(/[\s_\-.()\[\]「」、。]+/g, ' ').trim();
  const col = new Intl.Collator('ja', { numeric: true });
  const sort = files => files.slice().sort((a, b) => col.compare(key(a.name), key(b.name)));
  // Title: what the file names share, or the first name
  function guessTitle(files) {
    const n = files.map(f => f.name.replace(/\.[^.]+$/, '').normalize('NFC'));
    if (n.length === 1) return n[0].replace(/_/g, ' ');
    let p = n[0]; for (const x of n) while (!x.startsWith(p)) p = p.slice(0, -1);
    p = p.replace(/[\s_\-.(（]*(第|vol|ch|chapter|part|page|p)?[\s_\-.(（0-9０-９]*$/i, '').replace(/_/g, ' ').trim();
    return p.length > 1 ? p : /^(img|image|scan|dsc|photo|screenshot)/i.test(n[0]) ? 'Scanned pages' : n[0];
  }

  // ---- PDF
  let cmaps;
  class CMaps { async fetch({ name }) { cmaps ||= fetch('lib/cmaps.json').then(r => r.json()); const b = (await cmaps)[name]; if (!b) throw new Error('cmap ' + name); return { cMapData: Uint8Array.from(atob(b), c => c.charCodeAt(0)), compressionType: 1 } } }
  async function openPdf(data) {
    await script('lib/pdf.min.js');
    if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
      // The page's frame has no origin of its own in some viewers, so the worker starts from a blob
      const code = await fetch('lib/pdf.worker.min.js').then(r => r.blob());
      pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    }
    try { return await pdfjsLib.getDocument({ data, CMapReaderFactory: CMaps, cMapUrl: 'x', cMapPacked: true, useWorkerFetch: false, isEvalSupported: false }).promise }
    catch (e) { throw new Error(e?.name === 'PasswordException' ? 'This PDF has a password. Save a copy without the password, then add that.' : 'This PDF could not be opened. It may be damaged.') }
  }
  const latin = /[A-Za-z0-9,.;:'")]$/, latin0 = /^[A-Za-z0-9'"(]/;
  const glue = (a, b) => a + (latin.test(a) && latin0.test(b) ? ' ' : '') + b;
  function lines(tc) {
    let it = tc.items.filter(i => i.str && i.str.trim()).map(i => { const t = i.transform; return { s: i.str, x: t[4], y: t[5], f: Math.hypot(t[2], t[3]) || Math.hypot(t[0], t[1]) || 10, w: i.width, h: i.height, v: !!tc.styles[i.fontName]?.vertical } });
    if (!it.length) return { L: [], med: 10 };
    const by = {}; let tot = 0; for (const i of it) { const k = Math.round(i.f * 2) / 2; by[k] = (by[k] || 0) + i.s.length; tot += i.s.length }
    const med = +Object.entries(by).sort((a, b) => b[1] - a[1])[0][0];
    it = it.filter(i => !(i.f < med * .65 && /^[ぁ-ゖァ-ヺー\s]+$/.test(i.s)));   // printed furigana
    let vs = 0, hs = 0;
    for (let i = 1; i < it.length; i++) { const a = it[i - 1], b = it[i]; if (b.v) { vs += b.s.length; continue } const dx = b.x - a.x, dy = a.y - b.y; if (a.s.trim().length < 3 && Math.abs(dx) < a.f * .3 && dy > a.f * .5 && dy < a.f * 1.6) vs++; else if (Math.abs(dy) < a.f * .3) hs += b.s.length }
    const V = vs > hs && vs > 2, L = []; let c = null;
    for (const i of it) {
      const str = Dict.tidy(i.s.replace(/\u0000/g, '')), len = i.s.length * i.f;
      const main = V ? -i.y : i.x, cross = V ? -i.x : -i.y, end = main + (V ? (i.v ? Math.max(i.h, i.w > i.f * 1.5 ? i.w : 0) || len : len) : i.w);
      if (c && Math.abs(cross - c.c) < c.f * .55 && main > c.e - c.f * 1.2 && main - c.e < c.f * 3) { c.t = main - c.e > c.f * .25 && latin.test(c.t) && latin0.test(str) ? c.t + ' ' + str : c.t + str; c.e = Math.max(c.e, end); c.f = Math.max(c.f, i.f) }
      else L.push(c = { t: str, s: main, e: end, c: cross, f: i.f });
    }
    for (const l of L) l.t = l.t.trim().replace(/([^\x00-\x7f]) +(?=[^\x00-\x7f])/g, '$1');
    return { L: L.filter(l => l.t), med };
  }
  function paras({ L, med }) {
    const P = []; let prev = null, full = false, ind0 = false;
    for (const l of L) {
      const col = L.filter(k => Math.abs(k.s - l.s) < med * 2.2), edge = Math.max(...col.map(k => k.e)), left = Math.min(...col.map(k => k.s));
      const indent = l.s > left + med * .6 && l.s < left + med * 2.2 || /^[　「『（]/.test(l.t), big = l.f > med * 1.22 && l.t.length < 40;
      if (!prev) ind0 = indent || big;
      if (prev && !big && !prev.big && full && !indent && Math.abs(l.f - prev.f) < med * .2) P[P.length - 1] = glue(P[P.length - 1], l.t);
      else P.push((big ? '# ' : indent && !/^[　「『（]/.test(l.t) ? '　' : '') + l.t);
      full = l.e > edge - med * 2.6 && edge - left > med * 8; prev = { f: l.f, big };
    }
    return { P, full, ind0 };
  }
  const bad = s => { const n = [...s].filter(c => /[\uFFFD\uE000-\uF8FF\u0000-\u0008]/.test(c)).length; return n > s.length * .15 };
  async function outline(pdf, base) {
    const out = [];
    const walk = async (list, d) => { for (const o of list || []) { if (out.length > 300) return; try { const dest = typeof o.dest === 'string' ? await pdf.getDestination(o.dest) : o.dest; if (dest?.[0]) out.push({ t: o.title.trim().slice(0, 120), u: base + (typeof dest[0] === 'number' ? dest[0] : await pdf.getPageIndex(dest[0])), d }) } catch { } if (d < 1) await walk(o.items, d + 1) } };
    try { await walk(await pdf.getOutline(), 0) } catch { }
    return out;
  }
  const LIMIT = 28e6;
  async function pieces(buf, count) {
    if (buf.byteLength < LIMIT) return [{ from: 0, count, bytes: buf }];
    await script('lib/pdf-lib.min.js');
    const src = await PDFLib.PDFDocument.load(buf, { updateMetadata: false }), out = [];
    const cut = async (from, n) => {
      const d = await PDFLib.PDFDocument.create(); (await d.copyPages(src, Array.from({ length: n }, (_, i) => from + i))).forEach(p => d.addPage(p));
      const bytes = await d.save(); if (bytes.length >= LIMIT && n > 1) { const h = n >> 1; await cut(from, h); await cut(from + h, n - h) } else out.push({ from, count: n, bytes });
    };
    const step = Math.max(1, Math.floor(count / Math.ceil(buf.byteLength / (LIMIT * .8))));
    for (let i = 0; i < count; i += step) await cut(i, Math.min(step, count - i));
    return out;
  }
  async function readPdf(file, B, note, sig) {
    const buf = await file.arrayBuffer(), pdf = await openPdf(new Uint8Array(buf.slice(0))), n = pdf.numPages, base = B.units.length, raw = [];
    try {
      for (let i = 1; i <= n; i++) {
        if (sig.aborted) throw sig.reason;
        if (i % 3 === 1) note(`${file.name}: page ${i} of ${n}`, i / n * .8);
        let r = { L: [], med: 10 }; try { const pg = await pdf.getPage(i); r = lines(await pg.getTextContent()); pg.cleanup() } catch { }
        if (bad(r.L.map(l => l.t).join(''))) r.L = [];
        raw.push(r);
      }
      B.toc.push({ t: file.name.replace(/\.pdf$/i, ''), u: base, d: 0, f: 1 }, ...(await outline(pdf, base)).map(o => ({ ...o, d: o.d + 1 })));
    } finally { pdf.destroy() }
    // running titles and page numbers
    const norm = t => t.normalize('NFKC').replace(/[0-9〇一二三四五六七八九十]/g, '#').replace(/\s/g, ''), seen = {};
    const ends = r => r.L.length > 1 ? [r.L[0], r.L[1], r.L.at(-2), r.L.at(-1)].filter((x, i, a) => a.indexOf(x) === i) : [];
    for (const r of raw) for (const k of new Set(ends(r).map(l => norm(l.t)))) seen[k] = (seen[k] || 0) + 1;
    for (const r of raw) {
      const e = ends(r), gaps = r.L.slice(1).map((l, i) => Math.abs(l.c - r.L[i].c)).sort((x, y) => x - y), gap = gaps[gaps.length >> 1] || 0;
      // body text that happens to repeat is kept: a running title stands apart or is set smaller
      const apart = l => { const i = r.L.indexOf(l), near = Math.min(...[r.L[i - 1], r.L[i + 1]].filter(Boolean).map(k => Math.abs(k.c - l.c))); return l.f < r.med * .9 || near > gap * 1.35 };
      r.L = r.L.filter(l => !(e.includes(l) && (/^[\-–—\s\d〇一二三四五六七八九十]{1,8}$/.test(l.t.normalize('NFKC')) || l.t.length < 40 && seen[norm(l.t)] >= Math.max(4, n * .2) && apart(l))));
    }
    const start = B.parts.length; let last = null;
    raw.forEach((r, i) => {
      const q = paras(r), u = { p: q.P, s: r.L.reduce((a, l) => a + l.t.length, 0) < 8 ? 'scan' : 'ok', a: start, n: i };
      if (u.s === 'scan') { u.p = []; last = null }
      else { if (last && last.full && !q.ind0 && !/[。」』！？!?.]$/.test(last.u.p.at(-1)) && u.p.length > 1) last.u.p.push(glue(last.u.p.pop(), u.p.shift())); last = { u, full: q.full } }
      B.units.push(u);
    });
    note(`Saving ${file.name}`, .85);
    let ps; try { ps = await pieces(buf, n) } catch { ps = [] ; B.warn.push(`${file.name} is too large to keep its original pages, so only its text was saved.`) }
    for (const p of ps) { if (sig.aborted) throw sig.reason; const a = await Store.putFile(new Blob([p.bytes], { type: 'application/pdf' })); if (!a) { B.warn.push('The original pages could not be stored, so only the text was saved.'); ps = []; break } B.files.push(a); p.a = a }
    if (ps.length) { ps.forEach(p => B.parts.push({ k: 'pdf', a: p.a })); for (let i = 0; i < n; i++) { const j = ps.findIndex(p => i < p.from + p.count); Object.assign(B.units[base + i], { a: start + j, n: i - ps[j].from }) } }
    else for (let i = 0; i < n; i++) B.units[base + i].a = -1;
  }

  // ---- images
  async function readImage(file, B, note) {
    note(`Saving ${file.name}`, .4);
    let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }) } catch { throw new Error(`${file.name} is not a picture this browser can open. Save it as JPG or PNG first.`) }
    const k = Math.min(1, 2200 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = bmp.width * k; c.height = bmp.height * k;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    const a = await Store.putFile(await new Promise(r => c.toBlob(r, 'image/jpeg', .88)));
    if (!a) throw new Error('The picture could not be stored.');
    B.files.push(a); B.parts.push({ k: 'img', a }); B.units.push({ p: [], s: 'scan', a: B.parts.length - 1, n: 0 });
  }

  // ---- Word and text
  async function readDocx(file, B, note) {
    note(`Reading ${file.name}`, .3); await script('lib/jszip.min.js');
    let xml; try { xml = await (await JSZip.loadAsync(file)).file('word/document.xml').async('string') } catch { throw new Error(`${file.name} could not be read as a Word document. If it is an old .doc file, save it as .docx first.`) }
    const doc = new DOMParser().parseFromString(xml, 'application/xml'), W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', out = [];
    const skip = new Set(['rt', 'del', 'moveFrom', 'Fallback', 'instrText', 'delText']);
    const text = n => { let s = ''; for (const c of n.children) { if (skip.has(c.localName) || c.localName === 'p') continue; if (c.localName === 't') s += c.textContent; else if (c.localName === 'tab') s += c.parentNode.localName === 'r' ? '　' : ''; else if (c.localName === 'br' || c.localName === 'cr') s += '\n'; else s += text(c) } return s };
    for (const p of doc.getElementsByTagNameNS(W, 'p')) {
      let up = p.parentNode; while (up && up.localName !== 'Fallback') up = up.parentNode; if (up) continue;
      const st = p.getElementsByTagNameNS(W, 'pStyle')[0]?.getAttributeNS(W, 'val') || '', head = /^(heading ?[1-3]|[1-3]|title|見出し ?[1-3])$/i.test(st);
      for (const l of text(p).split('\n')) if (l.trim()) out.push((head ? '# ' : '') + l.trimEnd());
    }
    if (!out.length) throw new Error(`${file.name} has no text in it. If the pages are pictures, save it as a PDF and add that.`);
    textUnits(out, file.name.replace(/\.[^.]+$/, ''), B);
  }
  async function readTxt(file, B) {
    const b = await file.arrayBuffer(); let t;
    for (const e of ['utf-8', 'shift_jis', 'euc-jp']) try { t = new TextDecoder(e, { fatal: true }).decode(b); break } catch { }
    if (t == null) throw new Error(`${file.name} could not be read as text.`);
    textUnits(plain(t), file.name.replace(/\.[^.]+$/, ''), B);
  }
  // Aozora Bunko files write readings as 漢字《かんじ》 and notes as ［＃…］
  const plain = t => t.replace(/\r\n?/g, '\n').replace(/([\p{Script=Han}々〆ヶぁ-ゖァ-ヺー])《[^》\n]{1,20}》/gu, '$1').replace(/［＃[^］\n]*］/g, '').replace(/｜/g, '').split('\n').map(l => l.trimEnd()).filter(l => l.trim());
  function textUnits(ps, name, B) {
    const base = B.units.length, split = []; if (name) B.toc.push({ t: name, u: base, d: 0, f: 1 });
    for (const p of ps) { if (p.length < 1600) { split.push(p); continue } let s = ''; for (const x of p.match(/[^。！？]+[。！？」』]*|[。！？]+/g) || [p]) { if (s.length + x.length > 900 && s) { split.push(s); s = '' } s += x } if (s) split.push(s) }
    let u = null, n = 0;
    for (const p of split) {
      const h = p.startsWith('# ');
      if (!u || n + p.length > 1400 && n > 300 || h && n > 500) { B.units.push(u = { p: [], s: 'ok', a: -1, n: 0 }); n = 0 }
      if (h) B.toc.push({ t: p.slice(2, 120), u: B.units.length - 1, d: 1 });
      u.p.push(p); n += p.length;
    }
  }

  const kind = f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf' ? 'pdf' : /\.docx$/i.test(f.name) ? 'docx' : /\.(txt|md)$/i.test(f.name) ? 'txt' : /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic|bmp)$/i.test(f.name) ? 'img' : null;
  async function read(files, progress, sig) {
    const B = { units: [], parts: [], toc: [], files: [], warn: [] };
    try {
      for (let i = 0; i < files.length; i++) {
        if (sig.aborted) throw sig.reason;
        const f = files[i], note = (t, x) => progress(files.length > 1 ? `File ${i + 1} of ${files.length}. ${t}` : t, (i + x) / files.length);
        await { pdf: readPdf, docx: readDocx, txt: readTxt, img: readImage }[kind(f)](f, B, note, sig);
      }
    } catch (e) { B.files.forEach(a => Store.dropFile(a)); throw e }
    // A list of file names is only a table of contents if there are several documents
    const docs = files.filter(f => kind(f) !== 'img').length;
    if (docs < 2) B.toc = B.toc.filter(t => !t.f).map(t => ({ ...t, d: Math.max(0, t.d - 1) }));
    B.toc = B.toc.map(({ t, u, d }) => ({ t, u, d }));
    return B;
  }
  const fromText = t => { const B = { units: [], parts: [], toc: [], files: [], warn: [] }; textUnits(plain(t), '', B); return B };
  return { sort, guessTitle, kind, read, fromText, openPdf, plain };
})();
