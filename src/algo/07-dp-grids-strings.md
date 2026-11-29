---
id: algo-dp2
title: "Dynamic programming: grids and strings"
summary: Two-dimensional DP, where a state is a cell or a pair of positions: counting and costing paths through a grid, the longest common subsequence and how diff tools use it, edit distance for typo-tolerant search, reconstructing the answer from the table, and keeping only one row in memory.
minutes: 50
requires: algo-dp
---
> [!project] Taskboard, step 7: "Did you mean…?"
> Searching for "deplyo" finds nothing, even though a task called "deploy" exists. Search should suggest the closest title when there's no exact match. This step computes **edit distance**, the fewest single-character edits between two strings, with a two-dimensional DP table, and uses it to suggest titles.

## When the state needs two numbers

The last lesson's states were one index: the first i days, i items. Many problems need **two**: a position in a grid (row, column), or a position in each of two strings. The recipe doesn't change (state, transition, base cases, order), but the table becomes a grid, and the order is usually "row by row, left to right".

## Paths through a grid

A floor plan is a grid of desks; some cells are blocked (`#`). Moving only **right** or **down**, how many routes lead from the top-left to the bottom-right?

- State: `ways[r][c]` = number of routes from the start to cell (r, c).
- Transition: you arrive from above or from the left, so `ways[r][c] = ways[r-1][c] + ways[r][c-1]` (0 for a blocked cell).
- Base: `ways[0][0] = 1` if it's open.
- Order: row by row, left to right: both dependencies are already filled.

```python run
def routes(grid):
    rows, cols = len(grid), len(grid[0])
    ways = [[0] * cols for _ in range(rows)]
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == "#":
                continue
            if r == 0 and c == 0:
                ways[r][c] = 1
                continue
            up = ways[r - 1][c] if r > 0 else 0
            left = ways[r][c - 1] if c > 0 else 0
            ways[r][c] = up + left
    return ways[-1][-1]

print(routes(["....",
              ".#..",
              "...."]))
```

O(rows × cols). Swap `+` for `min` and add each cell's cost, and the same table gives the **cheapest** path instead of the number of paths.

## Longest common subsequence

Two versions of a task's checklist: what's the longest sequence of lines that appears, in order, in **both**? That's the **longest common subsequence** (LCS), and it's the heart of every diff tool: lines in the LCS are unchanged; everything else was deleted or added.

- State: `L[i][j]` = length of the LCS of the first i items of `a` and the first j items of `b`.
- Transition: if `a[i-1] == b[j-1]`, that item extends the LCS of the shorter prefixes: `L[i-1][j-1] + 1`. Otherwise one of the two last items isn't in the LCS: `max(L[i-1][j], L[i][j-1])`.
- Base: an empty prefix has an empty LCS: `L[0][j] = L[i][0] = 0`.

```python run
def lcs(a, b):
    L = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            if a[i - 1] == b[j - 1]:
                L[i][j] = L[i - 1][j - 1] + 1
            else:
                L[i][j] = max(L[i - 1][j], L[i][j - 1])
    return L[-1][-1]

old = ["write spec", "build API", "add tests", "deploy"]
new = ["write spec", "design schema", "build API", "deploy", "announce"]
print(lcs(old, new))
```

Note it's a **subsequence** (in order, gaps allowed), not a substring (contiguous). O(len(a) × len(b)).

## Reconstructing the diff

The table's length isn't the diff itself. To get the diff, walk the table and decide at each step which case applied. `difflib` in the standard library produces diffs this way (with a different matching heuristic, tuned for readable output):

```python run
import difflib

old = ["write spec", "build API", "add tests", "deploy"]
new = ["write spec", "design schema", "build API", "deploy", "announce"]
for line in difflib.ndiff(old, new):
    if not line.startswith("?"):
        print(line)
```

You'll build your own in the exercises.

## Edit distance

The **edit distance** (Levenshtein distance) between two strings is the fewest single-character **insertions**, **deletions** and **substitutions** that turn one into the other. "deplyo" → "deploy" is 2 (substitute y→o, o→y); "kitten" → "sitting" is 3.

