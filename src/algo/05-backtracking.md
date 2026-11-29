---
id: algo-backtracking
title: Backtracking
summary: Searching every possibility without writing every loop by hand: the choose, explore, unchoose template, generating subsets, permutations and combinations, pruning branches that can't succeed, constraint problems like N-queens and scheduling, the exponential cost, and copying the path at the right moment.
minutes: 45
requires: algo-recursion
---
> [!project] Taskboard, step 5: sprint assignment
> A sprint has tasks, each needing a skill and some hours, and members with skills and a capacity in hours. Is there a way to give every task to someone who has the skill, without anyone going over capacity? There's no formula: you have to search. This step writes `assign` with **backtracking**, pruning any partial assignment that's already impossible.

## Searching a tree of choices

Some problems ask you to find (or count, or list) **every arrangement** that satisfies some rules: all subsets of tasks that fit in a sprint, every order to present demos in, every way to fill a schedule. You make a sequence of choices, and each choice opens up further choices: a **tree of decisions**.

```
choose task A?          yes                       no
                     /       \                 /       \
choose task B?     yes        no             yes        no
                  /   \      /   \          /   \      /   \
choose C?       y     n    y     n        y     n    y     n
               ABC   AB   AC     A       BC     B    C    {}
```

**Backtracking** walks this tree depth-first: make a choice, explore everything that follows from it, then **undo** the choice and try the next one. Undoing is the "back" in backtracking.

## The template

```python
def backtrack(path, choices):
    if is_complete(path):
        record(path[:])              # a COPY: path keeps changing
        return
    for c in choices_now(path):
        if not allowed(path, c):     # pruning
            continue
        path.append(c)               # choose
        backtrack(path, choices)     # explore
        path.pop()                   # unchoose
```

Almost every backtracking solution is this shape. What changes is what counts as complete, what the choices are at each step, and which choices are allowed.

## Subsets

For each element, there are two choices: leave it out or put it in. Here the recursion moves through the elements by index:

```python run
def subsets(items):
    out, path = [], []
    def go(i):
        if i == len(items):
            out.append(path[:])
            return
        go(i + 1)                    # leave items[i] out
        path.append(items[i])        # put it in
        go(i + 1)
        path.pop()                   # undo
    go(0)
    return out

print(subsets(["bug", "ux", "api"]))
```

n elements give 2ⁿ subsets, and copying each costs up to n: **O(n · 2ⁿ)**. That's fine for 20 elements (about a million subsets) and hopeless for 60.

## Permutations

A **permutation** is an ordering. At each position, choose any element not yet used:

```python run
def orders(people):
    out, path, used = [], [], [False] * len(people)
    def go():
        if len(path) == len(people):
            out.append(path[:])
            return
        for i, p in enumerate(people):
            if used[i]:
                continue
            used[i] = True; path.append(p)
            go()
            path.pop(); used[i] = False
    go()
    return out

for o in orders(["ana", "ben", "chen"]):
    print(o)
```

n elements have n! orderings: 3,628,800 for 10, 2.4 × 10¹⁸ for 20. Permutations get out of hand even faster than subsets.

The standard library generates both without recursion: `itertools.combinations(items, k)`, `itertools.permutations(items)` and `itertools.product(...)`. Use them when you just need the raw list. Write backtracking yourself when you need to **prune**.

> [!mistake] Recording `path` instead of a copy
> `out.append(path)` appends a reference to the **same** list object every time. By the end, backtracking has popped everything off it, so `out` is a list of identical empty lists. Record `path[:]` (or `list(path)`, or `tuple(path)`).

## Pruning

The real power of backtracking over brute force is **pruning**: as soon as a partial choice can't lead to a valid complete answer, stop exploring that branch. A single pruned node near the root removes a whole subtree.

Finding combinations of task estimates that add up to exactly the sprint's capacity:

