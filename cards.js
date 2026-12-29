// Flash cards. Every book has its own deck. Each word, phrase or sentence in a deck has three cards
// (red, yellow, green), and each of those moves through the schedule on its own.
const Cards = (() => {
  const MIN = 6e4, HOUR = 36e5, DAY = 864e5;
  const AGAIN = 2 * MIN, PASSED = [3 * MIN, 5 * MIN, 10 * MIN, 30 * MIN, HOUR, DAY, 3 * DAY, 5 * DAY, 10 * DAY, 15 * DAY, 30 * DAY];
  // A card is {s: passes in a row, due: time, a: 1 while its last answer was "Again"}
  const fresh = now => [0, 1, 2].map(() => ({ s: 0, due: now, a: 0 }));
  const wait = c => PASSED[Math.min(c.s, PASSED.length - 1)];
  const answer = (c, ok, now) => ok ? { s: Math.min(c.s + 1, PASSED.length), due: now + wait(c), a: 0 } : { s: 0, due: now + AGAIN, a: 1 };
  const NAMES = ['Red', 'Yellow', 'Green'];
  const span = ms => { const f = (n, u) => `${n} ${u}${n === 1 ? '' : 's'}`; return ms < HOUR ? f(Math.max(1, Math.round(ms / MIN)), 'minute') : ms < DAY ? f(Math.round(ms / HOUR), 'hour') : f(Math.round(ms / DAY), 'day') };
  const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return s < 3600 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : span(ms) };

  let H, deck = null, load = null, S = null, tick, from, opener; // H: helpers from app.js, S: the session on screen
  const $ = id => document.getElementById(id);

  // ---- decks
  async function open(book) {
    if (deck?.book === book) return deck;
    if (load?.book !== book) { const p = Store.getCards(book).then(list => (deck = { book, items: new Map(list.map(i => [i.t, i])) })).finally(() => { if (load === p) load = null }); p.book = book; load = p }
    return load;
  }
  const all = d => [...d.items.values()].flatMap(i => i.c.map((c, k) => ({ i, k, c })));
  // The shelf shows when a book is ready to study without loading its deck
  const sum = d => { const a = all(d); return Store.patch(d.book, { fc: { n: d.items.size, nx: a.length ? Math.min(...a.map(x => x.c.due)) : 0 } }).catch(() => { }) };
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
    if (old) { d.items.delete(l.t); dropped.set(k, old.c) } else d.items.set(l.t, { ...content(l), at: now, c: dropped.get(k) || fresh(now) });
    look(l);
    try { old ? await Store.delCard(d.book, l.t) : await Store.setCard(d.book, d.items.get(l.t)); await sum(d) }
    catch (e) { if (old) d.items.set(l.t, old); else d.items.delete(l.t); if (H.current() === l) look(l); H.note(e.message) }
  }
  // A definition that finishes, or is explained again, after the card was made is copied to the card
  function update(l) { const d = deck; if (d?.book !== l.book) return; const i = d.items.get(l.t); if (!i) return; Object.assign(i, content(l)); Store.setCard(d.book, i).catch(() => { }) }

  // ---- study session
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a };
  async function study(book) {
    from = $('read').hidden ? 'home' : 'read'; opener = document.activeElement; H.leave(); $(from).hidden = true; $('study').hidden = false; $('sTitle').textContent = book.title; $('sTitle').lang = 'ja'; S = null; head(); face(H.el('p', { className: 'soft', textContent: 'Opening your flash cards…' }));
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
  const card = x => x.i.c[x.k];
  function next() {
    S.back = false; const now = Date.now(), last = S.undo?.x.i, ready = S.left.filter(x => card(x).due <= now);
    // cards answered "Again" come back as soon as their two minutes are up
    S.cur = ready.find(x => card(x).a && x.i !== last) || ready.find(x => x.i !== last) || ready[0] || null; draw();
  }
  function rate(ok) {
    const x = S?.cur; if (!x || !S.back) return; const was = card(x), now = Date.now(), d = deck; x.i.c = x.i.c.map((c, k) => k === x.k ? answer(c, ok, now) : c); S.undo = { x, was, ok, at: S.left.indexOf(x) };
    if (ok) { S.left.splice(S.undo.at, 1); S.done++ }
    save(d, x.i); next();
  }
  function undo() { const u = S.undo; if (!u) return; u.x.i.c = u.x.i.c.map((c, k) => k === u.x.k ? u.was : c); if (u.ok) { S.left.splice(u.at, 0, u.x); S.done-- } S.undo = null; S.cur = u.x; S.back = true; save(deck, u.x.i); draw() }
  const save = (d, i) => { S.dirty = true; Store.setCard(d.book, i).catch(e => H.note('Your last answer was not saved. ' + e.message)) };
  const face = (...k) => $('sMain').replaceChildren(H.el('div', { className: 'msg' }, ...k));
  function head() {
    const on = S && S.total && !S.list; $('sBar').hidden = !on; $('sCount').textContent = on ? `${S.done} of ${S.total} passed` : ''; if (on) $('sBar').firstChild.style.width = S.done / S.total * 100 + '%';
    $('sUndo').hidden = !S?.undo || S.list; $('sList').hidden = !deck?.items.size; $('sList').textContent = S?.list ? 'Back to study' : 'All cards';
  }
  function draw() {
    clearInterval(tick); head(); const { el } = H, now = Date.now(); if (S.list) return listing();
    if (S.cur) return show();
    if (S.dirty) { S.dirty = false; sum(deck) }
    if (!deck.items.size) return face(el('h2', { textContent: 'No flash cards yet' }), el('p', { textContent: 'While reading this book, look up a word, phrase or sentence, then choose “Add to flash cards” in the definition panel. Each one gives you three cards to study.' }));
    if (S.left.length) { // waiting for cards answered "Again"
      const due = Math.min(...S.left.map(x => card(x).due)), t = el('p', { className: 'time' }), n = S.left.length; const f = () => { const m = due - Date.now(); if (m <= 0) { clearInterval(tick); next() } else t.textContent = clock(m) }; 
      face(el('h2', { textContent: n === 1 ? '1 card is coming back' : `${n} cards are coming back` }), t, el('p', { textContent: `You chose “Again” for ${n === 1 ? 'it' : 'them'}. The session is finished once every card is passed.` })); f(); tick = setInterval(f, 500); return;
    }
    const due = Math.min(...all(deck).map(x => x.c.due)), t = el('p', { className: 'time' }), b = el('button', { className: 'go', textContent: 'Study now', hidden: true, onclick: begin });
    const f = () => { const r = all(deck).filter(x => x.c.due <= Date.now()).length; t.textContent = r ? `${r} card${r === 1 ? ' is' : 's are'} ready` : 'Next card in ' + clock(due - Date.now()); b.hidden = !r };
    face(el('h2', { textContent: S.total ? 'Session complete' : 'Nothing to review right now' }), S.total ? el('p', { textContent: `You passed ${S.total === 1 ? 'the card' : `all ${S.total} cards`} in this session.` }) : null, t, b); f(); tick = setInterval(f, 1000);
  }
  function show() {
    const { el } = H, x = S.cur, i = x.i, n = i.t.length, size = n <= 4 ? 'xl' : n <= 10 ? 'l' : n <= 30 ? 'm' : 's', c = el('div', { className: 'fc c' + x.k, tabIndex: -1 });
    const word = ruby => el('div', { className: 'w ' + size, lang: 'ja' }, ...(ruby ? H.ruby(i.ruby || [[i.t, '']]) : [i.t])), tag = el('span', { className: 'tag', textContent: `${NAMES[x.k]} card` });
    if (!S.back) { c.classList.add('front'); c.append(tag, word(false), el('button', { className: 'flip', textContent: 'Show answer', onclick: flip })); c.onclick = e => { if (!e.target.closest('button')) flip() } }
    else {
      const ja = i.ja.split('\n').filter(Boolean), en = i.senses.length ? [...(i.en && !i.senses.includes(i.en) ? [i.en] : []), ...i.senses] : i.en ? [i.en] : [];
      const box = el('div', { className: 'defs' }, ...ja.map(s => el('p', { lang: 'ja', className: 'ja', textContent: s })), en.length > 1 ? el('ol', {}, ...en.map(s => el('li', { textContent: s }))) : en.length ? el('p', { textContent: en[0] }) : null, ...i.parts.map(p => el('p', {}, el('b', { lang: 'ja', textContent: p[0] + (p[1] && p[1] !== p[0] ? `（${p[1]}）` : '') }), ' ' + (p[3] || p[2]))));
      c.append(tag, word(true), box, el('div', { className: 'rate' }, el('button', { className: 'ag', onclick: () => rate(false) }, 'Again', el('small', { textContent: span(AGAIN) })), el('button', { className: 'ok', onclick: () => rate(true) }, 'Passed', el('small', { textContent: span(wait(card(x))) }))));
    }
    $('sMain').replaceChildren(c); $('sMain').scrollTop = 0; c.focus({ preventScroll: true });
  }
  const flip = () => { if (S?.cur && !S.back) { S.back = true; show() } };
  function listing() {
    const { el } = H, now = Date.now(), L = el('div', { className: 'deck' }, el('h2', { textContent: `${deck.items.size} in this deck` }), el('p', { className: 'soft', textContent: 'Each one has three cards. The times show when each card is due next.' }));
    for (const i of [...deck.items.values()].sort((a, b) => b.at - a.at)) L.append(el('div', { className: 'it' }, el('b', { lang: 'ja' }, ...H.ruby(i.ruby || [[i.t, '']])), el('button', { className: 'bare', textContent: 'Remove', ariaLabel: 'Remove ' + i.t.slice(0, 20), onclick: e => drop(i, e.target) }), el('p', { className: 'chips' }, ...i.c.map((c, k) => el('span', { className: 'chip c' + k, title: NAMES[k] + ' card', textContent: c.due <= now ? 'now' : span(c.due - now) })))));
    $('sMain').replaceChildren(L);
  }
  async function drop(i, b) {
    if (b.textContent === 'Remove') { b.textContent = 'Remove for good?'; return } const d = deck; b.disabled = true;
    try { await Store.delCard(d.book, i.t) } catch (e) { b.disabled = false; return H.note(e.message) }
    d.items.delete(i.t); const n = S.left.length; S.left = S.left.filter(x => x.i !== i); S.total -= n - S.left.length; if (S.cur?.i === i) S.cur = null; if (S.undo?.x.i === i) S.undo = null; sum(d); if (!d.items.size) S.list = false; if (S.list) draw(); else next();
  }
  function close() { clearInterval(tick); if (S?.dirty) sum(deck); S = null; $('study').hidden = true; $(from).hidden = false; H.back(from); opener?.isConnected && opener.focus?.() }

  function init(h) {
    H = h; $('lCard').onclick = toggle; $('sBack').onclick = close; $('sUndo').onclick = undo; $('sList').onclick = () => { if (!S) return; S.list = !S.list; if (S.list) draw(); else if (S.cur) draw(); else next() };
    addEventListener('keydown', e => {
      if ($('study').hidden || !S || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return; const btn = e.target.closest?.('button');
      if (e.key === 'Escape') close(); else if (S.list) return; else if ((e.key === ' ' || e.key === 'Enter') && !btn && !S.back) flip(); else if (e.key === '1') rate(false); else if (e.key === '2') rate(true); else return; e.preventDefault();
    });
  }
  // Shelf button text for a book
  const label = b => !b.fc?.n ? 'Study' : b.fc.nx <= Date.now() ? 'Study now' : `Study in ${span(b.fc.nx - Date.now())}`;
  return { init, look, update, study, open, label, forget: () => { deck = null }, get busy() { return !$('study').hidden }, _: { answer, fresh, PASSED, AGAIN } };
})();