- State: `D[i][j]` = edit distance between the first i characters of `s` and the first j of `t`.
- Transition: if the last characters match, no edit is needed for them: `D[i-1][j-1]`. Otherwise take the cheapest of:
  - **substitute** the last character: `D[i-1][j-1] + 1`;
  - **delete** `s`'s last character: `D[i-1][j] + 1`;
  - **insert** `t`'s last character: `D[i][j-1] + 1`.
- Base: turning a prefix into the empty string deletes everything: `D[i][0] = i`, and `D[0][j] = j` (insert everything).

```python run
def edit_distance(s, t):
    D = [[0] * (len(t) + 1) for _ in range(len(s) + 1)]
    for i in range(len(s) + 1):
        D[i][0] = i
    for j in range(len(t) + 1):
        D[0][j] = j
    for i in range(1, len(s) + 1):
        for j in range(1, len(t) + 1):
            if s[i - 1] == t[j - 1]:
                D[i][j] = D[i - 1][j - 1]
            else:
                D[i][j] = 1 + min(D[i - 1][j - 1], D[i - 1][j], D[i][j - 1])
    return D[-1][-1]

print(edit_distance("deplyo", "deploy"), edit_distance("kitten", "sitting"), edit_distance("", "abc"))
```

> [!mistake] Base cases of zero
> If the first row and column are left at 0, the table thinks "abc" can become "" for free, and every distance comes out too small. The border cells are the cost of building or erasing a whole prefix: `D[i][0] = i` and `D[0][j] = j`.

> [!whynot] Why not just compare letters position by position?
> Counting positions where the letters differ (the **Hamming distance**) only works for strings of equal length, and one missing character shifts everything after it: "deploy" vs "deloy" differs in 4 positions but is 1 deletion apart. Edit distance allows insertions and deletions, so it measures what a human means by "one typo". The price is O(m × n) instead of O(n).

## One row at a time

Each row of these tables only reads the row above (and its own left neighbour). Keeping two rows, or one row plus a saved diagonal value, cuts memory from O(m × n) to O(n), which matters when comparing long strings: two 100,000-line files would need a 10¹⁰-cell table. The catch: with only one row you can compute the **distance** but not reconstruct the **edits**; that needs the full table, or Hirschberg's divide-and-conquer trick, which recovers the path in linear memory.

> [!deep] How git diff actually works
> Git doesn't run the O(m × n) LCS table. Its default diff is **Myers' algorithm** (1986), which searches for the shortest edit script by exploring "furthest reaching" paths diagonal by diagonal, in O((m + n) × d) time, where d is the number of differences. Since most diffs are small, that's close to linear. `git diff --patience` and `--histogram` first anchor on lines that occur exactly once in both files, which produces more readable diffs for code (functions don't get interleaved). Spell checkers, meanwhile, avoid computing edit distance against every dictionary word with structures like BK-trees or by generating all strings one or two edits away and looking them up in a set.

:::quiz
q: In the grid-routes table, why is the order "row by row, left to right" valid?
- it's the only order Python allows
+ each cell depends only on the cell above and the cell to its left, which are already filled
- it visits blocked cells first
- any order works
why: A valid order fills every dependency before the cell that needs it.
:::

:::quiz
q: What's the difference between a subsequence and a substring?
+ a subsequence keeps order but may skip items; a substring must be contiguous
- they are the same
- a substring may skip items
- a subsequence must be sorted
why: "ace" is a subsequence of "abcde" but not a substring.
:::

:::quiz
q: What is the edit distance from "kitten" to "sitting"?
- 2
+ 3
- 4
- 7
why: k→s, e→i, and insert g.
:::

:::quiz
q: Why are `D[i][0] = i` and `D[0][j] = j` the base cases for edit distance?
- because distances can't be zero
+ turning i characters into an empty string takes i deletions, and building j characters from nothing takes j insertions
- they mark the diagonal
- to avoid index errors
why: The border is the cost against an empty prefix.
:::

:::exercise
id: algo-dp2-routes
level: 2
title: Routes across the office
mode: python
---
`grid` is a list of equal-length strings: `.` is open, `#` is blocked. Moving only right or down, write `routes(grid)` that returns how many routes lead from the top-left cell to the bottom-right cell. If either corner is blocked, the answer is 0.
---starter
def routes(grid):
    pass
