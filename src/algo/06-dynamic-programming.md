---
id: algo-dp
title: Dynamic programming
summary: Solving a problem from the answers to its smaller versions, stored so each is computed once. Overlapping subproblems and optimal substructure, top-down memoization vs bottom-up tables, a four-step recipe (state, transition, base cases, order), the classic one-dimensional problems, 0/1 knapsack, reconstructing the choices, and saving memory.
minutes: 55
requires: algo-recursion, algo-backtracking
---
> [!project] Taskboard, step 6: sprint planning
> The sprint has 40 hours. Each candidate task has an estimate and a value (how much the customer cares). Which tasks give the most value without going over 40 hours? Trying every subset is 2ⁿ. This step solves it with **dynamic programming**, the 0/1 knapsack, and reports both the best value and which tasks to pick.

## What dynamic programming is

The recursion lesson ended with `fib`: plain recursion took about 1.6ⁿ calls because it solved the same subproblems again and again, and caching each answer made it O(n). **Dynamic programming** (DP) is that idea made into a method. It applies when a problem has two properties:

- **Optimal substructure**: the best answer to the problem can be built from the best answers to smaller versions of it.
- **Overlapping subproblems**: those smaller versions come up many times.

Divide and conquer (merge sort) has the first property but not the second: its halves never overlap, so there's nothing to cache. Backtracking explores a tree of choices; when different branches lead to the **same** remaining problem, DP collapses them into one.

(The name is historical. Richard Bellman chose "dynamic programming" in the 1950s partly because it sounded impressive to funding committees. "Programming" meant planning, as in a TV programme, not code.)

## Two ways to write it

**Top-down (memoization)**: write the natural recursion, then cache results. You only compute the subproblems you actually need.

**Bottom-up (tabulation)**: fill a table from the smallest subproblems upward, in an order where everything a cell needs is already filled. No recursion, so no depth limit, and often less overhead.

The on-call problem: each day has a value for being on call, but nobody can be on call two days in a row. What's the most value you can collect?

```python run
from functools import cache

values = [3, 10, 3, 1, 2, 9]

@cache
def best_from(i):                       # top-down: best total using days i, i+1, …
    if i >= len(values):
        return 0
    return max(best_from(i + 1),                 # skip day i
               values[i] + best_from(i + 2))     # take day i, so skip day i+1
print(best_from(0))

def best_table(values):                 # bottom-up: best[i] = best total using days 0..i-1
    best = [0] * (len(values) + 1)
    for i in range(1, len(values) + 1):
        take = values[i - 1] + (best[i - 2] if i >= 2 else 0)
        best[i] = max(best[i - 1], take)
    return best[-1]
print(best_table(values))
```

Both are O(n). Top-down is often easier to get right first; bottom-up is what you optimize into.

## A four-step recipe

1. **State**: what does a subproblem look like, and what does its answer mean? Write it as a sentence: "`best[i]` is the most value collectable from the first i days." Most of the difficulty of DP is choosing this.
2. **Transition**: how does a state's answer follow from smaller states? Usually by considering the **last decision**: "on day i, either I'm on call (then not on day i − 1) or I'm not."
3. **Base cases**: the smallest states, answered directly: `best[0] = 0`.
4. **Order**: fill states so every dependency comes first (here, increasing i). Then the answer is some particular state: `best[n]`.

The cost is (number of states) × (work per transition).

> [!mistake] A state that forgets something the future needs
> If the transition needs to know something your state doesn't record, the DP gives wrong answers silently. For on-call, "best total for the first i days" works only because the transition looks back two days explicitly. A problem with "no more than 3 days in a row" needs the state to include how many consecutive days you've just worked. When stuck, ask: what does the rest of the problem need to know about the choices I've made so far?

## Fewest blocks: coin change

