{
const $ = id => document.getElementById(id);
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k.filter(x => x != null)); return e };
const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem('jr-' + k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem('jr-' + k, JSON.stringify(v)) } catch { } } };
const opt = { size: 20, zoom: 1, dir: 'a', font: 'min', lead: '2.1', tap: true, furi: true, auto: true, ...ls.get('opt', {}) };
const saveOpt = () => ls.set('opt', opt);
let books = [], words = new Map(), ready = false;

// ---------- shelf
const COL = ['#1f3f73', '#8f2541', '#2d6358', '#b5791a', '#5d4a8c', '#33363d', '#a8472a', '#28708a'];
const cover = (title, c) => {
  const b = el('button', { className: 'cov', title }); b.style.setProperty('--c', c);
  b.innerHTML = '<svg viewBox="0 0 15 100" preserveAspectRatio="none" aria-hidden="true"><g stroke="#fff" stroke-opacity=".75" stroke-width=".7" fill="none" vector-effect="non-scaling-stroke"><path d="M6 0V100M6 5H15M6 35H15M6 65H15M6 95H15"/></g></svg>';
  b.append(el('span', { className: 'slip', lang: 'ja', textContent: title })); return b;
};
function drawBooks() {
  const box = $('books'); box.replaceChildren(); $('loading').hidden = ready; if (!ready) return;
  if (!books.length) {
    const t = el('div', {}, el('h2', { textContent: 'Put something on the shelf' }), el('p', { textContent: 'Add a PDF, a photo of a page, a Word file, or text you copied. Several PDFs can become one book. Then tap or highlight anything you do not know to see its furigana and its meaning in Japanese and English.' }), el('button', { className: 'go', textContent: 'Add reading', onclick: () => openAdd() }));
    const c = cover('日本語読本', COL[0]); c.tabIndex = -1; box.append(el('div', { className: 'empty' }, c, t)); return;
  }
  const g = el('div', { className: 'shelf' });
  for (const b of [...books].sort((x, y) => (y.opened || 0) - (x.opened || 0))) {
    const c = cover(b.title, COL[b.col % COL.length] || COL[0]); c.onclick = () => openBook(b.id); c.setAttribute('aria-label', 'Read ' + b.title);
    const i = el('i'); i.style.width = (b.n > 1 ? b.pos / (b.n - 1) * 100 : 100) + '%';
    g.append(el('div', { className: 'bk' }, c, el('div', { className: 'bar' }, i), el('div', { className: 'meta' }, el('span', { textContent: b.n > 1 ? `Page ${b.pos + 1} of ${b.n}` : '1 page' }), el('button', { className: 'bare', textContent: '⋯', ariaLabel: 'Details for ' + b.title, onclick: () => bookMenu(b.id) })), studyBtn(b)));
  }
  box.append(g);
}
// "Study in 3 minutes" keeps counting while the shelf is open
setInterval(() => { if (!$('home').hidden) document.querySelectorAll('.st').forEach(s => { const b = books.find(x => x.id === s.dataset.b); if (b) studyLabel(s, b) }) }, 15000);
function studyLabel(s, b) { s.textContent = Cards.label(b); s.classList.toggle('due', Cards.due(b)); return s }
const studyBtn = b => { const s = el('button', { className: 'st', ariaDescription: b.title, onclick: () => Cards.study(b) }); s.dataset.b = b.id; return studyLabel(s, b) };
function rubyNodes(pairs) { return pairs.map(([a, r]) => r && r !== a ? el('ruby', {}, a, el('rt', { textContent: r })) : document.createTextNode(a)) }
function drawWords() {
  const q = $('wordFind').value.trim().toLowerCase(), L = $('wordList'); L.replaceChildren();
  const list = [...words.values()].filter(w => !q || [w.t, w.read, w.base, w.ja, w.en].join(' ').toLowerCase().includes(q)).sort((a, b) => b.at - a.at);
  if (!list.length) L.append(el('p', { className: 'soft', style: 'padding:24px 0', textContent: q ? 'No saved word matches that.' : 'Everything you look up while reading is kept here.' }));
  for (const w of list.slice(0, 300)) L.append(el('div', { className: 'wd' }, el('b', { lang: 'ja' }, ...rubyNodes(w.t.length < 40 ? w.ruby || [[w.t, '']] : [[w.t.slice(0, 40) + '…', '']])), el('div', {}, el('p', { lang: 'ja', textContent: w.ja || '' }), el('p', { textContent: w.en || '' }), el('p', { className: 'soft', textContent: w.from || '' })), hear(w), el('button', { className: 'bare', textContent: '×', ariaLabel: 'Remove ' + w.t.slice(0, 20), onclick: () => Store.delWord(w.id) })));
}
const tab = w => { Speech.stop(); $('books').hidden = w; $('words').hidden = !w; $('tBooks').ariaPressed = !w; $('tWords').ariaPressed = w; if (w) drawWords() };
$('tBooks').onclick = () => tab(false); $('tWords').onclick = () => tab(true); $('wordFind').oninput = drawWords;
document.querySelectorAll('[data-x]').forEach(b => b.onclick = () => b.closest('dialog').close());

let menuId;
function bookMenu(id) { const b = books.find(x => x.id === id); menuId = id; $('bT').value = b.title; $('bErr').hidden = true; $('bDel').textContent = 'Delete book'; $('bInfo').textContent = `${b.n} page${b.n > 1 ? 's' : ''}. Added ${new Date(b.at).toLocaleDateString()}.${b.fc?.n ? ` Its ${b.fc.n} flash card word${b.fc.n > 1 ? 's' : ''} will be deleted with it.` : ''}`; $('dBook').showModal() }
const bAct = async f => { try { $('bErr').hidden = true; await f(); $('dBook').close() } catch (e) { $('bErr').textContent = e.message; $('bErr').hidden = false } };
$('bSave').onclick = () => bAct(() => Store.patch(menuId, { title: $('bT').value.trim() || 'Untitled' }));
$('bMore').onclick = () => { $('dBook').close(); openAdd(menuId) };
$('bDel').onclick = () => { if ($('bDel').textContent === 'Delete book') { $('bDel').textContent = 'Delete for good?'; return } bAct(() => Store.delBook(books.find(x => x.id === menuId))) };

