/* python.js — the page side of the Python runner (see pyworker.js and harness.py).
   MB.py.run(req) resolves with the harness result, or rejects with a readable message. */
(function () {
  'use strict';
  const MB = globalThis.MB || (globalThis.MB = {});
  let worker = null, ready = null, seq = 0;
  const waiting = new Map();
  const listeners = new Set();
  let state = 'idle'; // idle | loading | ready | error
  const FATAL = 'The browser ran out of stack space before Python\'s recursion limit was reached, so Python was restarted. ' +
    'This happens with deep recursion, especially through @cache, generators, or calls like sum(f(x) for x in …) and any(…). ' +
    'In the browser, keep that kind of recursion to about 200 levels, or use a loop with your own stack.';
  const setState = s => { state = s; listeners.forEach(fn => fn(s)); };

  function start() {
    if (worker) return ready;
    setState('loading');
    worker = new Worker('engine/pyworker.js');
    ready = new Promise((resolve, reject) => {
      worker.onmessage = (e) => {
        const d = e.data;
        if ('ready' in d) {
          if (d.ready) { setState('ready'); resolve(); }
          else { setState('error'); reject(new Error('Python could not be loaded. Check your connection and try again. (' + d.error + ')')); kill(); }
          return;
        }
        const w = waiting.get(d.id);
        if (!w) return;
        waiting.delete(d.id);
        clearTimeout(w.timer);
        if (d.fail) {
          const err = new Error(d.fatal ? FATAL : d.fail);
          err.fatal = !!d.fatal;
          w.reject(err);
          if (d.fatal) kill(); // Pyodide can't recover; the next run starts a fresh one
        } else w.resolve(d.out);
      };
      worker.onerror = (e) => { setState('error'); reject(new Error('Python could not be loaded: ' + (e.message || 'worker error'))); kill(); };
    });
    ready.catch(() => {});
    return ready;
  }
  function kill() {
    if (worker) worker.terminate();
    worker = null; ready = null;
    for (const w of waiting.values()) { clearTimeout(w.timer); w.reject(new Error('stopped')); }
    waiting.clear();
    if (state !== 'error') setState('idle');
  }
  // timeout: seconds of wall time for the whole request once Python is loaded.
  async function run(req, timeout = 12) {
    await start();
    const id = ++seq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        waiting.delete(id);
        kill();
        const err = new Error(`Your code was still running after ${timeout} seconds, so it was stopped. Either a loop never ends, recursion never reaches its base case, or the approach is too slow for the biggest test.`);
        err.timeout = true;
        reject(err);
      }, timeout * 1000);
      waiting.set(id, { resolve, reject, timer });
      worker.postMessage({ id, req });
    });
  }
  MB.py = {
    run, start, stop: kill,
    get state() { return state; },
    onState(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
})();