```python run
def fill_exactly(estimates, cap):
    estimates = sorted(estimates)
    out, path = [], []
    def go(start, remaining):
        if remaining == 0:
            out.append(path[:])
            return
        for i in range(start, len(estimates)):
            if i > start and estimates[i] == estimates[i - 1]:
                continue                  # same value at this level: skip duplicate combos
            if estimates[i] > remaining:
                break                     # sorted: everything after is too big too
            path.append(estimates[i])
            go(i + 1, remaining - estimates[i])
            path.pop()
    go(0, cap)
    return out

print(fill_exactly([5, 3, 2, 3, 8, 1], 8))
```

Two prunes here. `break` when an estimate exceeds what's left: because the list is sorted, every later estimate is too big too. And `continue` past a value equal to the previous one at the same level, so `[3, 5]` isn't produced twice from the two 3s.

> [!whynot] Why not generate everything and filter?
> `[c for r in range(n + 1) for c in combinations(est, r) if sum(c) == cap]` is correct and short, and for 15 estimates (32,768 subsets) it's fine. But it always visits all 2ⁿ subsets, even when almost all of them blow past the capacity after two or three items. Pruning cuts those branches at the first item that makes them impossible, and on real constraint problems that's the difference between milliseconds and centuries. The other reason is memory: generating and storing every candidate first can be far bigger than the answers.

## Constraint problems

Puzzles and scheduling problems are backtracking with stronger rules. The classic is **N-queens**: place n queens on an n × n chessboard so none attack each other (no two in the same row, column or diagonal). Place one queen per row; for each row, try every column that isn't attacked; backtrack when a row has no safe column.

```python run
def n_queens(n):
    cols, diag1, diag2 = set(), set(), set()
    count = 0
    def go(row):
        nonlocal count
        if row == n:
            count += 1
            return
        for c in range(n):
            if c in cols or row - c in diag1 or row + c in diag2:
                continue                       # attacked: prune
            cols.add(c); diag1.add(row - c); diag2.add(row + c)
            go(row + 1)
            cols.remove(c); diag1.remove(row - c); diag2.remove(row + c)
    go(0)
    return count

print([n_queens(n) for n in range(1, 9)])
```

The sets make each "is this square attacked?" check O(1). Cells on the same "\\" diagonal share `row - col`; on the same "/" diagonal they share `row + col`.

Sudoku solvers, timetabling, register allocation in compilers and configuration tools all work this way, often with smarter choice ordering: try the variable with the **fewest** remaining options first, so dead ends are discovered early.

> [!deep] From backtracking to SAT solvers
> The "fewest options first" rule is called the **minimum remaining values** heuristic, and checking constraints as soon as a variable is set (rather than only at the end) is **forward checking**. Industrial **SAT solvers**, which decide whether a huge Boolean formula can be made true, are backtracking at heart (the DPLL algorithm) with two big additions: **unit propagation** (when a clause has one unassigned variable left, its value is forced) and **conflict-driven clause learning** (when a branch fails, record *why* as a new clause so the same mistake is never explored again, and jump back several levels at once). Modern solvers handle formulas with millions of variables and are used to verify chips, find bugs in software and solve dependency resolution: `apt`, `conda` and `pip`'s resolver all face this kind of problem.

:::quiz
q: What are the three steps inside a backtracking loop?
+ choose, explore (recurse), unchoose
- sort, search, return
- push, pop, peek
- divide, conquer, combine
why: Undoing the choice restores the state for the next option.
:::

:::quiz
q: How many subsets does a set of 10 elements have?
- 10
- 100
+ 1,024
- 3,628,800
why: 2 choices per element: 2¹⁰. (3,628,800 is 10!, the number of orderings.)
:::

:::quiz
q: `out.append(path)` is used instead of `out.append(path[:])`. What does `out` contain at the end?
- every correct answer
+ many references to the same list, which backtracking has emptied
- only the last answer
- an error
why: All entries are the same object, and every choice was popped off it.
:::