// ---------- adding
let files = [], pasteTab = false, stop = null, titled = false;
function openAdd(into) {
  if (!stop) { files = []; titled = false; $('title').value = ''; $('aErr').hidden = true; pasteTab = false }
  $('into').replaceChildren(el('option', { value: '', textContent: 'A new book' }), ...books.map(b => el('option', { value: b.id, textContent: 'The end of ' + b.title }))); $('into').value = into || '';
  drawAdd(); if (!$('dAdd').open) $('dAdd').showModal();
}
function drawAdd() {
  const busy = !!stop, multi = files.length > 1, many = multi && $('many').checked && !$('into').value, has = pasteTab ? !!$('pt').value.trim() : files.length > 0;
  $('aFiles').ariaPressed = !pasteTab; $('aPaste').ariaPressed = pasteTab; $('aFiles').disabled = $('aPaste').disabled = busy;
  $('pFiles').hidden = pasteTab || files.length > 0; $('pList').hidden = pasteTab || !files.length || busy; $('pPaste').hidden = !pasteTab || busy;
  $('how').hidden = !multi || !!$('into').value; $('pInto').hidden = busy || !has || !books.length || many; $('pTitle').hidden = busy || !has || many || !!$('into').value;
  $('aGo').hidden = busy || !has; $('aStop').hidden = $('prog').hidden = !busy;
  $('flHead').textContent = files.length === 1 ? '1 file' : `${files.length} files`; $('flSort').hidden = !multi;
  $('fl').replaceChildren(...files.map((f, i) => { const mv = d => () => { files.splice(i + d, 0, files.splice(i, 1)[0]); drawAdd() }; return el('li', {}, el('em', { textContent: i + 1 }), el('span', { textContent: f.name }), multi ? el('button', { className: 'bare', textContent: '↑', ariaLabel: 'Move up', disabled: !i, onclick: mv(-1) }) : null, multi ? el('button', { className: 'bare', textContent: '↓', ariaLabel: 'Move down', disabled: i === files.length - 1, onclick: mv(1) }) : null, el('button', { className: 'bare', textContent: '×', ariaLabel: 'Remove', onclick: () => { files.splice(i, 1); drawAdd() } })) }));
}
function take(list) {
  const all = [...list], ok = all.filter(Importer.kind), no = all.filter(f => !Importer.kind(f));
  files = files.length ? [...files, ...Importer.sort(ok)] : Importer.sort(ok); pasteTab = false;
  if (!titled && files.length) $('title').value = Importer.guessTitle(files);
  $('aErr').hidden = !no.length; $('aErr').textContent = no.length ? `Left out ${no.map(f => f.name).join(', ')}. Only PDF, picture, .docx and text files can be added.` : ''; drawAdd();
}
$('addBtn').onclick = () => openAdd(); $('file').onchange = e => { take(e.target.files); e.target.value = '' }; $('flMore').onclick = () => $('file').click();
$('flSort').onclick = () => { files = Importer.sort(files); drawAdd() }; $('aFiles').onclick = () => { pasteTab = false; drawAdd() }; $('aPaste').onclick = () => { pasteTab = true; drawAdd(); $('pt').focus() };
$('pt').oninput = () => { ls.set('draft', $('pt').value.slice(0, 200000)); if (!titled) $('title').value = $('pt').value.trim().split('\n')[0].slice(0, 24); drawAdd() }; $('title').oninput = () => titled = true;
$('into').onchange = $('one').onchange = $('many').onchange = drawAdd;
addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('on') }); addEventListener('dragleave', () => $('drop').classList.remove('on'));
addEventListener('drop', e => { e.preventDefault(); $('drop').classList.remove('on'); if (e.dataTransfer.files.length && !stop) { if (!$('dAdd').open) openAdd(); take(e.dataTransfer.files) } });
$('aStop').onclick = () => stop?.abort(new Error('Stopped. Nothing was added.'));
$('aGo').onclick = async () => {
  stop = new AbortController(); $('aErr').hidden = true; const sig = stop.signal, warn = [];
  const prog = (t, x) => { $('progT').textContent = t; $('prog').querySelector('i').style.width = x * 100 + '%' }; prog('Starting', 0);
  const many = files.length > 1 && $('many').checked && !$('into').value && !pasteTab, into = books.find(b => b.id === $('into').value), title = $('title').value.trim() || 'Untitled'; drawAdd();
  let id, done = 0;
  try {
    for (const set of pasteTab ? [null] : many ? files.map(f => [f]) : [files]) {
      const B = set ? await Importer.read(set, prog, sig) : Importer.fromText($('pt').value); warn.push(...B.warn);
      if (into) { await Store.extend(into, B, x => prog('Saving', x)); id = into.id }
      else id = await Store.addBook({ title: many ? Importer.guessTitle(set) : title, col: Math.floor(Math.random() * COL.length), parts: B.parts, toc: B.toc.slice(0, 600) }, B.units, x => prog('Saving', x));
      done++;
    }
    if (pasteTab) { $('pt').value = ''; ls.set('draft', '') }
    stop = null; $('dAdd').close(); files = []; if (warn.length) note(warn[0]); if (!many) { if (into) { delete cache[id]; } await waitBook(id); openBook(id, into ? into.n : 0) }
  } catch (e) { stop = null; if (done) files = files.slice(done); $('aErr').textContent = e?.message || 'That file could not be added.'; $('aErr').hidden = false; drawAdd() }
};
const waitBook = async id => { for (let i = 0; i < 50 && !books.find(b => b.id === id); i++) await new Promise(r => setTimeout(r, 100)) };
let noteT; const note = (t, keep) => { $('note').textContent = t; $('note').hidden = false; clearTimeout(noteT); if (!keep) noteT = setTimeout(() => $('note').hidden = true, 8000) };

