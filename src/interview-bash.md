:::interview
id: quoting
kind: concept
q: Why should you almost always quote variable expansions like `"$file"` in Bash?
---
An unquoted `$file` goes through **word splitting** (split on spaces, tabs and newlines, per `IFS`) and **glob expansion** after it's expanded. A filename like `my report.txt` becomes two arguments, and one containing `*` can expand into a list of unrelated files.

```bash
file="my report.txt"
rm $file      # tries to remove "my" and "report.txt"
rm "$file"    # removes the one file
```

Double quotes keep the value as one word while still expanding `$var` and `$(cmd)`; single quotes prevent all expansion. Use `"$@"` (quoted) to pass a script's arguments through unchanged. The exceptions where you leave it unquoted are deliberate: when you *want* splitting or globbing, or inside `[[ ]]` on the left side (though quoting there is harmless).
:::

:::interview
id: pipefail
kind: debugging
q: A cron job runs `generate_report | gzip > report.gz` and reports success, but the report is empty. `generate_report` failed. Why didn't the script notice, and how do you make it?
---
A pipeline's exit status is the status of its **last** command, and `gzip` succeeded (it happily compressed empty input). So the failure of `generate_report` was invisible.

Put this at the top of scripts:

```bash
set -euo pipefail
```

- `pipefail`: a pipeline fails if **any** command in it fails.
- `-e`: exit when a command fails (with known exceptions, such as commands in `if` conditions or `||` lists).
- `-u`: treat unset variables as errors, catching typos like `$OUPUT_DIR`.

`"${PIPESTATUS[@]}"` gives each command's status if you need to handle them individually. Also log to stderr and make cron mail or alert on non-zero exits, so failures are seen.
:::

:::interview
id: find-xargs
kind: coding
q: Delete every `.log` file older than 7 days under `/var/app`, safely, even if names contain spaces or newlines.
---
```bash
find /var/app -type f -name '*.log' -mtime +7 -print0 | xargs -0 rm -f --
```

or, without `xargs`:

```bash
find /var/app -type f -name '*.log' -mtime +7 -delete
```

Points to mention:
- Quote the pattern (`'*.log'`) so the **shell** doesn't expand it in the current directory before `find` sees it.
- `-print0` / `-0` separate names with NUL bytes, the only character that can't appear in a filename, so spaces and newlines are safe.
- `--` stops `rm` treating a name starting with `-` as an option.
- Do a dry run first: replace the action with `-print` and check the list.
- `-mtime +7` means "more than 7 full 24-hour periods ago"; know that it rounds.
:::

:::interview
id: redirect-order
kind: concept
q: What's the difference between `cmd > out.txt 2>&1` and `cmd 2>&1 > out.txt`?
---
Redirections are processed **left to right**, and `2>&1` means "make stderr point wherever stdout points **right now**".

- `cmd > out.txt 2>&1`: stdout goes to the file, then stderr is pointed at the same place. **Both** end up in `out.txt`.
- `cmd 2>&1 > out.txt`: stderr is pointed at the terminal (where stdout points at that moment), then stdout is moved to the file. Errors still go to the **terminal**.

Bash also has `&> out.txt` as shorthand for the first. To pipe both streams, use `cmd 2>&1 | less` (or `|&` in Bash).
:::

:::interview
id: top-ips
kind: coding
q: Given an access log (`access.log`, one request per line) where the first field is the client IP, print the 10 IPs with the most requests, with counts.
---
```bash
awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -10
```

`uniq -c` only counts **adjacent** duplicates, which is why the first `sort` is needed. `sort -rn` sorts numerically, largest first.

An awk-only version avoids sorting every line:

```bash
awk '{n[$1]++} END {for (ip in n) print n[ip], ip}' access.log | sort -rn | head -10
```

It keeps a count per IP in a hash table and only sorts the distinct IPs, which is much faster on a multi-gigabyte log with few distinct clients. For logs that are still being written, `tail -F` plus the same pipeline gives a live view (though `sort` waits for the end of input).
:::