:::quiz
q: What does pruning do?
- removes duplicate answers after the search
+ stops exploring a branch as soon as it can't lead to a valid answer
- sorts the answers
- caches results of repeated calls
why: One pruned node removes its whole subtree.
:::

:::quiz
q: In N-queens, two squares `(r1, c1)` and `(r2, c2)` are on the same "\\" diagonal when:
- `r1 + c1 == r2 + c2`
+ `r1 - c1 == r2 - c2`
- `r1 == c2`
- `c1 - c2 == 1`
why: Moving down-right adds one to both row and column, so their difference stays the same.
:::

:::exercise
id: algo-bt-subsets
level: 2
title: Every label combination
mode: python
---
Write `label_sets(labels)` that returns every subset of the list `labels` (all elements distinct), each as a list keeping the original order of the labels, with the subsets in this order: for each label, subsets **without** it come before subsets **with** it, deciding labels from first to last. Use backtracking, not `itertools`.

`label_sets(["a", "b"])` is `[[], ["b"], ["a"], ["a", "b"]]`.
---starter
def label_sets(labels):
    pass
---test
label_sets(["a", "b"])
---test
label_sets([])
---test
label_sets(["bug", "ux", "api"])
---hint
`go(i)`: if `i == len(labels)`, record a copy of the path. Otherwise call `go(i + 1)` without `labels[i]`, then append it, call `go(i + 1)` again, and pop.
---solution
def label_sets(labels):
    out, path = [], []

    def go(i):
        if i == len(labels):
            out.append(path[:])
            return
        go(i + 1)
        path.append(labels[i])
        go(i + 1)
        path.pop()

    go(0)
    return out