---test
routes(["....", ".#..", "...."])
---test
routes(["..", ".."])
---test
routes(["#."])
---test
routes([".", "#", "."])
---test
routes(["." * 12] * 12)
---hint
`ways[r][c] = ways[r-1][c] + ways[r][c-1]`, treating out-of-grid and blocked cells as 0. Start with `ways[0][0] = 1` when it's open.
---solution
def routes(grid):
    rows, cols = len(grid), len(grid[0])
    ways = [[0] * cols for _ in range(rows)]
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == "#":
                continue
            if r == 0 and c == 0:
                ways[r][c] = 1
                continue
            up = ways[r - 1][c] if r > 0 else 0
            left = ways[r][c - 1] if c > 0 else 0
            ways[r][c] = up + left
    return ways[-1][-1]
---explain
Every cell is computed once from two neighbours: O(rows × cols). Plain recursion would recount the same partial routes exponentially often: a 12 × 12 grid has 705,432 routes. A blocked bottom-right cell is skipped, so it stays 0.
:::

:::exercise
id: algo-dp2-cheapest
level: 2
title: The cheapest route
mode: python
limit: 2
---
`cost[r][c]` is the effort of passing through cell (r, c) (all non-negative). Moving only right or down from the top-left to the bottom-right, write `cheapest(cost)` that returns the smallest total effort, **including** both corner cells.
---starter
def cheapest(cost):
    pass
---test
cheapest([[1, 3, 1], [1, 5, 1], [4, 2, 1]])
---test
cheapest([[7]])
---test
cheapest([[1, 2, 3]])
---test
# efficiency: a 400 × 400 grid
cheapest([[(r * 31 + c * 17) % 10 for c in range(400)] for r in range(400)])
---hint
`best[r][c] = cost[r][c] + min(best from above, best from the left)`. The first row can only be reached from the left, and the first column only from above.
---solution
def cheapest(cost):
    rows, cols = len(cost), len(cost[0])
    best = [[0] * cols for _ in range(rows)]
    for r in range(rows):
        for c in range(cols):
            if r == 0 and c == 0:
                best[r][c] = cost[0][0]
            elif r == 0:
                best[r][c] = cost[r][c] + best[r][c - 1]
            elif c == 0:
                best[r][c] = cost[r][c] + best[r - 1][c]
            else:
                best[r][c] = cost[r][c] + min(best[r - 1][c], best[r][c - 1])
    return best[-1][-1]
---explain
O(rows × cols), 160,000 cells here. Greedily stepping to the cheaper neighbour each time fails on the first test: from 1, stepping right to 3 looks worse than down to 1, but the down route leads through 4 or 5.
:::

:::exercise
id: algo-dp2-diff
level: 4
title: A line diff
mode: python
limit: 3
---
Write `diff(old, new)` for two lists of lines, returning a list of strings: unchanged lines prefixed with `"  "`, removed lines with `"- "` and added lines with `"+ "`, using a longest common subsequence.

To make the output unique, build `L[i][j]` = LCS length of the **suffixes** `old[i:]` and `new[j:]`, then walk from `i = j = 0`: if `old[i] == new[j]`, emit `"  " + old[i]` and advance both; else if `L[i + 1][j] >= L[i][j + 1]`, emit `"- " + old[i]` and advance i; else emit `"+ " + new[j]` and advance j. When one list runs out, emit the rest of the other.
---starter
def diff(old, new):
    pass
