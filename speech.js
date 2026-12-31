// Says Japanese aloud. The app's own natural voice comes first; the voices already on the device are there as a choice and as a backup.
const Speech = (() => {
  const S = window.speechSynthesis; let voices = [], run = 0, now = null, onState = () => { }, seen = () => { }, pick = 'own';
  const tag = v => v.lang.replace(/_/g, '-').toLowerCase(), wait = ms => new Promise(r => setTimeout(r, ms));
  // clearer voices first; the novelty voices on Apple devices last
  const rank = v => (/natural|neural|premium|enhanced|online/i.test(v.name) ? 40 : 0) + (/google|siri|kyoko|otoya|o-ren|hattori/i.test(v.name) ? 20 : 0) - (/^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)/i.test(v.name) ? 50 : 0);
  const list = () => { voices = (S?.getVoices() || []).filter(v => /^(ja|jpn)/.test(tag(v))).sort((a, b) => rank(b) - rank(a)); seen() };
  if (S) { list(); S.addEventListener?.('voiceschanged', list) }
  const HELP = 'This device has no Japanese voice. Add one in its settings, under text-to-speech or spoken content, then reload this page.', TRY = 'The natural voice could not load. Check your connection and try again in a minute.';
  const set = k => { now = k; onState(k) };
  function stop() { run++; hush(); S?.cancel(); if (now !== null) set(null) }

  // ---- the app's own voice, made on this device in the background
  const REST = [{ '、': .28, '。': .5, '': .12 }, { '、': .5, '。': .75, '': .36 }], SEC = [.21, .36]; // seconds of quiet after a phrase; about how long a mora lasts
  let had = false, W, ctx, job = null, early = null, id = 0, src = [], trouble = '', up = false; const kept = new Map(), used = () => { try { return localStorage.getItem('jr-voice') === '1' } catch { return false } };
  const tagOf = (ruby, slow) => (slow ? 's|' : 'n|') + JSON.stringify(ruby);
  function worker() {
    if (W) return W; had = used(); W = new Worker('voice-worker.js');
    W.onmessage = ({ data: d }) => {
      if (d.load !== undefined) { if (d.ready) { up = true; try { localStorage.setItem('jr-voice', '1') } catch { } } if (job) onState(now, d.ready ? { making: 1 } : { load: d.load, again: had }); return }
      const J = job?.id === d.id ? job : early?.id === d.id ? early : null; if (!J) return; if (d.err) { if (J === early) early = null; return J.fail(d.err) }
      J.all.push(d); if (d.last) { kept.set(J.tag, J.all); if (kept.size > 40) kept.delete(kept.keys().next().value); if (J === early) { early = null; if (!J.slow && !job && J.all.reduce((n, x) => n + x.ms, 0) < 2500) ahead(J.ruby, true) } } J.fed?.();
    };
    W.onerror = e => { e.preventDefault?.(); W?.terminate(); W = null; up = false; early = null; job?.fail('worker') }; return W;
  }
  // once the voice has been used it is loaded again as soon as a word is looked up, so that Listen answers quickly
  const warm = () => { if (pick === 'own' && !trouble && !up && used()) try { worker().postMessage({ warm: 1 }) } catch { } };
  // must run straight from the tap, or the browser keeps the sound off
  function open() { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume().catch(() => { }) } catch { ctx = null } }
  // the furigana on the screen is what gets said
  const reading = (text, ruby) => ruby && ruby.map(x => x[0]).join('') === text ? ruby.map(([a, r]) => [a, r && r !== a ? r : '']) : [[text, '']];
  const send = J => worker().postMessage({ id: J.id, ruby: J.ruby, slow: J.slow });
  // short words are made ready while the definition is being read
  function ahead(ruby, slow) { const t = tagOf(ruby, slow); if (kept.has(t) || early?.tag === t) return; early = { id: ++id, tag: t, ruby, slow, all: [], fail() { } }; send(early) }
  function prepare(text, ruby) { if (pick !== 'own' || trouble || !up || job || !text || text.length > 14) return; ahead(reading(text, ruby), false) }
  function natural(text, slow, ruby, me) {
    ruby = reading(text, ruby); const t = tagOf(ruby, slow);
    return new Promise(async (ok, no) => {
      let next = 0, at = 0, going = false; const t0 = performance.now();
      const J = job = early?.tag === t ? early : { id: ++id, tag: t, ruby, slow, all: [] }, fresh = J !== early; early = null;
      J.fail = e => { if (job === J) job = null; no(new Error(e)) }; J.done = ok;
      J.fed = () => {
        if (me !== run) return ok(); const L = J.all, z = L.at(-1); if (!z) return;
        if (!going) { // on a slow device, wait until the rest will be ready in time, so there are no holes in the middle
          const have = L.reduce((n, d) => n + d.pcm.length / 24000, 0), pace = L.reduce((n, d) => n + d.ms, 0) / L.reduce((n, d) => n + d.moras, 0) / 1000; const late = z.left * pace - have - z.left * SEC[slow ? 1 : 0] * .75; if (late > 0 && !z.last && performance.now() - t0 < 9000 + 2000) return; going = true; onState(now);
        }
        for (; next < L.length; next++) { const d = L[next], b = ctx.createBuffer(1, d.pcm.length, 24000); b.copyToChannel(d.pcm, 0); const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); at = Math.max(ctx.currentTime + .05, at); s.start(at); at += b.duration + (REST[slow ? 1 : 0][/[？！]/.test(d.end) ? '。' : d.end] ?? .12); src.push(s); if (d.last) s.onended = () => { if (job === J) job = null; ok() } }
      };
      try {
        if (ctx.state !== 'running') await Promise.race([ctx.resume(), wait(1500)]); if (me !== run) return ok(); if (ctx.state !== 'running') return J.fail('sound');
        const old = kept.get(t); if (old) { J.all = old; return J.fed() } onState(now, { making: 1 }); if (fresh) send(J); else J.fed();
      } catch (e) { J.fail(e?.message || 'error') }
    });
  }
  function hush() { W?.postMessage({ stop: 1 }); early = null; const J = job; job = null; for (const s of src) { s.onended = null; try { s.stop() } catch { } } src = []; J?.done?.() }

  // key: which button is speaking; pressing it again stops. Resolves with a message if nothing could be heard.
  async function say(text, slow, key, ruby) {
    if (now === key) { stop(); return '' } const keep = early; run++; const J0 = job; job = null; if (J0) { for (const s of src) { s.onended = null; try { s.stop() } catch { } } J0.done?.() } src = []; S?.cancel(); early = keep; const me = run; set(key);
    if (pick === 'own' && !trouble) {
      open(); try { if (!ctx) throw new Error('sound'); await natural(text, slow, ruby, me); if (me === run) set(null); return '' }
      catch (e) {
        if (me !== run) return ''; hush(); if (e.message === 'nothing') { set(null); return 'There is no Japanese here to read aloud.' } if (e.message === 'sound') { set(null); return 'The sound did not start. Tap Listen once more.' }
        trouble = e.message; setTimeout(() => trouble = '', 60000); console.warn('voice', e.message); const x = await device(text, slow, me); return x ? (x === HELP ? TRY : x) : me === run ? 'The natural voice could not load just now, so that was the voice built into your device. Check your connection and try again in a minute.' : '';
      }
    }
    const x = await device(text, slow, me); return x === HELP && pick === 'own' ? TRY : x;
  }
  // long passages are said a sentence at a time, because some browsers stop after about 15 seconds
  const pieces = t => (t.match(/[^。！？!?\n]+[。！？!?」』）]*|[。！？!?]+/g) || [t]).flatMap(s => s.length <= 90 ? [s] : s.match(/[^、,]{1,90}[、,]?/g) || [s]).filter(s => /[\p{L}\p{N}]/u.test(s));
  async function device(text, slow, me) {
    if (S && !voices.length) { list(); for (let i = 0; i < 6 && !voices.length && !S.getVoices().length; i++) { await wait(150); list() } if (me !== run) return '' }
    if (!S || !voices.length) { if (me === run) set(null); return HELP }
    const v = voices.find(x => x.voiceURI === pick) || voices[0];
    for (const t of pieces(text)) {
      const err = await new Promise(ok => {
        const u = new SpeechSynthesisUtterance(t); u.lang = v.lang.replace(/_/g, '-'); u.voice = v; u.rate = slow ? .5 : .8; say.keep = u; let heard = false; const quiet = setTimeout(() => { if (!heard) ok('silent') }, 7000);
        const done = x => { clearTimeout(quiet); ok(x) }; u.onstart = () => heard = true; u.onend = () => done(''); u.onerror = e => done(e.error || 'error'); S.speak(u);
      });
      if (me !== run) return ''; if (err) { stop(); return 'The voice did not start. Check that the sound is on, then try again.' }
    }
    set(null); return '';
  }
  return { say, stop, warm, prepare, get voices() { return voices }, get now() { return now }, set pick(v) { pick = v }, onState(f) { onState = f }, onVoices(f) { seen = f; f() } };
})();
