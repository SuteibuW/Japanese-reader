// Hands scanned pages to the page reader, which runs in the background on this device.
const Ocr = (() => {
  let w, id = 0, job;
  function start() { w = new Worker('ocr-worker.js'); w.onmessage = ({ data: d }) => { if (!job) return; if (d.load !== undefined) return job.prog({ load: d.load }); if (d.id !== job.id) return; if (d.p) job.prog({ read: d.p }); else if (d.err) { const j = job; job = null; j.no(new Error(d.err)) } else if (d.out) { const j = job; job = null; j.ok(d.out) } }; w.onerror = () => { const j = job; stop(); j?.no(new Error('The page reader stopped working. Try again, or use a newer browser.')) } }
  const read = (blob, only, prog) => new Promise((ok, no) => { if (!w) start(); job = { id: ++id, ok, no, prog }; w.postMessage({ id, blob, only }) });
  const stop = () => { w?.terminate(); w = null; job = null };
  return { read, stop };
})();
