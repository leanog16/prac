/* app.js — prac: routing, lessons, graded exercises, quizzes,
   SQL playground and the bash terminal. Content comes from content.js (window.PJ). */
(function () {
  'use strict';
  const PJ = window.PJ;
  const MB = window.MB;

  // ------------------------------------------------------------------ utils
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
  const LEVELS = { 1: 'Warm-up', 2: 'Practice', 3: 'Challenge', 4: 'Boss' };
  // Pixel icons, drawn on an 8x8 grid so they share the progress cells' grain.
  const ART = {
    check: ['........', '.......#', '......##', '#....##.', '##..##..', '.####...', '..##....', '........'],
    cross: ['........', '.##..##.', '..####..', '...##...', '..####..', '.##..##.', '........', '........'],
    right: ['...##...', '....##..', '.....##.', '#######.', '#######.', '.....##.', '....##..', '...##...'],
    left: ['...##...', '..##....', '.##.....', '.#######', '.#######', '.##.....', '..##....', '...##...'],
    play: ['.##.....', '.###....', '.####...', '.#####..', '.#####..', '.####...', '.###....', '.##.....'],
    mark: ['.######.', '.#....#.', '.#....#.', '.#....#.', '.#....#.', '.#.##.#.', '.##..##.', '.#....#.'],
    markon: ['.######.', '.######.', '.######.', '.######.', '.######.', '.######.', '.##..##.', '.#....#.'],
    note: ['######..', '#....##.', '#.##..#.', '#.....#.', '#.###.#.', '#.....#.', '#.###.#.', '#######.'],
    search: ['..####..', '.#....#.', '#......#', '#......#', '#......#', '.#....#.', '..#####.', '.......#']
  };
  const ico = n => `<svg class="ico" viewBox="0 0 8 8" aria-hidden="true" shape-rendering="crispEdges">${ART[n].flatMap((row, y) => [...row].map((c, x) => c === '#' ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : '')).join('')}</svg>`;
  const pips = l => `<span class="pips" aria-hidden="true">${[1, 2, 3, 4].map(i => `<i${i <= l ? ' class="f"' : ''}></i>`).join('')}</span>`;
  const lvlTag = l => `<span class="lvl lvl-${l}">${pips(l)}${LEVELS[l]}</span>`;
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  let toastTimer;
  function toast(msg, icon) {
    const t = $('#toast');
    t.innerHTML = (icon ? ico(icon) : '') + esc(msg); t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 1800);
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); toast('Copied'); }
    catch (e) { toast('Copy blocked — select the text manually'); }
  }

  // --------------------------------------------------------------- storage
  // Keys saved to the account when signed in (see auth.js and server.py).
  const SYNCED = ['progress', 'drafts', 'project', 'notes', 'bookmarks', 'srs', 'activity'];
  const store = {
    get(k, d) { try { const v = localStorage.getItem(window.pracStoragePrefix + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(window.pracStoragePrefix + k, JSON.stringify(v)); if (window.pracSave && SYNCED.includes(k)) window.pracSave(k, v); } catch (e) { /* storage unavailable */ } }
  };
  const progress = store.get('progress', { solved: {}, quiz: {} });
  progress.solved = progress.solved || {}; progress.quiz = progress.quiz || {};
  const drafts = store.get('drafts', {});
  const saveProgress = () => store.set('progress', progress);
  const saveDrafts = debounce(() => store.set('drafts', drafts), 400);
  // The Taskboard project lives in the account: project steps need a signed-in user.
  // work: the learner's file for each step; done: when each step was first passed.
  const SIGNED_IN = !!window.pracUser;
  const project = SIGNED_IN ? store.get('project', { work: {}, done: {} }) : { work: {}, done: {} };
  project.work = project.work || {}; project.done = project.done || {};
  const saveProject = debounce(() => store.set('project', project), 400);
  const workGet = ex => ex.project ? project.work[ex.id] : drafts[ex.id];
  const workSet = (ex, v) => { if (ex.project) { project.work[ex.id] = v; saveProject(); } else { drafts[ex.id] = v; saveDrafts(); } };
  const workDel = ex => { if (ex.project) { delete project.work[ex.id]; saveProject(); } else { delete drafts[ex.id]; saveDrafts(); } };

  // --------------------------------------------------------------- indices
  const TRACKS = {};
  const MODS = {};
  const EXS = {};
  for (const t of PJ.tracks) {
    TRACKS[t.id] = t;
    t.modules.forEach((m, i) => {
      m.index = i; m.trackObj = t; MODS[m.id] = m;
      m.exercises.forEach((ex, j) => { ex.num = j + 1; ex.mod = m; EXS[ex.id] = ex; });
    });
  }
  const trackStats = (t) => {
    const all = t.modules.flatMap(m => m.exercises);
    return { total: all.length, solved: all.filter(e => progress.solved[e.id]).length, quiz: t.modules.reduce((a, m) => a + m.quiz.length, 0) };
  };
  const modStats = (m) => ({ total: m.exercises.length, solved: m.exercises.filter(e => progress.solved[e.id]).length });

  // ------------------------------------------------------------------- SQL
  let SQL = null, baseBytes = null, sqlErr = null;
  const sqlReady = (async () => {
    try {
      if (!window.initSqlJs) throw new Error('The SQL engine (sql.js) could not be loaded. Check your connection and reload.');
      SQL = await window.initSqlJs();
      const db = new SQL.Database();
      db.exec(PJ.dbSql);
      baseBytes = db.export();
      db.close();
    } catch (e) { sqlErr = e; throw e; }
  })();
  sqlReady.catch(() => {});
  const freshDb = () => new SQL.Database(baseBytes);
  // Runs every statement, returning [{columns, values, changes}] even for empty SELECTs.
  function execAll(db, sql) {
    const out = [];
    for (const stmt of db.iterateStatements(sql)) {
      const cols = stmt.getColumnNames();
      const values = [];
      while (stmt.step()) { values.push(stmt.get()); if (values.length > 5000) break; }
      out.push({ columns: cols, values, changes: cols.length ? 0 : db.getRowsModified(), sql: stmt.getSQL() });
      stmt.free();
    }
    return out;
  }
  function runSql(sql, db) {
    const own = !db;
    db = db || freshDb();
    const t0 = performance.now();
    try { return { results: execAll(db, sql), ms: performance.now() - t0, db }; }
    catch (e) { return { error: e.message, ms: performance.now() - t0, db }; }
    finally { if (own) db.close(); }
  }
  const lastTable = results => { for (let i = results.length - 1; i >= 0; i--) if (results[i].columns.length) return results[i]; return null; };
  const isNum = v => typeof v === 'number';
  function fmtCell(v) {
    if (v === null) return '<td class="null">NULL</td>';
    if (v instanceof Uint8Array) return '<td class="null">[blob]</td>';
    if (isNum(v)) return `<td class="num">${Number.isInteger(v) ? v : Math.round(v * 1e6) / 1e6}</td>`;
    return `<td>${esc(v)}</td>`;
  }
  function tableHTML(res, opts = {}) {
    const max = opts.max || 200;
    const rows = res.values.slice(0, max);
    const miss = opts.missing || new Set();
    return `<div class="res-wrap"><table class="res"><thead><tr>${res.columns.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>` +
      rows.map((r, i) => `<tr${miss.has(i) ? ' class="miss"' : ''}>${r.map(fmtCell).join('')}</tr>`).join('') +
      (res.values.length === 0 ? `<tr><td colspan="${Math.max(1, res.columns.length)}" class="null">(no rows)</td></tr>` : '') +
      `</tbody></table></div>`;
  }
  function resultsHTML(r) {
    if (r.error) return `<div class="err-box">Error: ${esc(r.error)}</div>`;
    if (!r.results.length) return `<div class="ok-box">Done. (No statements produced output.)</div>`;
    return r.results.map(res => {
      if (!res.columns.length) return `<div class="res-meta">${esc(firstWords(res.sql))} — ${res.changes} row${res.changes === 1 ? '' : 's'} affected</div>`;
      return `<div class="res-meta"><span>${res.values.length} row${res.values.length === 1 ? '' : 's'}</span><span>${res.columns.length} column${res.columns.length === 1 ? '' : 's'}</span>${r.results.length > 1 ? `<span>${esc(firstWords(res.sql))}</span>` : ''}</div>` + tableHTML(res);
    }).join('<div style="height:10px"></div>');
  }
  const firstWords = s => (s || '').trim().replace(/\s+/g, ' ').slice(0, 48) + ((s || '').trim().length > 48 ? '…' : '');
  const normCell = v => v === null ? '∅' : isNum(v) ? String(Math.round(v * 1e6) / 1e6) : v instanceof Uint8Array ? '[blob]' : String(v);
  const rowKey = r => r.map(normCell).join('\u0001');
  function permutations(n) {
    const out = [];
    const rec = (arr, rest) => { if (!rest.length) { out.push(arr); return; } rest.forEach((x, i) => rec([...arr, x], rest.filter((_, j) => j !== i))); };
    rec([], [...Array(n).keys()]);
    return out;
  }
  function compareSql(user, exp, ordered) {
    if (!user) return { ok: false, msg: "Your SQL ran but didn't produce a result table.", detail: 'The last statement should be a SELECT that returns the answer.' };
    const uc = user.columns.length, ec = exp.columns.length;
    if (uc !== ec) return { ok: false, msg: `Expected ${ec} column${ec === 1 ? '' : 's'}, your result has ${uc}.`, detail: `Expected columns: ${exp.columns.join(', ')}` };
    const ur = user.values, er = exp.values;
    if (ur.length !== er.length) {
      return {
        ok: false, msg: `Expected ${er.length} row${er.length === 1 ? '' : 's'}, your result has ${ur.length}.`,
        detail: ur.length > er.length ? 'Too many rows. Check your WHERE filter, your join conditions, or whether you need DISTINCT or GROUP BY.' : 'Too few rows. Is a filter too strict, or does this need an outer join to keep unmatched rows?'
      };
    }
    const us = ur.map(rowKey), es = er.map(rowKey);
    const sortedEq = (a, b) => { const x = [...a].sort(), y = [...b].sort(); return x.every((k, i) => k === y[i]); };
    if (sortedEq(us, es)) {
      if (!ordered || us.every((k, i) => k === es[i])) return { ok: true };
      return { ok: false, msg: 'Right rows, wrong order.', detail: 'This exercise asks for a specific order. Check your ORDER BY columns, direction (ASC/DESC) and tie-breakers.' };
    }
    if (uc > 1 && uc <= 6) {
      for (const p of permutations(uc)) {
        const pk = ur.map(r => rowKey(p.map(i => r[i])));
        if (sortedEq(pk, es)) return { ok: false, msg: 'Right data, columns in a different order.', detail: `Expected column order: ${exp.columns.join(', ')}` };
      }
    }
    const counts = new Map();
    us.forEach(k => counts.set(k, (counts.get(k) || 0) + 1));
    let missing = null;
    for (const r of er) { const k = rowKey(r); if (counts.get(k)) counts.set(k, counts.get(k) - 1); else { missing = r; break; } }
    return { ok: false, msg: 'Same shape, but some values differ.', detail: missing ? `For example, the expected result has the row (${missing.map(v => v === null ? 'NULL' : normCell(v)).join(', ')}), which yours doesn't.` : '' };
  }
  const expCache = {};
  function sqlExpected(ex) {
    if (expCache[ex.id]) return expCache[ex.id];
    const db = freshDb();
    let res;
    try {
      execAll(db, ex.solution);
      res = ex.check ? lastTable(execAll(db, ex.check)) : null;
      if (!ex.check) { const d2 = freshDb(); res = lastTable(execAll(d2, ex.solution)); d2.close(); }
    } finally { db.close(); }
    return (expCache[ex.id] = res);
  }

  // ------------------------------------------------------------------ bash
  const FIX = {};
  const fixtureFs = name => FIX[name] || (FIX[name] = MB.VFS.fromSpec((PJ.fixtures && PJ.fixtures[name]) || PJ.fs));
  const trackFixture = t => t === 'bash' ? 'base' : 'docker';
  function bashRun(ex, code, test) {
    const sh = new MB.Shell({ fs: fixtureFs(ex.fixture || 'base').clone(), cwd: ex.cwd || '/home/student' });
    if (ex.setup) { sh.run(ex.setup, { tty: false }); sh.cwd = ex.cwd || '/home/student'; }
    let r;
    if (ex.mode === 'script') {
      const file = ex.file || 'script.sh';
      sh.writeFile(file, code.endsWith('\n') ? code : code + '\n', false);
      r = sh.run(`bash ${file} ${test ? test.args : ''}`, { tty: false, stdin: test ? test.stdin : '' });
    } else if (ex.mode === 'file') {
      sh.writeFile(ex.file, code.endsWith('\n') ? code : code + '\n', false);
      r = sh.run(ex.run, { tty: false, stdin: test ? test.stdin : '' });
    } else r = sh.run(code, { tty: false, stdin: test ? test.stdin : '' });
    if (ex.verify) sh.cwd = ex.cwd || '/home/student';
    const v = ex.verify ? sh.run(ex.verify, { tty: false }) : null;
    return { r, v };
  }
  function bashTarget(ex, run) {
    if (ex.compare === 'verify') return run.v.stdout;
    let s = run.r.stdout + (ex.stderr ? run.r.stderr : '');
    if (ex.compare === 'both') s += '\n--- after your commands ---\n' + run.v.stdout;
    if (ex.status) s += `\n[exit status ${run.r.status}]`;
    return s;
  }
  const normLines = (s, unordered) => {
    const lines = s.replace(/\r/g, '').split('\n').map(l => l.replace(/\s+$/, ''));
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    return unordered ? lines.sort() : lines;
  };
  function compareText(user, exp, unordered) {
    const u = normLines(user, unordered), e = normLines(exp, unordered);
    if (u.length === e.length && u.every((l, i) => l === e[i])) return { ok: true };
    const squash = a => a.map(l => l.replace(/\s+/g, ' ').trim());
    const us = squash(u), es = squash(e);
    if (us.length === es.length && us.every((l, i) => l === es[i])) return { ok: true, note: 'Correct! (Spacing differs slightly from the reference, which is fine.)' };
    if (!unordered && u.length === e.length && [...us].sort().every((l, i) => l === [...es].sort()[i])) return { ok: false, msg: 'Same lines, different order.', detail: 'Check your sort (numeric vs text, ascending vs descending) or the order you print things.' };
    let i = 0;
    while (i < u.length && i < e.length && us[i] === es[i]) i++;
    let detail;
    if (i >= u.length) detail = `Your output stops after ${u.length} line${u.length === 1 ? '' : 's'}; expected ${e.length}. Next expected line:\n  ${e[i]}`;
    else if (i >= e.length) detail = `Your output has extra lines starting at line ${i + 1}:\n  ${u[i]}`;
    else detail = `First difference at line ${i + 1}:\n  expected: ${e[i]}\n  yours:    ${u[i]}`;
    return { ok: false, msg: u.length === e.length ? 'Output differs.' : `Expected ${e.length} line${e.length === 1 ? '' : 's'} of output, yours has ${u.length}.`, detail, pre: true };
  }
  function chunksHTML(chunks) {
    let s = '';
    for (const c of chunks) {
      if (c.s.includes('\x1b[clear]')) continue;
      s += c.stream === 'err' ? `<span class="err">${esc(c.s)}</span>` : esc(c.s);
    }
    return s.replace(/\n(<\/span>)?$/, '$1');
  }

  // --------------------------------------------------------------- editors
  function wireEditor(ta, { onRun, onCheck, onChange }) {
    const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(Math.max(ta.scrollHeight + 2, 64), 520) + 'px'; };
    ta.addEventListener('input', () => { grow(); onChange && onChange(ta.value); });
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); if (e.shiftKey && onCheck) onCheck(); else onRun && onRun(); return; }
      if (e.key === 'Tab' && !e.shiftKey) {
        e.preventDefault();
        const s = ta.selectionStart, en = ta.selectionEnd;
        ta.setRangeText('  ', s, en, 'end');
        onChange && onChange(ta.value);
      }
    });
    requestAnimationFrame(grow);
    return grow;
  }

  // A real code editor (CodeMirror 5, vendored) with syntax highlighting, line numbers,
  // bracket matching, auto-indent and comment toggling. Falls back to the plain textarea
  // above if the editor script failed to load, so exercises always stay usable.
  const CM_MODES = {
    sql: 'text/x-sqlite', bash: 'shell', sh: 'shell', shell: 'shell', python: 'python', py: 'python',
    java: 'text/x-java', yaml: 'yaml', yml: 'yaml', dockerfile: 'dockerfile', Dockerfile: 'dockerfile',
    properties: 'properties', xml: 'xml', json: { name: 'javascript', json: true }
  };
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  function langOf(ex) {
    if (ex.kind === 'sql' || ex.track === 'sql') return 'sql';
    if (ex.lang) return ex.lang;
    const f = (ex.file || '').toLowerCase();
    if (f.endsWith('dockerfile')) return 'dockerfile';
    if (/\.ya?ml$/.test(f)) return 'yaml';
    if (/\.py$/.test(f)) return 'python';
    if (/\.java$/.test(f)) return 'java';
    if (/\.json$/.test(f)) return 'json';
    if (/\.properties$/.test(f)) return 'properties';
    if (/\.xml$/.test(f)) return 'xml';
    return 'bash';
  }
  function makeEditor(ta, { lang, onRun, onCheck, onChange, label, minLines = 4, escTo } = {}) {
    if (label) ta.setAttribute('aria-label', label);
    if (!window.CodeMirror) {
      const grow = wireEditor(ta, { onRun, onCheck, onChange });
      return {
        get value() { return ta.value; }, set value(v) { ta.value = v; grow(); },
        focus() { ta.focus(); }, refresh: grow,
        insert(text) { ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end'); ta.focus(); onChange && onChange(ta.value); },
        el: ta
      };
    }
    const indent = lang === 'python' || lang === 'java' ? 4 : 2;
    const mod = isMac ? 'Cmd' : 'Ctrl';
    const cm = window.CodeMirror.fromTextArea(ta, {
      mode: CM_MODES[lang] || null, theme: 'prac', lineNumbers: true, indentUnit: indent, tabSize: indent,
      indentWithTabs: false, smartIndent: true, matchBrackets: true, autoCloseBrackets: true,
      styleActiveLine: { nonEmpty: true }, viewportMargin: Infinity, lineWiseCopyCut: true,
      inputStyle: 'contenteditable', spellcheck: false, autocorrect: false, autocapitalize: false,
      screenReaderLabel: ta.getAttribute('aria-label') || 'Code editor',
      placeholder: ta.getAttribute('placeholder') || '',
      extraKeys: {
        Tab: c => c.somethingSelected() ? c.indentSelection('add') : c.replaceSelection(' '.repeat(indent - (c.getCursor().ch % indent)), 'end'),
        'Shift-Tab': c => c.indentSelection('subtract'),
        [`${mod}-Enter`]: () => { onRun && onRun(); },
        [`Shift-${mod}-Enter`]: () => { (onCheck || onRun) && (onCheck || onRun)(); },
        [`${mod}-/`]: c => c.toggleComment({ indent: true }),
        // Esc releases keyboard focus so Tab can leave the editor (no keyboard trap).
        Esc: c => { const t = typeof escTo === 'function' ? escTo() : escTo; c.getInputField().blur(); if (t) t.focus(); }
      }
    });
    const wrap = cm.getWrapperElement();
    wrap.style.setProperty('--min-lines', minLines);
    cm.on('change', () => { onChange && onChange(cm.getValue()); });
    return {
      get value() { return cm.getValue(); },
      set value(v) { cm.setValue(v); cm.clearHistory(); },
      focus() { cm.focus(); },
      refresh() { cm.refresh(); },
      insert(text) { cm.replaceSelection(text, 'end'); cm.focus(); },
      el: wrap, cm
    };
  }

  // ----------------------------------------------------- runnable snippets
  function wireCodeBlocks(root, trackId) {
    for (const blk of $$('.codeblock.runnable', root)) {
      if (blk.dataset.wired) continue;
      blk.dataset.wired = '1';
      const lang = blk.dataset.lang;
      const src = $('textarea.code-src', blk).value;
      const actions = el(`<div class="code-actions"><button type="button" class="btn small edit">Edit</button><button type="button" class="btn small primary run">${ico('play')}Run</button></div>`);
      blk.appendChild(actions);
      let editor = null;
      const out = el('<div class="code-out" hidden></div>');
      blk.appendChild(out);
      const code = () => editor ? editor.value : src;
      const run = async () => {
        out.hidden = false;
        if (lang === 'sql') {
          out.innerHTML = '<div class="res-meta">Running…</div>';
          try { await sqlReady; } catch (e) { out.innerHTML = `<div class="err-box">${esc(sqlErr.message)}</div>`; return; }
          const r = runSql(code());
          out.innerHTML = resultsHTML(r);
          if (!r.error) vizButton(out, 'sql', code(), freshDb);
        } else if (lang === 'python') {
          out.innerHTML = `<div class="res-meta">${pyLoadingText()}</div>`;
          try {
            const r = await MB.py.run({ op: 'script', code: code() });
            out.innerHTML = `<pre class="termout">${esc(r.stdout.replace(/\n$/, ''))}${r.error ? `<span class="err">${r.stdout ? '\n' : ''}${esc(pyErrText(r.error))}</span>` : ''}</pre>` + (r.error ? explainPyError(r.error) : '');
          } catch (e) { out.innerHTML = `<div class="err-box">${esc(e.message)}</div>`; }
        } else {
          const sh = new MB.Shell({ fs: fixtureFs(trackFixture(trackId)).clone() });
          const r = sh.run(code(), { tty: false });
          out.innerHTML = `<pre class="termout">${chunksHTML(r.output)}</pre>`;
          vizButton(out, 'sh', code(), () => new MB.Shell({ fs: fixtureFs(trackFixture(trackId)).clone() }));
        }
      };
      $('.run', actions).addEventListener('click', run);
      $('.edit', actions).addEventListener('click', (e) => {
        if (editor) { editor.focus(); return; }
        const ta = el(`<textarea class="editor" spellcheck="false"></textarea>`);
        ta.value = src;
        $('pre', blk).replaceWith(ta);
        const runBtn = $('.run', actions);
        editor = makeEditor(ta, { lang, onRun: run, label: 'Edit example code', minLines: 2, escTo: runBtn });
        e.currentTarget.textContent = 'Editing';
        editor.focus();
      });
    }
  }

  // --------------------------------------------------------------- quizzes
  function renderQuiz(q, onAnswer, n) {
    const node = el(`<div class="q">${n ? `<div class="q-n">${n}</div>` : ''}<p class="q-text">${q.q}</p>${q.code ? `<div class="codeblock"><pre><code>${q.code}</code></pre></div>` : ''}<div class="q-opts"></div><div class="why" hidden></div></div>`);
    const opts = $('.q-opts', node);
    const why = $('.why', node);
    const show = (picked) => {
      $$('.q-opt', opts).forEach((b, i) => {
        b.disabled = true;
        if (i === q.answer) b.classList.add('right');
        else if (i === picked) b.classList.add('wrong');
      });
      why.hidden = false;
      why.innerHTML = `<b>${picked === q.answer ? 'Correct.' : 'Not quite.'}</b> ${q.why}`;
    };
    q.options.forEach((o, i) => {
      const b = el(`<button type="button" class="q-opt"><span class="k">${'ABCDEF'[i]}</span><span>${o}</span></button>`);
      b.addEventListener('click', () => {
        progress.quiz[q.id] = { picked: i, correct: i === q.answer };
        saveProgress();
        if (!onAnswer) srsAdd('q:' + q.id, 'quiz');
        bump();
        show(i);
        onAnswer && onAnswer(i === q.answer);
      });
      opts.appendChild(b);
    });
    if (!onAnswer && progress.quiz[q.id]) show(progress.quiz[q.id].picked);
    return node;
  }

  // ------------------------------------------------------------- exercises
  function projectLine(ex) {
    if (!ex.project) return '';
    const where = ex.kind === 'answer' ? 'Your answer is saved to your Taskboard project.' : `Saved to your Taskboard repo as <code>${esc(ex.path)}</code>.`;
    return `<p class="project-instruction"><span><strong>Taskboard step</strong> · ${where}</span> <a href="#project">Open the project</a></p>`;
  }
  const gateHTML = (headline) => `<div class="gate">
      <div><h4>${headline}</h4><p>Taskboard is one project that runs through every track. Your steps and files are saved to your account, so they follow you across modules, tracks and devices.</p></div>
      <div class="btns"><button type="button" class="btn primary g-in">Sign in</button><button type="button" class="btn g-up">Create an account</button></div>
    </div>`;
  function wireGate(node) {
    $$('.g-in', node).forEach(b => b.addEventListener('click', () => window.pracSignIn && window.pracSignIn('signin')));
    $$('.g-up', node).forEach(b => b.addEventListener('click', () => window.pracSignIn && window.pracSignIn('signup')));
  }
  function renderProjectGate(ex, opts) {
    const node = el(`
      <article class="ex" id="ex-${ex.id}" data-level="${ex.level}">
        ${exHead(ex, opts)}
        <div class="ex-body">
          <div class="ex-prompt">${ex.prompt}</div>
          ${gateHTML('Sign in to work on this Taskboard step')}
        </div>
      </article>`);
    wireGate(node);
    wireCodeBlocks($('.ex-prompt', node), ex.track);
    return node;
  }

  // Exercises graded without running code: requirement checklists and typed answers.
  function renderCheckExercise(ex, opts) {
    const solved = !!progress.solved[ex.id];
    const isCode = ex.kind === 'code';
    const starter = ex.starter || '';
    const code0 = workGet(ex) !== undefined ? workGet(ex) : starter;
    const node = el(`
      <article class="ex${solved ? ' solved' : ''}" id="ex-${ex.id}" data-level="${ex.level}">
        ${exHead(ex, opts)}
        <div class="ex-body">
          ${projectLine(ex)}
          <div class="ex-prompt">${ex.prompt}</div>
          <div>
            <div class="editor-label"><span>${isCode ? esc(ex.file || ex.lang) + ` · graded on ${ex.rules.length} requirement${ex.rules.length === 1 ? '' : 's'}` : 'Your answer · case and extra spaces are ignored'}</span>${isCode ? '<button type="button" class="btn quiet small b-reset">Reset</button>' : ''}</div>
            ${isCode ? `<textarea class="editor" spellcheck="false" autocapitalize="off" autocomplete="off" id="ed-${ex.id}" aria-label="Code for ${esc(ex.title)}"></textarea>`
              : `<input class="answer-input" type="text" spellcheck="false" autocapitalize="off" autocomplete="off" id="ed-${ex.id}" aria-label="Answer for ${esc(ex.title)}" placeholder="${esc(ex.placeholder)}">`}
            <div class="actions">
              <div class="btns">
                <button type="button" class="btn primary b-check">${ico('check')}Check</button>
                ${isCode ? '<span class="kbd-hint"><kbd>⌘/Ctrl</kbd> <kbd>Enter</kbd> checks · <kbd>Esc</kbd> leaves the editor</span>' : '<span class="kbd-hint"><kbd>Enter</kbd></span>'}
              </div>
              <div class="stuck" role="group" aria-label="Help">
                <span class="stuck-label">Stuck?</span>
                <button type="button" class="btn quiet b-hint"${ex.hints.length ? '' : ' hidden'}>Hint</button>
                ${isCode ? '<button type="button" class="btn quiet b-reqs">Requirements</button>' : ''}
                <button type="button" class="btn quiet b-sol">${isCode ? 'Solution' : 'Answer'}</button>
              </div>
            </div>
          </div>
          <div class="hints"></div>
          <div class="feedback-slot"></div>
          <div class="sol-slot"></div>
        </div>
      </article>`);
    const field = $('#ed-' + ex.id, node);
    field.value = code0;
    const hintsEl = $('.hints', node), fb = $('.feedback-slot', node), solEl = $('.sol-slot', node);
    let hintN = 0;
    const save = v => workSet(ex, v);
    let ta = field;
    if (isCode) { ta = makeEditor(field, { lang: langOf(ex), onRun: () => check(), onCheck: () => check(), onChange: save, escTo: () => $('.b-check', node) }); node._editor = ta; }
    else {
      field.addEventListener('input', () => save(field.value));
      field.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
    }
    const hintBtn = $('.b-hint', node);
    const updateHintBtn = () => { hintBtn.textContent = hintN >= ex.hints.length ? 'No more hints' : `Hint ${hintN + 1}/${ex.hints.length}`; hintBtn.disabled = hintN >= ex.hints.length; };
    if (ex.hints.length) updateHintBtn();
    hintBtn.addEventListener('click', () => {
      if (hintN >= ex.hints.length) return;
      hintsEl.appendChild(el(`<div class="hint"><b>Hint ${hintN + 1}.</b> ${ex.hints[hintN].replace(/^<p>|<\/p>\s*$/g, '')}</div>`));
      hintN++; updateHintBtn();
      markShaky(ex);
    });
    const markSolved = () => solvedNow(ex, node, ta.value);
    const checklist = results => `<ul class="checklist">${results.map(r => `<li class="${r.ok ? 'ok' : 'no'}">${ico(r.ok ? 'check' : 'cross')}<span class="sr">${r.ok ? 'Met:' : 'Not met:'}</span> <span>${r.msg}</span></li>`).join('')}</ul>`;
    function check() {
      const v = ta.value;
      if (!v.trim()) { fb.innerHTML = `<div class="feedback bad">${isCode ? 'Write your code first.' : 'Type an answer first.'}</div>`; return; }
      if (isCode) {
        const g = MB.gradeCode(v, ex.rules, ex.lang);
        if (g.ok) {
          fb.innerHTML = `<div class="feedback ok">${ico('check')}All ${g.results.length} requirements met.</div>` + checklist(g.results) + (ex.explain ? `<div class="explain">${ex.explain}</div>` : '');
          markSolved();
        } else {
          fb.innerHTML = `<div class="feedback bad"><strong>${g.passed} of ${g.results.length} requirements met.</strong><div class="detail">Fix the items marked in red. The checks look at what your code declares, so names and structure matter more than exact spacing.</div></div>` + checklist(g.results) + explainMistake(ex, v, null);
        }
      } else {
        if (MB.matchAnswer(v, ex.answers)) {
          fb.innerHTML = `<div class="feedback ok">${ico('check')}Correct.</div>` + (ex.explain ? `<div class="explain">${ex.explain}</div>` : '');
          markSolved();
        } else fb.innerHTML = `<div class="feedback bad"><strong>Not quite.</strong><div class="detail">Trace through it once more${ex.hints.length && hintN < ex.hints.length ? ', or take a hint' : ''}. Answers ignore case and extra spaces.</div></div>` + explainMistake(ex, v, null);
      }
    }
    $('.b-check', node).addEventListener('click', check);
    const reqBtn = $('.b-reqs', node);
    if (reqBtn) reqBtn.addEventListener('click', () => { fb.innerHTML = `<div class="feedback"><strong>What the grader looks for</strong></div><ul class="checklist">${ex.rules.map(r => `<li class="todo"><span>${r.msg}</span></li>`).join('')}</ul>`; });
    const resetBtn = $('.b-reset', node);
    if (resetBtn) resetBtn.addEventListener('click', () => { ta.value = starter; workDel(ex); fb.innerHTML = ''; });
    $('.b-sol', node).addEventListener('click', () => {
      if (solEl.firstChild) { solEl.innerHTML = ''; return; }
      const reveal = () => {
        if (isCode) {
          solEl.innerHTML = `<div class="solution"><div class="editor-label"><span>reference solution</span><span><button type="button" class="btn small s-load">Load into editor</button> <button type="button" class="btn small s-copy">Copy</button></span></div><pre><code>${ex.solutionHtml}</code></pre>${ex.explain ? `<div class="explain">${ex.explain}</div>` : ''}</div>`;
          $('.s-load', solEl).addEventListener('click', () => { ta.value = ex.solution; save(ex.solution); ta.focus(); });
          $('.s-copy', solEl).addEventListener('click', () => copyText(ex.solution));
        } else solEl.innerHTML = `<div class="solution"><div class="editor-label"><span>answer</span></div><pre><code></code></pre>${ex.explain ? `<div class="explain">${ex.explain}</div>` : ''}</div>`;
        if (!isCode) $('code', solEl).textContent = ex.solution;
        if (!progress.solved[ex.id]) markShaky(ex, true);
      };
      if (progress.solved[ex.id]) { reveal(); return; }
      solEl.innerHTML = `<div class="confirm-row">Reveal the ${isCode ? 'solution' : 'answer'}?${hintN < ex.hints.length ? ' A hint might be enough.' : ''} <button type="button" class="btn small s-yes">Show it</button><button type="button" class="btn small quiet s-no">Keep trying</button></div>`;
      $('.s-yes', solEl).addEventListener('click', reveal);
      $('.s-no', solEl).addEventListener('click', () => { solEl.innerHTML = ''; });
    });
    wireCodeBlocks($('.ex-prompt', node), ex.track);
    return node;
  }

  // ------------------------------------------------- explain my mistake
  // When a check fails: the exercise's own known mistakes, then general patterns
  // for its language, then links to the lesson's "Common mistake" callouts.
  const PY_ERRORS = {
    NameError: 'Python doesn\'t know that name. Check the spelling, that it is defined before it is used, and that your function has the exact name the tests call.',
    IndexError: 'You read a position outside the list. Valid indexes run from <code>0</code> to <code>len(x) - 1</code>; check your loop bounds and what happens with an empty list.',
    KeyError: 'You looked up a key that isn\'t in the dict. Check with <code>k in d</code> first, use <code>d.get(k, default)</code>, or a <code>collections.defaultdict</code>.',
    RecursionError: 'The recursion never stopped. Make sure there is a base case, that it is checked first, and that every call works on a smaller input.',
    ZeroDivisionError: 'Something was divided by zero. Which input makes the divisor zero? Usually an empty list or a count of zero needs its own case.',
    UnboundLocalError: 'You read a variable before giving it a value in this function. If you assign to a name anywhere in a function, Python treats it as local everywhere in that function.',
    SyntaxError: 'Python couldn\'t read the code. Look at the line shown and the one above it: a missing colon after <code>def</code>/<code>if</code>/<code>for</code>, an unclosed bracket or quote, or <code>=</code> where <code>==</code> was meant.',
    IndentationError: 'The indentation doesn\'t line up. Every line in a block needs the same indentation (4 spaces), and the line after a colon must be indented.',
    TooSlow: 'Right answer on the small tests, too slow on the big one. Look for work repeated inside a loop: a nested loop over the same data, <code>x in some_list</code>, <code>list.pop(0)</code> or <code>list.insert(0, …)</code>, or slicing a list inside a loop. The complexity table in the lesson shows faster choices.',
    StopIteration: 'Something called <code>next()</code> on an iterator that had nothing left.',
    ValueError: 'A function got a value of the right type but the wrong content, such as <code>int("abc")</code>, <code>max([])</code> or <code>list.remove(x)</code> when x isn\'t there.',
    AssertionError: 'An <code>assert</code> failed: a condition you expected to be true wasn\'t.'
  };
  const pyErrText = e => `${e.type === 'TooSlow' ? 'Too slow' : e.type}: ${e.message}${e.line && e.where === 'code' ? ` (line ${e.line} of your code)` : ''}`;
  function explainPyError(e) {
    let why = PY_ERRORS[e.type];
    if ((e.type === 'TypeError' || e.type === 'AttributeError') && /NoneType/.test(e.message)) why = 'A value is <code>None</code> where something else was expected. A function that ends without <code>return</code> returns <code>None</code>, and so do in-place methods like <code>list.sort()</code> and <code>list.append()</code>.';
    else if (e.type === 'TypeError') why = /argument/.test(e.message) ? 'A function was called with the wrong number of arguments. Compare your <code>def</code> line with how the test calls it.' : 'An operation got a value of the wrong type, such as adding a number to a string or calling something that isn\'t a function.';
    else if (e.type === 'AttributeError') why = 'That object has no attribute or method with this name. Check the spelling, and whether you meant a dict key (<code>d["k"]</code>) or a different type.';
    return why ? `<div class="why-wrong"><div class="ww-title">What this error means</div><p>${why}</p></div>` : '';
  }
  // General patterns: [regex on the answer, when it applies, explanation].
  const GENERIC_MISTAKES = {
    sql: [
      [/\bwhere\b(?:(?!\bselect\b)[\s\S])*?\b(count|sum|avg|min|max)\s*\(/i, null, '<code>WHERE</code> runs before grouping, so it can\'t filter on an aggregate. Filter groups with <code>HAVING</code> after <code>GROUP BY</code>.'],
      [/(?:=|<>|!=)\s*null\b/i, null, 'Nothing is ever equal to <code>NULL</code>, not even <code>NULL</code>: the comparison is unknown and the row is dropped. Use <code>IS NULL</code> or <code>IS NOT NULL</code>.'],
      [/\bnot\s+in\s*\(\s*select\b/i, 'few', '<code>NOT IN (subquery)</code> returns no rows at all if the subquery produces a <code>NULL</code>. Use <code>NOT EXISTS</code>, or filter <code>NULL</code>s out of the subquery.'],
      [/\bleft\s+join\s+(\w+)(?:\s+(?:as\s+)?(?!on\b)(\w+))?[\s\S]*?\bwhere\b[\s\S]*?\b(?:\2|\1)\.\w+\s*(?:=|<|>|like|in)/i, 'few', 'A <code>WHERE</code> condition on the right-hand table of a <code>LEFT JOIN</code> removes the unmatched rows, turning it back into an inner join. Move that condition into the <code>ON</code> clause.'],
      [/\bjoin\b(?![\s\S]*\b(?:on|using)\b)/i, 'many', 'A join without <code>ON</code> or <code>USING</code> pairs every row with every other row. Add the join condition.'],
      [/\blimit\b/i, 'order', '<code>LIMIT</code> keeps the first rows in whatever order they come out. Without an <code>ORDER BY</code> that order isn\'t defined.'],
      [/^(?![\s\S]*\border\s+by\b)/i, 'order', 'Rows come back in no particular order unless you ask: add <code>ORDER BY</code>.'],
      [/\bcount\s*\(\s*\w+\.?\w*\s*\)/i, 'values', '<code>COUNT(column)</code> skips <code>NULL</code>s while <code>COUNT(*)</code> counts rows. Check which one the question asks for.'],
      [/\bselect\b(?![\s\S]*\bdistinct\b)[\s\S]*\bjoin\b/i, 'many', 'Too many rows after a join usually means one row matched several on the other side. Check the join keys, or whether you need <code>DISTINCT</code> or a <code>GROUP BY</code>.']
    ],
    shell: [
      [/^\s*[A-Za-z_]\w*\s+=\s*\S|^\s*[A-Za-z_]\w*=\s+\S/m, null, 'In bash, an assignment can\'t have spaces around <code>=</code>: write <code>name=value</code>. With spaces, bash runs <code>name</code> as a command.'],
      [/\[\[?[^\s\[]|[^\s\]]\]\]?\s*(?:;|$|&&|\|\|)/m, null, '<code>[</code> is a command, so it needs spaces around it and its arguments: <code>[ "$x" = y ]</code>, not <code>[$x=y]</code>.'],
      [/'[^'\n]*\$\{?\w+[^'\n]*'/, null, 'Single quotes stop expansion: <code>\'$name\'</code> prints a literal dollar sign. Use double quotes, <code>"$name"</code>, to expand a variable.'],
      [/\buniq\b/, null, '<code>uniq</code> only merges duplicates that are next to each other. Sort first: <code>sort | uniq -c</code>.', /\bsort\b[^|\n]*\|\s*uniq/],
      [/\bsort\b(?![^|\n]*-\w*[nh])/, 'order', 'Plain <code>sort</code> compares text, so <code>10</code> comes before <code>9</code>. Use <code>sort -n</code> for numbers, and <code>-r</code> for largest first.'],
      [/(^|[^>])>(?!>|&)\s*\S/, 'lines', '<code>&gt;</code> replaces a file\'s contents each time; <code>&gt;&gt;</code> appends to it.'],
      [/\$\w+(?![^"]*")/, null, 'An unquoted <code>$variable</code> is split on spaces and expanded as a glob. Quote it, <code>"$variable"</code>, unless you want that.'],
      [/^\s*COPY\s+\.\s+\S+[\s\S]*^\s*RUN\s+(?:pip|npm|mvn|apt-get|apk)\b/m, null, 'Copying the whole project before installing dependencies means any code change re-runs the install. Copy the dependency file, install, then copy the rest.'],
      [/^\s*FROM\s+[\w./-]+(?::latest)?\s*$/m, null, 'A base image without a pinned tag (or with <code>:latest</code>) can change under you. Pin a version such as <code>python:3.12-slim</code>.'],
      [/apt-get\s+install(?![^\n]*\s-y\b)/, null, '<code>apt-get install</code> asks for confirmation; in a Dockerfile nothing can answer, so add <code>-y</code>.']
    ],
    python: [
      [/^(?![\s\S]*\breturn\b)/, 'none', 'Your function never returns a value, so it returns <code>None</code>. Add a <code>return</code>.'],
      [/\.sort\(\)\s*$|=\s*\w+\.sort\(\)|return\s+\w+\.(?:sort|append|reverse)\(/m, 'none', '<code>list.sort()</code>, <code>append()</code> and <code>reverse()</code> change the list in place and return <code>None</code>. Use <code>sorted(x)</code> for a new list, or return the list itself afterwards.'],
      [/for\s+(\w+)\s+in\s+(\w+)\s*:[\s\S]*?\b\2\.(?:remove|pop|insert|append)\(/, null, 'Changing a list while looping over it skips or repeats elements. Loop over a copy (<code>for x in items[:]</code>) or build a new list.'],
      [/range\(\s*len\(\s*\w+\s*\)\s*-\s*1\s*\)/, null, '<code>range(len(x) - 1)</code> stops one short of the last index. That is right when you compare <code>x[i]</code> with <code>x[i + 1]</code>, and an off-by-one bug otherwise.'],
      [/def\s+\w+\([^)]*=\s*(?:\[\]|\{\}|set\(\))/, null, 'A default like <code>=[]</code> is created once and shared by every call. Use <code>=None</code> and create the list inside the function.'],
      [/\.pop\(\s*0\s*\)|\.insert\(\s*0\s*,/, 'slow', '<code>list.pop(0)</code> and <code>list.insert(0, x)</code> shift every element, O(n) each time. Use <code>collections.deque</code> and <code>popleft()</code> / <code>appendleft()</code>.'],
      [/\bin\s+\w+\s*(?::|and|or|\))/, 'slow', '<code>x in some_list</code> scans the whole list. If you check membership inside a loop, keep a <code>set</code> or <code>dict</code> instead: lookups are O(1).']
    ]
  };
  // kind: 'few' | 'many' | 'order' | 'values' | 'none' | 'slow' | 'lines' | null (always worth saying)
  function explainMistake(ex, code, kind) {
    noteFail(ex);
    const lang = ex.kind === 'python' ? 'python' : ex.kind === 'sql' || ex.track === 'sql' ? 'sql' : ex.kind === 'shell' ? 'shell' : null;
    const own = (ex.mistakes || []).filter(mk => new RegExp(mk.re, 'im').test(code) !== !!mk.neg).map(mk => mk.msg.replace(/^<p>|<\/p>\s*$/g, ''));
    const general = own.length ? [] : (GENERIC_MISTAKES[lang] || []).filter(([re, when, , unless]) => (!when || when === kind) && re.test(code) && !(unless && unless.test(code))).slice(0, 2).map(x => x[2]);
    const causes = own.concat(general);
    const lessonLinks = (ex.mod.mistakes || []).slice(0, 4).map(mk => `<a href="#${ex.mod.id}/lesson/${mk.id}">${esc(mk.title)}</a>`);
    if (!causes.length && !lessonLinks.length) return '';
    return `<div class="why-wrong">${causes.length ? `<div class="ww-title">Likely cause</div>${causes.length > 1 ? `<ul>${causes.map(c => `<li>${c}</li>`).join('')}</ul>` : `<p>${causes[0]}</p>`}` : ''}${lessonLinks.length ? `<p class="ww-more">${causes.length ? 'Also check' : 'Common mistakes in this lesson'}: ${lessonLinks.join(' · ')}</p>` : ''}</div>`;
  }
  const failKind = msg => /too many rows|extra lines/i.test(msg) ? 'many' : /too few rows|stops after/i.test(msg) ? 'few' : /order/i.test(msg) ? 'order' : /lines of output/i.test(msg) ? 'lines' : /values differ|output differs/i.test(msg) ? 'values' : null;

  // ------------------------------------------------------ python exercises
  const pyLoadingText = () => MB.py.state === 'ready' ? 'Running…' : 'Loading Python… The first run downloads the interpreter (about 10 MB), then it is cached.';
  function renderPyExercise(ex, opts) {
    const solved = !!progress.solved[ex.id];
    const starter = ex.starter || '';
    const code0 = workGet(ex) !== undefined ? workGet(ex) : starter;
    const shown = ex.tests.filter(t => !t.hide);
    const testsHTML = `<div class="py-tests"><div class="editor-label"><span>tests · each one runs your code fresh, then evaluates the last line</span></div><ol>${ex.tests.map((t, i) => `<li>${t.hide ? `<span class="py-big">${esc(t.label || 'efficiency test')}</span>${ex.limit ? `<span class="py-lim">must finish in ${ex.limit} s</span>` : ''}` : `<code class="py-call">${esc(t.code.replace(/^#.*\n/, ''))}</code><span class="py-arrow" aria-hidden="true">→</span><code class="py-exp">${esc(t.expect || '')}</code><span class="sr">expected ${esc(t.expect || '')}</span>`}</li>`).join('')}</ol></div>`;
    const node = el(`
      <article class="ex${solved ? ' solved' : ''}" id="ex-${ex.id}" data-level="${ex.level}">
        ${exHead(ex, opts)}
        <div class="ex-body">
          ${projectLine(ex)}
          <div class="ex-prompt">${ex.prompt}</div>
          <div>
            <div class="editor-label"><span>${esc(ex.file)} · Python · ${ex.tests.length} test${ex.tests.length === 1 ? '' : 's'}</span><button type="button" class="btn quiet small b-reset">Reset</button></div>
            <textarea class="editor" spellcheck="false" autocapitalize="off" autocomplete="off" id="ed-${ex.id}" aria-label="Python code for ${esc(ex.title)}"></textarea>
            ${shown.length || ex.tests.length ? testsHTML : ''}
            <div class="actions">
              <div class="btns">
                <button type="button" class="btn primary b-check">${ico('check')}Check</button>
                <button type="button" class="btn b-run">${ico('play')}Run</button>
                <span class="kbd-hint"><kbd>⌘/Ctrl</kbd> <kbd>Enter</kbd> runs, add <kbd>Shift</kbd> to check · <kbd>Esc</kbd> leaves the editor</span>
              </div>
              <div class="stuck" role="group" aria-label="Help">
                <span class="stuck-label">Stuck?</span>
                <button type="button" class="btn quiet b-hint"${ex.hints.length ? '' : ' hidden'}>Hint</button>
                <button type="button" class="btn quiet b-sol">Solution</button>
              </div>
            </div>
          </div>
          <div class="hints"></div>
          <div class="feedback-slot" aria-live="polite"></div>
          <div class="out-slot"></div>
          <div class="sol-slot"></div>
        </div>
      </article>`);
    const field = $('textarea', node);
    field.value = code0;
    const hintsEl = $('.hints', node), fb = $('.feedback-slot', node), out = $('.out-slot', node), solEl = $('.sol-slot', node);
    let hintN = 0, busy = false;
    const ta = makeEditor(field, { lang: 'python', onRun: () => run(false), onCheck: () => run(true), escTo: () => $('.b-check', node), onChange: v => workSet(ex, v), minLines: 6 });
    node._editor = ta;
    wireHints(node, ex, hintsEl, () => hintN, n => { hintN = n; });
    async function run(check) {
      if (busy) return;
      const code = ta.value;
      if (!code.trim()) { fb.innerHTML = '<div class="feedback bad">Write your code first.</div>'; return; }
      busy = true;
      $$('.b-run, .b-check', node).forEach(b => { b.disabled = true; });
      fb.innerHTML = '';
      out.innerHTML = `<div class="res-meta">${pyLoadingText()}</div>`;
      let r;
      try { r = await MB.py.run({ code, tests: ex.tests.map(t => t.code), expected: ex.tests.map(t => t.expect || 'None'), limit: ex.limit || null, recursion: 3000 }); }
      catch (e) {
        out.innerHTML = '';
        fb.innerHTML = `<div class="feedback bad"><strong>${e.timeout ? 'Stopped: your code ran too long.' : e.fatal ? 'Stopped: your code recursed too deeply.' : 'Couldn\'t run Python.'}</strong><div class="detail">${esc(e.message)}</div></div>` + (e.timeout ? explainMistake(ex, code, 'slow') : '');
        return;
      } finally { busy = false; $$('.b-run, .b-check', node).forEach(b => { b.disabled = false; }); }
      if (r.compile_error) {
        out.innerHTML = '';
        fb.innerHTML = `<div class="feedback bad"><strong>${esc(pyErrText(r.compile_error))}</strong></div>` + explainPyError(r.compile_error);
        return;
      }
      out.innerHTML = `<div class="py-results">${r.results.map((x, i) => {
        const t = ex.tests[i];
        const status = !check ? '' : x.ok ? `<span class="pass">${ico('check')} pass</span>` : `<span class="fail">${ico('cross')} fail</span>`;
        const got = x.error ? `<span class="err">${esc(pyErrText(x.error))}</span>` : esc(x.repr);
        return `<div class="py-res${check ? (x.ok ? ' ok' : ' no') : ''}"><div class="py-res-h"><span>Test ${i + 1}${t.label ? ` · ${esc(t.label)}` : ''}</span><span class="py-ms">${x.ms < 1 ? '<1' : Math.round(x.ms)} ms</span>${status}</div>` +
          (t.hide ? '' : `<pre class="py-res-call">${esc(t.code.replace(/^#.*\n/, ''))}</pre>`) +
          `<div class="py-res-row"><span class="py-k">yours</span><code>${got}</code></div>` +
          (check && !x.ok && !t.hide ? `<div class="py-res-row"><span class="py-k">expected</span><code>${esc(t.expect)}</code></div>` : '') +
          (x.stdout ? `<pre class="termout">${esc(x.stdout.replace(/\n$/, ''))}</pre>` : '') + '</div>';
      }).join('')}</div>`;
      if (!check) return;
      const failed = r.results.map((x, i) => ({ x, i })).filter(({ x }) => !x.ok);
      if (!failed.length) {
        fb.innerHTML = `<div class="feedback ok">${ico('check')}All ${r.results.length} tests pass.</div>` + (ex.explain ? `<div class="explain">${ex.explain}</div>` : '');
        solvedNow(ex, node, code);
        return;
      }
      const first = failed[0];
      const err = first.x.error;
      const kind = err ? (err.type === 'TooSlow' ? 'slow' : null) : first.x.repr === 'None' && ex.tests[first.i].expect !== 'None' ? 'none' : 'values';
      fb.innerHTML = `<div class="feedback bad"><strong>${r.results.length - failed.length} of ${r.results.length} tests pass.</strong><div class="detail">Test ${first.i + 1}${ex.tests[first.i].label ? ` (${esc(ex.tests[first.i].label)})` : ''}: ${err ? esc(pyErrText(err)) : ex.tests[first.i].hide ? 'wrong result on the big input.' : `expected <code>${esc(ex.tests[first.i].expect)}</code>, got <code>${esc(first.x.repr)}</code>.`}</div></div>` +
        (err && err.type !== 'TooSlow' ? explainPyError(err) : '') + explainMistake(ex, code, kind);
    }
    $('.b-run', node).addEventListener('click', () => run(false));
    $('.b-check', node).addEventListener('click', () => run(true));
    $('.b-reset', node).addEventListener('click', () => { ta.value = starter; workDel(ex); fb.innerHTML = ''; out.innerHTML = ''; });
    wireSolution(node, ex, solEl, () => hintN, ta, true);
    wireCodeBlocks($('.ex-prompt', node), ex.track);
    return node;
  }
  // Hint button: reveals hints one at a time.
  function wireHints(node, ex, hintsEl, getN, setN) {
    const hintBtn = $('.b-hint', node);
    const update = () => { const n = getN(); hintBtn.textContent = n >= ex.hints.length ? 'No more hints' : `Hint ${n + 1}/${ex.hints.length}`; hintBtn.disabled = n >= ex.hints.length; };
    if (ex.hints.length) update();
    hintBtn.addEventListener('click', () => {
      const n = getN();
      if (n >= ex.hints.length) return;
      hintsEl.appendChild(el(`<div class="hint"><b>Hint ${n + 1}.</b> ${ex.hints[n].replace(/^<p>|<\/p>\s*$/g, '')}</div>`));
      setN(n + 1); update();
      markShaky(ex);
    });
  }
  // Solution button: confirm, then reveal with Load and Copy.
  function wireSolution(node, ex, solEl, getHintN, ta, highlighted) {
    $('.b-sol', node).addEventListener('click', () => {
      if (solEl.firstChild) { solEl.innerHTML = ''; return; }
      const reveal = () => {
        solEl.innerHTML = `<div class="solution"><div class="editor-label"><span>reference solution</span><span><button type="button" class="btn small s-load">Load into editor</button> <button type="button" class="btn small s-copy">Copy</button></span></div><pre><code></code></pre>${ex.explain ? `<div class="explain">${ex.explain}</div>` : ''}</div>`;
        if (highlighted && ex.solutionHtml) $('code', solEl).innerHTML = ex.solutionHtml; else $('code', solEl).textContent = ex.solution;
        $('.s-load', solEl).addEventListener('click', () => { ta.value = ex.solution; workSet(ex, ex.solution); ta.focus(); });
        $('.s-copy', solEl).addEventListener('click', () => copyText(ex.solution));
        if (!progress.solved[ex.id]) markShaky(ex, true);
      };
      if (progress.solved[ex.id]) { reveal(); return; }
      solEl.innerHTML = `<div class="confirm-row">Reveal the solution?${getHintN() < ex.hints.length ? ' A hint might be enough.' : ''} <button type="button" class="btn small s-yes">Show it</button><button type="button" class="btn small quiet s-no">Keep trying</button></div>`;
      $('.s-yes', solEl).addEventListener('click', reveal);
      $('.s-no', solEl).addEventListener('click', () => { solEl.innerHTML = ''; });
    });
  }

  // The practice tables an SQL exercise reads or changes, with their columns, so no one has to guess names.
  function tablesStrip(ex) {
    const names = (ex.tables || []).filter(n => PJ.schema && PJ.schema[n]);
    if (!names.length) return '';
    return `<div class="ex-tables"><div class="ex-tables-label">${names.length === 1 ? 'Table' : 'Tables'} for this exercise</div><dl>${names.map(n => `<div><dt>${esc(n)}</dt><dd>${PJ.schema[n].map(c => `<code>${esc(c)}</code>`).join(' ')}</dd></div>`).join('')}</dl></div>`;
  }

  // The practice files a shell exercise mentions, with their first lines, so layouts (columns, separators) are visible.
  function filesStrip(ex) {
    if (!ex.files || !ex.files.length) return '';
    return `<div class="ex-tables ex-files"><div class="ex-tables-label">${ex.files.length === 1 ? 'File' : 'Files'} used in this exercise <span>first lines of each</span></div><dl>${ex.files.map(f => `<div><dt>${esc(f.name)}<small>${f.lines} line${f.lines === 1 ? '' : 's'}</small></dt><dd><pre>${esc(f.head.join('\n'))}${f.lines > f.head.length ? '\n…' : ''}</pre></dd></div>`).join('')}</dl></div>`;
  }

  function renderExercise(ex, opts = {}) {
    if (ex.project && !SIGNED_IN) return renderProjectGate(ex, opts);
    if (ex.kind === 'python') return renderPyExercise(ex, opts);
    if (ex.kind === 'code' || ex.kind === 'answer') return renderCheckExercise(ex, opts);
    const isSql = ex.kind === 'sql' || ex.track === 'sql';
    const solved = !!progress.solved[ex.id];
    const starter = ex.starter || (ex.mode === 'script' ? '#!/bin/bash\n' : '');
    const isFile = ex.mode === 'file';
    const code0 = workGet(ex) !== undefined ? workGet(ex) : starter;
    const file = ex.file || 'script.sh';
    const testsHTML = ex.mode === 'script' ? `<div class="tests">${ex.tests.map((t, i) => `<div>test ${i + 1}: $ bash ${esc(file)} ${esc(t.args)}${t.stdin ? ' &lt; (input provided)' : ''}</div>`).join('')}</div>`
      : isFile ? `<div class="tests"><div>the grader saves this as ${esc(ex.file)}, then runs:</div>${ex.run.split('\n').map(l => `<div>$ ${esc(l)}</div>`).join('')}</div>` : '';
    const node = el(`
      <article class="ex${solved ? ' solved' : ''}" id="ex-${ex.id}" data-level="${ex.level}">
        ${exHead(ex, opts)}
        <div class="ex-body">
          ${projectLine(ex)}
          <div class="ex-prompt">${ex.prompt}</div>
          ${isSql ? tablesStrip(ex) : ''}
          ${!isSql ? filesStrip(ex) : ''}
          ${!isSql ? `<div class="ex-meta"><span>starts in ${esc(ex.cwd || '/home/student')}${(ex.cwd || '/home/student') === '/home/student' ? ' (your home folder, ~)' : ''}</span>${ex.setup ? '<span>some setup runs first</span>' : ''}</div>` : ''}
          <div>
            <div class="editor-label"><span>${isSql ? 'Your query' : ex.mode === 'script' || isFile ? esc(file) : 'Your command(s)'}${ex.compare === 'verify' ? ' · graded on the resulting files' : ''}</span><button type="button" class="btn quiet small b-reset">Reset</button></div>
            <textarea class="editor" spellcheck="false" autocapitalize="off" autocomplete="off" id="ed-${ex.id}" aria-label="Answer for ${esc(ex.title)}" placeholder="${isSql ? 'SELECT …' : ex.mode === 'script' ? '#!/bin/bash' : isFile ? (ex.file === 'Dockerfile' ? 'FROM …' : 'services:') : 'Type a command…'}"></textarea>
            ${testsHTML}
            <div class="actions">
              <div class="btns">
                <button type="button" class="btn primary b-check">${ico('check')}Check</button>
                <button type="button" class="btn b-run">${ico('play')}Run</button>
                <span class="kbd-hint"><kbd>⌘/Ctrl</kbd> <kbd>Enter</kbd> runs, add <kbd>Shift</kbd> to check · <kbd>Esc</kbd> leaves the editor</span>
              </div>
              <div class="stuck" role="group" aria-label="Help">
                <span class="stuck-label">Stuck?</span>
                <button type="button" class="btn quiet b-hint"${ex.hints.length ? '' : ' hidden'}>Hint</button>
                <button type="button" class="btn quiet b-exp">Expected output</button>
                <button type="button" class="btn quiet b-sol">Solution</button>
              </div>
            </div>
          </div>
          <div class="hints"></div>
          <div class="feedback-slot"></div>
          <div class="out-slot"></div>
          <div class="exp-slot" hidden></div>
          <div class="sol-slot"></div>
        </div>
      </article>`);
    const field = $('textarea', node);
    field.value = code0;
    const hintsEl = $('.hints', node), fb = $('.feedback-slot', node), out = $('.out-slot', node), expEl = $('.exp-slot', node), solEl = $('.sol-slot', node);
    let hintN = 0;
    const ta = makeEditor(field, {
      lang: langOf(ex), onRun: () => run(false), onCheck: () => run(true), escTo: () => $('.b-check', node),
      onChange: v => workSet(ex, v)
    });
    node._editor = ta;
    const hintBtn = $('.b-hint', node);
    const updateHintBtn = () => { hintBtn.textContent = hintN >= ex.hints.length ? 'No more hints' : `Hint ${hintN + 1}/${ex.hints.length}`; hintBtn.disabled = hintN >= ex.hints.length; };
    if (ex.hints.length) updateHintBtn();
    hintBtn.addEventListener('click', () => {
      if (hintN >= ex.hints.length) return;
      hintsEl.appendChild(el(`<div class="hint"><b>Hint ${hintN + 1}.</b> ${ex.hints[hintN].replace(/^<p>|<\/p>\s*$/g, '')}</div>`));
      hintN++; updateHintBtn();
      markShaky(ex);
    });
    const markSolved = () => solvedNow(ex, node, ta.value);
    async function run(check) {
      const code = ta.value;
      if (!code.trim() || (ex.mode === 'script' && !code.replace(/^#!.*$/m, '').trim())) { fb.innerHTML = `<div class="feedback bad">Write ${isSql ? 'a query' : ex.mode === 'script' ? 'your script' : isFile ? 'the file' : 'a command'} first.</div>`; return; }
      fb.innerHTML = '';
      if (isSql) {
        out.innerHTML = '<div class="res-meta">Running…</div>';
        try { await sqlReady; } catch (e) { out.innerHTML = `<div class="err-box">${esc(sqlErr.message)}</div>`; return; }
        const db = freshDb();
        const r = runSql(code, db);
        let checkRes = null, checkErr = null;
        if (!r.error && ex.check) { try { checkRes = lastTable(execAll(db, ex.check)); } catch (e) { checkErr = e.message; } }
        db.close();
        out.innerHTML = resultsHTML(r);
        if (!r.error) vizButton(out, 'sql', code, freshDb);
        if (!check) return;
        if (r.error) { fb.innerHTML = `<div class="feedback bad">Your SQL has an error, so it can't be graded yet.<div class="detail">Fix the error shown below and check again.</div></div>` + explainMistake(ex, code, null); return; }
        if (checkErr) {
          fb.innerHTML = `<div class="feedback bad"><strong>The grader's check query failed after your statements.</strong><div class="detail">${esc(checkErr)}. The grader ran:</div><div class="codeblock"><pre><code>${esc(ex.check)}</code></pre></div></div>`;
          return;
        }
        const exp = sqlExpected(ex);
        const user = ex.check ? checkRes : lastTable(r.results);
        const cmp = compareSql(user, exp, ex.ordered && !ex.check || (ex.check && /order\s+by/i.test(ex.check)));
        if (ex.check && !cmp.ok) cmp.detail = (cmp.detail ? cmp.detail + ' ' : '') + 'Grading ran this query against the database after your statements:';
        showVerdict(cmp, ex.check ? `<div class="codeblock"><pre><code>${esc(ex.check)}</code></pre></div>` + (checkRes ? tableHTML(checkRes) : '') : '', code);
      } else {
        const tests = ex.mode === 'script' ? ex.tests : [null];
        const results = tests.map(t => ({ t, run: bashRun(ex, code, t) }));
        if (ex.mode === 'script') {
          out.innerHTML = `<div class="test-res">${results.map((x, i) => `<div><h4>$ bash ${esc(file)} ${esc(x.t.args)}<span class="res-tag" data-i="${i}"></span></h4><pre class="termout">${chunksHTML(x.run.r.output)}</pre></div>`).join('')}</div>`;
        } else {
          const x = results[0];
          out.innerHTML = (isFile ? `<div class="res-meta">$ ${esc(ex.run.split('\n').join(' ; '))}</div>` : '') + `<pre class="termout">${chunksHTML(x.run.r.output)}</pre>` + (ex.verify ? `<div class="res-meta" style="margin-top:8px">Then the grader ran <code>${esc(ex.verify)}</code>:</div><pre class="termout">${esc(x.run.v.stdout + x.run.v.stderr).replace(/\n$/, '')}</pre>` : '');
          if (ex.mode === 'cmd') vizButton(out, 'sh', code, () => { const sh = new MB.Shell({ fs: fixtureFs(ex.fixture || 'base').clone(), cwd: ex.cwd || '/home/student' }); if (ex.setup) { sh.run(ex.setup, { tty: false }); sh.cwd = ex.cwd || '/home/student'; } return sh; });
        }
        if (!check) return;
        let allOk = true, firstBad = null, note = null;
        results.forEach((x, i) => {
          const exp = bashRun(ex, ex.solution, x.t);
          const cmp = compareText(bashTarget(ex, x.run), bashTarget(ex, exp), ex.unordered);
          const tag = $(`.res-tag[data-i="${i}"]`, out);
          if (tag) tag.innerHTML = cmp.ok ? ` <span class="pass">${ico('check')} pass</span>` : ` <span class="fail">${ico('cross')} fail</span>`;
          if (cmp.note) note = cmp.note;
          if (!cmp.ok) { allOk = false; if (!firstBad) { firstBad = cmp; if (x.t) firstBad.msg = `Test ${i + 1} (${x.t.args || 'no args'}): ${cmp.msg}`; } }
        });
        showVerdict(allOk ? { ok: true, note } : firstBad, '', code);
      }
    }
    function showVerdict(cmp, extra = '', code = '') {
      if (cmp.ok) {
        fb.innerHTML = `<div class="feedback ok">${ico('check')}${cmp.note || 'Correct.'}</div>` + (ex.explain ? `<div class="explain">${ex.explain}</div>` : '');
        markSolved();
      } else {
        fb.innerHTML = `<div class="feedback bad"><strong>${esc(cmp.msg)}</strong>${cmp.detail ? `<div class="${cmp.pre ? 'diffline' : 'detail'}">${esc(cmp.detail)}</div>` : ''}${extra ? `<div class="detail">${extra}</div>` : ''}</div>` + explainMistake(ex, code, failKind(cmp.msg));
      }
    }
    $('.b-run', node).addEventListener('click', () => run(false));
    $('.b-check', node).addEventListener('click', () => run(true));
    $('.b-reset', node).addEventListener('click', () => { ta.value = starter; workDel(ex); fb.innerHTML = ''; out.innerHTML = ''; });
    $('.b-exp', node).addEventListener('click', async (e) => {
      const b = e.currentTarget;
      if (!expEl.hidden) { expEl.hidden = true; b.textContent = 'Expected output'; b.setAttribute('aria-expanded', 'false'); return; }
      expEl.hidden = false;
      b.textContent = 'Hide expected'; b.setAttribute('aria-expanded', 'true');
      if (isSql) {
        expEl.innerHTML = '<div class="res-meta">Computing…</div>';
        try { await sqlReady; } catch (err) { expEl.innerHTML = `<div class="err-box">${esc(sqlErr.message)}</div>`; return; }
        const exp = sqlExpected(ex);
        expEl.innerHTML = `<div class="res-meta"><strong>Expected ${ex.check ? 'state after your statements' : 'result'}</strong><span>${exp.values.length} rows</span>${ex.ordered ? '<span>order matters</span>' : '<span>any row order</span>'}</div>` + (ex.check ? `<div class="codeblock"><pre><code>${esc(ex.check)}</code></pre></div>` : '') + tableHTML(exp);
      } else {
        const tests = ex.mode === 'script' ? ex.tests : [null];
        expEl.innerHTML = tests.map(t => {
          const x = bashRun(ex, ex.solution, t);
          return `<div class="res-meta"><strong>Expected ${ex.compare === 'verify' ? `output of <code>${esc(ex.verify)}</code> afterwards` : 'output'}</strong>${t ? `<span>$ bash ${esc(file)} ${esc(t.args)}</span>` : ''}${ex.unordered ? '<span>any line order</span>' : ''}</div><pre class="termout">${esc(bashTarget(ex, x).replace(/\n$/, ''))}</pre>`;
        }).join('<div style="height:8px"></div>');
      }
    });
    $('.b-sol', node).addEventListener('click', () => {
      if (solEl.firstChild) { solEl.innerHTML = ''; return; }
      const reveal = () => {
        solEl.innerHTML = `<div class="solution"><div class="editor-label"><span>reference solution</span><span><button type="button" class="btn small s-load">Load into editor</button> <button type="button" class="btn small s-copy">Copy</button></span></div><pre><code></code></pre>${ex.explain ? `<div class="explain">${ex.explain}</div>` : ''}</div>`;
        $('code', solEl).textContent = ex.solution;
        $('.s-load', solEl).addEventListener('click', () => { ta.value = ex.solution; workSet(ex, ex.solution); ta.focus(); });
        $('.s-copy', solEl).addEventListener('click', () => copyText(ex.solution));
        if (!progress.solved[ex.id]) markShaky(ex, true);
      };
      if (progress.solved[ex.id]) { reveal(); return; }
      solEl.innerHTML = `<div class="confirm-row">Reveal the solution?${hintN < ex.hints.length ? ' A hint might be enough.' : ''} <button type="button" class="btn small s-yes">Show it</button><button type="button" class="btn small quiet s-no">Keep trying</button></div>`;
      $('.s-yes', solEl).addEventListener('click', reveal);
      $('.s-no', solEl).addEventListener('click', () => { solEl.innerHTML = ''; });
    });
    wireCodeBlocks($('.ex-prompt', node), ex.track);
    return node;
  }

  // ---------------------------------------------------------------- chrome
  const TRACK_META = {
    sql: { blurb: 'From SELECT to window functions: filtering, NULL logic, aggregation, every kind of join, subqueries, CTEs, data changes and schema design.',
      pages: [['practice', 'All exercises'], ['review', 'Review quiz'], ['playground', 'SQL playground'], ['schema', 'Database schema'], ['cheatsheet', 'Cheat sheet']] },
    bash: { blurb: 'From moving around the filesystem to real scripts: quoting, redirection, pipelines, grep, sed, awk, find, variables, loops and functions.',
      pages: [['practice', 'All exercises'], ['review', 'Review quiz'], ['terminal', 'Terminal'], ['fs', 'Practice files'], ['cheatsheet', 'Cheat sheet']] },
    docker: { blurb: 'Images, containers, Dockerfiles and layer caching, multi-stage builds, volumes, networks and Compose, against a simulated Docker engine.',
      pages: [['practice', 'All exercises'], ['review', 'Review quiz'], ['terminal', 'Docker terminal'], ['fs', 'Practice files'], ['cheatsheet', 'Cheat sheet']] },
    fastapi: { blurb: 'HTTP and REST, path and query parameters, Pydantic models, validation, errors, dependency injection, databases, auth and testing.',
      pages: [['practice', 'All exercises'], ['review', 'Review quiz'], ['cheatsheet', 'Cheat sheet']] },
    spring: { blurb: 'Dependency injection, REST controllers, validation and error handling, Spring Data JPA, configuration and profiles, layering, testing.',
      pages: [['practice', 'All exercises'], ['review', 'Review quiz'], ['terminal', 'Maven terminal'], ['cheatsheet', 'Cheat sheet']] },
    cicd: { blurb: 'Continuous integration and delivery with GitHub Actions: triggers, jobs and matrices, caching, secrets and OIDC, building and publishing images, deployment strategies, reusable workflows.',
      pages: [['practice', 'All exercises'], ['review', 'Review quiz'], ['cheatsheet', 'Cheat sheet']] },
    aws: { blurb: 'The AWS core for developers: IAM and policies, EC2, VPC networking, S3, RDS and DynamoDB, ECR and ECS, Lambda and messaging, CloudWatch, infrastructure as code and cost.',
      pages: [['practice', 'All exercises'], ['review', 'Review quiz'], ['cheatsheet', 'Cheat sheet']] },
    java: { blurb: 'Object-oriented programming in Java from the ground up: classes and objects, encapsulation, inheritance, interfaces, polymorphism, collections, generics, exceptions, SOLID and design patterns.',
      pages: [['practice', 'All exercises'], ['review', 'Review quiz'], ['cheatsheet', 'Cheat sheet']] },
    design: { blurb: 'System design and architecture: requirements and estimation, APIs, databases and scaling, caching, queues, consistency, reliability, architectural styles and full case studies.',
      pages: [['practice', 'All exercises'], ['review', 'Review quiz'], ['cheatsheet', 'Cheat sheet']] },
    ds: { blurb: 'How data is laid out and what each operation costs: Big-O, arrays, linked lists, stacks and queues, hash tables, trees, heaps, graphs, tries, union-find and range queries with updates. You write real Python that runs against tests.',
      pages: [['practice', 'All exercises'], ['review', 'Review quiz'], ['cheatsheet', 'Cheat sheet']] },
    algo: { blurb: 'Recursion, binary search, sorting, two pointers and sliding windows, backtracking, dynamic programming, greedy choices, graph algorithms and bit manipulation, with real Python graded on correctness and speed.',
      pages: [['practice', 'All exercises'], ['review', 'Review quiz'], ['cheatsheet', 'Cheat sheet']] }
  };
  for (const id of Object.keys(TRACK_META)) TRACK_META[id].pages.splice(2, 0, ['interview', 'Interview questions']);
  TRACK_META.docker.pages.splice(4, 0, ['layers', 'Layer cache lab']);
  const TRACK_IDS = PJ.tracks.map(t => t.id);
  let currentTrack = store.get('track', 'sql');
  if (!TRACKS[currentTrack]) currentTrack = 'sql';
  const pad = n => String(n).padStart(2, '0');

  // One pixel per exercise. Boss exercises take a double-width cell.
  const strip = (exs, label) => `<span class="strip"${label ? ` role="img" aria-label="${esc(label)}"` : ' aria-hidden="true"'}>${exs.map(e => `<i class="px${e.level === 4 ? ' boss' : ''}${progress.solved[e.id] ? ' on' : ''}" data-ex="${e.id}"></i>`).join('')}</span>`;
  const bar = (solved, total) => { const n = 24, on = total ? Math.round(solved / total * n) : 0; return `<div class="bar" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i${i < on ? ' class="on"' : ''}></i>`).join('')}</div>`; };

  function exHead(ex) {
    return `<header class="ex-head">
      <span class="ex-num" aria-hidden="true">${pad(ex.num)}</span>
      <h3 class="ex-title">${esc(ex.title)}</h3>
      ${lvlTag(ex.level)}${ex.debug ? '<span class="tag-debug" title="Debugging exercise: the starter code is broken. Find and fix the bug.">Debug</span>' : ''}${ex.project ? '<span class="proj">Project</span>' : ''}
      <span class="solved-tag">${ico('check')}Solved</span>
    </header>`;
  }
  function solvedNow(ex, node, code) {
    if (ex.project && SIGNED_IN) {
      if (code !== undefined) project.work[ex.id] = code;
      if (!project.done[ex.id]) project.done[ex.id] = Date.now();
      saveProject();
    }
    const first = !progress.solved[ex.id];
    if (first) { progress.solved[ex.id] = Date.now(); saveProgress(); toast('Solved', 'check'); }
    bump();
    const card = srs.cards['x:' + ex.id];
    if (card && card.due <= today() && card.last !== today()) srsGrade('x:' + ex.id, true);
    node.classList.add('solved');
    refreshRail();
    if (first) $$(`[data-ex="${ex.id}"]`).forEach(c => c.classList.add('on', 'lit'));
  }

  // Short names for the band, so all tracks fit; the full name is the accessible name.
  const BAND = { spring: 'Spring', java: 'Java', design: 'Design', ds: 'Structures', algo: 'Algorithms' };
  $('#tracks').innerHTML = TRACK_IDS.map(id => `<a href="#${id}" id="sw-${id}" style="--c: var(--${id})"${BAND[id] ? ` aria-label="${esc(TRACKS[id].title)}" title="${esc(TRACKS[id].title)}"` : ''}><i class="sw" aria-hidden="true"></i>${esc(BAND[id] || TRACKS[id].title)}</a>`).join('');
  $('#brand-mark').innerHTML = TRACK_IDS.concat(Array(12).fill('')).slice(0, 12).map(id => `<i style="background: ${id ? `var(--${id})` : 'var(--band-line)'}"></i>`).join('');
  function setTrack(t, highlight) {
    currentTrack = t;
    store.set('track', t);
    for (const id of TRACK_IDS) {
      document.body.classList.toggle('t-' + id, t === id);
      $('#sw-' + id).setAttribute('aria-current', String(highlight && t === id));
    }
  }
  function showRail(on) {
    $('#shell').classList.toggle('no-rail', !on);
    document.body.classList.toggle('home-route', !on);
  }

  // Where "SQL" (or any track) should take you: the last place you were, else the first unfinished module.
  const lastByTrack = store.get('lastByTrack', {});
  function remember(hash, tid) {
    lastByTrack[tid] = hash;
    store.set('lastByTrack', lastByTrack);
    store.set('last', hash);
  }
  function resumeHash(tid) {
    const h = lastByTrack[tid];
    if (h && MODS[h.split('/')[0]]) return h;
    const t = TRACKS[tid];
    return (t.modules.find(m => modStats(m).solved < modStats(m).total) || t.modules[0]).id;
  }

  let activeTok = 'home';
  function refreshRail() {
    const t = TRACKS[currentTrack];
    const st = trackStats(t);
    const pct = st.total ? Math.round(st.solved / st.total * 100) : 0;
    const activeMod = activeTok.split('/')[0];
    $('#rail').innerHTML = `
      <div class="rail-head">
        <p class="rail-title">${esc(t.title)}</p>
        ${bar(st.solved, st.total)}
        <div class="rail-stat"><span><b>${st.solved}</b> of ${st.total} solved</span><span>${pct}%</span></div>
      </div>
      <nav class="rail-group" aria-label="${esc(t.title)} modules">
        <div class="rail-label">Modules</div>
        <ol class="mods">${t.modules.map((m, i) => { const s = modStats(m); return `<li><a href="#${m.id}"${activeMod === m.id ? ' aria-current="page"' : ''}><span class="num">${pad(i + 1)}</span><span class="mt">${esc(m.title)}</span>${strip(m.exercises, `${s.solved} of ${s.total} solved`)}</a></li>`; }).join('')}</ol>
      </nav>
      <nav class="rail-group" aria-label="${esc(t.title)} practice and reference">
        <div class="rail-label">Practice and reference</div>
        <ul class="tools">${TRACK_META[currentTrack].pages.filter(([k]) => k !== 'interview' || ((PJ.interview || {})[currentTrack] || []).length).map(([k, label]) => `<li><a href="#${currentTrack}-${k}"${activeTok === `${currentTrack}-${k}` ? ' aria-current="page"' : ''}>${label}</a></li>`).join('')}</ul>
      </nav>
      <nav class="rail-group" aria-label="Study tools">
        <div class="rail-label">Study tools</div>
        <ul class="tools">${(() => { const n = dueCards().length; return `<li><a href="#review">Review${n ? ` <span class="due-n">${n} due</span>` : ''}</a></li>`; })()}<li><a href="#notes">Notes and bookmarks</a></li><li><a href="#glossary">Glossary</a></li><li><a href="#map">Skill map</a></li><li><a href="#project">Taskboard project</a></li></ul>
      </nav>`;
  }
  function setRailOpen(open) {
    document.body.classList.toggle('rail-open', open);
    $('#menu-btn').setAttribute('aria-expanded', String(open));
    if (open) { const a = $('#rail a[aria-current]') || $('#rail a'); if (a) a.focus({ preventScroll: true }); }
  }
  const closeRail = () => setRailOpen(false);
  $('#menu-btn').addEventListener('click', () => setRailOpen(!document.body.classList.contains('rail-open')));
  $('#scrim').addEventListener('click', closeRail);
  $('#rail').addEventListener('click', e => { if (e.target.closest('a')) closeRail(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('rail-open')) { closeRail(); $('#menu-btn').focus(); } });

  // ----------------------------------------------------------------- pages
  const main = $('#main');
  function page(html, wide) { main.innerHTML = `<div class="page${wide ? ' wide' : ''}">${html}</div>`; return main.firstElementChild; }

  function renderHome() {
    const last = store.get('last', null);
    const lastMod = last && MODS[last.split('/')[0]];
    let resume;
    if (lastMod) {
      const [, stepKey, n] = last.split('/');
      const s = modStats(lastMod);
      const where = stepKey === 'exercises' ? (n && lastMod.exercises[n - 1] ? `Exercise ${n}: ${lastMod.exercises[n - 1].title}` : 'Exercises') : stepKey === 'quiz' ? 'Quick check' : 'Lesson';
      resume = `<section class="resume t-${lastMod.track}" aria-labelledby="resume-h">
        <div>
          <h2 id="resume-h">Continue ${esc(lastMod.title)}</h2>
          <p>${esc(lastMod.trackObj.title)}, module ${lastMod.index + 1} · ${esc(where)} · ${s.solved} of ${s.total} solved</p>
          ${strip(lastMod.exercises)}
        </div>
        <a class="btn primary" href="#${last}">Continue ${ico('right')}</a>
      </section>`;
    } else {
      const m = PJ.tracks[0].modules[0];
      resume = `<section class="resume t-${m.track}" aria-labelledby="resume-h">
        <div>
          <h2 id="resume-h">Start with ${esc(m.trackObj.title)}: ${esc(m.title)}</h2>
          <p>Every track starts with a short lesson. Or pick any track below; progress saves in this browser, or to your account when you sign in.</p>
        </div>
        <a class="btn primary" href="#${m.id}">Start the first lesson ${ico('right')}</a>
      </section>`;
    }
    const panel = (t) => {
      const st = trackStats(t);
      return `<section class="tpanel t-${t.id}" aria-labelledby="tp-${t.id}">
        <div class="tpanel-top"><h2 id="tp-${t.id}"><a href="#${t.id}">${esc(t.title)}</a></h2><span class="count"><b>${st.solved}</b> / ${st.total} solved</span></div>
        <p>${TRACK_META[t.id].blurb}</p>
        <div class="map">${t.modules.map((m, i) => { const s = modStats(m); return `<a href="#${m.id}"><span class="mn">${pad(i + 1)}</span>${strip(m.exercises)}<span class="mt">${esc(m.title)}<span class="sr">, ${s.solved} of ${s.total} solved</span></span></a>`; }).join('')}</div>
        <div class="btns"><a class="btn primary" href="#${t.id}">${st.solved ? 'Continue' : 'Start'} ${ico('right')}</a><a class="btn quiet" href="#${t.id}-practice">All exercises</a><a class="btn quiet" href="#${t.id}-review">Review quiz</a></div>
      </section>`;
    };
    const total = PJ.tracks.reduce((a, t) => a + trackStats(t).total, 0);
    main.innerHTML = `<div class="home">
      <section class="intro">
        <h1>Learn it by doing it.</h1>
        <p class="lede">${PJ.tracks.length} tracks, ${total} graded exercises. Read a short lesson, check yourself, then solve problems from warm-up to boss level while building one project, Taskboard, across every track. Queries run on a real SQLite database, Python on a real interpreter, shell and Docker commands in simulators, and code, workflows and designs are checked against requirements, all in your browser.</p>
      </section>
      ${resume}
      <div class="today" aria-label="Today">${reviewBox()}${weekBox()}<section class="today-cell tools-cell" aria-labelledby="tl-h"><p class="kicker">Study tools</p><h2 id="tl-h" class="sr">Study tools</h2><ul class="tool-links"><li><button type="button" class="linkish" id="home-search">${ico('search')}Search everything <kbd>/</kbd></button></li><li><a href="#map">Skill map: how the tracks connect</a></li><li><a href="#glossary">Glossary: ${(PJ.glossary || []).length} terms</a></li><li><a href="#notes">Your notes and bookmarks</a></li></ul></section></div>
      ${projectPanel(true)}
      <div class="grid">${PJ.tracks.map(panel).join('')}</div>
      <section class="section" aria-labelledby="how-h">
        <div class="section-head"><h2 class="h2" id="how-h">How exercises work</h2><span class="aside">Each square on a map is one exercise. It fills when you solve it.</span></div>
        <p class="howto"><b>Run</b> executes your answer and shows the real output, starting each time from a fresh database, filesystem or Docker engine. <b>Check</b> compares it with the reference solution, or a list of requirements, and says specifically what's off. If you're <b>stuck</b>, hints reveal one at a time, with expected output and the full solution behind them. Progress, quiz answers and drafts are <b>saved</b> in this browser, or to your account when you're signed in, so you can stop anywhere. Taskboard project steps are saved to your account.</p>
        <div class="legend">${[1, 2, 3, 4].map(l => lvlTag(l)).join('')}<span><i class="px boss" style="display:inline-block;vertical-align:middle"></i> Boss problems are exam- and interview-grade and take a double square.</span></div>
      </section>
    </div>`;
    wireGate(main);
    wireToday(main);
    $('#home-search', main).addEventListener('click', () => openSearch());
  }

  // --------------------------------------------------------------- project
  // The story order: data first, then operations, the Python API and its delivery,
  // the Java edition, and finally scaling the whole system.
  const STORY = ['sql', 'bash', 'fastapi', 'docker', 'cicd', 'aws', 'java', 'spring', 'design', 'ds', 'algo'].filter(id => TRACKS[id]);
  const projectSteps = () => STORY.flatMap(id => TRACKS[id].modules.flatMap(m => m.exercises.filter(e => e.project)));
  const stepHref = ex => `#${ex.mod.id}/exercises/${ex.num}`;
  // The learner's repo: for each path, the newest saved work in story order.
  function projectRepo() {
    const files = {};
    for (const ex of projectSteps()) {
      if (ex.kind === 'answer') continue;
      const w = project.work[ex.id];
      if (w === undefined || !w.trim()) continue;
      files[ex.path] = { content: w, ex, done: !!project.done[ex.id] };
    }
    return files;
  }
  // A tiny stored (uncompressed) zip writer, so the repo can be downloaded and run locally.
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zipBlob(entries) {
    const enc = new TextEncoder(), parts = [], central = [];
    let off = 0;
    const u16 = n => [n & 255, (n >>> 8) & 255], u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
    for (const [name, text] of entries) {
      const nb = enc.encode(name), data = enc.encode(text), crc = crc32(data);
      const head = [...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0)];
      parts.push(new Uint8Array(head), nb, data);
      central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nb);
      off += head.length + nb.length + data.length;
    }
    const csize = central.reduce((a, c) => a + c.length, 0);
    const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(entries.length), ...u16(entries.length), ...u32(csize), ...u32(off), ...u16(0)]);
    return new Blob([...parts, ...central, end], { type: 'application/zip' });
  }
  function projectPanel(compact) {
    const steps = projectSteps();
    const done = steps.filter(e => project.done[e.id]).length;
    const next = steps.find(e => !project.done[e.id]);
    return `<section class="proj-panel" aria-labelledby="proj-h">
        <div>
          <p class="kicker">One project, every track</p>
          <h2 id="proj-h">Taskboard</h2>
          <p>Build every layer of one task-tracking product: its database and reports, ops scripts, the Python API, its container, pipeline and AWS deployment, a Java edition, and the design that scales it. ${SIGNED_IN ? `<b>${done}</b> of ${steps.length} steps done.` : 'Sign in to start: your Taskboard repo is saved to your account.'}</p>
          ${SIGNED_IN ? `<div class="bar-wide">${bar(done, steps.length)}</div>` : ''}
        </div>
        <div class="btns">${SIGNED_IN
          ? (next ? `<a class="btn primary t-${next.track}" href="${stepHref(next)}">${done ? 'Next step' : 'Start the project'} ${ico('right')}</a>` : '') + `<a class="btn${compact ? ' quiet' : ''}" href="#project">Open the project</a>`
          : `<button type="button" class="btn primary g-in">Sign in</button><button type="button" class="btn g-up">Create an account</button>${compact ? '<a class="btn quiet" href="#project">About the project</a>' : ''}`}</div>
      </section>`;
  }
  function renderProject() {
    const steps = projectSteps();
    const repo = projectRepo();
    const paths = Object.keys(repo).sort();
    const next = steps.find(e => !project.done[e.id]);
    const trackBlock = tid => {
      const t = TRACKS[tid];
      const ts = t.modules.flatMap(m => m.exercises.filter(e => e.project));
      const d = ts.filter(e => project.done[e.id]).length;
      const open = SIGNED_IN && next && next.track === tid;
      return `<details class="jt t-${tid}"${open ? ' open' : ''}>
        <summary><span class="jt-name">${esc(t.title)}</span><span class="jt-role">${esc(PROJECT_ROLE[tid] || '')}</span>${strip(ts)}<span class="jt-count"><b>${d}</b> / ${ts.length}</span></summary>
        <ol class="jt-mods">${t.modules.filter(m => m.exercises.some(e => e.project)).map(m => `<li><span class="num">${pad(m.index + 1)}</span><div><a class="jt-mod" href="#${m.id}">${esc(m.title)}</a><ul>${m.exercises.filter(e => e.project).map(e => `<li class="${project.done[e.id] ? 'done' : ''}"><i class="px${project.done[e.id] ? ' on' : ''}" aria-hidden="true"></i><a href="${stepHref(e)}">${esc(e.title.replace(/^Project\s*\w*:\s*/i, ''))}</a>${e.kind !== 'answer' ? `<code>${esc(e.path)}</code>` : ''}${project.done[e.id] ? '<span class="sr">, done</span>' : ''}</li>`).join('')}</ul></div></li>`).join('')}</ol>
      </details>`;
    };
    const tree = () => {
      if (!paths.length) return '<div class="empty">No files yet. Each Taskboard step you work on saves its file here.</div>';
      let html = '', lastDir = null;
      for (const pth of paths) {
        const dir = pth.includes('/') ? pth.slice(0, pth.lastIndexOf('/')) : '';
        if (dir !== lastDir) { html += `<div class="repo-dir">${esc(dir ? dir + '/' : './')}</div>`; lastDir = dir; }
        html += `<button type="button" class="repo-file${repo[pth].done ? ' done' : ''}" data-path="${esc(pth)}"><i class="px${repo[pth].done ? ' on' : ''}" aria-hidden="true"></i>${esc(pth.slice(dir ? dir.length + 1 : 0))}</button>`;
      }
      return html;
    };
    const p = page(`
      <div class="mod-head">
        <h1 class="page-title">Taskboard</h1>
        <p class="lede">A task tracker for small teams: people create tasks, move them from <code>todo</code> to <code>doing</code> to <code>done</code>, assign and comment on them. Every track builds one part of it, so each new topic lands on a system you already know.</p>
        <div class="meta"><span><b>${steps.filter(e => project.done[e.id]).length}</b> of ${steps.length} steps done</span><span>${paths.length} file${paths.length === 1 ? '' : 's'} in your repo</span><span>${STORY.length} tracks</span></div>
      </div>
      ${SIGNED_IN ? '' : gateHTML('Sign in to build Taskboard')}
      ${SIGNED_IN && next ? `<section class="resume t-${next.track}" aria-labelledby="pn-h"><div><h2 id="pn-h">Next: ${esc(next.title.replace(/^Project\s*\w*:\s*/i, ''))}</h2><p>${esc(TRACKS[next.track].title)}, module ${next.mod.index + 1}: ${esc(next.mod.title)}${next.kind !== 'answer' ? ` · writes <code>${esc(next.path)}</code>` : ''}</p></div><a class="btn primary" href="${stepHref(next)}">Go to the step ${ico('right')}</a></section>` : ''}
      ${SIGNED_IN ? `<section class="section" aria-labelledby="repo-h">
        <div class="section-head"><h2 class="h2" id="repo-h">Your repo</h2><span class="aside">${paths.length ? `<button type="button" class="btn small" id="repo-zip">Download as .zip</button>` : ''}</span></div>
        <div class="repo"><nav class="repo-tree" aria-label="Files">${tree()}</nav><div class="repo-view" id="repo-view"></div></div>
      </section>` : ''}
      <section class="section" aria-labelledby="jt-h">
        <div class="section-head"><h2 class="h2" id="jt-h">The build</h2><span class="aside">Tracks are independent; this is the suggested order. Each square is one step.</span></div>
        <div class="journey">${STORY.map(trackBlock).join('')}</div>
      </section>
    `, true);
    wireGate(p);
    if (!SIGNED_IN) return;
    const view = $('#repo-view', p);
    const showFile = pth => {
      const f = repo[pth];
      $$('.repo-file', p).forEach(b => b.setAttribute('aria-current', String(b.dataset.path === pth)));
      view.innerHTML = `<div class="editor-label"><span>${esc(pth)}${f.done ? '' : ' · draft, not passed yet'}</span><span><a class="btn small" href="${stepHref(f.ex)}">Open the step</a> <button type="button" class="btn small rv-copy">Copy</button></span></div><textarea></textarea><p class="repo-note">From ${esc(TRACKS[f.ex.track].title)} · ${esc(f.ex.mod.title)} · ${esc(f.ex.title)}</p>`;
      const ta = $('textarea', view); ta.value = f.content;
      if (window.CodeMirror) window.CodeMirror.fromTextArea(ta, { mode: CM_MODES[langOf(f.ex)] || null, theme: 'prac', lineNumbers: true, readOnly: true, viewportMargin: Infinity, screenReaderLabel: pth });
      else { ta.readOnly = true; ta.className = 'editor'; ta.rows = Math.min(30, f.content.split('\n').length + 1); }
      $('.rv-copy', view).addEventListener('click', () => copyText(f.content));
    };
    $$('.repo-file', p).forEach(b => b.addEventListener('click', () => showFile(b.dataset.path)));
    if (paths.length) showFile(paths[0]);
    else view.innerHTML = '';
    const zb = $('#repo-zip', p);
    if (zb) zb.addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(zipBlob(paths.map(pth => ['taskboard/' + pth, repo[pth].content.endsWith('\n') ? repo[pth].content : repo[pth].content + '\n'])));
      a.download = 'taskboard.zip'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
  }
  const PROJECT_ROLE = {
    sql: 'The database and team reports', bash: 'Operating the server: logs and scripts', fastapi: 'The Taskboard API in Python',
    docker: 'Packaging the API in containers', cicd: 'The build-and-deploy pipeline', aws: 'Running it on AWS',
    java: 'The domain model in plain Java', spring: 'The Java edition of the API', design: 'Scaling Taskboard to millions of users',
    ds: 'The in-memory structures behind its features', algo: 'Scheduling, search and planning algorithms'
  };

  function renderModule(m, stepKey, arg) {
    const exN = +arg, anchor = isNaN(exN) ? arg : '';
    const t = m.trackObj;
    const s = modStats(m);
    const prev = t.modules[m.index - 1], next = t.modules[m.index + 1];
    const hasQuiz = m.quiz.length > 0;
    if (stepKey === 'quiz' && !hasQuiz) stepKey = 'exercises';
    if (stepKey !== 'quiz' && stepKey !== 'exercises') stepKey = 'lesson';
    const steps = [['lesson', 'Lesson', '', `#${m.id}`]];
    if (hasQuiz) steps.push(['quiz', 'Quick check', `${m.quiz.length} questions`, `#${m.id}/quiz`]);
    steps.push(['exercises', 'Exercises', `${s.solved}/${s.total}`, `#${m.id}/exercises`]);
    const nextLink = (label, href, text) => `<div class="next-step"><p>${text}</p><a class="btn primary" href="${href}">${label} ${ico('right')}</a></div>`;
    const p = page(`
      <div class="mod-head">
        <h1 class="page-title">${esc(m.title)}</h1>
        <p class="lede">${esc(m.summary)}</p>
        <div class="meta"><span>${esc(t.title)}, module <b>${m.index + 1}</b> of ${t.modules.length}</span><span>About ${m.minutes} min</span><span><b>${s.solved}</b> of ${s.total} exercises solved</span></div>
        ${prereqLine(m)}
        ${modTools(m)}
      </div>
      <div class="mod-strip" role="group" aria-label="Exercises: ${s.solved} of ${s.total} solved">${m.exercises.map((e, i) => `<a href="#${m.id}/exercises/${i + 1}" aria-label="Exercise ${i + 1}: ${esc(e.title)}${progress.solved[e.id] ? ', solved' : ''}"><i class="px${e.level === 4 ? ' boss' : ''}${progress.solved[e.id] ? ' on' : ''}" data-ex="${e.id}"></i></a>`).join('')}</div>
      <nav class="steps" aria-label="Module steps">${steps.map(([k, label, c, href], i) => `<a href="${href}"${k === stepKey ? ' aria-current="page"' : ''}><span class="n">${i + 1}</span>${label}${c ? `<span class="c">${c}</span>` : ''}</a>`).join('')}</nav>
      <div id="step"></div>
    `);
    p.classList.add('mod');
    wireModTools(p, m);
    const box = $('#step', p);
    if (stepKey === 'lesson') {
      const practice = ['ds', 'algo'].includes(t.id) ? 'Examples with a Run button run real Python here. Edit them and run them again: changing an example is the fastest way to see how it works.'
        : ['sql', 'bash', 'docker', 'spring'].includes(t.id)
        ? 'Examples with a Run button run here against fresh practice data. Other code blocks are examples to read or try in your own environment.'
        : 'Code and commands in the lesson are examples to read or try in your own environment; they do not run on this site.';
      const later = (usedBy[m.id] || []).filter(x => x.track !== m.track || x.index > m.index + 1);
      box.innerHTML = `<aside class="callout lesson-guide"><div class="callout-title">How to practice</div><p>${practice} In Exercises, the <strong>Project</strong> steps apply the lesson to Taskboard, the project that runs through every track. Sign in to work on them: they are saved to your Taskboard repo in your account.${m.lesson.includes('class="gl"') ? ' Terms with a dotted underline have a definition: hover or tap them.' : ''}</p></aside><article class="prose lesson">${m.lesson}</article>` +
        (m.reading || later.length ? `<section class="reading" aria-labelledby="rd-h">${m.reading ? `<h2 class="h2" id="rd-h">Further reading</h2><p class="rd-lede">Primary sources: the official documentation and the specs this lesson is based on.</p><div class="prose">${m.reading}</div>` : ''}${later.length ? `<p class="prereq"><span>Used later in</span> ${later.map(x => modLink(x, m.track)).join(' · ')}</p>` : ''}</section>` : '') +
        (hasQuiz ? nextLink('Quick check', `#${m.id}/quiz`, `Done reading? ${m.quiz.length} quick questions to check the ideas stuck.`)
          : nextLink('Exercises', `#${m.id}/exercises`, `Done reading? Try the ${m.exercises.length} exercises.`));
      wireCodeBlocks($('.lesson', box), t.id);
      if (anchor) flash(document.getElementById(anchor));
    } else if (stepKey === 'quiz') {
      const quiz = el('<div class="quiz"></div>');
      m.quiz.forEach((q, i) => quiz.appendChild(renderQuiz(q, null, `${i + 1} of ${m.quiz.length}`)));
      box.appendChild(quiz);
      box.appendChild(el(nextLink('Exercises', `#${m.id}/exercises`, `Next: ${m.exercises.length} exercises, from ${LEVELS[Math.min(...m.exercises.map(e => e.level))].toLowerCase()} to ${LEVELS[Math.max(...m.exercises.map(e => e.level))].toLowerCase()}.`)));
    } else {
      const firstOpen = m.exercises.findIndex(e => !progress.solved[e.id]);
      let cur = exN >= 1 && exN <= m.exercises.length ? exN - 1 : Math.max(firstOpen, 0);
      box.innerHTML = `
        <div class="stepper" role="group" aria-label="Exercises in this module">${m.exercises.map((e, i) => `<button type="button" data-i="${i}" data-ex="${e.id}" class="${e.level === 4 ? 'boss' : ''}${progress.solved[e.id] ? ' on' : ''}" aria-label="Exercise ${i + 1}: ${esc(e.title)}, ${LEVELS[e.level]}${e.project ? ', project' : ''}${progress.solved[e.id] ? ', solved' : ''}">${i + 1}${e.project ? '<span class="step-project" aria-hidden="true">P</span>' : ''}</button>`).join('')}</div>
        <div class="stepper-key" aria-hidden="true"><span><i class="px on"></i>Solved</span><span><i class="px"></i>Open</span><span><i class="px boss"></i>Boss</span><span>P = Project</span></div>
        <div class="ex-slot"></div>
        <div class="ex-nav"><button type="button" class="btn ex-prev">${ico('left')}Previous exercise</button><button type="button" class="btn ex-next">Next exercise ${ico('right')}</button></div>
        <nav class="pager" aria-label="Modules">${prev ? `<a href="#${prev.id}"><small>Previous module</small><b>${esc(prev.title)}</b></a>` : '<span></span>'}${next ? `<a class="next" href="#${next.id}"><small>Next module</small><b>${esc(next.title)}</b></a>` : `<a class="next" href="#${t.id}-practice"><small>Finished the track?</small><b>Mixed practice</b></a>`}</nav>`;
      const slot = $('.ex-slot', box);
      const nodes = m.exercises.map(ex => { const n = renderExercise(ex); n.hidden = true; slot.appendChild(n); return n; });
      const btns = $$('.stepper button', box);
      const prevB = $('.ex-prev', box), nextB = $('.ex-next', box);
      const show = (i, focus) => {
        cur = i;
        nodes.forEach((n, j) => { n.hidden = j !== i; });
        if (nodes[i]._editor) nodes[i]._editor.refresh();
        btns.forEach((b, j) => { if (j === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
        prevB.disabled = i === 0;
        nextB.disabled = i === nodes.length - 1;
        const h = `${m.id}/exercises/${i + 1}`;
        history.replaceState(null, '', '#' + h);
        remember(h, t.id);
        if (focus) { nodes[i].scrollIntoView({ block: 'nearest' }); if (nodes[i]._editor) nodes[i]._editor.focus(); else { const ed = $('input.answer-input', nodes[i]); if (ed) ed.focus({ preventScroll: true }); } }
      };
      btns.forEach((b, i) => b.addEventListener('click', () => show(i, true)));
      prevB.addEventListener('click', () => show(cur - 1, true));
      nextB.addEventListener('click', () => show(cur + 1, true));
      show(cur, false);
    }
    if (stepKey !== 'exercises') remember(stepKey === 'quiz' ? `${m.id}/quiz` : m.id, t.id);
  }

  function renderPractice(tid) {
    const t = TRACKS[tid];
    const p = page(`
      <h1 class="page-title">All ${t.title} exercises</h1>
      <p class="lede">Every exercise from every module in one place. Filter to what you need, or pull a random unsolved one for spaced review.</p>
      <div class="toolbar">
        <select id="pf-mod" aria-label="Module"><option value="">All modules</option>${t.modules.map(m => `<option value="${m.id}">${esc(m.title)}</option>`).join('')}</select>
        <select id="pf-lvl" aria-label="Level"><option value="">All levels</option>${[1, 2, 3, 4].map(l => `<option value="${l}">${LEVELS[l]}</option>`).join('')}</select>
        <select id="pf-st" aria-label="Status"><option value="">Solved and unsolved</option><option value="open">Unsolved only</option><option value="done">Solved only</option></select>
        <input type="search" id="pf-q" placeholder="Search titles…" aria-label="Search">
        <button type="button" class="btn primary" id="pf-rand">Random unsolved</button>
      </div>
      <div id="pf-focus"></div>
      <div class="res-meta" id="pf-count"></div>
      <div class="ex-index" id="pf-list"></div>
    `, true);
    const all = t.modules.flatMap(m => m.exercises);
    const focus = $('#pf-focus', p);
    const open = (ex) => {
      focus.innerHTML = '';
      const node = renderExercise(ex, { showModule: true });
      focus.appendChild(node);
      if (node._editor) node._editor.refresh();
      focus.appendChild(el(`<div class="btns" style="margin:12px 0 32px"><a class="btn small" href="#${ex.mod.id}">Open the ${esc(ex.mod.title)} lesson</a><button type="button" class="btn small quiet pf-close">Close</button></div>`));
      $('.pf-close', focus).addEventListener('click', () => { focus.innerHTML = ''; draw(); });
      focus.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    const draw = () => {
      const mod = $('#pf-mod', p).value, lvl = $('#pf-lvl', p).value, st = $('#pf-st', p).value, q = $('#pf-q', p).value.trim().toLowerCase();
      const list = all.filter(e => (!mod || e.mod.id === mod) && (!lvl || String(e.level) === lvl) && (!st || (st === 'done') === !!progress.solved[e.id]) && (!q || e.title.toLowerCase().includes(q)));
      $('#pf-count', p).textContent = `${list.length} exercise${list.length === 1 ? '' : 's'} · ${list.filter(e => progress.solved[e.id]).length} solved`;
      const box = $('#pf-list', p);
      box.innerHTML = list.length ? '' : '<div class="empty">Nothing matches these filters.</div>';
      for (const e of list) {
        const row = el(`<button type="button" class="ex-row"><i class="px${progress.solved[e.id] ? ' on' : ''}" aria-hidden="true"></i><span>${esc(e.title)}${progress.solved[e.id] ? '<span class="sr">, solved</span>' : ''}</span><span class="mod">${esc(e.mod.title)}</span>${lvlTag(e.level)}</button>`);
        row.addEventListener('click', () => open(e));
        box.appendChild(row);
      }
    };
    ['#pf-mod', '#pf-lvl', '#pf-st'].forEach(s => $(s, p).addEventListener('change', draw));
    $('#pf-q', p).addEventListener('input', draw);
    $('#pf-rand', p).addEventListener('click', () => {
      const mod = $('#pf-mod', p).value, lvl = $('#pf-lvl', p).value;
      const pool = all.filter(e => !progress.solved[e.id] && (!mod || e.mod.id === mod) && (!lvl || String(e.level) === lvl));
      if (!pool.length) { toast('Everything here is solved!'); return; }
      open(pool[Math.floor(Math.random() * pool.length)]);
    });
    draw();
  }

  function renderReview(tid) {
    const t = TRACKS[tid];
    const all = t.modules.flatMap(m => m.quiz.map(q => Object.assign({ mod: m }, q)));
    const p = page(`
      <h1 class="page-title">${t.title} concept review</h1>
      <p class="lede">All ${all.length} quick-check questions from the ${t.title} modules, shuffled. Good for a final pass before an exam.</p>
      <div class="toolbar">
        <select id="rv-mod" aria-label="Module"><option value="">All modules</option>${t.modules.filter(m => m.quiz.length).map(m => `<option value="${m.id}">${esc(m.title)} (${m.quiz.length})</option>`).join('')}</select>
        <button type="button" class="btn primary" id="rv-start">Start a new round</button>
      </div>
      <div id="rv-box"></div>
    `);
    const box = $('#rv-box', p);
    let deck = [], idx = 0, right = 0, missed = [];
    const start = (pool) => {
      deck = pool.slice().sort(() => Math.random() - 0.5);
      idx = 0; right = 0; missed = [];
      show();
    };
    const show = () => {
      if (idx >= deck.length) {
        box.innerHTML = `<div class="review-card"><div class="score">${right} / ${deck.length} correct</div><p>${right === deck.length ? 'Perfect round.' : `You missed ${missed.length}. Their modules are the best places to re-read.`}</p>${missed.length ? `<ul>${missed.map(q => `<li><a href="#${q.mod.id}">${esc(q.mod.title)}</a>: ${q.q}</li>`).join('')}</ul>` : ''}<div class="btns">${missed.length ? '<button type="button" class="btn primary rv-missed">Retry the missed ones</button>' : ''}<button type="button" class="btn rv-again">New round</button></div></div>`;
        const m = $('.rv-missed', box); if (m) m.addEventListener('click', () => start(missed));
        $('.rv-again', box).addEventListener('click', () => start(pool()));
        return;
      }
      const q = deck[idx];
      box.innerHTML = `<div class="res-meta"><span>Question ${idx + 1} of ${deck.length}</span><span>${right} correct so far</span><span>from <a href="#${q.mod.id}">${esc(q.mod.title)}</a></span></div>`;
      const card = renderQuiz(q, ok => {
        if (ok) right++; else missed.push(q);
        const nb = el(`<div class="btns"><button type="button" class="btn primary">${idx + 1 < deck.length ? 'Next question ' + ico('right') : 'See results'}</button></div>`);
        $('button', nb).addEventListener('click', () => { idx++; show(); });
        card.appendChild(nb);
        $('button', nb).focus();
      });
      box.appendChild(card);
    };
    const pool = () => { const mod = $('#rv-mod', p).value; return all.filter(q => !mod || q.mod.id === mod); };
    $('#rv-start', p).addEventListener('click', () => start(pool()));
    $('#rv-mod', p).addEventListener('change', () => start(pool()));
    start(pool());
  }

  async function renderPlayground() {
    const sample = '-- Try anything. Statements run against a persistent copy of the practice DB.\nSELECT d.name AS department, COUNT(e.emp_id) AS headcount, ROUND(AVG(e.salary)) AS avg_salary\nFROM departments d\nLEFT JOIN employees e ON e.dept_id = d.dept_id\nGROUP BY d.dept_id\nORDER BY headcount DESC;';
    const p = page(`
      <h1 class="page-title">SQL playground</h1>
      <p class="lede">A scratch database that keeps your changes until you reset it. Create tables, insert rows, break things.</p>
      <div class="pg">
        <div>
          <div class="editor-label"><span>query</span><span>several statements are fine; each result is shown</span></div>
          <textarea class="editor" id="pg-ed" spellcheck="false" aria-label="SQL editor" style="min-height:160px"></textarea>
          <div class="btns"><button type="button" class="btn primary" id="pg-run">${ico('play')}Run</button><button type="button" class="btn" id="pg-reset">Reset database</button><select id="pg-ex" aria-label="Example queries"><option value="">Load an example…</option></select><span class="kbd-hint"><kbd>⌘/Ctrl</kbd> <kbd>Enter</kbd> runs</span></div>
          <div id="pg-out" style="margin-top:16px"></div>
        </div>
        <aside><div class="editor-label"><span>tables</span><span>click a column (or double-click a table) to insert it</span></div><div class="schema-list" id="pg-schema">Loading…</div></aside>
      </div>
    `, true);
    const edTa = $('#pg-ed', p);
    edTa.value = store.get('playground', sample);
    let ed = null;
    const outEl = $('#pg-out', p);
    let db = null;
    try { await sqlReady; } catch (e) { outEl.innerHTML = `<div class="err-box">${esc(sqlErr.message)}</div>`; return; }
    if (!document.body.contains(edTa)) return;
    ed = makeEditor(edTa, { lang: 'sql', onRun: () => run(), onChange: debounce(v => store.set('playground', v), 300), label: 'SQL editor', minLines: 7, escTo: () => $('#pg-run', p) });
    db = window.__pgdb || (window.__pgdb = freshDb());
    const run = () => {
      const r = runSql(ed.value, db);
      outEl.innerHTML = `<div class="res-meta"><span>${r.ms.toFixed(1)} ms</span></div>` + resultsHTML(r);
      if (!r.error) vizButton(outEl, 'sql', ed.value, () => window.__pgdb);
      drawSchema();
    };
    const drawSchema = () => {
      const tables = execAll(db, "SELECT name FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY name")[0].values.map(r => r[0]);
      $('#pg-schema', p).innerHTML = tables.map(tn => {
        const cols = execAll(db, `PRAGMA table_info("${tn.replace(/"/g, '""')}")`)[0].values;
        const n = execAll(db, `SELECT COUNT(*) FROM "${tn.replace(/"/g, '""')}"`)[0].values[0][0];
        return `<details><summary data-ins="${esc(tn)}">${esc(tn)}<span>${n} rows</span></summary><ul>${cols.map(c => `<li data-ins="${esc(c[1])}"><span>${c[5] ? '<span class="pk">' + esc(c[1]) + '</span>' : esc(c[1])}</span><em>${esc(c[2] || '')}</em></li>`).join('')}</ul></details>`;
      }).join('');
    };
    $('#pg-schema', p).addEventListener('click', e => {
      const t = e.target.closest('li[data-ins]');
      if (!t) return;
      ed.insert(t.dataset.ins);
    });
    $('#pg-schema', p).addEventListener('dblclick', e => {
      const t = e.target.closest('summary[data-ins]');
      if (!t) return;
      ed.insert(t.dataset.ins);
    });
    const examples = [
      ['Headcount by department', sample],
      ['Top 3 earners per department (window)', 'SELECT * FROM (\n  SELECT d.name AS dept, e.first_name, e.salary,\n         RANK() OVER (PARTITION BY e.dept_id ORDER BY e.salary DESC) AS rnk\n  FROM employees e JOIN departments d USING (dept_id)\n) WHERE rnk <= 3;'],
      ['Org chart (recursive CTE)', "WITH RECURSIVE chain(emp_id, name, depth) AS (\n  SELECT emp_id, first_name, 0 FROM employees WHERE manager_id IS NULL\n  UNION ALL\n  SELECT e.emp_id, e.first_name, c.depth + 1\n  FROM employees e JOIN chain c ON e.manager_id = c.emp_id\n)\nSELECT substr('            ', 1, depth * 2) || name AS org_chart FROM chain;"],
      ['Create your own table', "CREATE TABLE pets (id INTEGER PRIMARY KEY, name TEXT NOT NULL, species TEXT, age INTEGER);\nINSERT INTO pets (name, species, age) VALUES ('Biscuit', 'dog', 4), ('Mochi', 'cat', 2);\nSELECT * FROM pets;"],
      ['Revenue by month', "SELECT strftime('%Y-%m', o.order_date) AS month,\n       ROUND(SUM(oi.quantity * oi.unit_price), 2) AS revenue\nFROM orders o JOIN order_items oi USING (order_id)\nWHERE o.status <> 'cancelled'\nGROUP BY month ORDER BY month;"],
      ['Inspect the schema', "SELECT name, sql FROM sqlite_master WHERE type = 'table';"]
    ];
    const sel = $('#pg-ex', p);
    examples.forEach(([n], i) => sel.appendChild(el(`<option value="${i}">${esc(n)}</option>`)));
    sel.addEventListener('change', () => { if (sel.value === '') return; ed.value = examples[+sel.value][1]; store.set('playground', ed.value); sel.value = ''; run(); });
    $('#pg-run', p).addEventListener('click', run);
    $('#pg-reset', p).addEventListener('click', () => { db.close(); db = window.__pgdb = freshDb(); outEl.innerHTML = '<div class="ok-box">Database reset to the original practice data.</div>'; drawSchema(); });
    drawSchema();
    run();
  }

  const TABLE_INFO = {
    departments: ['Company', 'One row per department. Research has no employees; useful for outer-join practice.'],
    employees: ['Company', 'Staff with salaries and a self-referencing manager_id. The CEO has no manager; two people have no department; some emails and cities are NULL.'],
    instructors: ['University', 'Faculty who teach courses.'],
    courses: ['University', 'Course catalog. CSC 492 has no instructor yet and no enrollments.'],
    students: ['University', 'Students with major, class year and GPA. Some GPAs, majors and emails are NULL.'],
    enrollments: ['University', 'Which student took which course in which term. Fall 2026 is in progress, so grade and score are NULL. Two students have no enrollments.'],
    customers: ['Store', 'Store customers. Two customers have never ordered.'],
    products: ['Store', 'Product catalog with price and stock. Two products have never been ordered; two are out of stock.'],
    orders: ['Store', 'One row per order with a status: pending, shipped, delivered or cancelled.'],
    order_items: ['Store', 'Line items: which products, how many, at what unit price (sometimes discounted from list price).'],
    members: ['Taskboard', 'The Taskboard team. Guests (outside contractors) have no team. Kenji is new and has no tasks yet.'],
    boards: ['Taskboard', 'Boards group tasks. Office move is archived; Q1 planning was just created and has no tasks.'],
    tasks: ['Taskboard', 'One row per task: status todo, doing or done; priority 1 (high) to 3 (low). Some tasks have no assignee, due date or estimate. blocked_by points at the task this one waits on. "Today" in this data is 2026-11-20.'],
    comments: ['Taskboard', 'Comments on tasks, with author and timestamp.'],
    labels: ['Taskboard', 'Label names such as bug, feature and docs.'],
    task_labels: ['Taskboard', 'Junction table: which labels are on which task.']
  };
  async function renderSchema() {
    const p = page(`
      <h1 class="page-title">The practice database</h1>
      <p class="lede">Sixteen tables in four little worlds, including Taskboard, the project. Keys are marked; arrows show foreign keys. The quirks noted under each table are deliberate: they're what the trickier exercises test.</p>
      <div class="schema-cards" id="sc">Loading…</div>`);
    try { await sqlReady; } catch (e) { $('#sc', p).innerHTML = `<div class="err-box">${esc(sqlErr.message)}</div>`; return; }
    const db = freshDb();
    const names = Object.keys(TABLE_INFO);
    $('#sc', p).innerHTML = names.map(tn => {
      const cols = execAll(db, `PRAGMA table_info(${tn})`)[0].values;
      const fks = execAll(db, `PRAGMA foreign_key_list(${tn})`)[0].values;
      const fkMap = {}; fks.forEach(f => { fkMap[f[3]] = `${f[2]}.${f[4]}`; });
      const n = execAll(db, `SELECT COUNT(*) FROM ${tn}`)[0].values[0][0];
      const sample = execAll(db, `SELECT * FROM ${tn} LIMIT 3`)[0];
      return `<div class="schema-card"><h3>${tn} <small>${TABLE_INFO[tn][0]} · ${n} rows</small></h3><p class="desc">${TABLE_INFO[tn][1]}</p>
        <div class="table-wrap"><table class="md-table"><thead><tr><th>column</th><th>type</th><th>key</th></tr></thead><tbody>${cols.map(c => `<tr><td><code>${c[1]}</code></td><td>${c[2]}${c[3] ? ' NOT NULL' : ''}</td><td>${c[5] ? 'PK' : ''}${fkMap[c[1]] ? `<span class="fk">references ${fkMap[c[1]]}</span>` : ''}</td></tr>`).join('')}</tbody></table></div>
        <div class="res-meta">first 3 rows</div>${tableHTML(sample)}</div>`;
    }).join('');
    db.close();
  }

  // ------------------------------------------------------------- terminal
  class Terminal {
    constructor(root, fixture, greeting) {
      this.fixture = fixture || 'base';
      this.root = root;
      this.history = store.get('termhist', []);
      this.hi = this.history.length;
      this.buf = '';
      this.sh = new MB.Shell({ fs: fixtureFs(this.fixture).clone() });
      root.innerHTML = '<div class="term-out"></div><div class="term-input-row"><span class="ps"></span><input type="text" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Terminal input"></div>';
      this.out = $('.term-out', root);
      this.input = $('input', root);
      this.ps = $('.term-input-row .ps', root);
      this.updatePrompt();
      this.print(`<span class="dim">${greeting || 'minibash — a bash simulator. Your home folder has practice files. Try: <b>ls</b>, <b>tree</b>, <b>cat notes.txt</b>, <b>help</b>'}</span>`);
      root.addEventListener('click', () => { if (!window.getSelection().toString()) this.input.focus(); });
      this.input.addEventListener('keydown', e => this.key(e));
    }
    promptHTML(cont) {
      if (cont) return '<span class="ps">&gt; </span>';
      const p = this.sh.prompt();
      return `<span class="ps">${esc(p.user)}@${esc(p.host)}:<span class="dir">${esc(p.dir)}</span>$ </span>`;
    }
    updatePrompt() { this.ps.outerHTML = this.promptHTML(!!this.buf); this.ps = $('.term-input-row .ps', this.root); }
    print(html) { const d = document.createElement('div'); d.className = 'line'; d.innerHTML = html; this.out.appendChild(d); this.root.scrollTop = this.root.scrollHeight; }
    reset() { this.sh = new MB.Shell({ fs: fixtureFs(this.fixture).clone() }); this.out.innerHTML = ''; this.buf = ''; this.updatePrompt(); this.print('<span class="dim">Filesystem and shell reset.</span>'); }
    exec(line) {
      this.print(this.promptHTML(!!this.buf) + esc(line));
      this.buf = this.buf ? this.buf + '\n' + line : line;
      if (MB.needsMore(this.buf)) { this.updatePrompt(); return; }
      const src = this.buf;
      this.buf = '';
      if (src.trim()) {
        this.history.push(src);
        if (this.history.length > 200) this.history.shift();
        store.set('termhist', this.history);
        this.sh.history.push(src);
      }
      this.hi = this.history.length;
      const r = this.sh.run(src, { tty: true });
      if (r.output.some(c => c.s.includes('\x1b[clear]'))) this.out.innerHTML = '';
      const html = chunksHTML(r.output);
      if (html) this.print(html);
      this.updatePrompt();
    }
    key(e) {
      const inp = this.input;
      if (e.key === 'Enter') { e.preventDefault(); const v = inp.value; inp.value = ''; this.exec(v); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); if (this.hi > 0) { this.hi--; inp.value = this.history[this.hi]; } return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); if (this.hi < this.history.length) { this.hi++; inp.value = this.history[this.hi] || ''; } return; }
      if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); this.out.innerHTML = ''; return; }
      if (e.key === 'c' && e.ctrlKey && !window.getSelection().toString()) { e.preventDefault(); this.print(this.promptHTML(!!this.buf) + esc(inp.value) + '^C'); inp.value = ''; this.buf = ''; this.updatePrompt(); return; }
      if (e.key === 'Tab') {
        e.preventDefault();
        const before = inp.value.slice(0, inp.selectionStart), after = inp.value.slice(inp.selectionStart);
        const c = this.sh.complete(before);
        if (!c.names.length) return;
        let common = c.names[0];
        for (const n of c.names) { let i = 0; while (i < common.length && common[i] === n[i]) i++; common = common.slice(0, i); }
        if (c.names.length === 1) {
          const add = c.dirPart + common + (common.endsWith('/') ? '' : ' ');
          inp.value = before.slice(0, before.length - c.word.length) + add + after;
        } else if (common.length > c.base.length) {
          inp.value = before.slice(0, before.length - c.word.length) + c.dirPart + common + after;
        } else {
          this.print(this.promptHTML(!!this.buf) + esc(inp.value));
          this.print(esc(c.names.join('  ')));
        }
      }
    }
  }
  const TERMINALS = {
    bash: { title: 'Practice terminal', lede: 'A free-play shell over your practice home folder. Changes last until you reset or leave this page. History persists, with ↑ ↓, and Tab completes names.', cmds: ['ls -la', 'tree', 'cat data/employees.csv', 'grep ERROR logs/app.log', "awk -F, 'NR>1 {print $2, $4}' data/employees.csv", 'help'] },
    docker: { title: 'Docker terminal', lede: 'A shell with a simulated Docker engine. Pull images, build from the Dockerfiles you write, run containers, publish ports and curl them, create networks and volumes, run Compose. State lasts until you reset or leave the page.', greeting: 'Docker simulator ready. Try: <b>docker run hello-world</b>, <b>docker run -d -p 8080:80 nginx</b> then <b>curl localhost:8080</b>, or <b>cd fastapi-app</b> and write a Dockerfile.', cmds: ['docker run hello-world', 'docker run -d --name web -p 8080:80 nginx', 'curl -s localhost:8080', 'docker ps', 'docker images', 'tree -L 2'] },
    spring: { title: 'Maven terminal', lede: 'The spring-app project with a simulated Maven and JVM: compile, test and package it, run the jar, and curl its endpoints. Edit files with heredocs (cat > file <<\'EOF\').', greeting: 'Try: <b>cd spring-app</b>, <b>./mvnw package</b>, <b>java -jar target/demo-0.0.1-SNAPSHOT.jar</b>, then <b>curl localhost:8080/hello</b>.', cmds: ['cd spring-app', 'tree src', './mvnw -q package', 'java -jar target/demo-0.0.1-SNAPSHOT.jar', 'curl -s "localhost:8080/hello?name=Ada"', 'curl -s localhost:8080/actuator/health'] }
  };
  function renderTerminal(tid) {
    const T = TERMINALS[tid] || TERMINALS.bash;
    const p = page(`
      <h1 class="page-title">${T.title}</h1>
      <p class="lede">${T.lede}</p>
      <div class="term-bar">
        <button type="button" class="btn" id="t-reset">Reset</button>
        ${T.cmds.map(c => `<button type="button" class="btn small quiet t-cmd" data-c="${esc(c)}"><code>${esc(c)}</code></button>`).join('')}
      </div>
      <div class="term" id="term"></div>
    `, true);
    const term = new Terminal($('#term', p), trackFixture(tid), T.greeting);
    $('#t-reset', p).addEventListener('click', () => term.reset());
    $$('.t-cmd', p).forEach(b => b.addEventListener('click', () => { term.exec(b.dataset.c); term.input.focus(); }));
    term.input.focus();
  }

  function renderFiles(tid) {
    const fx = trackFixture(tid);
    const spec = (PJ.fixtures && PJ.fixtures[fx]) || PJ.fs;
    const sh = new MB.Shell({ fs: fixtureFs(fx).clone() });
    const tree = sh.run('tree -a', { tty: false }).stdout;
    const files = Object.keys(spec).filter(k => !spec[k].dir);
    const p = page(`
      <h1 class="page-title">Practice files</h1>
      <p class="lede">Every ${esc(TRACKS[tid].title)} exercise starts in <code>/home/student</code> with this exact set of files. Pick one to see its contents.</p>
      <div class="pg">
        <div><div class="toolbar"><select id="fv-sel" aria-label="File">${files.map(f => `<option value="${esc(f)}">${esc(f.replace('/home/student/', '~/'))}</option>`).join('')}</select><span class="res-meta" id="fv-meta"></span></div><pre class="termout" id="fv-out" style="max-height:70vh"></pre></div>
        <aside><div class="editor-label"><span>tree -a</span></div><pre class="file-tree">${esc(tree)}</pre></aside>
      </div>`, true);
    const sel = $('#fv-sel', p);
    const show = () => {
      const f = spec[sel.value];
      const c = f.content;
      $('#fv-out', p).textContent = c || '(empty file)';
      $('#fv-meta', p).textContent = `${c.split('\n').length - (c.endsWith('\n') ? 1 : 0)} lines · ${c.length} bytes${f.mode & 0o100 ? ' · executable' : ''}`;
    };
    sel.value = files.includes('/home/student/data/employees.csv') ? '/home/student/data/employees.csv' : files.find(f => /main\.py$/.test(f)) || files[0];
    sel.addEventListener('change', show);
    show();
  }

  function renderCheatsheet(tid) {
    const html = PJ.extra['cheatsheet-' + tid] || '<p>Coming soon.</p>';
    const p = page(`<h1 class="page-title">${esc(TRACKS[tid].title)} cheat sheet</h1><p class="lede">A quick reference for this track.</p><article class="prose">${html}</article>`);
    wireCodeBlocks(p, tid);
  }

  // ============================================================ study tools
  const today = () => new Date().toLocaleDateString('en-CA');
  const addDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toLocaleDateString('en-CA'); };
  const fmtDay = d => new Date(d + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const plural = (n, w, p) => `${n} ${n === 1 ? w : (p || w + 's')}`;

  // Every quiz question by id, and every interview question by id.
  const QZ = {};
  for (const t of PJ.tracks) for (const m of t.modules) for (const q of m.quiz) QZ[q.id] = { q, mod: m };
  const IV = {};
  for (const [tid, list] of Object.entries(PJ.interview || {})) for (const q of list) IV[q.id] = Object.assign({ track: tid }, q);
  const GL = {};
  for (const g of PJ.glossary || []) GL[g.id] = g;

  // ---------------------------------------------- activity: streak and weekly goal
  const activity = store.get('activity', { days: {}, goal: 3 });
  activity.days = activity.days || {}; activity.goal = activity.goal || 3;
  const saveActivity = debounce(() => store.set('activity', activity), 300);
  function bump() {
    const d = today();
    activity.days[d] = (activity.days[d] || 0) + 1;
    const keys = Object.keys(activity.days).sort();
    while (keys.length > 400) delete activity.days[keys.shift()];
    saveActivity();
  }
  function streak() {
    let d = today(), n = 0;
    if (!activity.days[d]) d = addDays(d, -1);
    while (activity.days[d]) { n++; d = addDays(d, -1); }
    return n;
  }
  function weekDays() {
    const t = today();
    const dow = (new Date(t + 'T12:00:00').getDay() + 6) % 7;
    const mon = addDays(t, -dow);
    return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
  }

  // ---------------------------------------------- spaced repetition (Leitner boxes)
  // A card comes back 1, 3, 7, 21, then 60 days after each correct review;
  // a miss sends it back to the first box.
  const INTERVALS = [1, 3, 7, 21, 60];
  const srs = store.get('srs', { cards: {} });
  srs.cards = srs.cards || {};
  const saveSrs = debounce(() => store.set('srs', srs), 300);
  const cardExists = id => { const [k, ...r] = id.split(':'); const x = r.join(':'); return k === 'q' ? !!QZ[x] : k === 'x' ? !!EXS[x] : k === 'i' ? !!IV[x] : false; };
  function srsAdd(id, kind) {
    if (srs.cards[id]) return;
    srs.cards[id] = { kind, box: 0, due: addDays(today(), INTERVALS[0]) };
    saveSrs();
  }
  function srsGrade(id, correct) {
    const c = srs.cards[id];
    if (!c) return;
    c.box = correct ? Math.min(c.box + 1, INTERVALS.length - 1) : 0;
    c.due = addDays(today(), correct ? INTERVALS[c.box] : 1);
    c.last = today();
    saveSrs();
    bump();
  }
  const dueCards = () => Object.entries(srs.cards).filter(([id, c]) => c.due <= today() && cardExists(id)).sort((a, b) => a[1].due.localeCompare(b[1].due) || a[1].box - b[1].box).map(([id]) => id);
  const nextDue = () => Object.entries(srs.cards).filter(([id, c]) => c.due > today() && cardExists(id)).map(([, c]) => c.due).sort()[0];
  // An exercise solved with a hint or the solution, or after several failed checks, comes back for review.
  function markShaky(ex, revealed) {
    const id = 'x:' + ex.id;
    if (!srs.cards[id]) srsAdd(id, 'ex');
    else if (revealed) { srs.cards[id].box = 0; srs.cards[id].due = addDays(today(), 1); saveSrs(); }
  }
  const failCount = {};
  function noteFail(ex) {
    failCount[ex.id] = (failCount[ex.id] || 0) + 1;
    if (failCount[ex.id] === 3 && !progress.solved[ex.id]) markShaky(ex);
  }

  function reviewBox() {
    const due = dueCards();
    const total = Object.keys(srs.cards).filter(cardExists).length;
    const nd = nextDue();
    const kinds = { quiz: 0, ex: 0, iv: 0 };
    due.forEach(id => { kinds[srs.cards[id].kind] = (kinds[srs.cards[id].kind] || 0) + 1; });
    const parts = [kinds.quiz && plural(kinds.quiz, 'question'), kinds.ex && plural(kinds.ex, 'exercise'), kinds.iv && plural(kinds.iv, 'interview question')].filter(Boolean);
    return `<section class="today-cell" aria-labelledby="due-h">
        <p class="kicker">Spaced review</p>
        <h2 id="due-h">${due.length ? `<span class="big">${due.length}</span> ${due.length === 1 ? 'card' : 'cards'} due today` : total ? 'Nothing due today' : 'No cards yet'}</h2>
        <p>${due.length ? `${parts.join(', ')}. A few minutes now locks in what you learned.` : total ? `${plural(total, 'card')} in rotation. The next ones come back ${nd === addDays(today(), 1) ? 'tomorrow' : 'on ' + fmtDay(nd)}.` : 'Answer quick checks and they come back here 1, 3, 7 and 21 days later. Exercises you needed help with come back too.'}</p>
        <div class="btns">${due.length ? `<a class="btn primary" href="#review">Review now ${ico('right')}</a>` : ''}<a class="btn quiet" href="#review">How it works</a></div>
      </section>`;
  }
  function weekBox() {
    const days = weekDays(), t = today();
    const active = days.filter(d => activity.days[d]).length;
    const s = streak();
    return `<section class="today-cell" aria-labelledby="wk-h">
        <p class="kicker">This week</p>
        <h2 id="wk-h"><span class="big">${active}</span> of ${activity.goal} ${activity.goal === 1 ? 'day' : 'days'}${active >= activity.goal ? ' · goal met' : ''}</h2>
        <div class="week" role="img" aria-label="Active on ${active} of 7 days this week">${days.map(d => `<span class="wd${activity.days[d] ? ' on' : ''}${d === t ? ' now' : ''}${d > t ? ' later' : ''}"><i></i><small>${'MTWTFSS'[(new Date(d + 'T12:00:00').getDay() + 6) % 7]}</small></span>`).join('')}</div>
        <p>${s ? `${s}-day streak. ` : ''}A day counts when you solve an exercise, answer a question or review a card.</p>
        <label class="goal">Weekly goal <select id="goal-sel">${[1, 2, 3, 4, 5, 6, 7].map(n => `<option value="${n}"${n === activity.goal ? ' selected' : ''}>${plural(n, 'day')}</option>`).join('')}</select></label>
      </section>`;
  }
  function wireToday(root) {
    const g = $('#goal-sel', root);
    if (g) g.addEventListener('change', () => { activity.goal = +g.value; saveActivity(); const c = g.closest('.today-cell'); c.outerHTML = weekBox(); wireToday(root); $('#goal-sel', root).focus(); });
  }

  function renderReviewDue() {
    const due = dueCards();
    const total = Object.keys(srs.cards).filter(cardExists).length;
    const boxes = INTERVALS.map((_, b) => Object.entries(srs.cards).filter(([id, c]) => c.box === b && cardExists(id)).length);
    const p = page(`
      <h1 class="page-title">Review</h1>
      <p class="lede">Spaced repetition: each card comes back just before you'd forget it. Get it right and it moves up a box and returns later (1, 3, 7, 21, then 60 days). Miss it and it starts again tomorrow.</p>
      <div class="boxes" aria-label="Cards by box">${boxes.map((n, b) => `<div><span class="bn">${n}</span><small>box ${b + 1} · every ${INTERVALS[b]} ${INTERVALS[b] === 1 ? 'day' : 'days'}</small></div>`).join('')}</div>
      <div id="rv-due"></div>`);
    const box = $('#rv-due', p);
    if (!due.length) {
      const nd = nextDue();
      box.innerHTML = `<div class="empty">${total ? `Nothing is due today. ${nd ? `Next review: ${fmtDay(nd)}.` : ''}` : 'No cards yet. Answer a module\'s quick check, and its questions start coming back here.'}</div>`;
      return;
    }
    const deck = due.slice(0, 30);
    let i = 0, right = 0;
    const next = () => { i++; show(); };
    const show = () => {
      box.innerHTML = '';
      if (i >= deck.length) {
        const nd = nextDue();
        box.innerHTML = `<div class="review-card"><div class="score">${right} / ${deck.length}</div><p>Done for today.${due.length > deck.length ? ` ${due.length - deck.length} more are due; start another round when you're ready.` : ''} ${nd ? `Next cards come back ${nd === addDays(today(), 1) ? 'tomorrow' : 'on ' + fmtDay(nd)}.` : ''}</p><div class="btns"><a class="btn primary" href="#home">Back to home</a>${due.length > deck.length ? '<button type="button" class="btn rv-more">Another round</button>' : ''}</div></div>`;
        const more = $('.rv-more', box); if (more) more.addEventListener('click', () => renderReviewDue());
        return;
      }
      const id = deck[i], c = srs.cards[id], [k, ...rest] = id.split(':'), key = rest.join(':');
      box.appendChild(el(`<div class="res-meta"><span>Card ${i + 1} of ${deck.length}</span><span>box ${c.box + 1}</span><span>${right} right so far</span></div>`));
      if (k === 'q') {
        const { q, mod } = QZ[key];
        const card = renderQuiz(q, ok => {
          if (ok) right++;
          srsGrade(id, ok);
          const nb = el(`<div class="btns rv-next"><button type="button" class="btn primary">${i + 1 < deck.length ? 'Next card ' + ico('right') : 'Finish'}</button><a class="btn quiet" href="#${mod.id}">Re-read ${esc(mod.title)}</a></div>`);
          $('button', nb).addEventListener('click', next);
          card.appendChild(nb);
          $('button', nb).focus();
        }, `${esc(mod.trackObj.title)} · ${esc(mod.title)}`);
        box.appendChild(card);
      } else if (k === 'x') {
        const ex = EXS[key];
        box.appendChild(el(`<p class="rv-note">You needed help with this one before. Solve it again to move it up a box.</p>`));
        const node = renderExercise(ex, { review: true });
        box.appendChild(node);
        if (node._editor) node._editor.refresh();
        const nb = el(`<div class="btns rv-next"><button type="button" class="btn primary rv-go">${i + 1 < deck.length ? 'Next card' : 'Finish'} ${ico('right')}</button><button type="button" class="btn quiet rv-skip">Still shaky: show it tomorrow</button><a class="btn quiet" href="#${ex.mod.id}">Re-read the lesson</a></div>`);
        $('.rv-go', nb).addEventListener('click', () => { if (srs.cards[id].last === today()) right++; next(); });
        $('.rv-skip', nb).addEventListener('click', () => { srsGrade(id, false); next(); });
        box.appendChild(nb);
      } else {
        const q = IV[key];
        const card = el(`<div class="q iv-card"><div class="q-n">${esc(TRACKS[q.track].title)} interview · ${esc(q.kind)}</div><p class="q-text">${q.q}</p><div class="btns"><button type="button" class="btn primary iv-show">Show the model answer</button></div><div class="iv-answer" hidden>${q.answer}</div></div>`);
        $('.iv-show', card).addEventListener('click', e => {
          e.currentTarget.parentElement.remove();
          $('.iv-answer', card).hidden = false;
          const nb = el('<div class="btns rv-next"><span class="rv-ask">Did your answer cover this?</span><button type="button" class="btn primary rv-yes">Yes, got it</button><button type="button" class="btn rv-no">Not yet</button></div>');
          $('.rv-yes', nb).addEventListener('click', () => { right++; srsGrade(id, true); next(); });
          $('.rv-no', nb).addEventListener('click', () => { srsGrade(id, false); next(); });
          card.appendChild(nb);
          $('.rv-yes', nb).focus();
        });
        box.appendChild(card);
      }
      window.scrollTo(0, 0);
    };
    show();
  }

  // ---------------------------------------------- notes and bookmarks
  const notes = store.get('notes', {});
  const bookmarks = store.get('bookmarks', {});
  const saveNotes = debounce(() => store.set('notes', notes), 500);
  const saveBookmarks = () => store.set('bookmarks', bookmarks);
  const savedWhere = () => SIGNED_IN ? 'saved to your account' : 'saved in this browser';
  function modTools(m) {
    const n = notes[m.id] && notes[m.id].text.trim();
    return `<div class="mod-tools"><button type="button" class="btn quiet small mt-bm" aria-pressed="${!!bookmarks[m.id]}">${ico(bookmarks[m.id] ? 'markon' : 'mark')}${bookmarks[m.id] ? 'Bookmarked' : 'Bookmark'}</button><button type="button" class="btn quiet small mt-notes" aria-expanded="false" aria-controls="notes-panel">${ico('note')}Notes${n ? ' <span class="dot" aria-label="(has notes)"></span>' : ''}</button></div>
      <div class="notes-panel" id="notes-panel" hidden><label for="notes-ta">Your notes on ${esc(m.title)}</label><textarea id="notes-ta" rows="5" placeholder="What clicked, what to revisit, your own examples…"></textarea><div class="res-meta"><span id="notes-st">${savedWhere()}</span><a href="#notes">All notes and bookmarks</a></div></div>`;
  }
  function wireModTools(root, m) {
    const bm = $('.mt-bm', root), nb = $('.mt-notes', root), panel = $('#notes-panel', root), ta = $('#notes-ta', root), st = $('#notes-st', root);
    bm.addEventListener('click', () => {
      if (bookmarks[m.id]) delete bookmarks[m.id]; else bookmarks[m.id] = Date.now();
      saveBookmarks();
      bm.setAttribute('aria-pressed', String(!!bookmarks[m.id]));
      bm.innerHTML = `${ico(bookmarks[m.id] ? 'markon' : 'mark')}${bookmarks[m.id] ? 'Bookmarked' : 'Bookmark'}`;
      toast(bookmarks[m.id] ? 'Bookmarked' : 'Bookmark removed');
    });
    ta.value = (notes[m.id] && notes[m.id].text) || '';
    nb.addEventListener('click', () => {
      panel.hidden = !panel.hidden;
      nb.setAttribute('aria-expanded', String(!panel.hidden));
      if (!panel.hidden) ta.focus();
    });
    if (ta.value.trim()) { panel.hidden = false; nb.setAttribute('aria-expanded', 'true'); }
    ta.addEventListener('input', () => {
      if (ta.value.trim()) notes[m.id] = { text: ta.value, at: Date.now() }; else delete notes[m.id];
      st.textContent = 'Saving…';
      saveNotes();
      clearTimeout(ta._t); ta._t = setTimeout(() => { st.textContent = savedWhere(); }, 700);
    });
  }
  function renderNotes() {
    const bms = Object.keys(bookmarks).filter(id => MODS[id]).sort((a, b) => bookmarks[b] - bookmarks[a]);
    const ns = Object.keys(notes).filter(id => MODS[id] && notes[id].text.trim()).sort((a, b) => notes[b].at - notes[a].at);
    const p = page(`
      <h1 class="page-title">Notes and bookmarks</h1>
      <p class="lede">Lessons you bookmarked and everything you wrote in a lesson's Notes panel, ${savedWhere()}.</p>
      <section class="section" aria-labelledby="bm-h">
        <div class="section-head"><h2 class="h2" id="bm-h">Bookmarks</h2><span class="aside">${plural(bms.length, 'lesson')}</span></div>
        ${bms.length ? `<ul class="link-list">${bms.map(id => { const m = MODS[id]; return `<li class="t-${m.track}"><i class="sw" aria-hidden="true"></i><a href="#${id}">${esc(m.title)}</a><span class="ll-meta">${esc(m.trackObj.title)}, module ${m.index + 1}</span><button type="button" class="btn quiet small bm-rm" data-id="${id}" aria-label="Remove bookmark: ${esc(m.title)}">Remove</button></li>`; }).join('')}</ul>` : '<div class="empty">No bookmarks yet. Use <b>Bookmark</b> at the top of any lesson.</div>'}
      </section>
      <section class="section" aria-labelledby="nt-h">
        <div class="section-head"><h2 class="h2" id="nt-h">Notes</h2><span class="aside">${ns.length ? '<button type="button" class="btn small" id="nt-export">Download as Markdown</button>' : ''}</span></div>
        ${ns.length ? `<div class="note-list">${ns.map(id => { const m = MODS[id]; return `<article class="note-card t-${m.track}"><header><a href="#${id}">${esc(m.title)}</a><span class="ll-meta">${esc(m.trackObj.title)} · ${new Date(notes[id].at).toLocaleDateString()}</span></header><p>${esc(notes[id].text)}</p></article>`; }).join('')}</div>` : '<div class="empty">No notes yet. Open <b>Notes</b> at the top of any lesson and start typing; it saves as you go.</div>'}
      </section>`);
    $$('.bm-rm', p).forEach(b => b.addEventListener('click', () => { delete bookmarks[b.dataset.id]; saveBookmarks(); renderNotes(); }));
    const ex = $('#nt-export', p);
    if (ex) ex.addEventListener('click', () => {
      const md = ns.map(id => `## ${MODS[id].trackObj.title}: ${MODS[id].title}\n\n${notes[id].text.trim()}\n`).join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([`# prac. notes\n\n${md}`], { type: 'text/markdown' }));
      a.download = 'prac-notes.md'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
  }

  // ---------------------------------------------- glossary
  const glPop = el('<div class="gl-pop" id="gl-pop" role="tooltip" hidden></div>');
  document.body.appendChild(glPop);
  let glFor = null, glHide = null, glShownAt = 0;
  function glShow(btn) {
    const g = GL[btn.dataset.g];
    if (!g) return;
    if (glFor !== btn || glPop.hidden) glShownAt = performance.now();
    clearTimeout(glHide);
    glFor = btn;
    const see = g.see && MODS[g.see];
    glPop.innerHTML = `<b>${esc(g.term)}</b><p>${g.def}</p><div class="gl-links">${see ? `<a href="#${see.id}">Taught in ${esc(see.trackObj.title)}: ${esc(see.title)}</a>` : ''}<a href="#glossary/${g.id}">Glossary</a></div>`;
    glPop.hidden = false;
    btn.setAttribute('aria-describedby', 'gl-pop');
    const r = btn.getBoundingClientRect(), pw = Math.min(340, window.innerWidth - 32);
    glPop.style.width = pw + 'px';
    const left = Math.max(16, Math.min(r.left + window.scrollX, window.scrollX + window.innerWidth - pw - 16));
    const below = r.bottom + 8 + glPop.offsetHeight < window.innerHeight;
    glPop.style.left = left + 'px';
    glPop.style.top = (below ? r.bottom + window.scrollY + 6 : r.top + window.scrollY - glPop.offsetHeight - 6) + 'px';
  }
  function glClose(now) {
    clearTimeout(glHide);
    const go = () => { glPop.hidden = true; if (glFor) glFor.removeAttribute('aria-describedby'); glFor = null; };
    if (now) go(); else glHide = setTimeout(go, 180);
  }
  // Touch screens send emulated mouse events after a tap (sometimes over a different element once the
  // layout shifts); hover logic ignores them so a tapped definition stays open until the next tap.
  let glTouchAt = -1e9;
  document.addEventListener('touchstart', () => { glTouchAt = performance.now(); }, { passive: true, capture: true });
  document.addEventListener('mouseover', e => { if (performance.now() - glTouchAt < 1000) return; const b = e.target.closest && e.target.closest('.gl'); if (b) glShow(b); else if (glFor && !e.target.closest('#gl-pop')) glClose(); });
  document.addEventListener('focusin', e => { const b = e.target.closest && e.target.closest('.gl'); if (b) glShow(b); else if (glFor && !e.target.closest('#gl-pop')) glClose(true); });
  // A tap fires an emulated mouseover (which opens the popup) just before the click; only a later click closes it.
  document.addEventListener('click', e => { const b = e.target.closest('.gl'); if (b) { if (glFor === b && !glPop.hidden && performance.now() - glShownAt > 400) glClose(true); else glShow(b); } else if (!e.target.closest('#gl-pop')) glClose(true); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !glPop.hidden) { const b = glFor; glClose(true); if (b) b.focus(); } });
  window.addEventListener('hashchange', () => glClose(true));

  function renderGlossary(focusId) {
    const list = (PJ.glossary || []).slice().sort((a, b) => a.term.localeCompare(b.term, undefined, { sensitivity: 'base' }));
    const p = page(`
      <h1 class="page-title">Glossary</h1>
      <p class="lede">${list.length} terms used across the tracks. In lessons, a dotted underline marks a term's first use: hover or tap it for the definition.</p>
      <div class="toolbar"><input type="search" id="gl-q" placeholder="Filter terms…" aria-label="Filter terms"><span class="res-meta" id="gl-n"></span></div>
      <dl class="gloss" id="gl-list"></dl>`);
    const draw = () => {
      const q = $('#gl-q', p).value.trim().toLowerCase();
      const hits = list.filter(g => !q || g.term.toLowerCase().includes(q) || g.aliases.some(a => a.toLowerCase().includes(q)) || g.def.toLowerCase().includes(q));
      $('#gl-n', p).textContent = `${plural(hits.length, 'term')}`;
      let letter = '';
      $('#gl-list', p).innerHTML = hits.map(g => {
        const L = /[a-z]/i.test(g.term[0]) ? g.term[0].toUpperCase() : '#';
        const head = L !== letter ? `<div class="gl-letter">${(letter = L)}</div>` : '';
        const see = g.see && MODS[g.see];
        return `${head}<div class="gl-row" id="g-${g.id}"><dt>${esc(g.term)}${g.aliases.length ? `<span class="gl-alias">${g.aliases.map(esc).join(', ')}</span>` : ''}</dt><dd>${g.def}${see ? ` <a class="gl-see" href="#${see.id}">${esc(see.trackObj.title)}: ${esc(see.title)}</a>` : ''}</dd></div>`;
      }).join('') || '<div class="empty">No terms match.</div>';
    };
    $('#gl-q', p).addEventListener('input', draw);
    draw();
    if (focusId) flash($('#g-' + focusId, p));
  }

  // ---------------------------------------------- interview questions
  function renderInterview(tid, focusId) {
    const list = (PJ.interview || {})[tid] || [];
    const kinds = [...new Set(list.map(q => q.kind))];
    const KIND = { concept: 'Concept', scenario: 'Scenario', design: 'Design', coding: 'Coding', debugging: 'Debugging' };
    const p = page(`
      <h1 class="page-title">${esc(TRACKS[tid].title)} interview questions</h1>
      <p class="lede">Open-ended questions of the kind asked in interviews. Answer out loud or on paper first, then compare with the model answer. Add the ones you struggle with to your spaced review.</p>
      <div class="toolbar">${kinds.length > 1 ? `<div class="seg" role="group" aria-label="Question type"><button type="button" class="btn small" aria-pressed="true" data-k="">All ${list.length}</button>${kinds.map(k => `<button type="button" class="btn small" aria-pressed="false" data-k="${k}">${KIND[k] || k} ${list.filter(q => q.kind === k).length}</button>`).join('')}</div>` : ''}</div>
      <ol class="iv-list" id="iv-list">${list.map((q, i) => `<li class="iv" id="iv-${q.id}" data-k="${q.kind}">
          <div class="iv-head"><span class="q-n">${pad(i + 1)} · ${KIND[q.kind] || q.kind}</span></div>
          <p class="q-text">${q.q}</p>
          <details class="iv-det"><summary>Show the model answer</summary><div class="iv-answer">${q.answer}</div></details>
          <div class="btns"><button type="button" class="btn quiet small iv-add" data-id="${q.id}" aria-pressed="${!!srs.cards['i:' + q.id]}">${srs.cards['i:' + q.id] ? 'In your review' : 'Add to review'}</button></div>
        </li>`).join('')}</ol>`);
    $$('.seg button', p).forEach(b => b.addEventListener('click', () => {
      $$('.seg button', p).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      $$('.iv', p).forEach(li => { li.hidden = !!b.dataset.k && li.dataset.k !== b.dataset.k; });
    }));
    $$('.iv-add', p).forEach(b => b.addEventListener('click', () => {
      const id = 'i:' + b.dataset.id;
      if (srs.cards[id]) { delete srs.cards[id]; saveSrs(); } else srsAdd(id, 'iv');
      b.setAttribute('aria-pressed', String(!!srs.cards[id]));
      b.textContent = srs.cards[id] ? 'In your review' : 'Add to review';
      toast(srs.cards[id] ? 'Added: it comes back tomorrow' : 'Removed from review');
    }));
    if (focusId) { const li = $('#iv-' + focusId, p); if (li) { $('details', li).open = true; flash(li); } }
  }

  // ---------------------------------------------- skill map and prerequisites
  // Which tracks build on which: the order matters, and Taskboard ties them together.
  const TRACK_REQ = { sql: [], bash: [], java: [], fastapi: [], docker: ['bash'], spring: ['java', 'sql'], ds: ['fastapi'], cicd: ['docker'], algo: ['ds'], aws: ['docker', 'cicd'], design: ['sql', 'fastapi', 'docker'] };
  const TRACK_WHY = {
    docker: 'Containers are driven from the shell, and images are built from Linux commands.',
    spring: 'Spring Boot is Java, and its JPA layer maps your objects to SQL tables.',
    ds: 'Written in Python: the FastAPI track\'s first module teaches all the Python it needs.',
    cicd: 'Pipelines build, test and push the Docker image.',
    algo: 'Algorithms are built out of data structures: you need to know what each one costs.',
    aws: 'You deploy the container image that the pipeline builds.',
    design: 'Scaling decisions are about databases, APIs and services you have built.'
  };
  const tierOf = (() => { const memo = {}; const f = id => memo[id] !== undefined ? memo[id] : (memo[id] = (TRACK_REQ[id] || []).filter(x => TRACKS[x]).reduce((a, x) => Math.max(a, f(x) + 1), 0)); return f; })();
  const usedBy = {};
  for (const t of PJ.tracks) for (const m of t.modules) for (const r of m.requires || []) (usedBy[r] = usedBy[r] || []).push(m);
  const modLink = (x, cur) => `<a href="#${x.id}">${esc(x.title)}</a>${x.track !== cur ? ` <span class="ll-meta">(${esc(x.trackObj.title)})</span>` : ''}`;
  function prereqLine(m) {
    const req = (m.requires || []).map(id => MODS[id]).filter(Boolean);
    const prev = m.trackObj.modules[m.index - 1];
    const list = req.length ? req : prev ? [prev] : [];
    if (!list.length) return m.index === 0 ? `<p class="prereq"><span>Starts from scratch.</span> <a href="#map">Skill map</a></p>` : '';
    return `<p class="prereq"><span>Builds on</span> ${list.map(x => modLink(x, m.track)).join(' · ')}</p>`;
  }
  function renderMap() {
    const ids = PJ.tracks.map(t => t.id);
    const tiers = [];
    ids.forEach(id => { (tiers[tierOf(id)] = tiers[tierOf(id)] || []).push(id); });
    const TIER = ['Start anywhere', 'Next', 'Then', 'Advanced'];
    const p = page(`
      <h1 class="page-title">Skill map</h1>
      <p class="lede">How the tracks build on each other. A line means the track on the right assumes the one on the left. Tracks in the first column need nothing but curiosity. Within a track, each module page shows what it builds on.</p>
      <div class="skillmap" id="skillmap">
        <svg class="sm-lines" id="sm-lines" aria-hidden="true"></svg>
        ${tiers.map((col, ti) => `<div class="sm-col"><p class="kicker">${TIER[ti] || 'Then'}</p>${col.map(id => { const t = TRACKS[id], st = trackStats(t); const req = (TRACK_REQ[id] || []).filter(x => TRACKS[x]); return `<a class="sm-node t-${id}" href="#${id}" id="sm-${id}" data-req="${req.join(' ')}"><span class="sm-name">${esc(t.title)}</span>${bar(st.solved, st.total)}<span class="sm-meta">${st.solved} / ${st.total} solved · ${plural(t.modules.length, 'module')}</span>${req.length ? `<span class="sm-req">Builds on ${req.map(x => esc(TRACKS[x].title)).join(' and ')}. ${esc(TRACK_WHY[id] || '')}</span>` : ''}</a>`; }).join('')}</div>`).join('')}
      </div>
      <section class="section" aria-labelledby="xl-h">
        <div class="section-head"><h2 class="h2" id="xl-h">Cross-track links</h2><span class="aside">Modules that rely on a lesson from another track</span></div>
        <ul class="link-list">${PJ.tracks.flatMap(t => t.modules.flatMap(m => (m.requires || []).map(id => MODS[id]).filter(x => x && x.track !== m.track).map(x => `<li class="t-${m.track}"><i class="sw" aria-hidden="true"></i><a href="#${m.id}">${esc(m.trackObj.title)}: ${esc(m.title)}</a><span class="ll-meta">builds on ${esc(x.trackObj.title)}: <a href="#${x.id}">${esc(x.title)}</a></span></li>`))).join('') || '<li>None yet.</li>'}</ul>
      </section>`, true);
    const draw = () => {
      const svg = $('#sm-lines', p), box = $('#skillmap', p);
      if (!svg || !document.body.contains(svg)) { window.removeEventListener('resize', draw); return; }
      const b = box.getBoundingClientRect();
      svg.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`);
      svg.setAttribute('width', b.width); svg.setAttribute('height', b.height);
      let d = '';
      for (const n of $$('.sm-node', p)) for (const r of n.dataset.req.split(' ').filter(Boolean)) {
        const a = $('#sm-' + r, p).getBoundingClientRect(), c = n.getBoundingClientRect();
        if (Math.abs(a.left - c.left) < 4) continue; // stacked on a phone: the text says it
        const x1 = Math.round(a.right - b.left), y1 = Math.round(a.top + a.height / 2 - b.top), x2 = Math.round(c.left - b.left), y2 = Math.round(c.top + c.height / 2 - b.top), mx = Math.round((x1 + x2) / 2);
        d += `<path data-to="${n.id}" data-from="sm-${r}" d="M${x1} ${y1}H${mx}V${y2}H${x2}"/>`;
      }
      svg.innerHTML = d;
    };
    $$('.sm-node', p).forEach(n => {
      const on = v => $$(`#sm-lines path[data-to="${n.id}"], #sm-lines path[data-from="${n.id}"]`, p).forEach(x => x.classList.toggle('hot', v));
      n.addEventListener('mouseenter', () => on(true)); n.addEventListener('mouseleave', () => on(false));
      n.addEventListener('focus', () => on(true)); n.addEventListener('blur', () => on(false));
    });
    requestAnimationFrame(draw);
    if (document.fonts) document.fonts.ready.then(draw);
    window.addEventListener('resize', draw);
  }

  // ---------------------------------------------- search
  let searchIndex = null;
  const strip_ = h => h.replace(/<textarea[\s\S]*?<\/textarea>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
  function buildIndex() {
    const out = [];
    const add = (o) => { o.lt = o.title.toLowerCase(); o.lb = (o.body || '').toLowerCase(); out.push(o); };
    for (const t of PJ.tracks) for (const m of t.modules) {
      add({ type: 'Lessons', title: m.title, where: `${t.title}, module ${m.index + 1}`, href: `#${m.id}`, body: m.summary, track: t.id, w: 3 });
      // one entry per section, so a hit lands on the right heading
      const secs = m.lesson.split(/(?=<h[23] id=")/);
      for (const s of secs) {
        const h = /^<h[23] id="([^"]+)">([\s\S]*?)<\/h[23]>/.exec(s);
        if (!h) continue;
        add({ type: 'Sections', title: strip_(h[2]), where: `${t.title} · ${m.title}`, href: `#${m.id}/lesson/${h[1]}`, body: strip_(s.slice(h[0].length)), track: t.id, w: 2 });
      }
      for (const ex of m.exercises) add({ type: 'Exercises', title: ex.title.replace(/^"|"$/g, ''), where: `${t.title} · ${m.title} · ${LEVELS[ex.level]}`, href: `#${m.id}/exercises/${ex.num}`, body: strip_(ex.prompt), track: t.id, w: 1 });
    }
    for (const t of PJ.tracks) {
      const cs = PJ.extra['cheatsheet-' + t.id];
      if (cs) for (const s of cs.split(/(?=<h[23] id=")/)) {
        const h = /^<h[23] id="([^"]+)">([\s\S]*?)<\/h[23]>/.exec(s);
        if (h) add({ type: 'Cheat sheets', title: strip_(h[2]), where: `${t.title} cheat sheet`, href: `#${t.id}-cheatsheet/${h[1]}`, body: strip_(s.slice(h[0].length)), track: t.id, w: 2 });
      }
      for (const q of (PJ.interview || {})[t.id] || []) add({ type: 'Interview', title: strip_(q.q), where: `${t.title} interview questions`, href: `#${t.id}-interview/${q.id}`, body: strip_(q.answer), track: t.id, w: 1 });
    }
    for (const g of PJ.glossary || []) add({ type: 'Glossary', title: g.term, where: 'Glossary', href: `#glossary/${g.id}`, body: g.aliases.join(', ') + ' ' + strip_(g.def), w: 3 });
    return out;
  }
  function searchFor(q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    searchIndex = searchIndex || buildIndex();
    const res = [];
    for (const o of searchIndex) {
      let score = 0, ok = true;
      for (const w of words) {
        const inT = o.lt.indexOf(w), inB = o.lb.indexOf(w);
        if (inT < 0 && inB < 0) { ok = false; break; }
        score += inT === 0 ? 12 : inT > 0 ? 8 : 1;
      }
      if (!ok) continue;
      if (o.lt === words.join(' ')) score += 20;
      res.push({ o, score: score * o.w + (o.track === currentTrack ? 1 : 0) });
    }
    res.sort((a, b) => b.score - a.score);
    return res.slice(0, 40).map(x => x.o);
  }
  function snippet(o, words) {
    const b = o.body || '';
    if (!b) return '';
    const lb = o.lb;
    let at = -1;
    for (const w of words) { const i = lb.indexOf(w); if (i >= 0 && (at < 0 || i < at)) at = i; }
    const start = Math.max(0, at < 0 ? 0 : at - 50);
    let s = (start ? '…' : '') + b.slice(start, start + 150) + (b.length > start + 150 ? '…' : '');
    s = esc(s);
    for (const w of words) if (w.length > 1) s = s.replace(new RegExp(`(${esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig'), '<mark>$1</mark>');
    return s;
  }
  const sDlg = $('#search-dialog'), sIn = $('#search-input'), sRes = $('#search-results');
  let sSel = 0, sHits = [];
  function drawSearch() {
    const q = sIn.value.trim();
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    sHits = searchFor(q);
    sSel = 0;
    if (!q) { sRes.innerHTML = '<p class="s-empty">Search lessons, sections, exercises, cheat sheets, interview questions and the glossary.</p>'; sIn.setAttribute('aria-activedescendant', ''); return; }
    if (!sHits.length) { sRes.innerHTML = `<p class="s-empty">Nothing matches “${esc(q)}”. Try fewer or shorter words.</p>`; return; }
    let html = '', last = '';
    sHits.forEach((o, i) => {
      if (o.type !== last) { html += `<li class="s-group" role="presentation">${o.type}</li>`; last = o.type; }
      html += `<li role="option" id="s-opt-${i}" aria-selected="${i === 0}" class="s-hit${o.track ? ' t-' + o.track : ''}" data-i="${i}"><a href="${o.href}" tabindex="-1"><span class="s-t">${snippetTitle(o.title, words)}</span><span class="s-w">${esc(o.where)}</span>${o.body ? `<span class="s-b">${snippet(o, words)}</span>` : ''}</a></li>`;
    });
    sRes.innerHTML = html;
    sIn.setAttribute('aria-activedescendant', 's-opt-0');
  }
  const snippetTitle = (t, words) => { let s = esc(t); for (const w of words) if (w.length > 1) s = s.replace(new RegExp(`(${esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig'), '<mark>$1</mark>'); return s; };
  function moveSel(d) {
    if (!sHits.length) return;
    sSel = (sSel + d + sHits.length) % sHits.length;
    $$('.s-hit', sRes).forEach(li => li.setAttribute('aria-selected', String(+li.dataset.i === sSel)));
    const cur = $(`#s-opt-${sSel}`);
    sIn.setAttribute('aria-activedescendant', cur.id);
    cur.scrollIntoView({ block: 'nearest' });
  }
  function openSearch() {
    if (sDlg.open) { sIn.select(); return; }
    sDlg.showModal();
    sIn.select();
    drawSearch();
  }
  $('#search-btn').addEventListener('click', openSearch);
  sIn.addEventListener('input', debounce(drawSearch, 80));
  sIn.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); moveSel(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); moveSel(-1); }
    else if (e.key === 'Enter' && sHits[sSel]) { e.preventDefault(); sDlg.close(); location.hash = sHits[sSel].href; }
  });
  sRes.addEventListener('click', e => { if (e.target.closest('a')) sDlg.close(); });
  sDlg.addEventListener('click', e => { if (e.target === sDlg) sDlg.close(); });
  $('#search-close').addEventListener('click', () => sDlg.close());
  document.addEventListener('keydown', e => {
    const typing = e.target.closest && e.target.closest('input, textarea, select, [contenteditable], .CodeMirror');
    if ((e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); openSearch(); }
  });

  // Scrolls to an element and briefly outlines it (search hits, glossary links, lesson anchors).
  function flash(node) {
    if (!node) return;
    let d = node.closest('details');
    while (d) { d.open = true; d = d.parentElement.closest('details'); }
    requestAnimationFrame(() => {
      node.scrollIntoView({ block: 'start' });
      node.classList.add('flash');
      setTimeout(() => node.classList.remove('flash'), 1600);
    });
  }

  // ============================================================ visualisers
  // ---------------------------------------------- SQL: the order a query runs in
  // Splits one SELECT into its clauses at the top level (outside brackets, strings and comments).
  function sqlClauses(sql) {
    const src = sql.replace(/--[^\n]*/g, m => ' '.repeat(m.length)).replace(/\/\*[\s\S]*?\*\//g, m => ' '.repeat(m.length)).trim().replace(/;\s*$/, '');
    if (/;/.test(src.replace(/'(?:[^']|'')*'/g, "''"))) return { error: 'Step-through works on one statement at a time.' };
    const KW = [['select', /^select\b/i], ['from', /^from\b/i], ['where', /^where\b/i], ['group', /^group\s+by\b/i], ['having', /^having\b/i], ['window', /^window\b/i], ['order', /^order\s+by\b/i], ['limit', /^limit\b/i], ['compound', /^(?:union|intersect|except)\b/i]];
    const marks = [];
    let depth = 0;
    for (let i = 0; i < src.length; i++) {
      const c = src[i];
      if (c === "'" || c === '"' || c === '`' || c === '[') { const end = c === '[' ? ']' : c; i++; while (i < src.length && src[i] !== end) i++; continue; }
      if (c === '(') { depth++; continue; }
      if (c === ')') { depth--; continue; }
      if (depth || (i && /\w/.test(src[i - 1]))) continue;
      const rest = src.slice(i, i + 12);
      for (const [k, re] of KW) {
        const m = re.exec(rest);
        if (m) { marks.push({ k, at: i, len: m[0].length }); i += m[0].length - 1; break; }
      }
    }
    if (marks.some(m => m.k === 'compound')) return { error: 'Step-through works on a single SELECT, not UNION, INTERSECT or EXCEPT.' };
    const sel = marks.find(m => m.k === 'select');
    if (!sel) return { error: 'Step-through needs a SELECT statement.' };
    const out = { prefix: src.slice(0, sel.at).trim() };
    const ms = marks.filter(m => m.at >= sel.at);
    ms.forEach((m, j) => { out[m.k] = src.slice(m.at + m.len, j + 1 < ms.length ? ms[j + 1].at : src.length).trim(); });
    if (!out.from) return { error: 'This query has no FROM clause, so there is only one step.' };
    return out;
  }
  function sqlSteps(sql) {
    const c = sqlClauses(sql);
    if (c.error) return c;
    const P = c.prefix ? c.prefix + ' ' : '';
    const F = ` FROM ${c.from}`, W = c.where ? ` WHERE ${c.where}` : '', G = c.group ? ` GROUP BY ${c.group}` : '', H = c.having ? ` HAVING ${c.having}` : '', WN = c.window ? ` WINDOW ${c.window}` : '';
    const steps = [];
    const joins = /\bjoin\b/i.test(c.from);
    steps.push({ k: 'FROM', label: joins ? 'FROM + JOIN' : 'FROM', what: joins ? 'Build one wide table: every row of the first table paired with its matching rows in the joined ones. Each row here has every column of every table.' : 'Start with every row of the table.', sql: `${P}SELECT *${F}` });
    if (c.where) steps.push({ k: 'WHERE', label: 'WHERE', what: 'Keep only the rows where the condition is true. Rows where it is false or unknown (NULL) are dropped. Aliases from SELECT don\'t exist yet.', sql: `${P}SELECT *${F}${W}` });
    if (c.group) steps.push({ k: 'GROUP BY', label: 'GROUP BY', what: 'Collapse the rows into one row per group. Shown here: each group\'s key and how many rows went into it.', sql: `${P}SELECT ${c.group}, COUNT(*) AS rows_in_group${F}${W}${G}` });
    if (c.having) steps.push({ k: 'HAVING', label: 'HAVING', what: 'Keep only the groups where the condition is true. This is where you filter on aggregates like COUNT or SUM.', sql: `${P}SELECT ${c.group || '1'}, COUNT(*) AS rows_in_group${F}${W}${G}${H}` });
    steps.push({ k: 'SELECT', label: /^\s*distinct\b/i.test(c.select) ? 'SELECT DISTINCT' : 'SELECT', what: `Compute the output columns${c.group ? ' (one row per group)' : ''}${/\bover\s*\(/i.test(c.select) ? ' and the window functions' : ''}${/^\s*distinct\b/i.test(c.select) ? ', then remove duplicate rows' : ''}. Column aliases are created here, so only ORDER BY can use them.`, sql: `${P}SELECT ${c.select}${F}${W}${G}${H}${WN}` });
    if (c.order) steps.push({ k: 'ORDER BY', label: 'ORDER BY', what: 'Sort the rows. Without ORDER BY the order is whatever the engine finds convenient.', sql: `${P}SELECT ${c.select}${F}${W}${G}${H}${WN} ORDER BY ${c.order}` });
    if (c.limit) steps.push({ k: 'LIMIT', label: 'LIMIT', what: 'Keep only the first rows (after skipping any OFFSET).', sql: `${P}SELECT ${c.select}${F}${W}${G}${H}${WN}${c.order ? ' ORDER BY ' + c.order : ''} LIMIT ${c.limit}` });
    return { steps };
  }
  async function sqlVizHTML(container, sql, dbFactory) {
    const r = sqlSteps(sql);
    if (r.error) { container.innerHTML = `<div class="viz"><p class="viz-note">${esc(r.error)}</p></div>`; return; }
    try { await sqlReady; } catch (e) { container.innerHTML = `<div class="err-box">${esc(sqlErr.message)}</div>`; return; }
    const results = r.steps.map(s => {
      const db = dbFactory();
      try { const res = lastTable(execAll(db, s.sql)); return { res }; }
      catch (e) { return { err: e.message }; }
      finally { if (db !== window.__pgdb) db.close(); }
    });
    let cur = 0;
    container.innerHTML = `<div class="viz" role="region" aria-label="Execution order">
      <div class="viz-head"><b>The order this query runs in</b><span>Each step works on the table the step before it produced.</span></div>
      <ol class="viz-steps">${r.steps.map((s, i) => `<li><button type="button" data-i="${i}" aria-pressed="${i === 0}"><span class="n">${i + 1}</span>${esc(s.label)}<span class="c">${results[i].res ? plural(results[i].res.values.length, 'row') : '–'}</span></button></li>`).join('')}</ol>
      <div class="viz-body" aria-live="polite"></div>
      <div class="btns"><button type="button" class="btn small viz-prev">${ico('left')}Previous step</button><button type="button" class="btn small viz-next">Next step ${ico('right')}</button></div></div>`;
    const body = $('.viz-body', container);
    const show = i => {
      cur = i;
      $$('.viz-steps button', container).forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
      const s = r.steps[i], x = results[i], prev = i ? results[i - 1].res : null;
      body.innerHTML = `<p class="viz-what">${esc(s.what)}</p>` + (x.err ? `<p class="viz-note">This step can't be shown on its own: ${esc(x.err)}${/no such column/i.test(x.err) ? ' (it probably uses an alias that SELECT defines later).' : ''}</p>` :
        `<div class="res-meta"><span>${plural(x.res.values.length, 'row')}${prev && prev.values.length !== x.res.values.length ? ` (was ${prev.values.length})` : ''}</span><span>${plural(x.res.columns.length, 'column')}</span></div>` + tableHTML(x.res, { max: 60 }) + (x.res.values.length > 60 ? `<p class="viz-note">Showing the first 60 rows.</p>` : '')) + `<details class="viz-sql"><summary>The query for this step</summary><pre><code>${esc(s.sql)}</code></pre></details>`;
      $('.viz-prev', container).disabled = i === 0;
      $('.viz-next', container).disabled = i === r.steps.length - 1;
    };
    $$('.viz-steps button', container).forEach(b => b.addEventListener('click', () => show(+b.dataset.i)));
    $('.viz-prev', container).addEventListener('click', () => show(cur - 1));
    $('.viz-next', container).addEventListener('click', () => show(cur + 1));
    show(0);
  }

  // ---------------------------------------------- Bash: a pipeline, one stage at a time
  function splitPipeline(code) {
    const src = code.trim();
    if (!src || /\n/.test(src.replace(/\\\n/g, ' '))) return null;
    const parts = [];
    let cur = '', depth = 0, q = null;
    for (let i = 0; i < src.length; i++) {
      const c = src[i];
      if (q) { cur += c; if (c === '\\' && q === '"') { cur += src[++i] || ''; continue; } if (c === q) q = null; continue; }
      if (c === '\\') { cur += c + (src[++i] || ''); continue; }
      if (c === "'" || c === '"' || c === '`') { q = c; cur += c; continue; }
      if (c === '(' || c === '{') depth++;
      if (c === ')' || c === '}') depth--;
      if (!depth && (c === ';' || (c === '&' && src[i + 1] === '&'))) return null;
      if (!depth && c === '|') {
        if (src[i + 1] === '|') return null;
        parts.push(cur.trim()); cur = '';
        if (src[i + 1] === '&') i++;
        continue;
      }
      cur += c;
    }
    parts.push(cur.trim());
    return parts.length > 1 && parts.every(Boolean) ? parts : null;
  }
  function pipeVizHTML(container, code, makeShell) {
    const parts = splitPipeline(code);
    if (!parts) { container.innerHTML = ''; return; }
    const stages = parts.map((_, i) => {
      const sh = makeShell();
      const r = sh.run(parts.slice(0, i + 1).join(' | '), { tty: false });
      return { out: r.stdout, err: r.stderr };
    });
    container.innerHTML = `<div class="viz" role="region" aria-label="Pipeline stages">
      <div class="viz-head"><b>The pipeline, one stage at a time</b><span>Each command reads the previous command's output as its input.</span></div>
      <ol class="pipe">${parts.map((p, i) => {
        const lines = stages[i].out.replace(/\n$/, '').split('\n');
        const n = stages[i].out ? lines.length : 0;
        return `<li><div class="pipe-cmd"><span class="n">${i + 1}</span><code>${esc(p)}</code><span class="c">${plural(n, 'line')}${i && stages[i - 1].out ? ` (in: ${stages[i - 1].out.replace(/\n$/, '').split('\n').length})` : ''}</span></div><pre class="termout">${esc(lines.slice(0, 12).join('\n'))}${n > 12 ? `\n<span class="dim">… ${n - 12} more lines</span>` : ''}${stages[i].err ? `<span class="err">${esc((n ? '\n' : '') + stages[i].err.replace(/\n$/, ''))}</span>` : ''}</pre></li>`;
      }).join('')}</ol></div>`;
  }
  // A "Step through" button above run output, for queries and pipelines.
  function vizButton(out, kind, code, factory) {
    const ok = kind === 'sql' ? !sqlClauses(code).error : !!splitPipeline(code);
    if (!ok) return;
    const wrap = el(`<div class="viz-bar"><button type="button" class="btn small" aria-expanded="false">${kind === 'sql' ? 'Step through the execution order' : 'Step through the pipeline'}</button><div class="viz-slot"></div></div>`);
    const b = $('button', wrap), slot = $('.viz-slot', wrap);
    b.addEventListener('click', () => {
      const open = b.getAttribute('aria-expanded') === 'true';
      b.setAttribute('aria-expanded', String(!open));
      if (open) { slot.innerHTML = ''; return; }
      if (kind === 'sql') sqlVizHTML(slot, code, factory); else pipeVizHTML(slot, code, factory);
    });
    out.prepend(wrap);
  }

  // ---------------------------------------------- Docker: which layers the cache reuses
  const LAYER_EXAMPLES = {
    good: 'FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install -r requirements.txt\nCOPY . .\nCMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]',
    bad: 'FROM python:3.12-slim\nWORKDIR /app\nCOPY . .\nRUN pip install -r requirements.txt\nCMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]'
  };
  function renderLayers() {
    const p = page(`
      <h1 class="page-title">Layer cache lab</h1>
      <p class="lede">Docker reuses a cached layer only if its instruction, and every instruction before it, is unchanged, and for <code>COPY</code>, if the copied files are unchanged. Edit the Dockerfile, choose what changes between two builds, and see which steps re-run. Builds use the simulated engine on the <code>fastapi-app</code> practice project.</p>
      <div class="pg">
        <div>
          <div class="editor-label"><span>~/fastapi-app/Dockerfile</span><span><button type="button" class="btn small quiet" data-ex="good">Load cache-friendly</button><button type="button" class="btn small quiet" data-ex="bad">Load cache-busting</button></span></div>
          <textarea class="editor" id="ly-ed" spellcheck="false"></textarea>
          <fieldset class="ly-change"><legend>Between the two builds, change:</legend>
            <label><input type="radio" name="ly-c" value="code" checked> the app code (<code>main.py</code>)</label>
            <label><input type="radio" name="ly-c" value="deps"> the dependencies (<code>requirements.txt</code>)</label>
            <label><input type="radio" name="ly-c" value="none"> nothing</label>
          </fieldset>
          <div class="btns"><button type="button" class="btn primary" id="ly-run">${ico('play')}Build twice</button></div>
        </div>
        <aside class="ly-key"><div class="editor-label"><span>reading the result</span></div><p><span class="ly-tag hit">cached</span> the layer was reused: instant.</p><p><span class="ly-tag miss">ran</span> the step re-ran, and so does every step after it.</p><p><span class="ly-tag meta">config</span> metadata only (CMD, ENV, EXPOSE…): no filesystem layer.</p><p>The trick: put what changes least at the top. Copy the dependency list and install it before copying the code that changes all the time.</p></aside>
      </div>
      <div id="ly-out" aria-live="polite"></div>`, true);
    const ta = $('#ly-ed', p);
    ta.value = store.get('layerlab', LAYER_EXAMPLES.bad);
    const ed = makeEditor(ta, { lang: 'dockerfile', onRun: () => go(), onChange: debounce(v => store.set('layerlab', v), 300), label: 'Dockerfile', minLines: 8, escTo: () => $('#ly-run', p) });
    $$('[data-ex]', p).forEach(b => b.addEventListener('click', () => { ed.value = LAYER_EXAMPLES[b.dataset.ex]; store.set('layerlab', ed.value); go(); }));
    const go = () => {
      const df = ed.value;
      const change = ($('input[name="ly-c"]:checked', p) || {}).value || 'code';
      const sh = new MB.Shell({ fs: fixtureFs('docker').clone(), cwd: '/home/student/fastapi-app' });
      sh.writeFile('Dockerfile', df.endsWith('\n') ? df : df + '\n', false);
      const b1 = sh.run('docker build -t lab .', { tty: false });
      if (change === 'code') sh.run('echo "# edited" >> main.py', { tty: false });
      if (change === 'deps') sh.run('echo "httpx==0.27.2" >> requirements.txt', { tty: false });
      const b2 = sh.run('docker build -t lab .', { tty: false });
      const out = $('#ly-out', p);
      if (b1.status !== 0 || b2.status !== 0) { out.innerHTML = `<div class="err-box">${esc((b1.stderr || b2.stderr).trim())}</div>`; return; }
      const parse = s => { const m = {}; for (const l of s.split('\n')) { const x = /=> (CACHED )?\[(\d+)\/(\d+)\]/.exec(l); if (x) m[+x[2]] = x[1] ? 'hit' : 'miss'; } return m; };
      const s1 = parse(b1.stdout), s2 = parse(b2.stdout);
      const ins = df.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
      const steps = [];
      let k = 0;
      for (const l of ins) {
        if (/^ARG\b/i.test(l) && !k) continue;
        k++;
        steps.push({ n: k, l, a: k === 1 ? 'base' : s1[k] || 'meta', b: k === 1 ? 'base' : s2[k] || 'meta' });
      }
      const reran = steps.filter(s => s.b === 'miss').length, layers = steps.filter(s => s.b === 'miss' || s.b === 'hit').length;
      const firstMiss = steps.find(s => s.b === 'miss');
      const tag = v => v === 'hit' ? '<span class="ly-tag hit">cached</span>' : v === 'miss' ? '<span class="ly-tag miss">ran</span>' : v === 'base' ? '<span class="ly-tag meta">base image</span>' : '<span class="ly-tag meta">config</span>';
      out.innerHTML = `<section class="section" aria-labelledby="ly-h"><div class="section-head"><h2 class="h2" id="ly-h">${reran ? `${reran} of ${layers} layers re-ran` : 'Everything came from the cache'}</h2><span class="aside">${change === 'none' ? 'Nothing changed, so nothing should re-run.' : firstMiss ? `The cache broke at step ${firstMiss.n}: <code>${esc(firstMiss.l.slice(0, 60))}</code>` : ''}</span></div>
        <div class="table-wrap"><table class="md-table ly-table"><thead><tr><th>#</th><th>instruction</th><th>first build</th><th>after the change</th></tr></thead><tbody>${steps.map(s => `<tr${s.b === 'miss' ? ' class="miss"' : ''}><td class="num">${s.n}</td><td><code>${esc(s.l)}</code></td><td>${tag(s.a === 'hit' ? 'miss' : s.a)}</td><td>${tag(s.b)}</td></tr>`).join('')}</tbody></table></div>
        ${change === 'code' && firstMiss && /\bRUN\b.*\b(pip|npm|mvn|apt-get|apk)\b/i.test(steps.filter(s => s.n >= firstMiss.n && s.b === 'miss').map(s => s.l).join('\n')) ? '<p class="viz-note">A code change made the dependency install re-run. Copy <code>requirements.txt</code> and install it before <code>COPY . .</code>, and only the last steps will re-run.</p>' : ''}
        <details class="viz-sql"><summary>Raw build output</summary><pre class="termout">${esc(b2.stdout.trim())}</pre></details></section>`;
    };
    $('#ly-run', p).addEventListener('click', go);
    $$('input[name="ly-c"]', p).forEach(r => r.addEventListener('change', go));
    go();
  }

  // ---------------------------------------------------------------- router
  function route() {
    const raw = decodeURIComponent(location.hash.replace(/^#/, '')) || 'home';
    let [tok, stepKey, n] = raw.split('/');
    if (TRACKS[tok]) { location.replace('#' + resumeHash(tok)); return; }
    if (tok.startsWith('ex-') && EXS[tok.slice(3)]) { const ex = EXS[tok.slice(3)]; tok = ex.mod.id; stepKey = 'exercises'; n = ex.num; }
    const m = MODS[tok];
    let pageKey = null, trackOf = currentTrack;
    if (m) trackOf = m.track;
    else {
      const dash = tok.indexOf('-');
      const tid = tok.slice(0, dash), key = tok.slice(dash + 1);
      if (TRACKS[tid] && TRACK_META[tid].pages.some(p => p[0] === key)) { trackOf = tid; pageKey = key; }
    }
    closeRail();
    $('#project-link').setAttribute('aria-current', tok === 'project' ? 'page' : 'false');
    const GLOBAL = { project: renderProject, review: renderReviewDue, notes: renderNotes, glossary: () => renderGlossary(stepKey), map: renderMap };
    if (GLOBAL[tok]) {
      activeTok = tok;
      setTrack(currentTrack, false);
      showRail(false);
      window.scrollTo(0, 0);
      GLOBAL[tok]();
      return;
    }
    if (!m && !pageKey) {
      activeTok = 'home';
      setTrack(currentTrack, false);
      showRail(false);
      renderHome();
      window.scrollTo(0, 0);
      return;
    }
    activeTok = tok;
    setTrack(trackOf, true);
    showRail(true);
    refreshRail();
    if (m) renderModule(m, stepKey, n);
    else if (pageKey === 'practice') renderPractice(trackOf);
    else if (pageKey === 'review') renderReview(trackOf);
    else if (pageKey === 'playground') renderPlayground();
    else if (pageKey === 'schema') renderSchema();
    else if (pageKey === 'terminal') renderTerminal(trackOf);
    else if (pageKey === 'fs') renderFiles(trackOf);
    else if (pageKey === 'cheatsheet') renderCheatsheet(trackOf);
    else if (pageKey === 'interview') renderInterview(trackOf, stepKey);
    else if (pageKey === 'layers') renderLayers();
    window.scrollTo(0, 0);
    if (pageKey === 'cheatsheet' && stepKey) flash(document.getElementById(stepKey));
  }
  window.addEventListener('hashchange', route);
  route();
})();