---explain
Each label is a yes/no decision, so the recursion tree has 2ⁿ leaves, one per subset. Recording `path[:]` matters: the same `path` list is reused and changed throughout.
---mistake
itertools|combinations\(
The exercise is to write the choose / explore / unchoose recursion yourself.
:::

:::exercise
id: algo-bt-orders
level: 2
title: Demo day running orders
mode: python
---
Write `running_orders(teams)` that returns every ordering of the teams (all distinct) as lists. Generate them by choosing, for each position, the unused teams in their original list order, so the result comes out in the same order as `itertools.permutations` (but don't use it).
---starter
def running_orders(teams):
    pass
---test
running_orders(["api", "ux", "ops"])
---test
running_orders(["solo"])
---test
running_orders([])
---test
len(running_orders(list("abcdef")))
---hint
Keep `path` and a `used` list of booleans. When `path` is as long as `teams`, record a copy.
---hint
Loop over the indexes in order; skip used ones; mark, append, recurse, then pop and unmark.
---solution
def running_orders(teams):
    out, path, used = [], [], [False] * len(teams)

    def go():
        if len(path) == len(teams):
            out.append(path[:])
            return
        for i, t in enumerate(teams):
            if used[i]:
                continue
            used[i] = True
            path.append(t)
            go()
            path.pop()
            used[i] = False

    go()
    return out
---explain
n choices for the first slot, n − 1 for the second, …: n! orderings, each copied in O(n). The empty list has exactly one ordering, the empty one, which is why `running_orders([])` is `[[]]`.
---mistake
itertools|permutations\(
Write the recursion yourself here; `itertools.permutations` is what you'd use in production code.
:::

:::exercise
id: algo-bt-fill
level: 3
title: Fill the sprint exactly
mode: python
limit: 2
---
Write `exact_fills(estimates, cap)` that returns every **combination** of estimates (each estimate used at most once; the list may contain repeats) that sums to exactly `cap`. Each combination is a list in ascending order, the list of combinations is in ascending (lexicographic) order, and no combination appears twice.
---starter
def exact_fills(estimates, cap):
    pass
---test
exact_fills([5, 3, 2, 3, 8, 1], 8)
---test
exact_fills([2, 2, 2], 4)
---test
exact_fills([9], 4)
---test
exact_fills([], 0)
---test
# efficiency: 40 estimates, pruning keeps it fast
len(exact_fills([(i * 7) % 23 + 5 for i in range(40)], 30))
---hint
Sort first. `go(start, remaining)`: if `remaining == 0`, record. Loop `i` from `start`; `break` when `estimates[i] > remaining`.
---hint
To avoid duplicate combinations, skip `estimates[i]` when `i > start` and it equals `estimates[i - 1]`: that value was already tried at this position.
---solution
def exact_fills(estimates, cap):
    est = sorted(estimates)
    out, path = [], []

    def go(start, remaining):
        if remaining == 0:
            out.append(path[:])
            return
        for i in range(start, len(est)):
            if i > start and est[i] == est[i - 1]:
                continue
            if est[i] > remaining:
                break
            path.append(est[i])
            go(i + 1, remaining - est[i])
            path.pop()

    go(0, cap)
    return out
---explain
Sorting makes both prunes possible: `break` once an estimate is too big (all later ones are too), and skipping equal neighbours at the same depth so each distinct combination is built once. Without them, 40 estimates means 2⁴⁰ ≈ 10¹² subsets to check.
---mistake
itertools|combinations\(
Generating all 2ⁿ combinations and filtering can't prune; on 40 estimates it never finishes. Backtrack and stop as soon as a branch overshoots.
:::

:::exercise
id: algo-bt-queens
level: 4
title: Seat the rival teams
mode: python
limit: 3
---
An n × n grid of desks must seat n team leads, one per row, so that no two share a column or a diagonal (so rivals can't see each other's screens). Write `seatings(n)` that returns how many valid seatings exist. `seatings(8)` is 92. It must handle `n = 9` within the time limit.
---starter
def seatings(n):
    pass
---test
[seatings(n) for n in range(1, 7)]
---test
seatings(8)
---test
# efficiency: n = 9
seatings(9)
---hint
Place one lead per row. Keep three sets: used columns, used `row - col` diagonals and used `row + col` diagonals.
---hint
For each column in the current row: skip it if any set contains it; otherwise add to all three, recurse to the next row, and remove from all three.
---solution
def seatings(n):
    cols, d1, d2 = set(), set(), set()
    count = 0

    def go(row):
        nonlocal count
        if row == n:
            count += 1
            return
        for c in range(n):
            if c in cols or row - c in d1 or row + c in d2:
                continue
            cols.add(c)
            d1.add(row - c)
            d2.add(row + c)
            go(row + 1)
            cols.remove(c)
            d1.remove(row - c)
            d2.remove(row + c)

    go(0)
    return count
---explain
Placing one lead per row handles rows by construction; the three sets make each conflict check O(1). Pruning attacked columns immediately is what keeps n = 9 fast: brute force over every placement would be 9⁹ ≈ 387 million boards.
:::

:::exercise
id: algo-bt-debug-copy
level: 2
title: "Debug: a list of empty lists"
mode: python
debug: true
---
`pairs_to_review(tasks)` should return every way to choose **2** tasks for review, as lists in the original order. It returns the right number of results, but every one is `[]`. Fix it.
---starter
def pairs_to_review(tasks):
    out, path = [], []

    def go(start):
        if len(path) == 2:
            out.append(path)
            return
        for i in range(start, len(tasks)):
            path.append(tasks[i])
            go(i + 1)
            path.pop()

    go(0)
    return out
---test
pairs_to_review(["TB-1", "TB-2", "TB-3"])
---test
pairs_to_review(["only"])
---test
len(pairs_to_review(list("abcde")))
---hint
How many different list **objects** does `out` end up holding?
---solution
def pairs_to_review(tasks):
    out, path = [], []

    def go(start):
        if len(path) == 2:
            out.append(path[:])
            return
        for i in range(start, len(tasks)):
            path.append(tasks[i])
            go(i + 1)
            path.pop()

    go(0)
    return out
---explain
`out.append(path)` stores a reference to the one shared `path` list, which every `pop()` empties. Appending `path[:]` stores a snapshot. (The count test passes either way: that's why this bug survives casual testing.)
:::

:::exercise
id: algo-bt-predict
level: 1
title: "Predict: how many orderings?"
mode: answer
placeholder: a number
---
Five teams present on demo day. How many different running orders are there?
---answer
120
---solution
120
---explain
5 choices for first, 4 for second, 3, 2, 1: 5! = 120.
:::

:::exercise
id: proj-algo-05-assign
level: 4
title: "Project 5: sprint assignment"
mode: python
path: algo/assign.py
file: assign.py
limit: 3
---
Write `assign(tasks, members)`:

- `tasks` is a list of `(task_id, skill, hours)`.
- `members` is a list of `(name, skills, capacity)` where `skills` is a set.

Return a dict mapping every task id to a member name such that each task goes to someone with its skill and nobody's total hours exceed their capacity, or `None` if impossible.

To make the answer deterministic: consider tasks in the given order, and for each task try members in the given order; return the **first** complete assignment this search finds. Prune as soon as a task has no member who can take it.
---starter
def assign(tasks, members):
    pass
---test
tasks = [("TB-1", "py", 5), ("TB-2", "py", 4), ("TB-3", "sql", 3)]
members = [("ana", {"py"}, 6), ("ben", {"py", "sql"}, 8)]
assign(tasks, members)
---test
assign([("TB-1", "go", 1)], [("ana", {"py"}, 10)])
---test
assign([("a", "py", 5), ("b", "py", 5)], [("ana", {"py"}, 6), ("ben", {"py"}, 4)])
---test
assign([], [("ana", {"py"}, 1)])
---test
# efficiency: 16 tasks, 4 members, tight capacities
tasks = [(f"T{i}", "py", 3 + i % 3) for i in range(16)]
members = [(f"m{k}", {"py"}, 16) for k in range(4)]
r = assign(tasks, members)
(r is not None, sorted(set(r.values())) if r else None)
---hint
Keep `used = {name: 0}` and `result = {}`. `go(i)`: if `i == len(tasks)`, you're done; return `True`.
---hint
For task `i`, loop over the members; skip those without the skill or without room (`used[name] + hours > capacity`). Assign, recurse; if the recursion returns `True`, return `True`; otherwise undo and try the next member. After the loop, return `False`.
---solution
def assign(tasks, members):
    used = {name: 0 for name, _, _ in members}
    result = {}

    def go(i):
        if i == len(tasks):
            return True
        task_id, skill, hours = tasks[i]
        for name, skills, capacity in members:
            if skill not in skills or used[name] + hours > capacity:
                continue
            used[name] += hours
            result[task_id] = name
            if go(i + 1):
                return True
            used[name] -= hours
            del result[task_id]
        return False

    return dict(result) if go(0) else None
---explain
This is backtracking that stops at the **first** solution: `go` returns `True` all the way up as soon as the last task is placed. The capacity and skill checks prune every branch the moment a member would overflow, so most of the mⁿ possible assignments are never visited. In the third test, `a` first goes to ana, which leaves `b` (5 hours) for ben (capacity 4): impossible. The search backs up and tries ben for `a`, which doesn't fit either, so the answer is `None`. Real schedulers add heuristics such as placing the biggest tasks first, but the skeleton is this.
:::

:::reading
- [itertools](https://docs.python.org/3/library/itertools.html): `combinations`, `permutations` and `product`, with recipes.
- [Backtracking](https://en.wikipedia.org/wiki/Backtracking) and [the eight queens puzzle](https://en.wikipedia.org/wiki/Eight_queens_puzzle) on Wikipedia.
- [Solving every Sudoku puzzle](https://norvig.com/sudoku.html), Peter Norvig: constraint propagation plus backtracking, in a page of Python.
:::