Meetings are booked in blocks of 15, 30 and 50 minutes (it's an odd calendar). What's the fewest blocks that add up to exactly n minutes?

- State: `fewest[m]` = fewest blocks summing to exactly m minutes (infinity if impossible).
- Transition: the last block is some size b, so `fewest[m] = 1 + min(fewest[m - b])` over sizes b ≤ m.
- Base: `fewest[0] = 0`.

```python run
def fewest_blocks(minutes, sizes):
    INF = float("inf")
    fewest = [0] + [INF] * minutes
    for m in range(1, minutes + 1):
        for b in sizes:
            if b <= m and fewest[m - b] + 1 < fewest[m]:
                fewest[m] = fewest[m - b] + 1
    return fewest[minutes] if fewest[minutes] != INF else -1

print(fewest_blocks(60, [15, 30, 50]))     # 30 + 30
print(fewest_blocks(65, [15, 30, 50]))     # 50 + 15
print(fewest_blocks(70, [15, 30, 50]))     # impossible in 15-minute steps
```

Greedy ("take the biggest block that fits") gets 60 wrong: 50 first leaves 10, which nothing fills. DP considers every last block. O(minutes × number of sizes).

## Counting ways

Counting is DP too: replace `min` with `+`. "How many ways to make 60 minutes from blocks of 15 and 30, if order doesn't matter?" Loop over sizes in the **outer** loop, so each combination is counted once, in one canonical order:

```python run
def ways(minutes, sizes):
    count = [1] + [0] * minutes          # one way to make 0: no blocks
    for b in sizes:                      # sizes outside: combinations, not orderings
        for m in range(b, minutes + 1):
            count[m] += count[m - b]
    return count[minutes]

print(ways(60, [15, 30]))   # 15×4, 15×2+30, 30×2
```

Swap the loops (minutes outside, sizes inside) and you count **orderings**: 15+30+15 and 15+15+30 become different. Both are useful; know which one you're asked for.

## The best stretch: maximum subarray

Taskboard records, for each day, how many more tasks were closed than opened. Some days are negative. What's the best **stretch of consecutive days**, the one with the largest total? Checking every start and end is O(n²) (and a sliding window doesn't work, because negative numbers mean a longer window can have a smaller total).

- State: `ending_here[i]` = the best total of a run that **ends at** day i (it must include day i).
- Transition: the run either extends the best run ending yesterday, or starts fresh at day i. Start fresh when yesterday's run is negative, since a negative head only hurts: `ending_here[i] = x + max(0, ending_here[i - 1])`.
- Answer: the maximum of `ending_here`, since the best run can end anywhere.

Only the previous value is ever read, so two variables replace the table. This is **Kadane's algorithm**:

```python run
def best_stretch(delta):
    ending_here = best = delta[0]
    for x in delta[1:]:
        ending_here = max(x, ending_here + x)    # extend the run, or start fresh at x
        best = max(best, ending_here)
    return best

print(best_stretch([2, -4, 3, 5, -2, 6, -10, 4]))   # 3 + 5 - 2 + 6 = 12
print(best_stretch([-3, -1, -2]))                    # a run needs at least one day: -1
```

O(n) time, O(1) memory. The run must contain at least one day, so an all-negative list gives its largest (least negative) element, not 0: that's why `best` starts at `delta[0]` and not at 0.

## Longest increasing subsequence

The team's velocity per sprint is `[5, 2, 8, 6, 3, 6, 9, 7]`. What's the longest stretch of sprints, **not necessarily consecutive**, where velocity strictly improved each time? (Here 2, 3, 6, 9 or 2, 6, 7, …: length 4.)

- State: `lis[i]` = length of the longest increasing subsequence **ending at** sprint i.
- Transition: `lis[i] = 1 + max(lis[j] for j < i if v[j] < v[i])`, or 1 if there's no such j.
- Answer: `max(lis)`, since the best subsequence can end anywhere.

```python run
def lis(v):
    best = [1] * len(v)
    for i in range(len(v)):
        for j in range(i):
            if v[j] < v[i] and best[j] + 1 > best[i]:
                best[i] = best[j] + 1
    return max(best, default=0)

print(lis([5, 2, 8, 6, 3, 6, 9, 7]))
```

O(n²). There's an O(n log n) version that keeps, for each length, the smallest possible ending value and binary searches it; you'll write it in the exercises.

## 0/1 knapsack

Items have a weight (hours) and a value; pick a subset with total weight ≤ capacity and the largest total value. Each item is taken at most once: "0/1".

- State: `best[i][c]` = the best value using only the first i items with capacity c.
- Transition: item i is either left out (`best[i-1][c]`) or, if it fits, taken (`value + best[i-1][c - weight]`).
- Base: `best[0][c] = 0`: no items, no value.

