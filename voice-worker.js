// Speaks Japanese on this device. Voice: Kokoro-82M (Apache-2.0), jf_alpha. Pitch accent: Open JTalk with NAIST-JDIC. See the licence notes.
importScripts('Batch%201/ort.wasm.min.js');
const HOME = new URL('Batch%201/', location.href).href;
const PARTS = ["voice-1.gz", "voice-2.gz", "voice-3.gz", "voice-4.gz", "voice-5.gz"], PIECE = 15.6e6, BYTES = 77775421, SIZES = [["accent", 104370], ["dict", 13702320], ["style", 204800], ["A", 19974932], ["B", 8555506], ["C", 54137011]];
const bytes = r => r;
const engine = () => fetch(HOME + 'ort-wasm.gz').then(async r => { if (!r.ok) throw new Error('missing'); return new Uint8Array(await new Response((await r.blob()).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) });
const get = u => fetch(u);
const HEP = Object.fromEntries("ぁ:a あ:a ぃ:i い:i ぅ:ɯ う:ɯ ぇ:e え:e ぉ:o お:o か:ka が:ɡa き:kʲi ぎ:ɡʲi く:kɯ ぐ:ɡɯ け:ke げ:ɡe こ:ko ご:ɡo さ:sa ざ:ʣa し:ɕi じ:ʥi す:sɨ ず:zɨ せ:se ぜ:ʣe そ:so ぞ:ʣo た:ta だ:da ち:ʨi ぢ:ʥi つ:ʦɨ づ:zɨ て:te で:de と:to ど:do な:na に:ɲi ぬ:nɯ ね:ne の:no は:ha ば:ba ぱ:pa ひ:çi び:bʲi ぴ:pʲi ふ:ɸɯ ぶ:bɯ ぷ:pɯ へ:he べ:be ぺ:pe ほ:ho ぼ:bo ぽ:po ま:ma み:mʲi む:mɯ め:me も:mo ゃ:ja や:ja ゅ:jɯ ゆ:jɯ ょ:jo よ:jo ら:ɾa り:ɾʲi る:ɾɯ れ:ɾe ろ:ɾo ゎ:βa わ:βa ゐ:i ゑ:e を:o ゔ:vɯ ゕ:ka ゖ:ke いぇ:je うぃ:βi うぇ:βe うぉ:βo きぇ:kʲe きゃ:kʲa きゅ:kʲɨ きょ:kʲo ぎゃ:ɡʲa ぎゅ:ɡʲɨ ぎょ:ɡʲo くぁ:kᵝa くぃ:kᵝi くぇ:kᵝe くぉ:kᵝo ぐぁ:ɡᵝa ぐぃ:ɡᵝi ぐぇ:ɡᵝe ぐぉ:ɡᵝo しぇ:ɕe しゃ:ɕa しゅ:ɕɨ しょ:ɕo じぇ:ʥe じゃ:ʥa じゅ:ʥɨ じょ:ʥo ちぇ:ʨe ちゃ:ʨa ちゅ:ʨɨ ちょ:ʨo ぢゃ:ʥa ぢゅ:ʥɨ ぢょ:ʥo つぁ:ʦa つぃ:ʦʲi つぇ:ʦe つぉ:ʦo てぃ:tʲi てゅ:tʲɨ でぃ:dʲi でゅ:dʲɨ とぅ:tɯ どぅ:dɯ にぇ:ɲe にゃ:ɲa にゅ:ɲɨ にょ:ɲo ひぇ:çe ひゃ:ça ひゅ:çɨ ひょ:ço びゃ:bʲa びゅ:bʲɨ びょ:bʲo ぴゃ:pʲa ぴゅ:pʲɨ ぴょ:pʲo ふぁ:ɸa ふぃ:ɸʲi ふぇ:ɸe ふぉ:ɸo ふゅ:ɸʲɨ ふょ:ɸʲo みゃ:mʲa みゅ:mʲɨ みょ:mʲo りゃ:ɾʲa りゅ:ɾʲɨ りょ:ɾʲo ゔぁ:va ゔぃ:vʲi ゔぇ:ve ゔぉ:vo ゔゅ:bʲɨ ゔょ:bʲo".split(" ").map(x => x.split(":")));
const VOC = {".":4,"?":6," ":16,"ʣ":18,"ʥ":19,"ʦ":20,"ʨ":21,"ᵝ":22,"a":43,"b":44,"d":46,"e":47,"h":50,"i":51,"j":52,"k":53,"m":55,"n":56,"o":57,"p":58,"s":61,"t":62,"v":64,"z":68,"β":75,"ɕ":77,"ç":78,"ɡ":92,"ɨ":101,"ɯ":110,"ŋ":112,"ɲ":114,"ɴ":115,"ɸ":118,"ɾ":125,"ʔ":148,"ː":158,"ʲ":164};
const kata = s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 96)), hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
// ---- 1. words, pitch accent and accent phrases (Open JTalk), held to the furigana on the screen
async function accents(wasm, dict) {
  const m = await WebAssembly.instantiate(wasm, { wasi_snapshot_preview1: new Proxy({}, { get: () => () => 0 }) }), I = m.instance.exports; I._initialize();
  const p = I.mem(dict.length); new Uint8Array(I.memory.buffer).set(dict, p); if (I.dict_open(p, dict.length)) throw new Error('accent dictionary');
  const put = s => { const b = new TextEncoder().encode(s + '\0'), q = I.mem(b.length); new Uint8Array(I.memory.buffer).set(b, q); return q };
  const wide = s => s.replace(/[!-~]/g, c => String.fromCharCode(c.charCodeAt(0) + 0xfee0)).replace(/\s/g, '　');
  return ruby => {
    let t = '', rd = ''; for (const [a, k] of ruby) { if (k) { t += wide(a); rd += [...a].length + '\t' + kata(k) + '\n' } else for (const c of wide(a)) { t += c; rd += '1\t' + (/[ぁ-ゖァ-ヺー]/.test(c) ? kata(c) : '') + '\n' } }
    const a = put(t), b = put(rd), o = I.accent(a, b), M = new Uint8Array(I.memory.buffer); let e = o; while (M[e]) e++; const s = new TextDecoder().decode(M.slice(o, e)); I.rel(a); I.rel(b); if (s[0] === '!') throw new Error('accent');
    return s.trim().split('\n').map(l => { const [w, pos, pron, acc, n, ch] = l.split('\t'); return { w, pos, pron, acc: +acc, n: +n, ch: +ch } });
  };
}
// breath groups, each a list of accent phrases {m: [[mora, voiceless]], acc}. A particle always stays with the word before it.
function groups(words, most) {
  const G = [[]];
  for (const w of words) {
    if (!w.n || /[、。？！]/.test(w.pron)) { if (G.at(-1).length) { G.at(-1).end = /[？！]/.test(w.pron) ? w.pron : /[。\n]/.test(w.w) ? '。' : '、'; G.push([]) } continue }
    const ms = [...w.pron.replace(/’/g, "'").matchAll(/[ァ-ヴー][ァィゥェォャュョヮ]?'?/g)].map(x => [x[0].replace("'", ''), x[0].includes("'")]); if (!ms.length) continue;
    const g = G.at(-1), lean = g.length && (w.ch === 1 || /^助詞|^助動詞/.test(w.pos)); if (!lean) g.push({ m: [], acc: w.acc }); g.at(-1).m.push(...ms);
  }
  // a long stretch without a comma is taken in two or more breaths
  return G.filter(g => g.length).flatMap(g => { const out = []; let n = 0; const all = g.reduce((s, p) => s + p.m.length, 0), aim = all / Math.ceil(all / most); for (const p of g) { if (!out.length || n && n + p.m.length / 2 > aim * out.length) out.push([]); out.at(-1).push(p); n += p.m.length } out.at(-1).end = g.end; return out });
}
// ---- 2. the sounds of a breath group
function sound(m, nxt) {
  if (m === 'ー') return 'ː'; if (m === 'ッ') return 'ʔ';
  if (m === 'ン') { const c = (nxt || '')[0] || '-'; return 'mpb'.includes(c) ? 'm' : 'kɡ'.includes(c) ? 'ŋ' : 'ntdɾʦʨʣʥz'.includes(c) ? 'n' : c === 'ɲ' ? 'ɲ' : 'ɴ' }
  const h = hira(m); return HEP[h] || [...h].map(x => HEP[x] || '').join('');
}
const CONS = new Set('kɡstdnmɾbpɕʥʨʦʣzçɸhβjvɲŋʔʲᵝ');
const median = a => { a = [...a].sort((x, y) => x - y); const n = a.length; return n ? n % 2 ? a[n >> 1] : (a[n / 2 - 1] + a[n / 2]) / 2 : 0 };
// ---- 3. the voice. The app decides the length of every sound and the pitch; the model makes the sound.
function voice({ A, B, C, style, T }, { rate, gap }) {
  return async (g, lead) => {
    // a word said by itself loses its first sound, so the voice says a short lead-in first and that part is cut away
    const end = g.end; if (lead) g = [lead, ...g]; const cut = lead ? 1 : 0; let s = ''; const M = []; g.forEach((p, pi) => { if (pi) s += ' '; const hs = p.m.map(x => sound(x[0], '')); p.m.forEach(([m, u], i) => { const h = sound(m, hs[i + 1]), a = s.length; s += h; M.push({ p: pi, i, n: p.m.length, acc: p.acc, u, a, b: s.length, m }) }) });
    s += end === '？' ? '?' : '.'; const N = s.length + 2, ch = ['', ...s, ''], ids = [0, ...[...s].map(c => VOC[c]), 0], k0 = Math.min(N - 2, style.length / 256 - 1), st = new T('float32', style.slice(k0 * 256, k0 * 256 + 256), [1, 256]);
    const o = await A.run({ tokens: new T('int64', BigInt64Array.from(ids.map(BigInt)), [1, N]), style: st }), dur = o.dur.data, cons = ch.map(c => CONS.has(c)), sp = ch.map(c => c === ' ');
    // lengths: vowels are stretched more than consonants, and every mora gets a fair share of the time
    let inner = 0; for (let i = 1; i < s.length; i++) inner += dur[i]; const want = M.length / rate * 40, cs = 1 + .35 * Math.max(0, Math.min(1.2, (want - inner) / inner)), f = Array.from(dur); let dc = 0, dv = 0;
    for (let i = 1; i < s.length; i++) if (!sp[i]) { if (cons[i]) dc += f[i] = Math.max(dur[i] * cs, 2); else dv += dur[i] } const need = Math.max((want - dc) / Math.max(1, dv), .8); for (let i = 1; i < s.length; i++) if (!sp[i] && !cons[i]) f[i] = dur[i] * need;
    const L = want / M.length; for (const m of M) { let tot = 0, v = []; const all = []; for (let i = m.a + 1; i <= m.b; i++) { tot += f[i]; all.push(i); if (!cons[i]) v.push(i) } if (!v.length) v = all; const t = .65 * L + .35 * tot; for (const i of v) f[i] = Math.max(1.5, f[i] + (t - tot) / v.length) }
    // the first consonant of a breath is easily lost, so soft hissing sounds get a little longer
    for (const m of M) if (!m.i && (m.p === 0 || m.p === cut || gap)) { const i = m.a + 1, c = ch[i]; f[i] = Math.max(f[i], 'sɕ'.includes(c) ? 5 : 'hçɸ'.includes(c) ? 3 : f[i]) }
    for (let i = 0; i < N; i++) if (sp[i]) f[i] = 1 + (cut && i === M.find(m => m.p === 1).a ? .3 : gap) * 40; f[0] = Math.min(f[0], 10); f[N - 1] = Math.min(Math.max(f[N - 1], 4), 12); f[s.length] = Math.min(Math.max(f[s.length], 6), 14);
    const fr = f.map(x => Math.max(1, Math.round(x))), F = fr.reduce((a, b) => a + b, 0), spread = x => { const D = x.dims[1], out = new Float32Array(D * F), d = x.data; for (let c = 0; c < D; c++) for (let i = 0, q = c * F; i < N; i++) { out.fill(d[c * N + i], q, q + fr[i]); q += fr[i] } return new T('float32', out, [1, D, F]) };
    const pn = await B.run({ en: spread(o.d), style: st, ...(B.inputNames.includes('one') ? { one: new T('float32', [1], [1]) } : {}) }), f0 = Float32Array.from(pn.f0.data), n = Float32Array.from(pn.n.data), R = f0.length;
    const e = []; let t = 0; for (const x of fr) e.push(t += x * .025); const b0 = i => i ? e[i - 1] : 0; for (const m of M) { m.t0 = b0(m.a + 1); m.t1 = e[m.b] }
    // pitch: a falling line for the breath, plus one hill for each accent phrase (the Fujisaki model)
    const ref = median(f0.filter(x => x > 80)) || 230, lf = new Float64Array(R), X = i => (i + .5) * .0125, Gp = t => t > 0 ? 4.84 * t * Math.exp(-2.2 * t) : 0, Ga = (t, b = 20) => t > 0 ? Math.min(1 - (1 + b * t) * Math.exp(-b * t), .9) : 0, add = h => { for (let i = 0; i < R; i++) lf[i] += h(X(i)) };
    const Aa = .34, Ap = .45; const W0 = M.find(m => m.p === cut); add(x => Ap * Gp(x - W0.t0 + .25)); let amp = Aa, tp = 0;
    g.forEach((_, pi) => {
      if (pi < cut) return; const P = M.filter(m => m.p === pi), acc = P[0].acc, c = P.length; if (pi > cut && P[0].t0 - tp > 1.3) { add(x => Ap * .55 * Gp(x - P[0].t0 + .2)); tp = P[0].t0 } else if (pi === cut) tp = P[0].t0;
      let on = acc === 1 || c === 1 ? P[0].t0 - .03 : P[0].t1 - .06; if (acc !== 1 && P[1] && /[ンー]/.test(P[1].m)) on = P[0].t0 + .02; const off = acc > 0 && acc <= c ? P[acc - 1].t1 - .03 : P[c - 1].t1 + .02, a = amp * (acc === 1 ? 1.12 : acc ? 1 : .8);
      add(x => a * (Ga(x - on) - Ga(x - off))); if (acc) amp = Math.max(.62 * Aa, amp * .82);
    });
    if (s.endsWith('?')) add(x => .35 * Ga(x - M.at(-1).t0 - .03, 14)); let mean = 0, v = 0; for (let i = 0; i < R; i++) if (f0[i] > 60) { mean += lf[i]; v++ } mean /= v || 1;
    for (let i = 0; i < R; i++) if (f0[i] > 60) { const y = Math.exp(lf[i] - mean + Math.log(ref)); f0[i] = y * Math.min(1.03, Math.max(.97, f0[i] / Math.max(y, 1))) }
    for (const m of M) if (m.u) f0.fill(0, Math.floor(m.t0 / .0125), Math.floor(m.t1 / .0125));
    if (gap || cut) { let low = Infinity; for (const x of n) low = Math.min(low, x); for (let i = 0; i < N; i++) if (sp[i]) for (let q = Math.floor(b0(i) / .0125) + 2; q < Math.floor(e[i] / .0125) - 1; q++) { f0[q] = 0; n[q] = low } }
    const y = await C.run({ asr: spread(o.t), f0: new T('float32', f0, [1, 1, R]), n: new T('float32', n, [1, 1, R]), style: st, one: new T('float32', [1], [1]) }); if (!cut) return { y: y.audio.data, M };
    const c0 = W0.t0 - .16; for (const m of M) { m.t0 -= c0; m.t1 -= c0 } return { y: y.audio.data.slice(Math.round(c0 * 24000)), M: M.filter(m => m.p) };
  };
}
// ---- 4. slower without changing the pitch or the sounds: short overlapping pieces, each lined up with the one before
function slower(y, k) {
  const N = 720, H = 360, S = 240, n = Math.floor(y.length * k), o = new Float32Array(n + 2 * N), W = new Float32Array(n + 2 * N), w = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N)), at = i => i >= 0 && i < y.length ? y[i] : 0; let prev = 0;
  for (let pos = 0; pos < n; pos += H) {
    let c = Math.floor(pos / k); if (pos) { let best = -Infinity, bi = 0, en = 0; const g = new Float32Array(N); for (let i = 0; i < N; i++) { g[i] = at(prev + H + i); en += g[i] * g[i] } if (en > 1e-6) { const from = Math.max(0, c - S) - c; let e = 1e-9; for (let i = 0; i < N; i++) e += at(c + from + i) ** 2; for (let d = from; d <= S; d++) { let q = 0; for (let i = 0; i < N; i += 2) q += g[i] * at(c + d + i); q /= Math.sqrt(Math.max(e, 1e-9)); if (q > best) { best = q; bi = d } e += at(c + d + N) ** 2 - at(c + d) ** 2 } } c = Math.max(-S, c + bi) }
    for (let i = 0; i < N; i++) { o[pos + i] += at(c + i) * w[i]; W[pos + i] += w[i] } prev = c;
  }
  const out = o.subarray(0, n); for (let i = 0; i < n; i++) out[i] /= Math.max(W[i], 1e-3); return out;
}
// quiet ends are cut, and every phrase gets the same loudness
function tidy(y) { let mx = 0; for (const x of y) mx = Math.max(mx, Math.abs(x)); const th = Math.max(mx * .012, .002); let a = 0, b = y.length - 1; while (a < b && Math.abs(y[a]) <= th) a++; while (b > a && Math.abs(y[b]) <= th) b--; a = Math.max(0, a - 1600); b = Math.min(y.length, b + 2400); const o = y.slice(a, b), n = o.length, k = .85 / (mx || 1); for (let i = 0; i < n; i++) o[i] *= k * Math.min(1, (i + 1) / 300, (n - i) / 400); return o }
const PACE = [{ rate: 4.8, gap: 0, most: 24, stretch: 1 }, { rate: 4.6, gap: .25, most: 14, stretch: 1.35 }];
const LEAD = { m: [['コ'], ['レ'], ['ワ']], acc: 0 }, brief = g => g.reduce((n, p) => n + p.m.length, 0) <= 7;
// ---- 5. getting the voice ready, once
ort.env.wasm.wasmPaths = HOME; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)) : 1; ort.env.logLevel = 'error';
let going, want = 0, chain = Promise.resolve();
const ready = () => going ||= (async () => {
  let n = 0, i = 0; const X = {};
  // the pieces are one compressed file; it is unpacked as it arrives, one part at a time, to spare the device's memory
  const src = new ReadableStream({ async pull(c) {
    if (i === PARTS.length) return c.close(); const r = await get(PARTS[i++]); if (!r.ok) throw new Error('missing'); const rd = r.body.getReader(), all = [], len = +r.headers.get('content-length') || 0; let k = 0;
    for (; ;) { const { done, value } = await rd.read(); if (done) break; all.push(value); k += value.length; postMessage({ load: Math.min(.99, (n + Math.min(k, PIECE)) / BYTES) }) }
    const b = new Uint8Array(k); let o = 0; for (const p of all) { b.set(p, o); o += p.length } const z = bytes(b); n += z.length; c.enqueue(z);
  } }, { highWaterMark: 0 });
  const rd = src.pipeThrough(new DecompressionStream('gzip')).getReader(); let rest = new Uint8Array(0);
  const take = async size => { const out = new Uint8Array(size); let o = 0; while (o < size) { if (!rest.length) { const { done, value } = await rd.read(); if (done) throw new Error('short'); rest = value } const m = Math.min(rest.length, size - o); out.set(rest.subarray(0, m), o); rest = rest.subarray(m); o += m } return out };
  if (engine) ort.env.wasm.wasmBinary = await engine();
  for (const [k, size] of SIZES) {
    const b = await take(size); if (k === 'ort') ort.env.wasm.wasmBinary = b; else if (k === 'accent') X.w = b; else if (k === 'dict') X.accent = await accents(X.w, b); else if (k === 'style') X.style = new Float32Array(b.buffer);
    else X[k] = await ort.InferenceSession.create(b, { executionProviders: ['wasm'], graphOptimizationLevel: 'all', enableCpuMemArena: false, extra: { session: { disable_quant_qdq: '1' } } });
  }
  X.T = ort.Tensor; X.say = PACE.map(p => voice(X, p)); postMessage({ load: 1, ready: true }); return X;
})().catch(e => { going = null; throw e });
const size = g => g.reduce((n, p) => n + p.m.length, 0);
onmessage = ({ data }) => {
  if (data.stop) { want = 0; return } if (data.warm) { ready().catch(() => { }); return }
  want = data.id; chain = chain.then(async () => {
    try {
      if (want !== data.id) return; const X = await ready(), P = PACE[data.slow ? 1 : 0], G = groups(X.accent(data.ruby), P.most); let left = G.reduce((n, g) => n + size(g), 0); if (!G.length) throw new Error('nothing');
      for (let i = 0; i < G.length; i++) {
        await new Promise(r => setTimeout(r)); if (want !== data.id) return; const t = performance.now(), g = G[i], r = await X.say[data.slow ? 1 : 0](g, !i && brief(g) ? LEAD : null), pcm = tidy(P.stretch > 1 ? slower(r.y, P.stretch) : r.y); left -= size(g);
        if (want === data.id) postMessage({ id: data.id, pcm, end: g.end || '', left, moras: size(g), ms: performance.now() - t, last: i === G.length - 1 }, [pcm.buffer]);
      }
    } catch (e) { postMessage({ id: data.id, err: String(e?.message || e) }) }
  });
};