// ---------- reading
let bk = null, cur = 0, mode = 'text', unit = null, cache = {}, draw = 0;
const locate = (b, i) => { let k = 0; while (k < b.blocks.length - 1 && i >= b.blocks[k]) i -= b.blocks[k++]; return [k, i] };
async function block(b, k) { const c = cache[b.id] ||= {}; if (!c[k]) c[k] = Store.getBlock(b.id, k).catch(e => { delete c[k]; throw e }); return c[k] }
async function getUnit(b, i) { const [k, j] = locate(b, i); return (await block(b, k))[j] }
async function setUnit(b, i, v) { const [k, j] = locate(b, i), bl = await block(b, k); Object.assign(bl[j], v); await Store.setBlock(b.id, k, bl) }
// pages read by the first page reader that came out nearly empty are read again
const wantOCR = u => u.s === 'scan' || u.ocr === 1 && u.a >= 0 && u.p.join('').length < 60;
async function openBook(id, at) {
  const b = books.find(x => x.id === id); if (!b) return;
  bk = b; mode = 'text'; $('home').hidden = true; $('read').hidden = false; $('bkTitle').textContent = b.title; closeLook(); applyOpt(); Cards.open(id).catch(() => { });
  await show(Math.min(at ?? b.pos ?? 0, b.n - 1)); Store.patch(id, { opened: Date.now() }).catch(() => { });
}
$('back').onclick = () => { Speech.stop(); flush(); if (ocr) ocr.ctl.abort(); bk = null; pdfOpen?.then(p => p.pdf.destroy()).catch(() => { }); pdfOpen = null; $('read').hidden = true; $('home').hidden = false; closeLook(); drawBooks() };
let posT; const flush = () => { if (posT) { clearTimeout(posT); posT = null; Store.patch(bk.id, { pos: cur }).catch(() => { }) } };
async function show(i, keep) {
  const id = ++draw, b = bk; if (cur !== i) { clearTimeout(posT); posT = setTimeout(() => { posT = null; Store.patch(b.id, { pos: i }).catch(() => { }) }, 1500) }
  cur = i; $('slide').max = b.n; $('slide').value = i + 1; $('where').textContent = `${i + 1} / ${b.n}`; $('prev').disabled = !i; $('next').disabled = i >= b.n - 1;
  $('foot').hidden = b.n < 2;
  try { const u = await getUnit(b, i); if (id !== draw) return; unit = u } catch (e) { if (id === draw) { unit = null; $('stage').replaceChildren(ask(e.message, 'Try again', () => show(i))) } return }
  const hasPage = unit.a >= 0; $('modes').hidden = !hasPage; const m = hasPage ? mode : 'text'; $('mText').ariaPressed = m === 'text'; $('mPage').ariaPressed = m === 'page';
  $('pick').hidden = true; const y = $('stage').scrollTop;
  if (m === 'page') await drawPage(id); else drawText();
  if (id === draw) { $('stage').scrollTop = keep ? y : 0; if (i + 1 < b.n) getUnit(b, i + 1).catch(() => { }) }
}
const ask = (t, btn, fn, wait) => el('div', { className: 'ask' }, el('p', { textContent: t, className: wait ? 'wait' : '' }), btn ? el('button', { className: 'go', textContent: btn, onclick: fn }) : null);
function drawText() {
  const st = $('stage'); st.replaceChildren();
  if (wantOCR(unit)) {
    const busy = ocr?.i === cur && ocr.b === bk.id;
    if (busy) st.append(ask('Reading the words on this page', 'Stop', () => ocr.ctl.abort(), true));
    else if (unit.err || !opt.auto) st.append(ask(unit.err || 'This page is a picture. Turn it into text to change its size and look words up.', 'Turn into text', () => { delete unit.err; readPage(cur) }));
    else { readPage(cur); return }
    return;
  }
  const box = el('div', { id: 'text', lang: 'ja' }); if (!unit.p.length) { box.append(el('p', { className: 'soft', lang: 'en', textContent: unit.ocr ? 'No words were found on this page. If it does have words, see that the photo is upright and in focus.' : 'This page has no words on it.' })); if (unit.ocr) box.append(el('button', { textContent: 'Read this page again', onclick: () => $('oRedo').click() })) }
  const marks = opt.furi ? [...words.values()].filter(w => w.t.length <= 12 && w.ruby) : [];
  for (const p of unit.p) { const h = p.startsWith('# '), t = h ? p.slice(2) : p; box.append(el(h ? 'h3' : 'p', {}, ...marked(t, marks))) }
  st.append(box);
}
// Words already looked up get their furigana, only where they stand as whole words
function marked(t, marks) {
  const hit = marks.filter(w => t.includes(w.t)); if (!hit.length) return [t];
  const cut = Dict.segments(t), S = cut && new Set(cut), used = [];
  hit.sort((a, b) => b.t.length - a.t.length);
  for (const w of hit) for (let i = t.indexOf(w.t); i >= 0; i = t.indexOf(w.t, i + w.t.length)) { const e = i + w.t.length; if (S && !(S.has(i) && (S.has(e) || w.t.length > 2))) continue; if (used.every(u => e <= u[0] || i >= u[1])) used.push([i, e, w]) }
  used.sort((a, b) => a[0] - b[0]); const out = []; let at = 0;
  for (const [i, e, w] of used) { if (i > at) out.push(t.slice(at, i)); out.push(el('span', { className: 'k' + (look?.t === w.t ? ' now' : '') }, ...rubyNodes(w.ruby))); at = e }
  if (at < t.length) out.push(t.slice(at)); return out;
}