```python run
def knapsack(items, cap):              # items: (name, hours, value)
    n = len(items)
    best = [[0] * (cap + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        _, w, v = items[i - 1]
        for c in range(cap + 1):
            best[i][c] = best[i - 1][c]
            if w <= c and v + best[i - 1][c - w] > best[i][c]:
                best[i][c] = v + best[i - 1][c - w]
    # walk back to find which items were taken
    picked, c = [], cap
    for i in range(n, 0, -1):
        if best[i][c] != best[i - 1][c]:       # value changed: item i was taken
            picked.append(items[i - 1][0])
            c -= items[i - 1][1]
    return best[n][cap], picked[::-1]

tasks = [("search", 5, 10), ("export", 4, 40), ("sso", 6, 30), ("dark mode", 3, 50)]
print(knapsack(tasks, 10))
```

O(n × capacity) time. The table also lets you **reconstruct** the choice: walk back from the final cell; wherever the value differs from the row above, that item was taken.

> [!whynot] Why not sort by value per hour and take the best ratios first?
> That greedy rule is optimal when you can take **fractions** of items, but not for whole tasks. With capacity 10 and tasks (6 h, 60 value) and two of (5 h, 45 value), the 6-hour task has the best ratio (10/h vs 9/h), but taking it leaves 4 hours, enough for nothing: value 60. The two 5-hour tasks give 90. DP checks both possibilities for every item, at every capacity, which is why it's always right.

## Saving memory

Each row of the knapsack table only reads the row above. Keep **one** row and update capacities from **high to low**, so `best[c - w]` still holds the previous row's value when you read it:

```python run
def knapsack_value(items, cap):
    best = [0] * (cap + 1)
    for _, w, v in items:
        for c in range(cap, w - 1, -1):          # high to low: each item used at most once
            best[c] = max(best[c], v + best[c - w])
    return best[cap]

print(knapsack_value([("search", 5, 10), ("export", 4, 40), ("sso", 6, 30), ("dark mode", 3, 50)], 10))
```

O(capacity) memory. Going **low to high** would let an item be reused within the same row, which is the "unbounded" knapsack (and the coin-change loop above).

> [!deep] Pseudo-polynomial time
> Knapsack's O(n × capacity) looks polynomial, but capacity is a number, and the input only needs log₂(capacity) bits to write it down. Double the number of digits in the capacity and the running time squares. That's called **pseudo-polynomial**, and it's why knapsack is still **NP-hard**: with capacities in the billions, the table is useless. For huge capacities, practical solvers use branch and bound (backtracking with an upper bound from the fractional greedy solution), or approximation schemes that round values to get within any chosen percentage of optimal in polynomial time.

:::quiz
q: Which two properties make a problem a good fit for dynamic programming?
- sorted input and a monotonic predicate
+ optimal substructure and overlapping subproblems
- recursion and a stack
- small input and a fast computer
why: Optimal answers build from smaller optimal answers, and those smaller problems repeat.
:::

:::quiz
q: What's the main advantage of bottom-up tabulation over top-down memoization in Python?
- it always computes fewer subproblems
+ it uses loops, so there's no recursion depth limit and less call overhead
- it doesn't need base cases
- it works for problems without overlapping subproblems
why: Top-down computes only the needed states, but recurses.
:::

:::quiz
q: Blocks of 1, 3 and 4 minutes. Greedy (biggest first) makes 6 minutes as 4 + 1 + 1. What does DP find?
- 4 + 1 + 1, the same
+ 3 + 3, two blocks
- 1 × 6
- it's impossible
why: DP tries every last block: fewest[6] = 1 + fewest[3] = 2.
:::

:::quiz
q: In the one-row knapsack, why loop capacities from high to low?
+ so `best[c - w]` still holds the value from before this item, and each item is used at most once
- because larger capacities are more important
- it's faster
- to avoid negative indexes
why: Low to high would read values that already include the current item.
:::

:::quiz
q: Knapsack runs in O(n × capacity). Why is it still called NP-hard?
- the bound is wrong
+ the capacity's value is exponential in the number of digits needed to write it, so the time is only pseudo-polynomial
- because it uses a 2D table
- because n can be large
why: A 30-digit capacity makes the table astronomically large.
:::

