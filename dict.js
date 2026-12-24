// Dictionary: JMdict (EDRDG) with Japanese WordNet definitions, in 40 files, plus rules that turn an inflected form back into its dictionary form.
const Dict = (() => {
  const N = 40, files = {};
  const hash = k => (k.charCodeAt(0) * 31 + (k.length > 1 ? k.charCodeAt(1) : 0)) % N;
  const load = i => files[i] ||= fetch(`dict/${i}.json.gz`).then(async r => { if (!r.ok) throw 0; const b = await r.arrayBuffer(), h = new Uint8Array(b, 0, 2); return h[0] === 31 && h[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).json() : new Response(b).json() }).catch(() => { delete files[i]; return {} });

  // rule: [ending, replacement, type the inflected form has, type the result must have]
  const R = [];
  const add = (a, b, i, o) => R.push([a, b, i, o]);
  const rows = { う: 'わいえお', く: 'かきけこ', ぐ: 'がぎげご', す: 'さしせそ', つ: 'たちてと', ぬ: 'なにねの', ぶ: 'ばびべぼ', む: 'まみめも', る: 'らりれろ' };
  const ta = { う: 'った', く: 'いた', ぐ: 'いだ', す: 'した', つ: 'った', ぬ: 'んだ', ぶ: 'んだ', む: 'んだ', る: 'った' };
  const neg = p => { add(p[0] + 'ない', p[1], 'ai', p[2]); for (const e of ['ず', 'ぬ', 'ずに', 'ねば', 'んで', 'ん']) add(p[0] + e, p[1], '', p[2]) };
  const ren = p => {
    add(p[0] + 'ます', p[1], 'masu', p[2]); add(p[0] + 'たい', p[1], 'ai', p[2]); add(p[0] + 'やすい', p[1], 'ai', p[2]); add(p[0] + 'にくい', p[1], 'ai', p[2]);
    add(p[0] + 'がたい', p[1], 'ai', p[2]); add(p[0] + 'すぎる', p[1], 'v1', p[2]); add(p[0] + '過ぎる', p[1], 'v1', p[2]); add(p[0] + '始める', p[1], 'v1', p[2]); add(p[0] + '続ける', p[1], 'v1', p[2]); add(p[0] + '出す', p[1], 'v5', p[2]);
    for (const e of ['ながら', 'つつ', 'そう', 'なさい', '']) add(p[0] + e, p[1], 'stem', p[2]);
  };
  const past = (t, b, o) => { const te = t.slice(0, -1) + (t.endsWith('だ') ? 'で' : 'て'); for (const e of ['', 'ら', 'り']) add(t + e, b, '', o); add(te, b, 'te', o); add(te.slice(0, -1) + (te.endsWith('で') ? 'じゃう' : 'ちゃう'), b, 'v5', o); add(te.slice(0, -1) + (te.endsWith('で') ? 'どく' : 'とく'), b, 'v5', o) };
  for (const u in rows) {
    const [a, i, e, o] = rows[u];
    neg([a, u, 'v5']); ren([i, u, 'v5']); past(ta[u], u, 'v5');
    add(a + 'れる', u, 'v1', 'v5'); add(a + 'せる', u, 'v1', 'v5'); add(a + 'される', u, 'v1', 'v5');
    add(e + 'る', u, 'v1', 'v5'); add(e + 'ば', u, '', 'v5'); add(e, u, '', 'v5'); add(o + 'う', u, '', 'v5');
  }
  past('行った', '行く', 'v5'); past('いった', 'いく', 'v5');
  neg(['', 'る', 'v1']); ren(['', 'る', 'v1']); past('た', 'る', 'v1');
  add('られる', 'る', 'v1', 'v1'); add('させる', 'る', 'v1', 'v1'); add('れば', 'る', '', 'v1'); add('よう', 'る', '', 'v1'); add('ろ', 'る', '', 'v1'); add('よ', 'る', '', 'v1');
  neg(['し', 'する', 'vs']); ren(['し', 'する', 'vs']); past('した', 'する', 'vs');
  add('される', 'する', 'v1', 'vs'); add('させる', 'する', 'v1', 'vs'); add('できる', 'する', 'v1', 'vs'); add('出来る', 'する', 'v1', 'vs'); add('すれば', 'する', '', 'vs'); add('しよう', 'する', '', 'vs'); add('しろ', 'する', '', 'vs'); add('せよ', 'する', '', 'vs'); add('せず', 'する', '', 'vs'); add('せずに', 'する', '', 'vs'); add('する', '', 'vs', 'vs');
  for (const [k, ki, ko] of [['来る', '来', '来'], ['くる', 'き', 'こ']]) { neg([ko, k, 'vk']); ren([ki, k, 'vk']); past(ki + 'た', k, 'vk'); add(ko + 'られる', k, 'v1', 'vk'); add(ko + 'させる', k, 'v1', 'vk'); add(ko + 'よう', k, '', 'vk'); add(ko + 'い', k, '', 'vk') }
  for (const [e, t] of [['く', 'te'], ['くて', 'te'], ['かった', ''], ['かったら', ''], ['ければ', ''], ['さ', ''], ['そう', ''], ['くない', 'ai'], ['かろう', ''], ['き', ''], ['すぎる', 'v1'], ['くなる', 'v5']]) add(e, 'い', t, 'ai');
  for (const e of ['ません', 'ました', 'まして', 'ましょう', 'ませんでした', 'ましたら']) add(e, 'ます', '', 'masu');
  for (const [e, t] of [['いる', 'v1'], ['る', 'v1'], ['おる', 'v5'], ['ある', 'v5'], ['おく', 'v5'], ['しまう', 'v5'], ['くる', 'vk'], ['来る', 'vk'], ['いく', 'v5'], ['行く', 'v5'], ['みる', 'v1'], ['くれる', 'v1'], ['もらう', 'v5'], ['いただく', 'v5'], ['あげる', 'v1'], ['ください', ''], ['は', ''], ['も', ''], ['から', '']]) for (const x of 'てで') add(x + e, x, t, 'te');

  function bases(s) {
    const out = [{ w: s, t: null }], seen = new Set([s + '|']);
    for (let i = 0; i < out.length && out.length < 260; i++) {
      const { w, t } = out[i];
      for (const [a, b, inn, o] of R) {
        if (t !== null && inn !== t) continue;
        if (!w.endsWith(a) || w.length <= a.length - (b ? 1 : 0) && !b) continue;
        const n = w.slice(0, w.length - a.length) + b, k = n + '|' + o;
        if (!n || n === w && a === b || seen.has(k)) continue;
        if (a === '' && w.length < 2 && !/\p{Script=Han}/u.test(w)) continue;
        seen.add(k); out.push({ w: n, t: o });
      }
    }
    return out;
  }
  const fits = (cls, t) => t === null || cls.split(' ').includes(t);
  const unpack = (k, r) => ({ head: r[0] || k, read: r[1] || k, cls: r[2], pos: r[3], en: r[4], score: r[5], ja: r[6] || [] });

  // Entries for exactly this string, or for the dictionary form behind it.
  async function lookup(s) {
    s = s.normalize('NFKC').trim();
    if (!s || s.length > 20) return [];
    const bs = bases(s).filter(b => !['te', 'masu', 'stem'].includes(b.t));
    const got = await Promise.all(bs.map(async b => ((await load(hash(b.w)))[b.w] || []).map(r => unpack(b.w, r)).filter(r => fits(r.cls, b.t)).map(r => ({ ...r, exact: b.t === null }))));
    const rank = e => e.score + (e.exact ? (s.length < 2 ? 500 : 15) : 0), seen = new Set(), res = [];
    for (const e of got.flat().sort((a, b) => rank(b) - rank(a))) { const k = e.head + e.read + e.en[0]; if (!seen.has(k)) { seen.add(k); res.push(e) } }
    return res.slice(0, 6);
  }
  const seg = window.Intl?.Segmenter ? new Intl.Segmenter('ja', { granularity: 'word' }) : null;
  const JP = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々〆ヶA-Za-z0-9Ａ-Ｚａ-ｚ０-９]/u;
  async function longest(text, st) {
    let end = st; while (end < text.length && end - st < 14 && JP.test(text[end])) end++;
    for (let e = end; e > st; e--) { const hits = await lookup(text.slice(st, e)); if (hits.length) return { s: st, e, hits } }
    return null;
  }
  // The word around a tapped character: longest dictionary match that covers it.
  async function wordAt(text, at) {
    if (!JP.test(text[at] || '')) return null;
    const a = Math.max(0, at - 24), bit = text.slice(a, at + 24);
    const marks = seg ? [...seg.segment(bit)].map(x => [a + x.index, a + x.index + x.segment.length]) : [[at, at + 1]];
    const i = marks.findIndex(m => m[0] <= at && at < m[1]);
    let best = null;
    for (let j = i; j >= Math.max(0, i - 3); j--) {
      if (j < i && !JP.test(text[marks[j][1] - 1])) break;
      const m = await longest(text, marks[j][0]);
      if (m && m.e > at && (!best || m.e - m.s > best.e - best.s)) best = m;
    }
    return best || { s: marks[i][0], e: marks[i][1], hits: [] };
  }
  // A sentence cut into dictionary words, longest match first
  async function split(text) {
    const out = [], starts = new Set(segments(text) || []); let i = 0;
    while (i < text.length) {
      if (!JP.test(text[i])) { out.push({ t: text[i++], hits: [] }); continue }
      let m = await longest(text, i); if (m && m.e - m.s === 1 && !/\p{Script=Han}/u.test(text[i])) m = null;
      let e = m ? m.e : i + 1; if (!m) while (e < text.length && JP.test(text[e]) && !starts.has(e)) e++;
      out.push({ t: text.slice(i, e), hits: m?.hits || [] }); i = e;
    }
    return out;
  }
  const segments = t => seg ? [...seg.segment(t)].map(x => x.index).concat(t.length) : null;

  // PDFs often store look-alike codes: radicals for kanji, and upright forms of punctuation. Always one character for one.
  const TW = { '⻑': '長', '⻄': '西', '⻘': '青', '⻝': '食', '⻫': '斉', '⻭': '歯', '⻲': '亀', '⻩': '黄', '⻨': '麦', '⻤': '鬼', '⻁': '虎', '⺠': '民', '⺟': '母', '⻛': '風', '⻣': '骨', '⾼': '高' };
  const tidy = s => s.replace(/[\u2E80-\u2FDF\uFE10-\uFE4F]/g, c => { const n = TW[c] || c.normalize('NFKC'); return n.length !== 1 ? c : n === ',' ? '、' : n === '.' ? '。' : n === '(' ? '（' : n === ')' ? '）' : n === '!' ? '！' : n === '?' ? '？' : n });
  const hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
  // 食べた + 食べる/たべる -> [["食","た"],["べた",""]]
  function furi(surface, head, read) {
    read = read.split('、')[0];
    const bits = head.split(/([\p{Script=Han}々〆ヶ]+)/u).filter(Boolean), isK = b => /[\p{Script=Han}々〆ヶ]/u.test(b);
    const m = hira(read).match(new RegExp('^' + bits.map(b => isK(b) ? '(.+?)' : '(' + hira(b).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')').join('') + '$'));
    if (!m) return head === surface ? [[surface, read]] : [[surface, '']];
    const out = []; let pos = 0;
    bits.forEach((b, i) => { if (isK(b) && surface.startsWith(b, pos)) { out.push([b, m[i + 1]]); pos += b.length } else if (!isK(b)) { let k = 0; while (k < b.length && surface[pos + k] === b[k]) k++; if (k) out.push([b.slice(0, k), '']); pos += k } });
    if (pos < surface.length) out.push([surface.slice(pos), '']);
    return out;
  }
  // "食[た]べた" -> pairs, only if it matches the source text once the readings are removed
  function parseRuby(s, surface) {
    const out = []; let last = 0;
    for (const m of s.matchAll(/([\p{Script=Han}々〆ヶヵ0-9０-９〇]+)\[([ぁ-ゖァ-ヺー・]+)\]/gu)) { if (m.index > last) out.push([s.slice(last, m.index), '']); out.push([m[1], hira(m[2])]); last = m.index + m[0].length }
    if (last < s.length) out.push([s.slice(last), '']);
    const flat = x => x.normalize('NFKC').replace(/\s/g, '');
    return flat(out.map(x => x[0]).join('')) === flat(surface) ? out : null;
  }
  return { lookup, wordAt, split, segments, furi, parseRuby, bases, tidy };
})();