// original page
let pdfOpen = null;
async function partPdf(a) { if (pdfOpen?.key !== a) { pdfOpen?.then(p => p.pdf.destroy()).catch(() => { }); const p = Store.getFile(a).then(async f => ({ pdf: await Importer.openPdf(new Uint8Array(await f.arrayBuffer())) })); p.key = a; pdfOpen = p; p.catch(() => { if (pdfOpen === p) pdfOpen = null }) } return (await pdfOpen).pdf }
async function drawPage(id) {
  const st = $('stage'), part = bk.parts[unit.a], u = unit; if (!st.querySelector('#pg')) st.replaceChildren(ask('Opening the page', null, null, true));
  try {
    const W = Math.max(280, st.clientWidth - 32), pg = el('div', { id: 'pg' });
    if (part.k === 'img') { const url = URL.createObjectURL(await Store.getFile(part.a)), im = el('img', { src: url, alt: 'Original page' }); await im.decode(); URL.revokeObjectURL(url); const w = Math.min(W, 900) * opt.zoom; im.style.width = w + 'px'; pg.append(im) }
    else {
      const p = await (await partPdf(part.a)).getPage(u.n + 1), v0 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: Math.min(W, 900) / v0.width * opt.zoom }), dpr = Math.min(2, devicePixelRatio || 1), c = el('canvas', { width: v.width * dpr, height: v.height * dpr });
      c.style.width = v.width + 'px'; c.style.height = v.height + 'px'; pg.append(c); await p.render({ canvasContext: c.getContext('2d'), viewport: v, transform: [dpr, 0, 0, dpr, 0, 0] }).promise;
      if (id !== draw) return;
      if (u.s === 'ok' && !u.ocr) { const l = el('div', { className: 'textLayer', lang: 'ja' }); l.style.setProperty('--scale-factor', v.scale); pg.append(l); st.replaceChildren(pg); await pdfjsLib.renderTextLayer({ textContentSource: await p.getTextContent(), container: l, viewport: v, textDivs: [] }).promise }
    }
    if (id !== draw) return; st.replaceChildren(pg);
    if (wantOCR(u) || u.ocr) pg.after(el('p', { className: 'soft', style: 'text-align:center;margin:-60px 16px 80px', textContent: 'This page is a picture. Switch to Text to look words up.' }));
  } catch (e) { if (id === draw) st.replaceChildren(ask(e instanceof Error ? e.message : 'The original page could not be opened.', 'Try again', () => show(cur))) }
}

// scanned page -> text
let ocr = null;
async function pageImage(b, u) {
  const part = b.parts[u.a]; if (part.k === 'img') return Store.getFile(part.a);
  const p = await (await partPdf(part.a)).getPage(u.n + 1), v0 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: 2200 / Math.max(v0.width, v0.height) }), c = el('canvas', { width: v.width, height: v.height });
  await p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; return new Promise(r => c.toBlob(r, 'image/jpeg', .9));
}

async function readPage(i, quiet) {
  if (ocr) return; const b = bk, u = await getUnit(b, i); if (!wantOCR(u) || ocr || bk !== b) return;
  const me = ocr = { b: b.id, i, ctl: new AbortController() }, here = () => bk?.id === b.id && cur === i; if (here() && mode === 'text') drawText();
  try {
    me.ctl.signal.addEventListener('abort', () => Ocr.stop());
    const stopped = new Promise((_, no) => me.ctl.signal.addEventListener('abort', () => no({ code: 'cancelled' })));
    const show1 = x => { const w = $('stage').querySelector('.wait'); if (w && here()) w.textContent = x.read ? `Reading the words on this page, ${Math.round(x.read * 100)}%` : `Getting the page reader ready. This download happens only once. ${Math.round(x.load * 100)}%` };
    const p = await Promise.race([pageImage(b, u).then(img => Ocr.read(img, opt.dir, show1)), stopped]);
    ocr = null; await setUnit(b, i, { p, s: 'ok', ocr: 2 });
  } catch (e) {
    ocr = null; const c = e?.code;
    u.err = c === 'cancelled' ? 'Stopped. This page is still a picture.' : e instanceof Error ? e.message : 'This page could not be read. You can still see the original page.';
    if (quiet && !here()) delete u.err; if (here() && mode === 'text') drawText(); return;
  }
  if (here()) { if (mode === 'text') drawText() } 
  if (bk?.id !== b.id || !opt.auto) return;
  // get one page ahead of the reader, starting with the page in view
  for (const j of [cur, cur + 1]) if (j < b.n) { const n = await getUnit(b, j).catch(() => null); if (n && wantOCR(n) && !n.err) { if (mode === 'text') readPage(j, j !== cur); return } }
}