---test
diff(["write spec", "build API", "add tests", "deploy"], ["write spec", "design schema", "build API", "deploy", "announce"])
---test
diff([], ["a"])
---test
diff(["a", "b"], ["a", "b"])
---test
diff(["x"], ["y"])
---test
# efficiency: two 400-line files
old = [f"line {(i * 7) % 50}" for i in range(400)]
new = [f"line {(i * 11) % 50}" for i in range(400)]
d = diff(old, new)
(len(d), sum(1 for x in d if x.startswith("  ")), d[:2])
---hint
`L = [[0] * (len(new) + 1) for _ in range(len(old) + 1)]`, filled with i from `len(old) - 1` down to 0 and j from `len(new) - 1` down to 0: equal lines give `L[i+1][j+1] + 1`, otherwise `max(L[i+1][j], L[i][j+1])`.
---hint
Suffix tables let the walk go forward from the start, which produces the diff in reading order.
---solution
def diff(old, new):
    n, m = len(old), len(new)
    L = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(n - 1, -1, -1):
        for j in range(m - 1, -1, -1):
            if old[i] == new[j]:
                L[i][j] = L[i + 1][j + 1] + 1
            else:
                L[i][j] = max(L[i + 1][j], L[i][j + 1])
    out, i, j = [], 0, 0
    while i < n and j < m:
        if old[i] == new[j]:
            out.append("  " + old[i])
            i += 1
            j += 1
        elif L[i + 1][j] >= L[i][j + 1]:
            out.append("- " + old[i])
            i += 1
        else:
            out.append("+ " + new[j])
            j += 1
    out.extend("- " + x for x in old[i:])
    out.extend("+ " + x for x in new[j:])
    return out
---explain
The table costs O(n × m); the walk is O(n + m). At each step the walk follows a move that keeps the remaining LCS as long as possible, so the unchanged lines form a longest common subsequence and the diff is as short as it can be. Preferring deletions on ties (`>=`) is a convention: unified diffs show removed lines before added ones.
---mistake
difflib
`difflib` would do it, but the exercise is to build the LCS table and walk it yourself.
:::

:::exercise
id: algo-dp2-edit
level: 3
title: Edit distance
mode: python
limit: 3
---
Write `edit_distance(s, t)`: the fewest single-character insertions, deletions and substitutions turning `s` into `t`. Keep only **two rows** of the table in memory.
---starter
def edit_distance(s, t):
    pass
---test
edit_distance("deplyo", "deploy")
---test
edit_distance("kitten", "sitting")
---test
edit_distance("", "abc")
---test
edit_distance("same", "same")
---test
# efficiency: two 600-character strings
a = "".join("abcde"[(i * 7) % 5] for i in range(600))
b = "".join("abcde"[(i * 11) % 5] for i in range(600))
edit_distance(a, b)
---hint
`prev = list(range(len(t) + 1))` is row 0. For each i, start `cur = [i]` and fill `cur[j]` from `prev[j - 1]`, `prev[j]` and `cur[j - 1]`.
---solution
def edit_distance(s, t):
    prev = list(range(len(t) + 1))
    for i in range(1, len(s) + 1):
        cur = [i] + [0] * len(t)
        for j in range(1, len(t) + 1):
            if s[i - 1] == t[j - 1]:
                cur[j] = prev[j - 1]
            else:
                cur[j] = 1 + min(prev[j - 1], prev[j], cur[j - 1])
        prev = cur
    return prev[-1]
