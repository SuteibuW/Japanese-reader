// Keeps books and looked-up words in this browser (IndexedDB). Nothing is sent anywhere.
const Store = (() => {
  let db, onB, onW; const T = ['books', 'text', 'words', 'files'];
  const wrap = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(say(r.error)) });
  const say = e => new Error(e?.name === 'QuotaExceededError' ? 'This device has no room left for books. Delete one you have finished, then try again.' : 'That could not be saved in this browser. If you are in a private window, use a normal one.');
  const os = (t, m = 'readonly') => db.transaction(t, m).objectStore(t);
  const get = (t, k) => wrap(os(t).get(k)), all = t => wrap(os(t).getAll());
  const run = (t, f) => new Promise((ok, no) => { const x = db.transaction(t, 'readwrite'); f(x.objectStore(t)); x.oncomplete = () => ok(); x.onerror = x.onabort = () => no(say(x.error)) });
  const put = (t, v, k) => run(t, s => s.put(v, k)), del = (t, k) => run(t, s => s.delete(k));
  async function init() {
    db = await new Promise((ok, no) => { const r = indexedDB.open('japanese-reader', 1); r.onupgradeneeded = () => { r.result.createObjectStore('books', { keyPath: 'id' }); r.result.createObjectStore('words', { keyPath: 'id' }); r.result.createObjectStore('text'); r.result.createObjectStore('files') }; r.onsuccess = () => ok(r.result); r.onerror = () => no(say(r.error)) });
    navigator.storage?.persist?.().catch(() => { });
  }
  const eB = async () => onB?.(await all('books')), eW = async () => onW?.(await all('words'));
  const watch = async (b, w) => { onB = b; onW = w; await eW(); await eB() };
  const rid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const putFile = async blob => { const id = rid('f'); await put('files', { type: blob.type, data: await blob.arrayBuffer() }, id); return id };
  const dropFile = id => del('files', id).catch(() => { });
  const getFile = async id => { const f = await get('files', id); if (!f) throw new Error('The original page is not on this device.'); return new Blob([f.data], { type: f.type }) };
  function blocks(units) {
    const out = []; let b = null, size = 0;
    for (const u of units) { const n = JSON.stringify(u).length; if (!b || b.length >= 40 || size + n > 60000) { out.push(b = []); size = 0 } b.push(u); size += n }
    return out;
  }
  const key = (id, i) => id + '/' + String(i).padStart(4, '0');
  const putBlocks = (id, from, bl) => run('text', s => bl.forEach((b, i) => s.put(b, key(id, from + i))));
  async function addBook(meta, units) { const id = rid('k'), bl = blocks(units); await putBlocks(id, 0, bl); await put('books', { ...meta, id, n: units.length, blocks: bl.map(b => b.length), pos: 0, at: Date.now(), opened: Date.now() }); await eB(); return id }
  async function extend(book, B) {
    const bl = blocks(B.units.map(u => ({ ...u, a: u.a < 0 ? -1 : u.a + (book.parts || []).length }))); await putBlocks(book.id, book.blocks.length, bl);
    await patch(book.id, { n: book.n + B.units.length, blocks: [...book.blocks, ...bl.map(b => b.length)], parts: [...(book.parts || []), ...B.parts], toc: [...(book.toc || []), ...B.toc.map(t => ({ ...t, u: t.u + book.n }))].slice(0, 600) });
  }
  const patch = async (id, d) => { await new Promise((ok, no) => { const x = db.transaction('books', 'readwrite'), s = x.objectStore('books'), r = s.get(id); r.onsuccess = () => { if (r.result) s.put({ ...r.result, ...d }) }; x.oncomplete = ok; x.onerror = x.onabort = () => no(say(x.error)) }); await eB() };
  const getBlock = async (id, i) => { const b = await get('text', key(id, i)); if (!b) throw new Error('This part of the book is missing from this device.'); return b };
  const setBlock = (id, i, u) => put('text', u, key(id, i));
  async function delBook(b) { await del('books', b.id); await run('text', s => { b.blocks.forEach((_, i) => s.delete(key(b.id, i))); s.delete(range(b.id)) }); for (const p of b.parts || []) if (p.a) await dropFile(p.a); await eB() }
  const setWord = async w => { await put('words', { ...w, id: w.t }); await eW() }, delWord = async id => { await del('words', id); await eW() };
  // Flash cards sit beside their book's text, so backups include them
  const ck = (b, t) => b + '/~' + t, range = b => IDBKeyRange.bound(b + '/~', b + '/~\uffff');
  const getCards = b => wrap(os('text').getAll(range(b))), setCard = (b, i) => put('text', i, ck(b, i.t)), delCard = (b, t) => del('text', ck(b, t));
  // One zip file with everything, to keep safe or carry to another device
  async function backup(prog) {
    const z = new JSZip(), ks = await wrap(os('files').getAllKeys()), tk = await wrap(os('text').getAllKeys()), text = {};
    for (const k of tk) text[k] = await get('text', k);
    z.file('library.json', JSON.stringify({ app: 'japanese-reader', v: 1, books: await all('books'), words: await all('words'), text }), { compression: 'DEFLATE' });
    for (const k of ks) { const f = await get('files', k); z.file('files/' + k + (f.type === 'application/pdf' ? '.pdf' : '.jpg'), f.data) }
    return z.generateAsync({ type: 'blob', streamFiles: true }, m => prog(m.percent));
  }
  async function restore(file, prog) {
    let z, d; try { z = await JSZip.loadAsync(file); d = JSON.parse(await z.file('library.json').async('string')); if (d.app !== 'japanese-reader') throw 0 } catch { throw new Error('That is not a Japanese Reader backup file.') }
    const fs = Object.values(z.files).filter(f => !f.dir && f.name.startsWith('files/')); let i = 0;
    for (const f of fs) { prog(i++ / fs.length * 100); const n = f.name.slice(6); await put('files', { type: n.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg', data: await f.async('arraybuffer') }, n.replace(/\.\w+$/, '')) }
    await run('text', s => Object.entries(d.text).forEach(([k, v]) => s.put(v, k))); await run('words', s => d.words.forEach(w => s.put(w))); await run('books', s => d.books.forEach(b => s.put(b))); await eW(); await eB(); return d.books.length;
  }
  return { init, watch, putFile, dropFile, getFile, addBook, extend, patch, getBlock, setBlock, delBook, setWord, delWord, getCards, setCard, delCard, backup, restore };
})();