// controls
const turn = d => { if (bk && cur + d >= 0 && cur + d < bk.n) { closeLook(); goTo(cur + d) } };
async function goTo(i) { await show(i); if (opt.auto && mode === 'text' && !ocr && bk && i + 1 < bk.n && unit && !wantOCR(unit)) readPage(i + 1, true) }
$('prev').onclick = () => turn(-1); $('next').onclick = () => turn(1); $('slide').oninput = e => $('where').textContent = `${e.target.value} / ${bk.n}`; $('slide').onchange = e => { closeLook(); goTo(e.target.value - 1) };
addEventListener('keydown', e => { if (!bk || Cards.busy || document.querySelector('dialog[open]') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'ArrowRight' || e.key === 'PageDown') turn(1); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') turn(-1); else if (e.key === 'Escape') closeLook(); else return; e.preventDefault() });
$('studyBtn').onclick = () => Cards.study(bk);
$('mText').onclick = () => { mode = 'text'; closeLook(); show(cur) }; $('mPage').onclick = () => { mode = 'page'; closeLook(); show(cur) };
const inPage = () => mode === 'page' && unit?.a >= 0;
const size = d => { if (inPage()) { opt.zoom = Math.min(4, Math.max(.5, +(opt.zoom + d * .25).toFixed(2))); show(cur, true) } else { opt.size = Math.min(56, Math.max(14, opt.size + d * (opt.size >= 28 ? 4 : 2))); applyOpt() } saveOpt() };
$('less').onclick = () => size(-1); $('more').onclick = () => size(1);
function applyOpt() { const s = $('read').style; s.setProperty('--fs', opt.size + 'px'); s.setProperty('--lh', opt.lead); s.setProperty('--rf', `var(--${opt.font})`); $('oFont').value = opt.font; $('oDir').value = opt.dir; $('oLead').value = opt.lead; $('oTap').checked = opt.tap; $('oFuri').checked = opt.furi; $('oAuto').checked = opt.auto }
for (const [i, k, p] of [['oFont', 'font', 'value'], ['oLead', 'lead', 'value'], ['oDir', 'dir', 'value'], ['oTap', 'tap', 'checked'], ['oFuri', 'furi', 'checked'], ['oAuto', 'auto', 'checked']]) $(i).onchange = e => { opt[k] = e.target[p]; saveOpt(); applyOpt(); if (k !== 'tap' && k !== 'dir' && !inPage() && !ocr) show(cur, true) };
$('optBtn').onclick = () => { $('oEdit').hidden = !unit || wantOCR(unit); $('oRedo').hidden = !unit || unit.a < 0 || wantOCR(unit); $('dOpt').showModal() };
$('oEdit').onclick = () => { $('dOpt').close(); $('et').value = unit.p.join('\n'); $('dEdit').showModal() };
$('eSave').onclick = async () => { try { await setUnit(bk, cur, { ...(unit.ocr ? { ocr: 2 } : {}), p: $('et').value.split('\n').map(l => l.trimEnd()).filter(l => l.trim()) }); $('dEdit').close(); show(cur, true) } catch (e) { note(e.message) } };
$('oRedo').onclick = () => { $('dOpt').close(); if (ocr) return note('Another page is being read. Try again when it is done.'); mode = 'text'; Object.assign(unit, { s: 'scan' }); delete unit.err; readPage(cur) };
new ResizeObserver(() => { if (bk && $('stage').clientWidth && inPage() && $('stage').querySelector('#pg') && Math.abs($('stage').clientWidth - (+$('stage').dataset.w || 0)) > 40) { $('stage').dataset.w = $('stage').clientWidth; show(cur, true) } }).observe($('stage'));

// contents and search
$('tocBtn').onclick = $('where').onclick = () => { $('goN').max = bk.n; $('goN').value = cur + 1; $('find').value = ''; toc(); $('dToc').showModal() };
const jump = (u, ...k) => el('button', { onclick: () => { $('dToc').close(); closeLook(); goTo(u) } }, el('small', { textContent: u + 1 }), ...k);
function toc() { const t = bk.toc || []; $('tocMsg').textContent = t.length ? '' : 'This book has no chapter list.'; $('tocList').replaceChildren(...t.map(x => { const b = jump(x.u, x.t); b.style.paddingLeft = 4 + (x.d || 0) * 20 + 'px'; return b })) }
$('goForm').onsubmit = e => { e.preventDefault(); const n = Math.min(bk.n, Math.max(1, +$('goN').value || 1)); $('dToc').close(); closeLook(); goTo(n - 1) };
$('findForm').onsubmit = async e => {
  e.preventDefault(); const q = $('find').value.normalize('NFKC').trim().toLowerCase(), b = bk; if (!q) return toc(); $('tocList').replaceChildren(); $('tocMsg').textContent = 'Searching…'; let n = 0, i = 0, scans = 0;
  try { for (let k = 0; k < b.blocks.length && n < 200; k++) for (const u of await block(b, k)) { const at = i++; if (wantOCR(u)) scans++; for (const p of u.p) { const j = p.normalize('NFKC').toLowerCase().indexOf(q); if (j >= 0 && n < 200) { n++; const s = p.normalize('NFKC'); $('tocList').append(jump(at, (j > 14 ? '…' : '') + s.slice(Math.max(0, j - 14), j), el('mark', { textContent: s.slice(j, j + q.length) }), s.slice(j + q.length, j + q.length + 34))) } } } $('tocMsg').textContent = (n ? `${n}${n >= 200 ? ' or more' : ''} found.` : 'Not found.') + (scans ? ` ${scans} scanned pages have not been turned into text yet, so they were not searched.` : '') } catch (x) { $('tocMsg').textContent = x.message }
};

// ---------- looking up
let look = null, own = false, touchSel = null, handled = '';
const root = n => (n?.nodeType === 1 ? n : n?.parentElement)?.closest('#text p,#text h3,.textLayer');
const nodesOf = r => { const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT, n => n.parentElement.closest('rt') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT), a = []; while (w.nextNode()) a.push(w.currentNode); return a };
const textOf = r => Dict.tidy(nodesOf(r).map(n => n.data).join(''));
const offset = (r, node, off) => { let n = 0; const rg = document.createRange(); rg.selectNodeContents(r); try { rg.setEnd(node, off) } catch { return 0 } const f = rg.cloneContents(); f.querySelectorAll?.('rt').forEach(x => x.remove()); n = f.textContent.length; return n };
const clean = s => Dict.tidy(s).replace(/[\r\n]+/g, '').replace(/([^\x00-\x7f])\s+(?=[^\x00-\x7f])/g, '$1').trim();
function selected() {
  const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return null; const r = s.getRangeAt(0); if (!$('stage').contains(r.commonAncestorContainer)) return null;
  const f = r.cloneContents(); f.querySelectorAll('rt').forEach(x => x.remove()); const t = clean(f.textContent); if (!t) return null;
  const p = root(r.startContainer), all = p ? textOf(p) : t, at = p ? offset(p, r.startContainer, r.startOffset) : 0;
  return { t, all, at, rect: r.getBoundingClientRect() };
}
function charAt(x, y) {
  let n, o; if (document.caretPositionFromPoint) { const c = document.caretPositionFromPoint(x, y); n = c?.offsetNode; o = c?.offset } else { const c = document.caretRangeFromPoint?.(x, y); n = c?.startContainer; o = c?.startOffset }
  if (n?.nodeType !== 3 || n.parentElement.closest('rt')) { const rb = document.elementFromPoint(x, y)?.closest?.('ruby'); if (!rb) return null; n = rb.firstChild; o = 0; return { n, o } }
  const g = document.createRange();
  for (const k of [o, o - 1]) if (k >= 0 && k < n.length) { g.setStart(n, k); g.setEnd(n, k + 1); for (const r of g.getClientRects()) if (x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 4 && y <= r.bottom + 4) return { n, o: k } }
  return null;
}
function paint(r, s, e) {
  const g = document.createRange(); let at = 0, st = false; for (const n of nodesOf(r)) { if (!st && s < at + n.length) { g.setStart(n, s - at); st = true } if (st && e <= at + n.length) { g.setEnd(n, e - at); break } at += n.length }
  own = true; handled = clean(textOf(r).slice(s, e)); const q = getSelection(); q.removeAllRanges(); q.addRange(g); setTimeout(() => own = false, 80); return g.getBoundingClientRect();
}
async function tap(x, y) {
  const c = charAt(x, y); if (!c) return closeLook(); if (!opt.tap) return; const r = root(c.n); if (!r) return;
  const all = textOf(r), at = offset(r, c.n, c.o), w = await Dict.wordAt(all, at); if (!w || !r.isConnected) return;
  start({ t: all.slice(w.s, w.e).trim(), all, at: w.s, rect: paint(r, w.s, w.e), hits: w.hits });
}
let down = null;
$('stage').addEventListener('pointerdown', e => { const s = getSelection(); down = e.button || e.target.closest('button') ? null : { x: e.clientX, y: e.clientY, t: Date.now(), touch: e.pointerType !== 'mouse', sel: !s.isCollapsed && !own && touchSel } });
$('stage').addEventListener('scroll', () => { if (down?.touch) down = null });
addEventListener('pointercancel', () => down = null);
addEventListener('pointerup', e => {
  const d = down; down = null; if (!d) return; const still = Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7;
  setTimeout(() => { if (still && Date.now() - d.t < 500) { const s = getSelection(); if (d.touch && d.sel) return; if (s.isCollapsed || e.pointerType !== 'mouse') tap(e.clientX, e.clientY); else { const q = selected(); if (q && q.t !== look?.t) { handled = q.t; start(q) } } } else if (!d.touch) { const q = selected(); if (q) { handled = q.t; start(q) } } }, 20);
});
document.addEventListener('selectionchange', () => { if (own || !bk) return; clearTimeout(touchSel?.timer); const timer = setTimeout(() => { if (own || down && !down.touch) return; const q = selected(); touchSel = q && q.t !== handled ? q : null; $('pick').hidden = !touchSel }, 250); touchSel = touchSel ? Object.assign(touchSel, { timer }) : null });
$('pick').onpointerdown = e => e.preventDefault(); $('pick').onclick = () => { const q = touchSel; touchSel = null; $('pick').hidden = true; if (q) { handled = q.t; start(q) } };
function closeLook() { if (/^s/.test(Speech.now || '')) Speech.stop(); if (!look?.card) look?.ctl?.abort(); look = null; $('side').hidden = true; $('pick').hidden = true; $('stage').style.paddingBottom = ''; document.querySelectorAll('.now').forEach(x => x.classList.remove('now')) }
$('lClose').onclick = closeLook;
$('lCopy').onclick = async () => { const l = look; try { await navigator.clipboard.writeText([l.t, l.read, l.ja, l.en].filter(Boolean).join('\n')); $('lCopy').textContent = 'Copied' } catch { $('lCopy').textContent = 'Copy blocked' } setTimeout(() => $('lCopy').textContent = 'Copy', 1500) };
$('lSent').onclick = () => { const { all, at } = look; let s = at, e = at; while (s > 0 && !/[。！？!?]/.test(all[s - 1])) s--; while (e < all.length && !/[。！？!?]/.test(all[e])) e++; while (e < all.length && /[。！？!?」』）]/.test(all[e])) e++; const t = clean(all.slice(s, e)); if (t && t !== look.t) start({ t: t.slice(0, 600), all, at: s, rect: look.rect }) };

const kana = ruby => ruby.map(([a, r]) => r || a).join('');
// ---------- listening
const SPK = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5V5.5L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/></svg>';
const hear = w => { const k = 'w' + w.t, b = el('button', { className: 'bare hear', ariaLabel: 'Listen to ' + w.t.slice(0, 20), title: 'Listen', innerHTML: SPK, onclick: async () => { const e = await Speech.say(w.t, false, k, w.ruby); if (e) note(e) } }); b.dataset.k = k; b.ariaPressed = Speech.now === k; return b };
$('sGo').dataset.k = 's1'; $('sSlow').dataset.k = 's2';
const speak = async slow => { const l = look; if (!l) return; $('sErr').hidden = true; const e = await Speech.say(l.t, slow, slow ? 's2' : 's1', l.ruby); if (e && look === l) { $('sErr').textContent = e; $('sErr').hidden = false } };
$('sGo').onclick = () => speak(false); $('sSlow').onclick = () => speak(true);
let told = false;
Speech.onState((k, s) => {
  document.querySelectorAll('[data-k]').forEach(b => { const on = b.dataset.k === k, t = b.querySelector('.lb'); b.ariaPressed = on; if (t) t.textContent = on ? 'Stop' : /2$/.test(b.dataset.k) ? 'Slowly' : 'Listen' });
  const w = !s ? '' : s.load !== undefined ? `Getting the voice ready, ${Math.round(s.load * 100)}%.${s.again ? '' : ' This download happens only once.'}` : 'Preparing the voice…', kind = (k || '')[0], c = document.querySelector('#sMain .vw');
  $('sWait').textContent = w; $('sWait').hidden = !w || kind !== 's'; if (c) { c.textContent = w; c.hidden = !w || kind !== 'c' }
  $('oWait').textContent = kind === 'v' ? w : ''; if (kind === 'w' && w) { note(w, true); told = true } else if (told) { told = false; $('note').hidden = true }
});
Speech.pick = opt.say || 'own';
Speech.onVoices(() => { const s = $('oVoice'), v = Speech.voices; s.replaceChildren(el('option', { value: 'own', textContent: 'Natural voice' }), ...v.map(x => el('option', { value: x.voiceURI, textContent: x.name.replace(/^Microsoft /, '') + ' (this device)' }))); s.value = v.some(x => x.voiceURI === opt.say) ? opt.say : 'own' });
const sample = slow => async () => { $('oErr').textContent = ''; const e = await Speech.say('今日は、いい天気ですね。ゆっくり本を読みましょう。', slow, slow ? 'v2' : 'v1', [['今日', 'きょう'], ['は、いい', ''], ['天気', 'てんき'], ['ですね。ゆっくり', ''], ['本', 'ほん'], ['を', ''], ['読', 'よ'], ['みましょう。', '']]); $('oErr').textContent = e };
$('oTry').dataset.k = 'v1'; $('oTrySlow').dataset.k = 'v2'; $('oTry').onclick = sample(false); $('oTrySlow').onclick = sample(true);
$('oVoice').onchange = e => { opt.say = Speech.pick = e.target.value; saveOpt(); Speech.stop() }; $('dOpt').addEventListener('close', () => Speech.stop());

function drawLook() {
  const l = look; if (!l) return; const long = l.t.length > 14; $('side').hidden = false;
  $('hw').className = long ? 'long' : ''; $('hw').replaceChildren(...rubyNodes(l.ruby || [[l.t, '']])); $('rd').textContent = l.read || ''; $('rd').hidden = !l.read || l.read === l.t;
  Cards.look(l); $('sSay').hidden = l.t.length > 600; if (!l.busy && l.ruby) Speech.prepare(l.t, l.ruby);
  $('lInfo').textContent = l.info || ''; $('lInfo').hidden = !l.info;
  const f = (id, v) => { $(id).textContent = v || (l.busy ? id === 'dEn' && l.long ? 'Translating' : 'Looking' : '—'); $(id).classList.toggle('wait', !v && !!l.busy) }; f('dJa', l.ja); $('jaBox').hidden = !l.ja && !l.senses?.length && !!l.parts?.length; if (!l.ja && !l.busy) $('dJa').textContent = 'The free dictionary has no Japanese definition for this. Try Weblio below.'; f('dEn', l.en || (l.senses?.length ? ' ' : '')); $('enBox').hidden = !l.en && !l.busy && !l.senses?.length; $('dEn').hidden = !l.en && !!l.senses?.length; $('lWeb').hidden = l.t.length > 20; $('lWeb').href = 'https://www.weblio.jp/content/' + encodeURIComponent(l.look || l.t);
  $('dSense').replaceChildren(...(l.senses || []).map(s => el('li', { textContent: s }))); $('dSense').hidden = !l.senses?.length;
  $('dNoteBox').hidden = !l.note; $('dNote').textContent = l.note || ''; $('partBox').hidden = !l.parts?.length; $('partH').textContent = l.senses?.length ? 'Other words written this way' : 'Word by word';
  $('parts').replaceChildren(...(l.parts || []).map(p => el('div', {}, el('b', { lang: 'ja', textContent: p[0] }), el('i', { lang: 'ja', textContent: p[1] !== p[0] ? p[1] : '' }), el('p', { lang: 'ja', textContent: p[2] }), p[3] ? el('p', { textContent: p[3] }) : null)));
  $('lErr').hidden = !l.err; $('lErr').textContent = l.err || ''; $('lSent').hidden = long && /[。！？]$/.test(l.t);
}
async function start(q, fresh) {
  if (!q.t || q.t === look?.t && !fresh && !look.err) return; if (!look?.card || fresh) look?.ctl?.abort(); document.querySelectorAll('.now').forEach(x => x.classList.remove('now')); $('pick').hidden = true;
  const l = look = { book: bk.id, t: q.t, all: q.all, at: q.at, rect: q.rect, ctl: new AbortController() }, live = () => look === l; $('side').scrollTop = 0; $('sErr').hidden = true; if (/^s/.test(Speech.now || '')) Speech.stop(); Speech.warm();
  if (l.t.length > 600) { l.err = 'That is a long passage. Highlight up to about 600 characters at a time.'; drawLook(); reveal(l); return }
  const old = words.get(l.t);
  if (old && !fresh) { Object.assign(l, { ruby: old.ruby, read: old.read, info: old.info, ja: old.ja, en: old.en, senses: old.senses, note: old.note, parts: old.parts, look: old.look }); drawLook(); reveal(l); return }
  l.busy = true; drawLook(); reveal(l);
  const tr = (l.long = l.t.length > 14 || /[。！？、]/.test(l.t)) ? Promise.race([translate(l.t), new Promise(r => setTimeout(r, 90000, ''))]) : null, hits = q.hits?.length ? q.hits : await Dict.lookup(l.t).catch(() => []);
  if (hits.length) {
    const top = hits[0]; l.look = top.head; l.senses = top.en; l.ja = top.ja.map((x, i, a) => a.length > 1 ? '①②③'[i] + x : x).join('\n'); l.info = [top.head !== l.t ? `${top.head}（${top.read}）` : '', top.pos].filter(Boolean).join(', ');
    l.ruby = Dict.furi(l.t, top.head, top.read); l.read = top.head === l.t ? top.read : kana(l.ruby);
    const more = hits.slice(1).slice(0, 3); l.parts = more.map(h => [h.head, h.read, h.ja[0] || '', h.en[0]]); 
  } else {
    const bits = await Dict.split(l.t); if (!live()) return; l.ruby = []; const seen = new Set(); l.parts = [];
    for (const b of bits) { const h = b.hits[0]; l.ruby.push(...(h ? Dict.furi(b.t, h.head, h.read) : [[b.t, '']])); if (h && !seen.has(h.head) && l.parts.length < 24) { seen.add(h.head); l.parts.push([h.head, h.read, h.ja[0] || '', h.en[0]]) } }
    l.read = kana(l.ruby); if (l.parts.length) l.note = 'Readings and meanings come word by word from the dictionary, so check them against the sentence.';
  }
  if (tr) { if (live()) drawLook(); l.en = await tr || '' }
  l.busy = false; if (!live()) return; if (!hits.length && !l.parts.length && !l.en) l.err = 'This is not in the free dictionary. It may be a name or a new word.'; drawLook(); reveal(l); if (!l.err) keep(l);
}
// Some browsers can translate on the device for free. Elsewhere there is only the word list.
let trans;
async function translate(t) {
  if (!('Translator' in self)) return ''; const lang = { sourceLanguage: 'ja', targetLanguage: 'en' };
  try { if (!trans) { if (await Translator.availability(lang) === 'unavailable') return ''; trans = Translator.create(lang) } return await (await trans).translate(t) } catch { trans = null; return '' }
}
const keep = l => Cards.update(l) || Store.setWord({ t: l.t, ruby: l.ruby ? l.ruby : null, read: l.read || '', info: l.info || '', ja: l.ja || '', en: l.en || l.senses?.[0] || '', senses: l.senses || [], note: l.note || '', look: l.look || '', parts: l.parts || [], from: bk?.title || '', at: Date.now() }).catch(e => note(e.message));
// On a phone the panel covers the lower half, so lift the line being read above it
function reveal(l) { if (innerWidth >= 900 || !l.rect) return; const st = $('stage'); st.style.paddingBottom = '50vh'; requestAnimationFrame(() => { if (look !== l) return; const sel = getSelection(); if (sel.rangeCount && !sel.isCollapsed) l.rect = sel.getRangeAt(0).getBoundingClientRect(); else { const m = document.querySelector('.now'); if (!m) return; l.rect = m.getBoundingClientRect() } const top = $('side').getBoundingClientRect().top; if (l.rect.bottom > top - 16) st.scrollBy({ top: l.rect.bottom - top + 40 }) }) }

// ---------- backup and offline
$('backBtn').onclick = () => { $('kMsg').textContent = ''; $('dKeep').showModal() };
const script = src => new Promise((ok, no) => { const e = el('script', { src, onload: ok, onerror: no }); document.head.append(e) }), zip = async () => { if (!self.JSZip) await script('jszip.min.js') };
const kAct = async f => { for (const b of ['kSave', 'kLoad', 'kOff']) $(b).disabled = true; try { await f() } catch (e) { $('kMsg').textContent = e?.message || 'That did not work. Try again.' } for (const b of ['kSave', 'kLoad', 'kOff']) $(b).disabled = false };
$('kSave').onclick = () => kAct(async () => { await zip(); const b = await Store.backup(p => $('kMsg').textContent = `Preparing, ${Math.round(p)}%`), d = new Date(), u = URL.createObjectURL(b); el('a', { href: u, download: `japanese-reader-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.zip` }).click(); setTimeout(() => URL.revokeObjectURL(u), 60000); $('kMsg').textContent = 'Backup saved to your downloads.' });
$('kLoad').onclick = () => $('kFile').click();
$('kFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) kAct(async () => { await zip(); const n = await Store.restore(f, p => $('kMsg').textContent = `Restoring, ${Math.round(p)}%`); cache = {}; $('kMsg').textContent = `Restored ${n} book${n === 1 ? '' : 's'}.` }) };
$('kOff').onclick = () => kAct(async () => { if (!('serviceWorker' in navigator)) throw new Error('This browser cannot keep the app for offline use.'); await navigator.serviceWorker.ready; const L = [...Array(40)].map((_, i) => `${i}.json.gz`).concat(['pdf.min.js', 'pdf.worker.min.js', 'cmaps.json', 'jszip.min.js', 'pdf-lib.min.js', 'Batch%201/ort.wasm.min.js', 'Batch%201/ort-wasm-simd-threaded.mjs', 'Batch%201/ort-wasm.gz', 'Batch%201/ndl-layout.onnx', 'Batch%203/ndl-line30.onnx', 'Batch%202/ndl-line100.onnx', 'Batch%201/ndl-chars.json', 'voice-1.gz', 'voice-2.gz', 'voice-3.gz', 'voice-4.gz', 'voice-5.gz']), c = await caches.open('jr-data-1'); let i = 0; for (const f of L) { $('kMsg').textContent = `Downloading, ${Math.round(i++ / L.length * 100)}%`; if (!await c.match(f)) await c.add(f) } $('kMsg').textContent = 'Ready. The app now works without a connection.' });
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => { });

// ---------- flash cards
Cards.init({ el, opt, saveOpt, icon: SPK, note: t => note(t), ruby: rubyNodes, current: () => look, leave: closeLook, back: w => { if (w === 'home') drawBooks() } });

// ---------- start
$('pt').value = ls.get('draft', '');
(async () => {
  try {
    await Store.init();
    await Store.watch(list => { books = list; ready = true; if (bk) bk = list.find(b => b.id === bk.id) || bk; else drawBooks() }, list => {
      const before = words; words = new Map(list.map(w => [w.t, w])); if (!$('words').hidden) drawWords();
      if (bk && !inPage() && !ocr && unit && opt.furi && list.some(w => w.t.length <= 12 && w.ruby && !before.get(w.t)?.ruby && unit.p.some(p => p.includes(w.t)))) { const y = $('stage').scrollTop; drawText(); $('stage').scrollTop = y }
    });
  } catch (e) { $('loading').textContent = e.message }
})();
}
