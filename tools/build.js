// Builds site/content.js from src/: lesson modules, the SQL database and the
// practice filesystem. Every exercise solution is executed and validated.
// Usage: node tools/build.js
const fs = require('fs');
const path = require('path');
const MB = require('./mb.js');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');

// ------------------------------------------------------------ markdown
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const SQL_KW = new Set(('select from where and or not in is null like between group by having order asc desc limit offset as distinct join inner left right full outer cross on using union all intersect except with recursive case when then else end insert into values update set delete create table primary key foreign references unique check default index view drop alter add column if exists begin commit rollback transaction over partition rows range preceding following current row unbounded returning conflict do nothing replace natural filter glob escape cast integer text real numeric blob autoincrement constraint collate nocase temp temporary savepoint release vacuum explain query plan pragma trigger for each after before instead of rename to').split(' '));
const SQL_FN = new Set('count sum avg min max round abs upper lower length substr substring trim ltrim rtrim replace instr coalesce ifnull nullif date time datetime julianday strftime printf row_number rank dense_rank ntile lag lead first_value last_value group_concat total random typeof iif cume_dist percent_rank unixepoch concat'.split(' '));
function hlSQL(code) {
  let out = '';
  const re = /(--[^\n]*)|('(?:[^']|'')*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)|([\s\S])/g;
  let m;
  while ((m = re.exec(code))) {
    if (m[1]) out += `<span class="tk-c">${esc(m[1])}</span>`;
    else if (m[2]) out += `<span class="tk-s">${esc(m[2])}</span>`;
    else if (m[3]) out += `<span class="tk-n">${m[3]}</span>`;
    else if (m[4]) {
      const w = m[4].toLowerCase();
      if (SQL_KW.has(w)) out += `<span class="tk-k">${esc(m[4])}</span>`;
      else if (SQL_FN.has(w) && code[re.lastIndex] === '(') out += `<span class="tk-f">${esc(m[4])}</span>`;
      else out += esc(m[4]);
    } else out += esc(m[5]);
  }
  return out;
}
const SH_KW = new Set('if then elif else fi for in do done while until case esac function return break continue local export readonly declare select time'.split(' '));
const SH_CMD = new Set('echo printf cd ls pwd cat head tail wc sort uniq cut tr grep egrep sed awk find xargs mkdir rmdir touch rm cp mv chmod tee seq basename dirname date read test bash sh source exit shift set unset let tree diff paste comm rev tac nl column du file stat expr bc which env man less true false eval mapfile readarray getopts'.split(' '));
function hlBash(code) {
  let out = '';
  const re = /(#[^\n]*)|('(?:[^'])*')|("(?:\\.|[^"\\])*")|(\$\{[^}]*\}|\$\(\(|\$\(|\$[A-Za-z_][A-Za-z0-9_]*|\$[0-9#?@*$!])|(\s-{1,2}[A-Za-z][\w-]*)|([A-Za-z_][\w.-]*)|([\s\S])/g;
  let m, atCmd = true;
  while ((m = re.exec(code))) {
    const [tok] = m;
    if (m[1] && (out === '' || /[\s;|&(]$/.test(code.slice(0, m.index)) || m.index === 0)) { out += `<span class="tk-c">${esc(m[1])}</span>`; continue; }
    if (m[1]) { out += esc(m[1]); continue; }
    if (m[2] || m[3]) { out += `<span class="tk-s">${esc(tok).replace(/(\$\{[^}]*\}|\$[A-Za-z_]\w*|\$[0-9#?@])/g, '<span class="tk-v">$1</span>')}</span>`; atCmd = false; continue; }
    if (m[4]) { out += `<span class="tk-v">${esc(tok)}</span>`; atCmd = false; continue; }
    if (m[5]) { out += `<span class="tk-o">${esc(tok)}</span>`; continue; }
    if (m[6]) {
      if (SH_KW.has(tok)) { out += `<span class="tk-k">${tok}</span>`; atCmd = true; continue; }
      if (atCmd && SH_CMD.has(tok)) { out += `<span class="tk-f">${tok}</span>`; atCmd = false; continue; }
      out += esc(tok); atCmd = false; continue;
    }
    const ch = m[7];
    if ('|;&(\n{'.includes(ch)) atCmd = true;
    out += ('|><&'.includes(ch)) ? `<span class="tk-p">${esc(ch)}</span>` : esc(ch);
  }
  return out;
}
const LANGS = {
  python: { kw: 'def class return if elif else for while in not and or is import from as with try except finally raise pass yield async await lambda None True False global nonlocal del assert break continue', comment: /#[^\n]*/y, deco: /@[\w.]+/y },
  java: { kw: 'public private protected class interface record enum extends implements static final void return new if else for while do switch case default break continue try catch finally throw throws this super null true false import package var instanceof abstract synchronized', comment: /\/\/[^\n]*|\/\*[\s\S]*?\*\//y, deco: /@\w+/y, types: /\b(?:String|Integer|Long|Double|Boolean|List|Map|Set|Optional|ResponseEntity|HttpStatus|Object|void|int|long|double|boolean)\b/y },
  dockerfile: { kw: 'FROM AS RUN CMD LABEL EXPOSE ENV ADD COPY ENTRYPOINT VOLUME USER WORKDIR ARG ONBUILD STOPSIGNAL HEALTHCHECK SHELL', caseSensitive: true, comment: /#[^\n]*/y, lineStartKw: true },
  yaml: { comment: /#[^\n]*/y, key: /[\w.\-]+(?=\s*:(?:\s|$))/y },
  properties: { comment: /#[^\n]*/y, key: /[\w.\-]+(?=\s*[=:])/y },
  json: { kw: 'true false null' },
  xml: { comment: /<!--[\s\S]*?-->/y, tag: /<\/?[\w.:-]+|\/?>/y },
  http: { kw: 'GET POST PUT PATCH DELETE HTTP', caseSensitive: true }
};
LANGS.py = LANGS.python; LANGS.Dockerfile = LANGS.dockerfile; LANGS.yml = LANGS.yaml;
function hlGeneric(code, lang) {
  const L = LANGS[lang];
  const kws = new Set((L.kw || '').split(' ').filter(Boolean));
  let out = '', i = 0, lineStart = true;
  const at = (re) => { if (!re) return null; re.lastIndex = i; const m = re.exec(code); return m && m.index === i ? m[0] : null; };
  while (i < code.length) {
    let t;
    if ((t = at(L.comment)) !== null && (lang !== 'yaml' && lang !== 'properties' && lang !== 'dockerfile' || lineStart || /\s/.test(code[i - 1]))) { out += `<span class="tk-c">${esc(t)}</span>`; i += t.length; continue; }
    const c = code[i];
    if (c === '"' || c === "'") {
      let j = i + 1;
      const triple = code.startsWith(c.repeat(3), i);
      if (triple) { const e = code.indexOf(c.repeat(3), i + 3); j = e < 0 ? code.length : e + 3; }
      else { while (j < code.length && code[j] !== c && code[j] !== '\n') { if (code[j] === '\\') j++; j++; } j++; }
      out += `<span class="tk-s">${esc(code.slice(i, j))}</span>`; i = j; lineStart = false; continue;
    }
    if ((t = at(L.deco)) !== null) { out += `<span class="tk-f">${esc(t)}</span>`; i += t.length; lineStart = false; continue; }
    if ((t = at(L.tag)) !== null) { out += `<span class="tk-k">${esc(t)}</span>`; i += t.length; continue; }
    if (lineStart && (t = at(L.key)) !== null) { out += `<span class="tk-f">${esc(t)}</span>`; i += t.length; lineStart = false; continue; }
    const num = /^\d+(?:\.\d+)?/.exec(code.slice(i, i + 20));
    if (num && !/\w/.test(code[i - 1] || '')) { out += `<span class="tk-n">${num[0]}</span>`; i += num[0].length; lineStart = false; continue; }
    const w = /^[A-Za-z_][\w]*/.exec(code.slice(i, i + 80));
    if (w) {
      const word = w[0];
      const isKw = L.caseSensitive ? kws.has(word) : kws.has(word);
      if (isKw && (!L.lineStartKw || lineStart || word === 'AS')) out += `<span class="tk-k">${word}</span>`;
      else if (L.types && (L.types.lastIndex = 0, L.types.test(word)) && L.types.source.includes(word)) out += `<span class="tk-v">${word}</span>`;
      else out += esc(word);
      i += word.length; lineStart = false; continue;
    }
    if (c === '\n') lineStart = true; else if (!/\s/.test(c) && !(lang === 'yaml' && c === '-')) lineStart = false;
    out += esc(c); i++;
  }
  return out;
}
function highlight(code, lang) {
  if (lang === 'sql') return hlSQL(code);
  if (lang === 'bash' || lang === 'sh' || lang === 'shell' || lang === 'console') return hlBash(code);
  if (LANGS[lang]) return hlGeneric(code, lang);
  return esc(code);
}
function inline(s) {
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (m, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = esc(s);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^\w*])\*([^*\s][^*]*?)\*(?=[^\w*]|$)/g, '$1<em>$2</em>');
  s = s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  s = s.replace(/\[([^\]]+)\]\(#([\w.~-]+)\)/g, '<a href="#$2">$1</a>');
  s = s.replace(/\u0000(\d+)\u0000/g, (m, i) => `<code>${esc(codes[+i])}</code>`);
  return s;
}
const slug = s => s.toLowerCase().replace(/`/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
function md(src) {
  const lines = src.replace(/\r/g, '').split('\n');
  let html = '';
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    let m;
    if ((m = /^```(\w*)\s*(.*)$/.exec(line))) {
      const lang = m[1], flags = m[2].trim().split(/\s+/).filter(Boolean);
      const body = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) body.push(lines[i++]);
      i++;
      const code = body.join('\n');
      const run = flags.includes('run');
      const label = (flags.find(f => f.startsWith('title=')) || '').slice(6).replace(/_/g, ' ');
      const context = run ? (lang === 'python' ? 'Runnable example' : 'Runnable example · fresh practice data') :
        (!label && ['bash', 'sh', 'shell', 'console'].includes(lang) ? 'Command example · adapt for your environment' : '');
      html += `<div class="codeblock${run ? ' runnable' : ''}" data-lang="${lang}"${run ? ' data-run="1"' : ''}>` +
        (label || context ? `<div class="code-label">${esc([label, context].filter(Boolean).join(' · '))}</div>` : '') +
        `<pre><code>${highlight(code, lang)}</code></pre>` +
        (run ? `<textarea class="code-src" hidden>${esc(code)}</textarea>` : '') + `</div>\n`;
      continue;
    }
    if ((m = /^(#{2,4})\s+(.*)$/.exec(line))) {
      const lvl = m[1].length;
      const id = m[2].toLowerCase().replace(/`/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      html += `<h${lvl} id="h-${id}">${inline(m[2])}</h${lvl}>\n`;
      i++;
      continue;
    }
    if (/^>\s?/.test(line)) {
      const body = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) body.push(lines[i++].replace(/^>\s?/, ''));
      let kind = 'note', title = '';
      const km = /^\[!(\w+)\]\s*(.*)$/.exec(body[0] || '');
      if (km) { kind = km[1].toLowerCase(); title = km[2]; body.shift(); }
      const titles = { tip: 'Tip', warn: 'Watch out', note: 'Note', exam: 'Exam focus', why: 'Why it works', project: 'Project', plain: 'In plain English', mistake: 'Common mistake', deep: 'Under the hood', whynot: 'Why not something else?' };
      const heading = kind === 'project' && title ? (/^track project:/i.test(title) ? title.replace(/^track project:/i, 'Project:') : `Project · ${title}`) : title || titles[kind] || 'Note';
      if (kind === 'deep') {
        // Optional depth: collapsed by default so lessons stay short.
        html += `<details class="deep"><summary><span class="deep-k">Under the hood</span><span class="deep-t">${inline(title || 'How it works')}</span></summary><div class="deep-body">${md(body.join('\n'))}</div></details>\n`;
        continue;
      }
      const cid = kind === 'mistake' || kind === 'whynot' ? ` id="${kind}-${slug(title || titles[kind])}"` : '';
      html += `<aside class="callout callout-${kind}"${cid}><div class="callout-title">${kind === 'whynot' ? '<span class="callout-k">Trade-off</span> ' : ''}${inline(heading)}</div>${md(body.join('\n'))}</aside>\n`;
      continue;
    }
    if (/^\|/.test(line)) {
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = r => {
        const s = r.trim().replace(/^\|/, '').replace(/\|$/, '');
        const out = []; let cur = '', code = false;
        for (let k = 0; k < s.length; k++) {
          const ch = s[k];
          if (ch === '\\' && s[k + 1] === '|') { cur += '|'; k++; continue; }
          if (ch === '`') code = !code;
          if (ch === '|' && !code) { out.push(cur.trim()); cur = ''; continue; }
          cur += ch;
        }
        out.push(cur.trim());
        return out;
      };
      const head = cells(rows[0]);
      const bodyRows = rows.slice(2).map(cells);
      html += `<div class="table-wrap"><table class="md-table"><thead><tr>${head.map(h => `<th>${inline(h)}</th>`).join('')}</tr></thead><tbody>` +
        bodyRows.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('') + `</tbody></table></div>\n`;
      continue;
    }
    if (/^(\s*)([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      while (i < lines.length && (/^\s*([-*]|\d+\.)\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        const l = lines[i++];
        if (/^\s*([-*]|\d+\.)\s+/.test(l)) items.push(l.replace(/^\s*([-*]|\d+\.)\s+/, ''));
        else items[items.length - 1] += ' ' + l.trim();
      }
      const tag = ordered ? 'ol' : 'ul';
      html += `<${tag}>${items.map(it => `<li>${inline(it)}</li>`).join('')}</${tag}>\n`;
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(```|#{2,4}\s|>|\||\s*([-*]|\d+\.)\s+)/.test(lines[i])) para.push(lines[i++]);
    html += `<p>${inline(para.join(' '))}</p>\n`;
  }
  return html;
}

// ------------------------------------------------------------ module parser
function parseModule(file, track) {
  const raw = fs.readFileSync(file, 'utf8').replace(/\r/g, '');
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(raw);
  if (!fm) throw new Error(`${file}: missing front matter`);
  const meta = {};
  for (const l of fm[1].split('\n')) { const m = /^(\w+):\s*(.*)$/.exec(l); if (m) meta[m[1]] = m[2].replace(/^"(.*)"$/, '$1'); }
  const body = raw.slice(fm[0].length);
  const lines = body.split('\n');
  const lesson = [];
  const exercises = [];
  const quiz = [];
  let reading = '';
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (/^:::reading\s*$/.test(l)) {
      const blk = [];
      i++;
      while (i < lines.length && !/^:::\s*$/.test(lines[i])) blk.push(lines[i++]);
      i++;
      reading = md(blk.join('\n'));
      if (!/<a href="https:/.test(reading)) throw new Error(`${file}: :::reading needs https links`);
      continue;
    }
    if (/^:::exercise\s*$/.test(l)) {
      const blk = [];
      i++;
      while (i < lines.length && !/^:::\s*$/.test(lines[i])) blk.push(lines[i++]);
      i++;
      exercises.push(parseExercise(blk, file, track, meta.id));
      continue;
    }
    if (/^:::quiz\s*$/.test(l)) {
      const blk = [];
      i++;
      while (i < lines.length && !/^:::\s*$/.test(lines[i])) blk.push(lines[i++]);
      i++;
      quiz.push(parseQuiz(blk, file, meta.id, quiz.length));
      continue;
    }
    lesson.push(l);
    i++;
  }
  exercises.sort((a, b) => (a.project ? 1 : 0) - (b.project ? 1 : 0) || a.level - b.level);
  const html = md(lesson.join('\n'));
  // Common-mistake callouts, so a failed check can point back to them.
  const mistakes = [...html.matchAll(/<aside class="callout callout-mistake" id="([^"]+)"><div class="callout-title">([\s\S]*?)<\/div>/g)].map(m => ({ id: m[1], title: m[2].replace(/<[^>]+>/g, '') }));
  const requires = (meta.requires || '').split(',').map(x => x.trim()).filter(Boolean);
  return { id: meta.id, title: meta.title, summary: meta.summary || '', minutes: +(meta.minutes || 20), track, lesson: html, exercises, quiz, reading, requires, mistakes };
}
function parseExercise(blk, file, track, modId) {
  const ex = { fields: {}, sections: {} };
  let i = 0;
  while (i < blk.length && !/^---/.test(blk[i])) {
    const m = /^(\w+):\s*(.*)$/.exec(blk[i]);
    if (m) ex.fields[m[1]] = m[2].replace(/^"(.*)"$/, '$1');
    i++;
  }
  let cur = null;
  for (; i < blk.length; i++) {
    const m = /^---(\w*)\s*$/.exec(blk[i]);
    if (m) { cur = m[1] || 'prompt'; (ex.sections[cur] = ex.sections[cur] || []).push([]); continue; }
    if (cur) { const arr = ex.sections[cur]; arr[arr.length - 1].push(blk[i]); }
  }
  const sec = k => (ex.sections[k] || []).map(a => a.join('\n').replace(/^\n+|\n+$/g, ''));
  const f = ex.fields;
  if (!f.id || !f.level || !f.title) throw new Error(`${file}: exercise missing id/level/title: ${JSON.stringify(f)}`);
  const out = {
    id: f.id, level: +f.level, title: f.title, module: modId, track,
    prompt: md(sec('prompt')[0] || ''),
    hints: sec('hint').map(md),
    solution: sec('solution')[0] || '',
    explain: sec('explain').length ? md(sec('explain')[0]) : '',
    starter: sec('starter')[0] || '',
  };
  // Debugging exercises start from broken code the learner has to fix.
  if (f.debug === 'true') {
    out.debug = true;
    if (!out.starter) throw new Error(`${file}: debug exercise ${f.id} needs a broken ---starter`);
  }
  // "Explain my mistake": a pattern on the learner's answer and what it usually means.
  out.mistakes = sec('mistake').map(r => {
    const lines = r.split('\n');
    let re = lines[0], neg = false;
    if (re.startsWith('!')) { neg = true; re = re.slice(1); }
    try { new RegExp(re, 'im'); } catch (e) { throw new Error(`${file}: exercise ${f.id} bad mistake pattern ${re}`); }
    return { re, neg, msg: md(lines.slice(1).join('\n').trim()) };
  });
  if (!out.mistakes.length) delete out.mistakes;
  if (f.project === 'true' || /^proj-/.test(f.id)) {
    out.project = true;
    // Where this step's work lives in the learner's Taskboard repo.
    out.path = f.path || `${track}/${f.id.replace(/^proj-/, '')}${f.file ? '-' + f.file.replace(/^.*\//, '') : track === 'sql' ? '.sql' : '.txt'}`;
  }
  if (!out.solution) throw new Error(`${file}: exercise ${f.id} has no solution`);
  const mode = f.mode || (track === 'sql' ? 'sql' : 'cmd');
  if (mode === 'python') {
    // Real Python, run in the browser (Pyodide) against test snippets.
    out.kind = 'python';
    out.lang = 'python';
    out.file = f.file || 'solution.py';
    if (f.limit) out.limit = +f.limit;
    out.tests = sec('test').map(t => {
      const lab = /^#\s*(.+)$/.exec(t.split('\n')[0]);
      return { code: t, label: lab ? lab[1].trim() : '', hide: /^#\s*(?:big|efficiency)/i.test(t) };
    });
    if (!out.tests.length) throw new Error(`${file}: python exercise ${f.id} has no ---test sections`);
    if (!out.starter) throw new Error(`${file}: python exercise ${f.id} needs a ---starter`);
    out.solutionHtml = highlight(out.solution, 'python');
    return out;
  }
  if (mode === 'code') {
    out.kind = 'code';
    out.lang = f.lang || 'python';
    out.file = f.file || '';
    out.rules = sec('rule').map(r => {
      const lines = r.split('\n');
      let re = lines[0], neg = false;
      if (re.startsWith('!')) { neg = true; re = re.slice(1); }
      return { re, neg, msg: inline(lines.slice(1).join(' ').trim() || 'requirement') };
    });
    if (!out.rules.length) throw new Error(`${file}: code exercise ${f.id} has no rules`);
    out.solutionHtml = highlight(out.solution, out.lang);
    return out;
  }
  if (mode === 'answer') {
    out.kind = 'answer';
    out.answers = sec('answer');
    if (!out.answers.length) out.answers = [out.solution];
    out.placeholder = f.placeholder || 'your answer';
    return out;
  }
  if (track === 'sql') {
    out.kind = 'sql';
    out.ordered = f.ordered === 'true';
    if (sec('check').length) out.check = sec('check')[0];
    if (f.colnames === 'true') out.colnames = true;
  } else {
    out.kind = 'shell';
    out.mode = f.mode || 'cmd';
    out.fixture = f.fs || (track === 'bash' ? 'base' : 'docker');
    out.cwd = f.cwd || '/home/student';
    if (f.run) out.run = f.run;
    if (sec('run').length) out.run = sec('run')[0];
    if (f.lang) out.lang = f.lang;
    if (f.setup) out.setup = f.setup;
    if (sec('setup').length) out.setup = sec('setup')[0];
    if (sec('verify').length) out.verify = sec('verify')[0];
    out.compare = f.compare || (out.verify ? 'verify' : 'output');
    if (f.unordered === 'true') out.unordered = true;
    if (f.file) out.file = f.file;
    if (f.stderr === 'true') out.stderr = true;
    if (f.status === 'true') out.status = true;
    out.tests = sec('test').map(t => {
      const m = /^args:\s*(.*)$/m.exec(t);
      const s = /^stdin:\n([\s\S]*)$/m.exec(t);
      return { args: m ? m[1] : '', stdin: s ? s[1] + '\n' : '' };
    });
    if (out.mode === 'script' && !out.tests.length) out.tests = [{ args: '', stdin: '' }];
  }
  return out;
}
function parseQuiz(blk, file, modId, n) {
  const q = { id: `${modId}-q${n + 1}`, q: '', options: [], answer: -1, why: '' };
  let code = null;
  for (const l of blk) {
    let m;
    if (code !== null) { if (/^```/.test(l)) { q.code = code.join('\n'); code = null; } else code.push(l); continue; }
    if (/^```/.test(l)) { code = []; q.codeLang = l.slice(3).trim(); continue; }
    if ((m = /^q:\s*(.*)$/.exec(l))) q.q = inline(m[1]);
    else if ((m = /^([-+])\s+(.*)$/.exec(l))) { if (m[1] === '+') q.answer = q.options.length; q.options.push(inline(m[2])); }
    else if ((m = /^why:\s*(.*)$/.exec(l))) q.why = inline(m[1]);
  }
  if (q.code) q.code = highlight(q.code, q.codeLang || 'sql');
  if (q.answer < 0 || q.options.length < 2) throw new Error(`${file}: bad quiz ${q.id}`);
  return q;
}

// ------------------------------------------------------------ glossary
// src/glossary.md: "## Term", then optional "aliases: a, b", "see: module-id" and
// "tracks: id, id" lines, then a one- or two-sentence definition. "tracks:" limits where the
// term is underlined in lessons, for words that mean something else elsewhere ("container",
// "heap", "rollback"); the glossary page and search still list it everywhere.
function parseGlossary(file) {
  if (!fs.existsSync(file)) return [];
  const out = [];
  let cur = null;
  for (const line of fs.readFileSync(file, 'utf8').replace(/\r/g, '').split('\n')) {
    let m;
    if ((m = /^##\s+(.+)$/.exec(line))) { cur = { id: slug(m[1]), term: m[1].trim(), aliases: [], see: '', def: [] }; out.push(cur); continue; }
    if (!cur) continue;
    if ((m = /^aliases:\s*(.*)$/.exec(line))) cur.aliases = m[1].split(',').map(x => x.trim()).filter(Boolean);
    else if ((m = /^see:\s*(.*)$/.exec(line))) cur.see = m[1].trim();
    else if ((m = /^tracks:\s*(.*)$/.exec(line))) cur.tracks = m[1].split(',').map(x => x.trim()).filter(Boolean);
    else if (line.trim()) cur.def.push(line.trim());
  }
  return out.map(g => ({ ...g, def: inline(g.def.join(' ')) }));
}
// Marks the first use of each glossary term in a lesson, outside code, links and headings.
function annotateGlossary(html, glossary) {
  const used = new Set();
  const forms = [];
  for (const g of glossary) for (const f of [g.term, ...g.aliases]) forms.push({ g, f });
  forms.sort((a, b) => b.f.length - a.f.length);
  const reFor = f => new RegExp(`(^|[^\\w-])(${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?![\\w-])`, /^[A-Z0-9]{2,}$/.test(f) ? '' : 'i');
  forms.forEach(x => { x.re = reFor(x.f); });
  const parts = html.split(/(<[^>]+>)/);
  const skip = [];
  const SKIP = /^(code|pre|a|h[1-4]|button|summary|textarea|th|kbd)$/;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (!p) continue;
    if (p[0] === '<') {
      const m = /^<(\/?)([a-z0-9]+)/i.exec(p);
      if (!m) continue;
      const tag = m[2].toLowerCase();
      // A callout title or code label is a div with no nested divs, so the next </div> closes it.
      if (m[1] && tag === 'div') { if (skip[skip.length - 1] === 'div') skip.pop(); continue; }
      if (SKIP.test(tag) || (tag === 'div' && /callout-title|code-label/.test(p))) {
        if (m[1]) { const k = skip.lastIndexOf(tag); if (k >= 0) skip.splice(k, 1); }
        else if (!/\/>$/.test(p)) skip.push(tag);
      }
      continue;
    }
    if (skip.length) continue;
    const hits = [];
    for (const x of forms) {
      if (used.has(x.g.id)) continue;
      const m = x.re.exec(p);
      if (!m) continue;
      const at = m.index + m[1].length, end = at + m[2].length;
      if (hits.some(h => at < h.end && end > h.at)) continue;
      used.add(x.g.id);
      hits.push({ at, end, id: x.g.id });
    }
    hits.sort((a, b) => b.at - a.at);
    let text = p;
    for (const h of hits) text = text.slice(0, h.at) + `<button type="button" class="gl" data-g="${h.id}">${text.slice(h.at, h.end)}</button>` + text.slice(h.end);
    parts[i] = text;
  }
  return parts.join('');
}

// ------------------------------------------------------------ interview questions
// src/interview-<track>.md: ":::interview" blocks with "q:" and "kind:" lines,
// then "---" and a model answer in markdown.
function parseInterview(file, track) {
  const raw = fs.readFileSync(file, 'utf8').replace(/\r/g, '');
  const out = [];
  const re = /^:::interview\s*\n([\s\S]*?)\n:::\s*$/gm;
  let m;
  while ((m = re.exec(raw))) {
    const [head, ...rest] = m[1].split(/^---\s*$/m);
    const q = /^q:\s*(.+)$/m.exec(head), kind = /^kind:\s*(\w+)/m.exec(head), id = /^id:\s*([\w-]+)/m.exec(head);
    if (!q || !id || !rest.length) throw new Error(`${file}: interview block needs id:, q: and a --- answer: ${m[1].slice(0, 80)}`);
    out.push({ id: `${track}-iv-${id[1]}`, q: inline(q[1]), kind: kind ? kind[1] : 'concept', answer: md(rest.join('---')) });
  }
  return out;
}

// ------------------------------------------------------------ fixture fs
function fsSpec(dirName) {
  const base = path.join(SRC, dirName || 'fs');
  const spec = {};
  const walk = (dir) => {
    const ents = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const e of ents) {
      const full = path.join(dir, e.name);
      const vpath = '/' + path.relative(base, full).split(path.sep).join('/');
      if (e.name === '.keep') continue; // placeholder so git keeps empty directories
      if (e.isDirectory()) { spec[vpath] = { dir: true }; walk(full); }
      else spec[vpath] = { content: fs.readFileSync(full, 'utf8'), mode: (e.name.endsWith('.sh') && vpath.includes('/scripts/') && e.name !== 'hello.sh') || e.name === 'mvnw' ? 0o755 : 0o644 };
    }
  };
  walk(base);
  return spec;
}

// ------------------------------------------------------------ validation
async function validate(tracks, dbSql, fixtures) {
  const initSqlJs = require('./sql-asm.js');
  const SQL = await initSqlJs();
  const problems = [];
  const freshDb = () => { const db = new SQL.Database(); db.exec(dbSql); return db; };
  const ids = new Set();
  for (const t of tracks) for (const m of t.modules) for (const ex of m.exercises) {
    if (ids.has(ex.id)) problems.push(`duplicate exercise id ${ex.id}`);
    ids.add(ex.id);
    if (ex.kind === 'code') {
      const g = MB.gradeCode(ex.solution, ex.rules, ex.lang);
      if (!g.ok) problems.push(`[${ex.id}] solution fails rules: ${g.results.filter(r => !r.ok).map(r => r.msg).join(' | ')}`);
      if (MB.gradeCode(ex.starter || '', ex.rules, ex.lang).ok) problems.push(`[${ex.id}] starter already passes every rule`);
      continue;
    }
    if (ex.kind === 'answer') {
      if (!MB.matchAnswer(ex.solution, ex.answers)) problems.push(`[${ex.id}] solution doesn't match its answers`);
      continue;
    }
    if (ex.kind === 'python') continue; // validated in one batch below
    for (const mk of ex.mistakes || []) {
      if (new RegExp(mk.re, 'im').test(ex.solution) !== !!mk.neg) problems.push(`[${ex.id}] mistake pattern matches the solution: ${mk.re}`);
    }
    if (ex.kind === 'sql') {
      const db = freshDb();
      try {
        const res = db.exec(ex.solution);
        const last = res[res.length - 1];
        if (ex.check) {
          const c = db.exec(ex.check);
          if (!c.length || !c[0].values.length) problems.push(`[${ex.id}] check query returns no rows`);
          ex.expected = c.length ? { columns: c[0].columns, rows: c[0].values.slice(0, 60), total: c[0].values.length } : { columns: [], rows: [], total: 0 };
        } else {
          if (!last || !last.values.length) problems.push(`[${ex.id}] solution returns no rows`);
          ex.expected = last ? { columns: last.columns, rows: last.values.slice(0, 60), total: last.values.length } : { columns: [], rows: [], total: 0 };
        }
        if (ex.ordered && !/order\s+by/i.test(ex.solution)) problems.push(`[${ex.id}] ordered but no ORDER BY`);
        if (ex.debug) {
          // the broken starter must not already produce the expected result
          const db3 = freshDb();
          try {
            const r3 = db3.exec(ex.starter);
            const got = ex.check ? db3.exec(ex.check) : r3;
            const g = got[got.length - 1];
            if (g && JSON.stringify(g.values.slice(0, 60)) === JSON.stringify(ex.expected.rows) && g.values.length === ex.expected.total) problems.push(`[${ex.id}] debug starter already gives the expected result`);
          } catch (e) { /* a starter that errors is a fine bug to fix */ }
          db3.close();
        }
        if (ex.ordered || (ex.check && /order\s+by/i.test(ex.check))) {
          // the required order must be fully determined: reversing unordered scans must not change it
          const db2 = freshDb();
          db2.exec('PRAGMA reverse_unordered_selects = ON');
          const r2 = db2.exec(ex.solution);
          const res2 = ex.check ? db2.exec(ex.check) : r2;
          const a = JSON.stringify(ex.expected.rows), b = JSON.stringify((res2[res2.length - 1] || { values: [] }).values.slice(0, 60));
          if (a !== b) problems.push(`[${ex.id}] ordering is not deterministic (ties in ORDER BY)`);
          db2.close();
        }
      } catch (e) { problems.push(`[${ex.id}] SQL error: ${e.message}`); }
      db.close();
    } else {
      const spec = fixtures[ex.fixture];
      if (!spec) { problems.push(`[${ex.id}] unknown fixture ${ex.fixture}`); continue; }
      const runOnce = (cmdline, stdin) => {
        const sh = new MB.Shell({ fs: MB.VFS.fromSpec(spec), cwd: ex.cwd });
        if (ex.setup) { const r = sh.run(ex.setup, { tty: false }); if (r.stderr && !/Unable to find image|Pull complete|Pulling from|Digest:|Status:|docker\.io/.test(r.stderr)) problems.push(`[${ex.id}] setup stderr: ${r.stderr.trim().slice(0, 300)}`); sh.cwd = ex.cwd; }
        let r;
        if (ex.mode === 'script') {
          sh.writeFile(ex.file || 'script.sh', ex.solution + '\n', false);
          r = sh.run(`bash ${ex.file || 'script.sh'} ${cmdline}`, { tty: false, stdin });
        } else if (ex.mode === 'file') {
          sh.writeFile(ex.file, ex.solution + '\n', false);
          r = sh.run(ex.run, { tty: false, stdin });
        } else r = sh.run(ex.solution, { tty: false, stdin });
        let v = null;
        if (ex.verify) { sh.cwd = ex.cwd; v = sh.run(ex.verify, { tty: false }); }
        return { r, v };
      };
      if (ex.mode === 'file' && ex.starter) {
        const run = code => { const sh = new MB.Shell({ fs: MB.VFS.fromSpec(spec), cwd: ex.cwd }); if (ex.setup) { sh.run(ex.setup, { tty: false }); sh.cwd = ex.cwd; } sh.writeFile(ex.file, code + '\n', false); const r = sh.run(ex.run, { tty: false }); let v = ''; if (ex.verify) { sh.cwd = ex.cwd; v = sh.run(ex.verify, { tty: false }).stdout; } return r.stdout + '|' + v; };
        if (run(ex.starter).replace(/\s+/g, ' ').trim() === run(ex.solution).replace(/\s+/g, ' ').trim()) problems.push(`[${ex.id}] starter already produces the expected output`);
      }
      if (ex.debug && ex.mode !== 'file') {
        const sh1 = new MB.Shell({ fs: MB.VFS.fromSpec(spec), cwd: ex.cwd }), sh2 = new MB.Shell({ fs: MB.VFS.fromSpec(spec), cwd: ex.cwd });
        const go = (sh, code) => { if (ex.setup) { sh.run(ex.setup, { tty: false }); sh.cwd = ex.cwd; } if (ex.mode === 'script') { sh.writeFile(ex.file || 'script.sh', code + '\n', false); return sh.run(`bash ${ex.file || 'script.sh'} ${(ex.tests[0] || {}).args || ''}`, { tty: false, stdin: (ex.tests[0] || {}).stdin || '' }); } return sh.run(code, { tty: false }); };
        const a = go(sh1, ex.starter), b = go(sh2, ex.solution);
        const va = ex.verify ? (sh1.cwd = ex.cwd, sh1.run(ex.verify, { tty: false }).stdout) : '', vb = ex.verify ? (sh2.cwd = ex.cwd, sh2.run(ex.verify, { tty: false }).stdout) : '';
        if (a.stdout + va === b.stdout + vb) problems.push(`[${ex.id}] debug starter already produces the expected output`);
      }
      const runs = ex.mode === 'script' ? ex.tests : [{ args: '', stdin: '' }];
      ex.expected = [];
      for (const tc of runs) {
        const { r, v } = runOnce(tc.args, tc.stdin);
        const errNoise = r.stderr.split('\n').filter(l => l && !/Unable to find image|Pull complete|Pulling from|^Digest:|^Status: |^docker\.io\/|^Using default tag|^\(simulator/.test(l)).join('\n');
        if (errNoise && !ex.stderr) problems.push(`[${ex.id}] stderr: ${errNoise.trim().slice(0, 300)}`);
        if (ex.compare !== 'verify' && !ex.status && !(r.stdout + (ex.stderr ? r.stderr : '')).trim()) problems.push(`[${ex.id}] solution printed nothing`);
        if (v && !v.stdout.trim()) problems.push(`[${ex.id}] verify printed nothing`);
        if (v && v.stderr) problems.push(`[${ex.id}] verify stderr: ${v.stderr.trim()}`);
        ex.expected.push({ args: tc.args, stdout: ex.compare === 'verify' ? v.stdout : r.stdout + (ex.stderr ? r.stderr : ''), verify: v ? v.stdout : undefined, status: r.status });
      }
    }
  }
  // runnable lesson snippets must run cleanly too
  for (const t of tracks) for (const m of t.modules) {
    const re = /<div class="codeblock runnable" data-lang="(\w*)"[\s\S]*?<textarea class="code-src" hidden>([\s\S]*?)<\/textarea>/g;
    let mm;
    while ((mm = re.exec(m.lesson))) {
      if (mm[1] === 'python') continue; // validated with the Python exercises
      const code = mm[2].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
      if (t.id === 'sql') {
        const db = freshDb();
        try { db.exec(code); } catch (e) { problems.push(`[${m.id} lesson] SQL error: ${e.message}\n    ${code.split('\n')[0]}`); }
        db.close();
      } else {
        const sh = new MB.Shell({ fs: MB.VFS.fromSpec(fixtures[t.id === 'bash' ? 'base' : 'docker']) });
        const r = sh.run(code, { tty: false });
        const errNoise = r.stderr.split('\n').filter(l => l && !/Unable to find image|Pull complete|Pulling from|^Digest:|^Status: |^docker\.io\/|^Using default tag|^\(simulator/.test(l)).join('\n');
        if (errNoise && !/fails on purpose/.test(code)) problems.push(`[${m.id} lesson] stderr: ${errNoise.trim().slice(0, 200)}\n    ${code.split('\n')[0]}`);
      }
    }
  }
  problems.push(...validatePython(tracks));
  return problems;
}

// Runs every Python solution through the browser's harness (with CPython), records each
// test's expected value, and checks that the starter code fails at least one test.
function validatePython(tracks) {
  const problems = [];
  const exs = [];
  for (const t of tracks) for (const m of t.modules) for (const ex of m.exercises) if (ex.kind === 'python') exs.push(ex);
  const snippets = [];
  for (const t of tracks) for (const m of t.modules) {
    const re = /<div class="codeblock runnable" data-lang="python"[\s\S]*?<textarea class="code-src" hidden>([\s\S]*?)<\/textarea>/g;
    let mm;
    while ((mm = re.exec(m.lesson))) snippets.push({ mod: m.id, code: mm[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') });
  }
  if (!exs.length && !snippets.length) return problems;
  const { spawnSync } = require('child_process');
  const py = (jobs, seed) => {
    // pyrun.py caps each test's time and its own memory; this is the backstop for the whole batch.
    const r = spawnSync('python3', [path.join(__dirname, 'pyrun.py')], { input: JSON.stringify(jobs), maxBuffer: 1 << 28, timeout: 10 * 60 * 1000, killSignal: 'SIGKILL', env: Object.assign({}, process.env, { PYTHONHASHSEED: String(seed), PYTHONDONTWRITEBYTECODE: '1' }) });
    if (r.error && r.error.code === 'ETIMEDOUT') throw new Error('tools/pyrun.py ran for over 10 minutes and was killed');
    if (r.error) throw new Error('python3 is needed to validate the Python exercises: ' + r.error.message);
    if (r.signal) throw new Error(`tools/pyrun.py was killed by ${r.signal}${r.signal === 'SIGKILL' ? ' (out of memory?)' : ''}: ` + r.stderr.toString().slice(0, 2000));
    if (r.status !== 0) throw new Error('tools/pyrun.py failed: ' + r.stderr.toString().slice(0, 2000));
    return JSON.parse(r.stdout.toString());
  };
  const sol = exs.map(ex => ({ code: ex.solution, tests: ex.tests.map(t => t.code) }));
  const a = py(sol, 1), b = py(sol, 2);
  const starters = [];
  exs.forEach((ex, i) => {
    const ra = a[i], rb = b[i];
    if (ra.harness_error) { problems.push(`[${ex.id}] harness: ${ra.harness_error}`); return; }
    if (ra.compile_error) { problems.push(`[${ex.id}] solution doesn't compile: ${ra.compile_error.message} (line ${ra.compile_error.line})`); return; }
    ra.results.forEach((r, k) => {
      const tag = `[${ex.id}] test ${k + 1}`;
      if (r.error) problems.push(`${tag}: solution raised ${r.error.type}: ${r.error.message}`);
      else if (r.repr !== rb.results[k].repr) problems.push(`${tag}: result depends on hash order (${r.repr.slice(0, 60)} vs ${rb.results[k].repr.slice(0, 60)}); sort it`);
      else if (/\u2026 \(\d+ more characters\)$/.test(r.repr)) problems.push(`${tag}: expected value is too long to show; return something smaller`);
      else if (/^<.*object at 0x/.test(r.repr)) problems.push(`${tag}: expected value is an object without a useful repr`);
      if (ex.limit && r.ms > ex.limit * 1000 / 5) problems.push(`${tag}: solution took ${r.ms} ms, too close to the ${ex.limit}s limit for a browser`);
      ex.tests[k].expect = r.repr;
      if (r.stdout && !ex.tests[k].hide) ex.tests[k].out = r.stdout;
    });
    starters.push({ ex, job: { code: ex.starter, tests: ex.tests.map(t => t.code), expected: ex.tests.map(t => t.expect || 'None'), limit: ex.limit } });
    for (const mk of ex.mistakes || []) if (new RegExp(mk.re, 'im').test(ex.solution) !== !!mk.neg) problems.push(`[${ex.id}] mistake pattern matches the solution: ${mk.re}`);
  });
  const sr = py(starters.map(s => s.job), 1);
  starters.forEach(({ ex }, i) => {
    const r = sr[i];
    if (!r.compile_error && r.results.every(x => x.ok)) problems.push(`[${ex.id}] starter already passes every test`);
  });
  const sn = py(snippets.map(x => ({ op: 'script', code: x.code })), 1);
  snippets.forEach((x, i) => {
    if (sn[i].error && !/fails on purpose/.test(x.code)) problems.push(`[${x.mod} lesson] python snippet raised ${sn[i].error.type}: ${sn[i].error.message}\n    ${x.code.split('\n')[0]}`);
    if (!sn[i].error && !sn[i].stdout.trim()) problems.push(`[${x.mod} lesson] runnable python snippet prints nothing\n    ${x.code.split('\n')[0]}`);
  });
  return problems;
}

async function main() {
  const tracks = [
    { id: 'sql', title: 'SQL', modules: [] },
    { id: 'bash', title: 'Bash', modules: [] },
    { id: 'docker', title: 'Docker', modules: [] },
    { id: 'fastapi', title: 'FastAPI', modules: [] },
    { id: 'spring', title: 'Spring Boot', modules: [] },
    { id: 'cicd', title: 'CI/CD', modules: [] },
    { id: 'aws', title: 'AWS', modules: [] },
    { id: 'java', title: 'Java OOP', modules: [] },
    { id: 'design', title: 'System Design', modules: [] },
    { id: 'ds', title: 'Data Structures', modules: [] },
    { id: 'algo', title: 'Algorithms', modules: [] },
  ];
  for (const t of tracks) {
    const dir = path.join(SRC, t.id);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.md')).sort()) t.modules.push(parseModule(path.join(dir, f), t.id));
  }
  const glossary = parseGlossary(path.join(SRC, 'glossary.md'));
  for (const t of tracks) {
    const terms = glossary.filter(g => !g.tracks || g.tracks.includes(t.id));
    for (const m of t.modules) m.lesson = annotateGlossary(m.lesson, terms);
  }
  const interview = {};
  for (const t of tracks) { const f = path.join(SRC, `interview-${t.id}.md`); if (fs.existsSync(f)) interview[t.id] = parseInterview(f, t.id); }
  const dbSql = fs.readFileSync(path.join(SRC, 'db.sql'), 'utf8');
  const fixtures = { base: fsSpec('fs'), docker: fsSpec('fs-docker') };
  const problems = await validate(tracks, dbSql, fixtures);
  // SQL exercises show which practice tables (and columns) they use, so the learner never has to guess names.
  const schema = {};
  for (const m of dbSql.matchAll(/CREATE TABLE (\w+) \(([\s\S]*?)\n\);/g)) {
    schema[m[1]] = m[2].split('\n').map(l => /^\s{2}(\w+)\s+(?:INTEGER|TEXT|REAL)/.exec(l)).filter(Boolean).map(x => x[1]);
  }
  for (const t of tracks) for (const m of t.modules) for (const ex of m.exercises) {
    if (ex.kind !== 'sql') continue;
    const used = Object.keys(schema).filter(n => new RegExp('(?<!\\bas\\s)\\b' + n + '\\b', 'i').test(ex.solution));
    if (used.length) ex.tables = used;
  }
  // cross-references: prerequisites and glossary links must point at real modules
  const modIds = new Set(tracks.flatMap(t => t.modules.map(m => m.id)));
  for (const t of tracks) for (const m of t.modules) for (const r of m.requires) if (!modIds.has(r)) problems.push(`[${m.id}] requires unknown module ${r}`);
  for (const g of glossary) if (g.see && !modIds.has(g.see)) problems.push(`[glossary ${g.term}] see: unknown module ${g.see}`);
  const trackIds = new Set(tracks.map(t => t.id));
  for (const g of glossary) for (const tid of g.tracks || []) if (!trackIds.has(tid)) problems.push(`[glossary ${g.term}] tracks: unknown track ${tid}`);
  const gIds = new Set();
  for (const g of glossary) { if (gIds.has(g.id)) problems.push(`[glossary] duplicate term ${g.term}`); gIds.add(g.id); }
  // Shell exercises show the practice files they mention, with their first lines, so column layouts are never a guess.
  const strip = h => h.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  for (const t of tracks) for (const m of t.modules) for (const ex of m.exercises) {
    if (ex.kind !== 'shell' || !ex.prompt) continue;
    const spec = fixtures[ex.fixture] || fixtures.base;
    const bases = [ex.cwd || '/home/student', '/home/student'];
    const found = [];
    for (const tok of strip(ex.prompt).match(/[\w.\/~-]+\.(?:csv|tsv|txt|log|ini|html|conf|json|md|py|yaml|yml|xml|properties)\b/g) || []) {
      const rel = tok.replace(/^~\//, '');
      for (const b of bases) {
        const p = (rel.startsWith('/') ? rel : b + '/' + rel).replace(/\/+/g, '/');
        const f = spec[p];
        if (f && f.content !== undefined && !found.some(x => x.path === p)) {
          const lines = f.content.replace(/\n$/, '').split('\n');
          found.push({ path: p, name: rel, lines: lines.length, head: lines.slice(0, 3).map(l => l.length > 100 ? l.slice(0, 97) + '...' : l) });
          break;
        }
      }
    }
    if (found.length) ex.files = found.slice(0, 4);
  }
  const counts = tracks.map(t => `${t.id}: ${t.modules.length} modules, ${t.modules.reduce((a, m) => a + m.exercises.length, 0)} exercises, ${t.modules.reduce((a, m) => a + m.quiz.length, 0)} quiz questions`);
  const extra = {};
  for (const f of fs.readdirSync(SRC).filter(f => /^cheatsheet-.*\.md$/.test(f))) { const p = path.join(SRC, f); if (fs.existsSync(p)) extra[f.replace('.md', '')] = md(fs.readFileSync(p, 'utf8')); }
  for (const t of tracks) for (const m of t.modules) for (const ex of m.exercises) delete ex.expected;
  const ivCount = Object.values(interview).reduce((a, l) => a + l.length, 0);
  counts.push(`glossary: ${glossary.length} terms · interview: ${ivCount} questions`);
  const payload = `/* generated by tools/build.js — do not edit */\nwindow.PJ = ${JSON.stringify({ tracks: tracks.filter(t => t.modules.length), dbSql, schema, fs: fixtures.base, fixtures, extra, glossary, interview, built: new Date().toISOString().slice(0, 10) })};\n`;
  fs.writeFileSync(path.join(ROOT, 'site', 'content.js'), payload);
  console.log(counts.join('\n'));
  console.log(`content.js: ${(payload.length / 1024).toFixed(0)} KB`);
  if (problems.length) { console.log(`\n${problems.length} problem(s):`); for (const p of problems) console.log(' - ' + p); process.exitCode = 1; }
  else console.log('all solutions validated');
}
main();