:::interview
id: subshell
kind: debugging
q: "This loop counts lines, but `count` is 0 after it": `count=0; cat file | while read -r line; do count=$((count+1)); done; echo $count`. Why?
---
Each part of a pipeline runs in a **subshell** (a child process). The `while` loop increments its own copy of `count`; when the pipeline ends, that subshell exits and the parent's `count` is still 0.

Fixes:
```bash
count=0
while IFS= read -r line; do
  count=$((count + 1))
done < file          # redirect instead of a pipe: the loop runs in the current shell
echo "$count"
```

or process substitution `done < <(some_command)` when the input comes from a command, or `shopt -s lastpipe` in a script. (For this specific task, `wc -l < file` is the right tool.) `IFS=` and `-r` keep leading spaces and backslashes intact.
:::

:::interview
id: script-robust
kind: design
q: What makes a Bash script production-ready?
---
- A shebang (`#!/usr/bin/env bash`) and `set -euo pipefail`.
- **Quoting** every expansion; `"$@"` for arguments.
- **Argument checking** with a usage message and a non-zero exit on bad input (`${1:?usage: deploy.sh ENV}`).
- **Clear errors** on stderr (`echo "error: ..." >&2`) and meaningful exit codes.
- **Cleanup** with `trap 'rm -rf "$tmpdir"' EXIT` and temp files from `mktemp`, never fixed names in `/tmp`.
- **Idempotence**: safe to run twice (`mkdir -p`, checking before creating).
- **Locking** for cron jobs that mustn't overlap (`flock`).
- **Logging** with timestamps, and a dry-run mode for destructive actions.
- `shellcheck` in CI to catch quoting and portability bugs.

And know when to stop: once a script needs data structures, real error handling or more than a couple of hundred lines, Python is usually the better tool.
:::

:::interview
id: grep-regex
kind: concept
q: What's the difference between basic, extended and Perl-compatible regular expressions in `grep`?
---
- **Basic** (`grep`): `+ ? | ( ) { }` are literal unless backslash-escaped (`\+`, `\(`), a historical quirk.
- **Extended** (`grep -E`): `+ ? | ( ) { }` are operators directly, so `grep -E 'error|warn'` works. This is what most people expect.
- **Perl-compatible** (`grep -P`, GNU only): adds `\d`, `\w`, lookaheads `(?=...)`, non-greedy `*?` and more.

Other useful flags: `-i` (ignore case), `-v` (invert), `-w` (whole words), `-o` (print only the match), `-c` (count), `-r` (recurse), `-F` (fixed string: no regex at all, fastest and safest for literal text containing dots or brackets).
:::

:::interview
id: disk-full
kind: scenario
q: A server's disk is 100% full. Walk through how you find and fix it.
---
1. `df -h` to confirm which filesystem is full (and `df -i`: running out of **inodes** looks the same, with millions of tiny files).
2. `du -xh --max-depth=1 / | sort -h` (and drill down) to find the big directories; `-x` stays on one filesystem.
3. Typical culprits: logs (`/var/log`, application logs without rotation), Docker images and build cache (`docker system df`, `docker system prune`), package caches, core dumps, old backups.
4. If `du` shows less than `df`, a process is holding a **deleted** file open: `lsof +L1` finds it. The space is freed only when the process closes it (restart it, or truncate via `/proc/<pid>/fd/<n>`).
5. Free space safely: truncate a live log with `: > app.log` instead of deleting it.
6. Prevent recurrence: `logrotate`, retention limits, alerts at 80%, and Docker log size limits.
:::

:::interview
id: exit-codes
kind: concept
q: How do `&&`, `||` and `if` use exit codes, and what's the trap in `cmd && echo ok || echo failed`?
---
Every command returns an exit status: 0 is success, anything else is failure. `a && b` runs `b` only if `a` succeeded; `a || b` runs `b` only if `a` failed; `if cmd; then` branches on `cmd`'s status (so `if grep -q pattern file` needs no `[ ]`).

The trap: `a && b || c` is **not** if/else. If `a` succeeds but `b` fails, `c` runs too. `echo` rarely fails, so `cmd && echo ok || echo failed` usually works, but with a real command in the middle (`deploy && notify || rollback`), a failed `notify` triggers a rollback of a successful deploy. Use a real `if ... then ... else ... fi` when the branches matter.
:::