:::quiz
q: Kadane's algorithm has `ending_here = -5` and reads the next value, 3. What is `ending_here` after this step?
- -2
- 8
+ 3
- 0
why: `max(x, ending_here + x)` is `max(3, -2)`, which is 3: a negative run only hurts, so the best run ending here starts fresh at this value.
:::

:::exercise
id: algo-dp-oncall
level: 2
title: On call, never two days running
mode: python
limit: 2
---
`values[i]` is what being on call on day i is worth. You can't be on call on two consecutive days. Write `best_oncall(values)` that returns the largest total you can collect. Use bottom-up DP in O(n) time and O(1) extra memory.
---starter
def best_oncall(values):
    pass
---test
best_oncall([3, 10, 3, 1, 2, 9])
---test
best_oncall([5])
---test
best_oncall([])
---test
best_oncall([2, 1, 1, 2])
---test
# efficiency: 300,000 days
best_oncall([(i * 7919) % 100 for i in range(300_000)])
---hint
Keep two numbers: the best total up to the previous day (`prev`) and up to the day before that (`prev2`).
---hint
For each value `v`: `prev2, prev = prev, max(prev, prev2 + v)`.
---solution
def best_oncall(values):
    prev2, prev = 0, 0
    for v in values:
        prev2, prev = prev, max(prev, prev2 + v)
    return prev