---explain
Row i only needs row i − 1 and the cells to its left in the same row, so two rows suffice: O(m × n) time, O(n) memory. `cur = [i] + …` is the base case `D[i][0] = i` for each row; `range(len(t) + 1)` is `D[0][j] = j`.
---mistake
\[\s*\[\s*0\s*\]\s*\*\s*\(?\s*len\(\s*t\s*\)\s*\+\s*1\s*\)?\s*for
The full table works, but only the previous row is ever read. Keep two rows to use O(n) memory.
:::

:::exercise
id: algo-dp2-debug-border
level: 2
title: "Debug: typos for free"
mode: python
debug: true
---
`distance(s, t)` should be the edit distance, but it claims `"abc"` and `""` are 0 edits apart. Fix it.
---starter
def distance(s, t):
    D = [[0] * (len(t) + 1) for _ in range(len(s) + 1)]
    for i in range(1, len(s) + 1):
        for j in range(1, len(t) + 1):
            if s[i - 1] == t[j - 1]:
                D[i][j] = D[i - 1][j - 1]
            else:
                D[i][j] = 1 + min(D[i - 1][j - 1], D[i - 1][j], D[i][j - 1])
    return D[-1][-1]
---test
distance("abc", "")
---test
distance("deplyo", "deploy")
---test
distance("ab", "xaby")
---test
distance("", "")
---hint
What should `D[i][0]` be, the cost of turning the first i characters of `s` into an empty string?
---solution
def distance(s, t):
    D = [[0] * (len(t) + 1) for _ in range(len(s) + 1)]
    for i in range(len(s) + 1):
        D[i][0] = i
    for j in range(len(t) + 1):
        D[0][j] = j
    for i in range(1, len(s) + 1):
        for j in range(1, len(t) + 1):
            if s[i - 1] == t[j - 1]:
                D[i][j] = D[i - 1][j - 1]
            else:
                D[i][j] = 1 + min(D[i - 1][j - 1], D[i - 1][j], D[i][j - 1])
    return D[-1][-1]
---explain
The first column and row are the cost against an empty prefix: i deletions or j insertions. Left at 0, they make prefixes free to erase or create, so every distance that involves dropping or adding characters at the start comes out too small.
:::

:::exercise
id: algo-dp2-predict
level: 1
title: "Predict: the LCS"
mode: answer
placeholder: a number
---
What is the length of the longest common subsequence of `"ABCBDAB"` and `"BDCABA"`?
---answer
4
---answer
four
---solution
4
---explain
"BCBA" (or "BDAB", or "BCAB") appears in order in both. No common subsequence of length 5 exists; the DP table's bottom-right cell is 4.
:::

:::exercise
id: proj-algo-07-didyoumean
level: 3
title: "Project 7: Did you mean…?"
mode: python
path: algo/did_you_mean.py
file: did_you_mean.py
limit: 3
---
Write `suggest(query, titles, max_edits=2)`:

- Compare case-insensitively (lowercase both sides).
- If some title matches the query exactly (ignoring case), return `None`: there's nothing to suggest.
- Otherwise return the title (in its original case) with the smallest edit distance to the query, if that distance is at most `max_edits`. Break ties by the alphabetically smaller lowercase title. Return `None` if no title is close enough.

Include your own `edit_distance` (two-row version). As a speed-up, skip any title whose length differs from the query's by more than `max_edits`: it can't be close enough.
---starter
def edit_distance(s, t):
    pass


def suggest(query, titles, max_edits=2):
    pass
---test
suggest("deplyo", ["Deploy", "Design", "Docs"])
---test
suggest("Deploy", ["deploy", "design"])
---test
suggest("xyz", ["Deploy", "Design"])
---test
suggest("dsign", ["design", "resign", "Deign"])
---test
# efficiency: 2,000 titles
titles = [f"task {i}" for i in range(2_000)]
suggest("tsak 1432", titles)
---hint
`edit_distance` is the two-row DP from the exercise above.
---hint
Track `(distance, title.lower(), title)` for the best candidate; tuples compare by distance first, then the lowercase title.
---solution
def edit_distance(s, t):
    prev = list(range(len(t) + 1))
    for i in range(1, len(s) + 1):
        cur = [i] + [0] * len(t)
        for j in range(1, len(t) + 1):
            if s[i - 1] == t[j - 1]:
                cur[j] = prev[j - 1]
            else:
                cur[j] = 1 + min(prev[j - 1], prev[j], cur[j - 1])
        prev = cur
    return prev[-1]


def suggest(query, titles, max_edits=2):
    q = query.lower()
    best = None
    for title in titles:
        t = title.lower()
        if t == q:
            return None
        if abs(len(t) - len(q)) > max_edits:
            continue
        d = edit_distance(q, t)
        if d <= max_edits and (best is None or (d, t) < best[:2]):
            best = (d, t, title)
    return best[2] if best else None
---explain
Each comparison is O(|q| × |t|). The length filter is safe because changing the length by k needs at least k insertions or deletions, and it skips most of a large title list cheaply. In the fourth test, "design" and "Deign" are both 1 edit from "dsign"; "deign" < "design" alphabetically, so it wins.
---mistake
difflib|get_close_matches
`difflib.get_close_matches` uses a different similarity measure, not edit distance. Write the DP.
:::

:::reading
- [difflib](https://docs.python.org/3/library/difflib.html) in the Python library reference.
- [An O(ND) difference algorithm and its variations](http://www.xmailserver.org/diff2.pdf), Eugene Myers (1986): the algorithm behind `git diff`.
- [How to write a spelling corrector](https://norvig.com/spell-correct.html), Peter Norvig: edit distance one and two, in a page of Python.
:::
