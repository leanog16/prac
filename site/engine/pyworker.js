/* pyworker.js — runs Python (Pyodide) off the main thread, so a slow or
   endless loop in learner code can be stopped by terminating the worker. */
/* global loadPyodide */
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
let failed = null;
const ready = (async () => {
  try {
    importScripts(PYODIDE + 'pyodide.js');
    const py = await loadPyodide({ indexURL: PYODIDE });
    const src = await (await fetch('harness.py', { cache: 'no-cache' })).text();
    py.runPython(src);
    return py;
  } catch (e) {
    failed = e;
    throw e;
  }
})();
ready.then(() => postMessage({ ready: true }), e => postMessage({ ready: false, error: String(e && e.message || e) }));

onmessage = async (e) => {
  const { id, req } = e.data;
  try {
    const py = await ready;
    py.globals.set('_req', JSON.stringify(req));
    const out = py.runPython('handle(_req)');
    postMessage({ id, out: JSON.parse(out) });
  } catch (err) {
    const msg = String(err && err.message || err);
    // A JavaScript stack overflow (deep recursion through C code such as @cache, generators
    // or sum()/any()) or a wasm memory fault leaves Pyodide unusable: the page must restart us.
    const fatal = !failed && (err instanceof RangeError || /fatally failed|Maximum call stack|memory access out of bounds|out of memory/i.test(msg));
    postMessage({ id, fatal, fail: failed ? 'Python could not be loaded: ' + (failed.message || failed) : msg });
  }
};