---explain
The state for day i only needs the answers for days i − 1 and i − 2, so two variables replace the whole table: O(n) time, O(1) memory. `[2, 1, 1, 2]` shows why taking every other day isn't enough: the best is days 0 and 3, which are three apart.
---mistake
\[\s*0\s*\]\s*\*\s*\(?\s*len|\[\s*0\s*\]\s*\*\s*n
A full table works, but only the last two entries are ever read. Two variables do the same in O(1) memory.
:::

:::exercise
id: algo-dp-fewest
level: 3
title: Fewest calendar blocks
mode: python
limit: 2
---
Write `fewest_blocks(minutes, sizes)` that returns the smallest number of blocks (each size can be used any number of times) that add up to **exactly** `minutes`, or `-1` if impossible. `fewest_blocks(0, sizes)` is 0.
---starter
def fewest_blocks(minutes, sizes):
    pass
---test
fewest_blocks(60, [15, 30, 50])
---test
fewest_blocks(70, [15, 30, 50])
---test
fewest_blocks(6, [1, 3, 4])
---test
fewest_blocks(0, [5])
---test
fewest_blocks(7, [2, 4])
---test
# efficiency: 50,000 minutes, 6 sizes
fewest_blocks(49_999, [7, 13, 29, 31, 97, 101])
---hint
`fewest = [0] + [inf] * minutes`. For each m from 1 up, try every size b ≤ m: `fewest[m] = min(fewest[m], fewest[m - b] + 1)`.
---hint
`float("inf") + 1` is still `inf`, so impossible amounts stay impossible without special cases. Convert `inf` to `-1` at the end.
---solution
def fewest_blocks(minutes, sizes):
    INF = float("inf")
    fewest = [0] + [INF] * minutes
    for m in range(1, minutes + 1):
        for b in sizes:
            if b <= m and fewest[m - b] + 1 < fewest[m]:
                fewest[m] = fewest[m - b] + 1
    return fewest[minutes] if fewest[minutes] != INF else -1
---explain
`minutes` states, each trying every size: O(minutes × sizes). Considering every possible **last** block is what makes it correct where greedy fails (60 from 15/30/50, or 6 from 1/3/4).
---mistake
sorted\(\s*sizes\s*,\s*reverse|max\(\s*sizes
Taking the biggest block first is greedy, and it's wrong here: 60 with blocks of 50 gets stuck at 10. Try every last block with DP.
:::

:::exercise
id: algo-dp-stretch
level: 2
title: The best stretch of days
mode: python
limit: 2
---
`delta[i]` is how many more tasks were closed than opened on day i (it can be negative). Write `best_stretch(delta)` that returns the largest total of any **non-empty run of consecutive days**. The list has at least one day. It must handle 500,000 days quickly.

`best_stretch([2, -4, 3, 5, -2, 6, -10, 4])` is `12` (days 2 to 5: 3 + 5 - 2 + 6), and `best_stretch([-3, -1, -2])` is `-1`.
---starter
def best_stretch(delta):
    pass
---test
best_stretch([2, -4, 3, 5, -2, 6, -10, 4])
---test
best_stretch([-3, -1, -2])
---test
best_stretch([7])
---test
best_stretch([5, -9, 5])
---test
best_stretch([1, 2, 3, 4])
---test
# efficiency: 500,000 days
best_stretch([((i * 7919) % 11) - 5 for i in range(500_000)])
---hint
For each day, track the best total of a run that **ends** on that day. It's either the day on its own, or the day added to yesterday's best run.
---hint
Keep a second variable for the best answer seen so far, and start both from `delta[0]`, not from 0: an all-negative list must give a negative answer.
---solution
def best_stretch(delta):
    ending_here = best = delta[0]
    for x in delta[1:]:
        ending_here = max(x, ending_here + x)
        best = max(best, ending_here)
    return best
---explain
Each day's best run either extends yesterday's or restarts, so one pass with two variables is enough: O(n) time, O(1) space. Starting `best` at 0 would wrongly allow the empty run.
---mistake
best\s*=\s*0\b
Starting at 0 allows an empty run, so an all-negative list would return 0 instead of its largest element. Start from `delta[0]`.
---mistake
for\s+\w+\s+in\s+range\([^)]*\):\s*\n\s*for\s+\w+\s+in\s+range
Two nested loops over every start and end is O(n²), far too slow for 500,000 days.
:::

:::exercise
id: algo-dp-lis
level: 4
title: The longest improving streak
mode: python
limit: 3
---
Write `longest_improving(v)` that returns the length of the longest **strictly increasing subsequence** of `v` (not necessarily contiguous). It must handle 30,000 values, so O(n²) is too slow: use the O(n log n) method.
---starter
import bisect


def longest_improving(v):
    pass
---test
longest_improving([5, 2, 8, 6, 3, 6, 9, 7])
---test
longest_improving([])
---test
longest_improving([3, 3, 3])
---test
longest_improving([1, 2, 3, 4])
---test
# efficiency: 30,000 values
longest_improving([(i * 7919) % 30_011 for i in range(30_000)])
---hint
Keep a list `tails` where `tails[k]` is the **smallest** possible last value of an increasing subsequence of length k + 1 seen so far. It's always sorted.
---hint
For each value x: find `i = bisect_left(tails, x)`. If `i == len(tails)`, append x (a longer subsequence); otherwise set `tails[i] = x` (a better, smaller ending for length i + 1). The answer is `len(tails)`.
---solution
import bisect


def longest_improving(v):
    tails = []
    for x in v:
        i = bisect.bisect_left(tails, x)
        if i == len(tails):
            tails.append(x)
        else:
            tails[i] = x
    return len(tails)
---explain
Keeping the smallest ending value for each length is never worse: a smaller tail can be extended by more future values. `tails` stays sorted, so each value is placed with one binary search: O(n log n). `bisect_left` (not `bisect_right`) makes equal values replace rather than extend, which enforces **strictly** increasing. Note `tails` itself is usually not a valid subsequence; only its length is meaningful.
---mistake
for\s+\w+\s+in\s+range\(\s*\w+\s*\):\s*\n\s*(if[^\n]*\n\s*)?(\w+[^\n]*\n\s*)?for\s+\w+\s+in\s+range\(\s*\w+\s*\)
The O(n²) DP compares every pair: 450 million comparisons for 30,000 values. Keep the smallest tail per length and binary search it.
:::

:::exercise
id: algo-dp-debug-init
level: 2
title: "Debug: zero blocks for everything"
mode: python
debug: true
---
`fewest(minutes, sizes)` should return the fewest blocks summing to `minutes` (or `-1`), but it returns `0` for everything. Fix the table's initial values.
---starter
def fewest(minutes, sizes):
    best = [0] * (minutes + 1)
    for m in range(1, minutes + 1):
        for b in sizes:
            if b <= m:
                best[m] = min(best[m], best[m - b] + 1)
    return best[minutes] if best[minutes] != float("inf") else -1
---test
fewest(60, [15, 30, 50])
---test
fewest(7, [2, 4])
---test
fewest(0, [3])
---hint
`min(0, anything ≥ 1)` is always 0. What should `best[m]` be **before** you know any way to make m?
---solution
def fewest(minutes, sizes):
    best = [0] + [float("inf")] * minutes
    for m in range(1, minutes + 1):
        for b in sizes:
            if b <= m:
                best[m] = min(best[m], best[m - b] + 1)
    return best[minutes] if best[minutes] != float("inf") else -1
---explain
For a **minimum**, unknown states start at infinity ("no way found yet"); only the base case `best[0]` is 0. Starting everything at 0 claims every amount can be made with zero blocks, and `min` never improves on that. (For a maximum you'd start at minus infinity; for a count, at 0 with the base case 1.)
:::

:::exercise
id: algo-dp-predict
level: 1
title: "Predict: counting ways"
mode: answer
placeholder: a number
---
Using blocks of 1 and 2 minutes, and counting **orderings** as different (1+2 and 2+1 are two ways), how many ways are there to fill 5 minutes?
---answer
8
---answer
eight
---solution
8
---explain
ways(m) = ways(m − 1) + ways(m − 2), with ways(0) = 1, ways(1) = 1: 1, 1, 2, 3, 5, 8. It's the Fibonacci sequence again, the same recurrence as "Ways to climb the backlog" in the recursion lesson.
:::

:::exercise
id: proj-algo-06-sprint
level: 4
title: "Project 6: sprint planning"
mode: python
path: algo/sprint_plan.py
file: sprint_plan.py
limit: 3
---
Write `plan_sprint(tasks, hours)` where `tasks` is a list of `(task_id, estimate, value)` with whole-number estimates. Return `(best_value, picked)`: the largest total value of tasks whose estimates sum to at most `hours`, and the list of picked task ids **in their original order**.

Several subsets can tie for the best value. Pick the one the standard table walk-back finds: build `best[i][c]` over items in order, then walk back from `best[n][hours]`, treating item i as **taken** only when `best[i][c] != best[i - 1][c]`.
---starter
def plan_sprint(tasks, hours):
    pass
---test
plan_sprint([("search", 5, 10), ("export", 4, 40), ("sso", 6, 30), ("dark mode", 3, 50)], 10)
---test
plan_sprint([("a", 6, 60), ("b", 5, 45), ("c", 5, 45)], 10)
---test
plan_sprint([("big", 50, 99)], 40)
---test
plan_sprint([], 40)
---test
# efficiency: 120 tasks, 400 hours
tasks = [(f"T{i}", (i * 37) % 23 + 2, (i * 53) % 97 + 1) for i in range(120)]
v, picked = plan_sprint(tasks, 400)
(v, len(picked), picked[:4])
---hint
`best = [[0] * (hours + 1) for _ in range(n + 1)]`. Row i considers the first i tasks: copy the row above, then try taking task i where it fits.
---hint
Walk back: `c = hours`; for i from n down to 1, if `best[i][c] != best[i - 1][c]`, task i - 1 was taken: record it and subtract its estimate from `c`. Reverse at the end.
---solution
def plan_sprint(tasks, hours):
    n = len(tasks)
    best = [[0] * (hours + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        _, est, val = tasks[i - 1]
        prev, row = best[i - 1], best[i]
        for c in range(hours + 1):
            row[c] = prev[c]
            if est <= c and val + prev[c - est] > row[c]:
                row[c] = val + prev[c - est]
    picked, c = [], hours
    for i in range(n, 0, -1):
        if best[i][c] != best[i - 1][c]:
            picked.append(tasks[i - 1][0])
            c -= tasks[i - 1][1]
    return best[n][hours], picked[::-1]
---explain
n × hours states, O(1) each: 48,000 cells for the last test, against 2¹²⁰ subsets by brute force. Keeping the full table (rather than one row) is what makes the walk-back possible: a value that differs from the row above can only come from taking that task. The second test is the case where "best value per hour first" picks `a` (60) and DP finds `b` + `c` (90).
---mistake
ratio|per_hour|key\s*=\s*lambda[^\n]*/
Sorting by value per hour is greedy, and it's wrong for whole tasks. Fill the knapsack table.
:::

:::reading
- [Dynamic programming](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-15-dynamic-programming-part-1-srtbot-fib-dags-bowling/) in MIT 6.006, lectures 15 to 18, including the SRTBOT recipe.
- [functools.cache](https://docs.python.org/3/library/functools.html#functools.cache) for top-down DP.
- [Knapsack problem](https://en.wikipedia.org/wiki/Knapsack_problem) on Wikipedia: variants, pseudo-polynomial time and approximation schemes.
:::
