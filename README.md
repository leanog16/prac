# prac.

A study site with lessons, quizzes and auto-graded exercises for eleven tracks: **SQL, Bash, Docker, FastAPI, Spring Boot, CI/CD, AWS, Java OOP, System Design, Data Structures and Algorithms**.

One project runs through every module of every track: **Taskboard**, a task tracker for small teams. Each module's exercises with the **Project** badge add a piece of it, and each piece is saved as a file in the learner's Taskboard repo (`#project` shows the build and the repo, and downloads it as a zip). Project steps require an account: their work is stored server-side under the `project` data key.

| Track | What it builds for Taskboard | Repo folder |
|---|---|---|
| SQL | the Monday team report on Taskboard's database (`members`, `boards`, `tasks`, `comments`, `labels`, `task_labels`) | `db/` |
| Bash | `logwatch`, the toolkit for Taskboard's server logs | `ops/` |
| FastAPI | the API in Python (the first module teaches the Python it needs) | `app/`, `tests/` |
| Docker | the image, the Compose stack and production hardening | `Dockerfile`, `compose*.yaml` |
| CI/CD | the GitHub Actions pipeline | `.github/workflows/` |
| AWS | the AWS deployment | `infra/aws/` |
| Java OOP | the domain model in plain Java | `java/` |
| Spring Boot | the Java edition of the API | `spring/` |
| System Design | Taskboard at 10 million daily users | `docs/design/` |
| Data Structures | the in-memory structures behind its features: task index, activity feed, undo, label index, autocomplete, burndown chart, rate limiter | `dsa/` |
| Algorithms | scheduling, search and planning: capacity planning, sprint planning, "did you mean", room booking, the critical path, staffing a project from skill bitmasks | `algo/` |

Code exercises use a real code editor (CodeMirror 5, vendored in `site/vendor/`) with syntax highlighting, line numbers, bracket matching and auto-indent; Esc releases keyboard focus. Lessons and exercises run in the browser; accounts are stored on the server. Signed-in progress and drafts are saved to the account and available across devices. When an account first saves progress, existing progress and drafts from that browser are copied to it. Signed-out activity stays in that browser.

Exercise engines:

- SQL runs on SQLite (sql.js).
- Bash runs on `minibash`, a bash simulator in `site/engine/`.
- Docker, Compose, Maven and the JVM run in a simulated engine (`site/engine/docker.js`).
- Data Structures and Algorithms exercises (and Python lesson examples) run real Python in the browser with Pyodide (`site/engine/pyworker.js`, `python.js`), through the same harness the build uses (`site/engine/harness.py`). Tests marked `# efficiency` check speed against the exercise's `limit:`.
- FastAPI, Spring Boot, Java, GitHub Actions, AWS and system-design exercises are checked against requirement lists (`site/engine/grade.js`), or ask you to predict an output.

Study tools: spaced review of quiz questions, missed exercises and interview questions (`#review`, with a "due today" box on the home page), search across lessons, cheat sheets, exercises and the glossary (press `/`), a glossary with hover definitions, notes and bookmarks per lesson (`#notes`), streaks and a weekly goal, prerequisites on every module and a skill map (`#map`), interview questions per track, and step-through visualisers for SQL execution order, Bash pipelines and Docker's layer cache (`#docker-layers`). Signed-in study data (notes, bookmarks, review cards, activity) syncs to the account like progress does.

## Run it locally

```bash
pip install -r requirements.txt
# Start MySQL and create a database and user (see environment variables below).
uvicorn server:app --host 127.0.0.1 --port 8765
```

Then open http://localhost:8765. Opening `index.html` directly from disk won't work, because browsers block local scripts. The SQL engine is loaded from cdnjs, so you need to be online.

## Run it in Docker

```bash
docker compose up -d --build     # serves the site on 127.0.0.1:8091
```

Accounts are stored in MySQL. For local development, configure `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER`, and `MYSQL_PASSWORD` (defaults: `127.0.0.1`, `3306`, `prac`, `prac`, `prac`). Docker Compose starts MySQL and stores its data in the `prac-data` volume. Set `MYSQL_PASSWORD` and `MYSQL_ROOT_PASSWORD` before first starting Compose; keep those credentials consistent with the existing database volume. For a deployment served over HTTPS, set `PRAC_SECURE_COOKIE=1` to mark session cookies secure.

## Edit the content

- Lessons and exercises: `src/<track>/*.md` (front matter, markdown, then `:::exercise` / `:::quiz` blocks). Callouts: `> [!tip]`, `[!warn]`, `[!note]`, `[!plain]` (in plain English), `[!mistake]`, `[!project]`. Exercise ids starting with `proj-` are Taskboard steps: they get the Project badge, are listed last, and take a `path:` field naming the file they write in the learner's Taskboard repo. Never rename an exercise `id`: saved progress is keyed by it.
- Every exercise prompt must stand alone: no "same as above" or "from the lesson"; repeat the code, data or file it works on. SQL exercises automatically show a **Tables** box listing every practice table (and its columns) that the solution uses, and shell exercises show where they start; the prompt itself still has to name the exact columns, order and aliases to return.
- Every exercise should be answerable from its lesson and the lessons before it (or a prerequisite named in the track's first lesson). Teach a command, flag, keyword or format in the lesson before an exercise asks for it.
- Practice database: `tools/gen_db.py` writes `src/db.sql`
- Practice home folders: `src/fs/home/student/` (Bash) and `src/fs-docker/home/student/` (Docker, Spring; includes `taskboard/`). Empty directories hold a `.keep` file so git keeps them; the build skips it.
- Cheat sheets: `src/cheatsheet-<track>.md`
- More lesson syntax: `> [!deep] Title` (a collapsed "Under the hood" section), `> [!whynot] Title` (a trade-off note), a `:::reading` block of https links at the end of a lesson, and `requires: module-id, …` in the front matter (prerequisites shown on the module page and the skill map; without it, a module builds on the previous one).
- Exercises can add `debug: true` (the starter is broken code to fix; the build checks it fails) and `---mistake` sections: a regex on the learner's answer (prefix `!` to fire when it *doesn't* match) and the explanation to show when a check fails. Python exercises use `mode: python` with `---test` snippets whose last line is an expression; `limit:` is the per-test time limit in seconds.
- Glossary: `src/glossary.md` (`## Term`, optional `aliases:`, `see: module-id` and `tracks: id, …` to limit where a term is underlined). Each term's first use in a lesson is underlined automatically.
- Interview questions: `src/interview-<track>.md`, `:::interview` blocks with `id:`, `kind:` (concept, scenario, design, coding, debugging) and `q:`, then `---` and a model answer.

Rebuild with `node tools/build.js` (needs Node and `python3`), or, without them installed:

```bash
docker run --rm --memory=2g --memory-swap=2g --cpus=2 -v "$PWD":/w -w /w node:20-alpine \
  sh -c "apk add --no-cache python3 >/dev/null && node tools/build.js"
```

Keep the memory and CPU limits: the build deliberately runs broken starter code. It regenerates `site/content.js` and validates everything: it runs every shell, SQL and Python solution and runnable example against the real engines, records each Python test's expected value, checks that every starter (and every debug exercise's broken code) fails, that every requirement-list solution passes its rules while its starter doesn't, and that no "explain my mistake" pattern matches its own solution. `tools/pyrun.py` gives each Python test a 10-second limit and caps its memory, so an endless loop fails the build instead of exhausting the machine. `node tools/shelltest.js` runs the shell simulator's regression tests.
