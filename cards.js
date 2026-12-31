// Flash cards. Every book has its own deck. Each word, phrase or sentence in a deck has three cards
// (red, yellow, green) for Japanese on front and three more for English on front, and each moves through the schedule on its own.
const Cards = (() => {
  const MIN = 6e4, HOUR = 36e5, DAY = 864e5;
  const AGAIN = 2 * MIN, PASSED = [3 * MIN, 5 * MIN, 10 * MIN, 30 * MIN, HOUR, DAY, 3 * DAY, 5 * DAY, 10 * DAY, 15 * DAY, 30 * DAY];
  // A card is {s: passes in a row, due: time, a: 1 while its last answer was "Again"}
  const fresh = now => [0, 1, 2].map(() => ({ s: 0, due: now, a: 0 }));
  // Same-day steps may be taken as early as you like. Once a card waits a day or longer, passing it well before its day is practice only:
  // it keeps its step and its date, because the long gap is what tests the memory. "Again" always starts it over.
  const EARLY = 30, practice = (c, now) => c.s > 5 && c.due - now > PASSED[c.s - 1] * .2;
  const wait = c => PASSED[Math.min(c.s, PASSED.length - 1)];
  const answer = (c, ok, now) => ok ? { s: Math.min(c.s + 1, PASSED.length), due: now + wait(c), a: 0 } : { s: 0, due: now + AGAIN, a: 1 };
  const NAMES = ['Red', 'Yellow', 'Green'];
  const span = ms => { const f = (n, u) => `${n} ${u}${n === 1 ? '' : 's'}`; return ms < HOUR ? f(Math.max(1, Math.round(ms / MIN)), 'minute') : ms < DAY ? f(Math.round(ms / HOUR), 'hour') : f(Math.round(ms / DAY), 'day') };
  const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return s < 3600 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : span(ms) };

  let H, deck = null, load = null, S = null, kept = {}, seen = new Map(), dirty = false, tick, from, opener; // H: helpers from app.js, S: the session on screen
  const $ = id => document.getElementById(id);

  // ---- which side is on the front, for the whole deck: Japanese or English. The first side's cards are i.c, the second's i.e
  const KEY = { ja: 'c', en: 'e' }, faceOf = book => H.opt.face?.[book] === 'en' ? 'en' : 'ja', side = (i, f) => i[KEY[f]]?.length === 3 ? i[KEY[f]] : fresh(i.at || 0);
  // meanings sometimes quote Japanese, which would give the answer away
  const plain = s => String(s || '').replace(/[（(][^()（）]*[\u3040-\u30ff\u3400-\u9fff][^()（）]*[)）]/g, '').replace(/[「『“"]?[\u3040-\u30ff\u3400-\u9fff々ー]+[」』”"]?/g, '…').replace(/\s{2,}/g, ' ').trim();
  const english = i => { const L = (i.en || i.senses?.length ? [i.en, ...(i.senses || [])] : [(i.parts || []).map(p => plain(p[3] || '').split(/[;；]/)[0]).filter(Boolean).join(' / ')]).map(plain).filter(x => /[A-Za-z0-9]/.test(x)); return [...new Set(L)] };
  const usable = (d, f) => [...d.items.values()].filter(i => f === 'ja' || english(i).length);

  // ---- decks
  async function open(book) {
    if (deck?.book === book) return deck;
    if (load?.book !== book) { const p = Store.getCards(book).then(list => (deck = { book, items: new Map(list.map(i => [i.t, i])) })).finally(() => { if (load === p) load = null }); p.book = book; load = p }
    return load;
  }
  const all = (d, f = faceOf(d.book)) => usable(d, f).flatMap(i => side(i, f).map((c, k) => ({ i, k, c })));
  const dueNow = (d, f) => { const now = Date.now(); return all(d, f).filter(x => x.c.due <= now).length };
  // The shelf shows when a book is ready to study without loading its deck
  const soon = (d, f) => { const a = all(d, f); return a.length ? Math.min(...a.map(x => x.c.due)) : 0 }, sum = d => Store.patch(d.book, { fc: { n: d.items.size, nx: soon(d, 'ja'), ex: soon(d, 'en') } }).catch(() => { });
  const content = l => ({ t: l.t, ruby: l.ruby || null, read: l.read || '', ja: l.ja || '', en: l.en || '', senses: l.senses || [], parts: l.ja || l.en || l.senses?.length ? [] : l.parts || [] });

  // ---- the button in the definition panel
  function look(l) {
    const b = $('lCard'), d = deck?.book === l.book ? deck : null, has = d?.items.has(l.t); l.card = !!has;
    b.hidden = !l.book || l.t.length > 600; b.disabled = !d || !has && !(l.ja || l.en || l.senses?.length || l.parts?.length);
    b.textContent = has ? 'Remove from flash cards' : 'Add to flash cards'; b.classList.toggle('in', !!has);
    if (!d && l.book && !l.asked) { l.asked = 1; open(l.book).then(() => H.current() === l && look(l), () => { if (H.current() === l) b.textContent = 'Flash cards could not be loaded' }) }
  }
  const dropped = new Map();
  async function toggle() {
    const l = H.current(), d = deck; if (!l || d?.book !== l.book) return; const k = d.book + '/' + l.t, old = d.items.get(l.t), now = Date.now();
    if (old) { d.items.delete(l.t); dropped.set(k, { c: old.c, ...(old.e ? { e: old.e } : {}) }) } else d.items.set(l.t, { ...content(l), at: now, ...(dropped.get(k) || { c: fresh(now) }) });
    look(l);
    try { old ? await Store.delCard(d.book, l.t) : await Store.setCard(d.book, d.items.get(l.t)); await sum(d) }
    catch (e) { if (old) d.items.set(l.t, old); else d.items.delete(l.t); if (H.current() === l) look(l); H.note(e.message) }
  }
  // A definition that finishes, or is explained again, after the card was made is copied to the card
  function update(l) { const d = deck; if (d?.book !== l.book) return; const i = d.items.get(l.t); if (!i) return; Object.assign(i, content(l)); Store.setCard(d.book, i).catch(() => { }) }

  // ---- study session
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a };
  async function study(book) {
    from = $('read').hidden ? 'home' : 'read'; opener = document.activeElement; H.leave(); $(from).hidden = true; $('study').hidden = false; $('sTitle').textContent = book.title; $('sTitle').lang = 'ja'; S = null; kept = {}; seen = new Map(); head(); face(H.el('p', { className: 'soft', textContent: 'Opening your flash cards…' }));
    deck = deck?.book === book.id && from === 'read' ? deck : null;   // from the shelf, read again in case another device was used
    try { await open(book.id) } catch (e) { return face(H.el('h2', { textContent: 'Your flash cards could not be loaded' }), H.el('p', { textContent: e.message }), H.el('button', { className: 'go', textContent: 'Try again', onclick: () => { $('study').hidden = true; $(from).hidden = false; study(book) } })) }
    if ($('study').hidden) return; begin();
  }
  function begin() {
    const now = Date.now(), list = all(deck).filter(x => x.c.due <= now || x.c.a);
    // red cards first, then yellow, then green, so the same word does not come up three times in a row
    S = { left: [0, 1, 2].flatMap(k => shuffle(list.filter(x => x.k === k))), total: list.length, done: 0, cur: null, back: false, undo: null, list: false };
    next();
  }
  // Continuing instead of resting: the next cards, soonest due first, are brought forward, up to 30 at a time.
  // Those already done early on this visit come last, so pressing Continue again brings different cards.
  const tag = x => faceOf(deck.book) + '|' + x.k + '|' + x.i.t;
  function more() {
    const list = all(deck).sort((a, b) => (seen.get(tag(a)) || 0) - (seen.get(tag(b)) || 0) || a.c.due - b.c.due).slice(0, EARLY).map(x => ({ ...x, early: true }));
    S = { left: list, total: list.length, done: 0, cur: null, back: false, undo: null, list: false }; next();
  }
  function setFace(f) {
    const was = faceOf(deck.book); if (was === f) return; Speech.stop(); if (S) { S.back = false; S.list = false } kept[was] = S; H.opt.face = { ...H.opt.face, [deck.book]: f }; H.saveOpt();
    if (kept[f]?.left.length) { S = kept[f]; next() } else begin();
  }
  const card = x => side(x.i, faceOf(deck.book))[x.k], put = (x, v) => { const f = faceOf(deck.book); x.i[KEY[f]] = side(x.i, f).map((c, k) => k === x.k ? v : c) };
  function next() {
    S.back = false; const now = Date.now(), last = S.undo?.x.i, ready = S.left.filter(x => x.early || card(x).due <= now);
    // cards answered "Again" come back as soon as their two minutes are up
    S.cur = ready.find(x => card(x).a && x.i !== last) || ready.find(x => x.i !== last) || ready[0] || null; draw();
  }
  function rate(ok) {
    const x = S?.cur; if (!x || !S.back) return; Speech.stop(); const was = card(x), now = Date.now(), d = deck, early = x.early, same = ok && practice(was, now); if (!same) put(x, answer(was, ok, now)); S.undo = { x, was, ok, early, at: S.left.indexOf(x) };
    if (early) { seen.set(tag(x), (seen.get(tag(x)) || 0) + 1); if (!ok) x.early = false }
    if (ok) { S.left.splice(S.undo.at, 1); S.done++ }
    if (!same) save(d, x.i); next();
  }
  function undo() { const u = S.undo; if (!u) return; Speech.stop(); put(u.x, u.was); u.x.early = u.early; if (u.early) seen.set(tag(u.x), seen.get(tag(u.x)) - 1); if (u.ok) { S.left.splice(u.at, 0, u.x); S.done-- } S.undo = null; S.cur = u.x; S.back = true; save(deck, u.x.i); draw() }
  const save = (d, i) => { dirty = true; Store.setCard(d.book, i).catch(e => H.note('Your last answer was not saved. ' + e.message)) };
  const face = (...k) => $('sMain').replaceChildren(H.el('div', { className: 'msg' }, ...k));
  function head() {
    const on = S && S.total && !S.list; $('sBar').hidden = !on; $('sCount').textContent = on ? `${S.done} of ${S.total} passed` : ''; if (on) $('sBar').firstChild.style.width = S.done / S.total * 100 + '%';
    $('sUndo').hidden = !S?.undo || S.list; $('sList').hidden = !deck?.items.size; $('sList').textContent = S?.list ? 'Back to study' : 'All cards'; sides();
  }
  function sides() {
    const show = $('sFace').hidden = !S || !deck?.items.size; if (show) return; const f = faceOf(deck.book);
    for (const [id, k, t] of [['fJa', 'ja', 'Japanese on front'], ['fEn', 'en', 'English on front']]) { const n = dueNow(deck, k); $(id).ariaPressed = f === k; $(id).replaceChildren(t, ...(n ? [H.el('b', { textContent: n, title: `${n} card${n === 1 ? '' : 's'} due` })] : [])) }
  }
  function draw() {
    clearInterval(tick); head(); const { el } = H, now = Date.now(); if (S.list) return listing();
    if (S.cur) return show();
    if (dirty) { dirty = false; sum(deck) }
    if (!deck.items.size) return face(el('h2', { textContent: 'No flash cards yet' }), el('p', { textContent: 'While reading this book, look up a word, phrase or sentence, then choose “Add to flash cards” in the definition panel. Each one gives you three cards to study.' }));
    const many = n => `${n} card${n === 1 ? '' : 's'}`, time = el('p', { className: 'time', role: 'timer' }), rest = el('button', { id: 'sRest', textContent: 'Rest', onclick: close }), two = b => el('div', { className: 'two' }, rest, b);
    if (S.left.length) { // only cards answered "Again" are left
      const due = Math.min(...S.left.map(x => card(x).due)), n = S.left.length, f = () => { const m = due - Date.now(); if (m <= 0) { clearInterval(tick); next() } else { const r = dueNow(deck); time.textContent = clock(m); go.textContent = r ? `Study ${many(r)} now` : 'Continue now'; sides() } }, go = el('button', { className: 'go', id: 'sMore', onclick: () => { if (dueNow(deck)) return begin(); for (const x of S.left) x.early = true; next() } });
      face(el('h2', { textContent: 'You’re all caught up for now' }), el('p', { textContent: `Only ${many(n)} you marked “Again” ${n === 1 ? 'is' : 'are'} left. ${n === 1 ? 'It comes' : 'They come'} back when the clock reaches zero. Would you like to rest, or continue now?` }), time, two(go)); f(); if (!S.cur) tick = setInterval(f, 500); return;
    }
    if (!all(deck).length) return face(el('h2', { textContent: 'No English meanings yet' }), el('p', { textContent: 'None of the words in this deck has an English meaning to show on the front. Choose “Japanese on front” to study them.' }));
    const b = el('button', { className: 'go', id: 'sMore', onclick: () => dueNow(deck) ? begin() : more() }), why = el('p', { className: 'soft', textContent: 'Continuing brings your next cards forward. If a card is waiting a day or longer, “Passed” is then only practice and it keeps its date, unless its day is nearly here. “Again” always starts it over.' });
    const f = () => { const n = dueNow(deck); time.textContent = n ? `${many(n)} ready` : 'Next card in ' + clock(soon(deck, faceOf(deck.book)) - Date.now()); b.textContent = n ? `Study ${many(n)} now` : 'Continue studying'; why.hidden = !!n; sides() };
    face(el('h2', { textContent: 'You’re all caught up!' }), el('p', { textContent: `${S.total ? `You passed ${S.total === 1 ? 'the card' : `all ${S.total} cards`}. ` : ''}Would you like to rest, or continue studying?` }), time, two(b), why); f(); tick = setInterval(f, 1000);
  }
  function show() {
    const { el } = H, x = S.cur, i = x.i, E = faceOf(deck.book) === 'en', now = Date.now(), n = i.t.length, size = n <= 4 ? 'xl' : n <= 10 ? 'l' : n <= 30 ? 'm' : 's', c = el('div', { className: 'fc c' + x.k, tabIndex: -1 });
    const word = ruby => el('div', { className: 'w ' + size, lang: 'ja' }, ...(ruby ? H.ruby(i.ruby || [[i.t, '']]) : [i.t])), tag = el('span', { className: 'tag', textContent: `${NAMES[x.k]} card` });
    if (!S.back) { c.classList.add('front'); c.append(tag, E ? meaning(i) : word(false), el('button', { className: 'flip', textContent: 'Show answer', onclick: flip })); Speech.prepare(i.t, i.ruby); c.onclick = e => { if (!e.target.closest('button')) flip() } }
    else {
      const say = (slow, k, ...kids) => { const b = el('button', { className: 'hear', ariaPressed: false, onclick: async () => { const e = await Speech.say(i.t, slow, k, i.ruby); if (e) H.note(e) } }, ...kids); b.dataset.k = k; return b }, spk = el('span'); spk.innerHTML = H.icon;
      const listen = el('div', { className: 'say' }, say(false, 'c1', spk, el('span', { className: 'lb', textContent: 'Listen' })), say(true, 'c2', el('span', { className: 'lb', textContent: 'Slowly' })));
      const ja = i.ja.split('\n').filter(Boolean), en = i.senses.length ? [...(i.en && !i.senses.includes(i.en) ? [i.en] : []), ...i.senses] : i.en ? [i.en] : [];
      const box = el('div', { className: 'defs' }, ...ja.map(s => el('p', { lang: 'ja', className: 'ja', textContent: s })), en.length > 1 ? el('ol', {}, ...en.map(s => el('li', { textContent: s }))) : en.length ? el('p', { textContent: en[0] }) : null, ...i.parts.map(p => el('p', {}, el('b', { lang: 'ja', textContent: p[0] + (p[1] && p[1] !== p[0] ? `（${p[1]}）` : '') }), ' ' + (p[3] || p[2]))));
      c.append(tag, word(true), listen, el('p', { className: 'soft vw', hidden: true, role: 'status' }), E ? el('i', { className: 'grow' }) : box, el('div', { className: 'rate' }, el('button', { className: 'ag', onclick: () => rate(false) }, 'Again', el('small', { textContent: span(AGAIN) })), el('button', { className: 'ok', onclick: () => rate(true) }, 'Passed', el('small', { textContent: practice(card(x), now) ? `practice, still due in ${span(card(x).due - now)}` : span(wait(card(x))) }))));
    }
    $('sMain').replaceChildren(c); $('sMain').scrollTop = 0; c.focus({ preventScroll: true });
  }
  const meaning = i => { const L = english(i); return H.el('div', { className: 'w en ' + (L.join('').length <= 40 ? 'm' : 's') }, ...(L.length > 1 ? [H.el('ol', {}, ...L.map(s => H.el('li', { textContent: s })))] : L)) };
  const flip = () => { if (S?.cur && !S.back) { S.back = true; show() } };
  function listing() {
    const { el } = H, now = Date.now(), L = el('div', { className: 'deck' }, el('h2', { textContent: `${deck.items.size} in this deck` }), el('p', { className: 'soft', textContent: 'Each one has three cards for each side you study. The times show when each card is due next.' }));
    for (const i of [...deck.items.values()].sort((a, b) => b.at - a.at)) L.append(el('div', { className: 'it' }, el('b', { lang: 'ja' }, ...H.ruby(i.ruby || [[i.t, '']])), el('button', { className: 'bare', textContent: 'Remove', ariaLabel: 'Remove ' + i.t.slice(0, 20), onclick: e => drop(i, e.target) }), ...[['ja', 'Japanese on front'], ['en', 'English on front']].map(([f, t]) => f === 'en' && !english(i).length ? null : el('p', { className: 'chips' }, el('small', { textContent: t }), ...side(i, f).map((c, k) => el('span', { className: 'chip c' + k, title: NAMES[k] + ' card', textContent: c.due <= now ? 'now' : span(c.due - now) }))))));
    $('sMain').replaceChildren(L);
  }
  async function drop(i, b) {
    if (b.textContent === 'Remove') { b.textContent = 'Remove for good?'; return } const d = deck; b.disabled = true;
    try { await Store.delCard(d.book, i.t) } catch (e) { b.disabled = false; return H.note(e.message) }
    d.items.delete(i.t); const n = S.left.length; S.left = S.left.filter(x => x.i !== i); S.total -= n - S.left.length; if (S.cur?.i === i) S.cur = null; if (S.undo?.x.i === i) S.undo = null; for (const o of Object.values(kept)) if (o && o !== S) { const m = o.left.length; o.left = o.left.filter(x => x.i !== i); o.total -= m - o.left.length; if (o.undo?.x.i === i) o.undo = null } sum(d); if (!d.items.size) S.list = false; if (S.list) draw(); else next();
  }
  function close() { clearInterval(tick); Speech.stop(); if (dirty) { dirty = false; sum(deck) } S = null; $('study').hidden = true; $(from).hidden = false; H.back(from); opener?.isConnected && opener.focus?.() }

  function init(h) {
    H = h; $('lCard').onclick = toggle; $('sBack').onclick = close; $('sUndo').onclick = undo; $('fJa').onclick = () => setFace('ja'); $('fEn').onclick = () => setFace('en'); $('sList').onclick = () => { if (!S) return; Speech.stop(); S.list = !S.list; if (S.list) draw(); else if (S.cur) draw(); else next() };
    addEventListener('keydown', e => {
      if ($('study').hidden || !S || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return; const btn = e.target.closest?.('button');
      if (e.key === 'Escape') close(); else if (S.list) return; else if ((e.key === ' ' || e.key === 'Enter') && !btn && !S.back) flip(); else if (e.key === '1') rate(false); else if (e.key === '2') rate(true); else return; e.preventDefault();
    });
  }
  // Shelf button text for a book
  const nextOf = b => faceOf(b.id) === 'en' ? b.fc.ex ?? 0 : b.fc.nx, label = b => !b.fc?.n ? 'Study' : nextOf(b) <= Date.now() ? 'Study now' : `Study in ${span(nextOf(b) - Date.now())}`;
  return { init, due: b => !!b.fc?.n && nextOf(b) <= Date.now(), look, update, study, open, label, forget: () => { deck = null }, get busy() { return !$('study').hidden }, _: { answer, fresh, PASSED, AGAIN, practice, english } };
})();
