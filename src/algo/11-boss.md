---
id: algo-boss
title: "Boss round: interview problems"
summary: A repeatable process for algorithm questions (clarify, examples, brute force, find the bottleneck, optimize, test), a table for recognizing which technique a problem wants, and mixed interview-grade problems that combine this track's techniques.
minutes: 70
requires: algo-pointers, algo-dp2, algo-greedy, algo-graphs, algo-bits
---
> [!project] Taskboard, final step: find a time
> "Find a 30-minute slot when everyone on the team is free tomorrow." Each person's calendar is a list of busy intervals. This step combines sorting, merging and a sweep to find every common free slot, the feature behind every "find a time" button.

## A process for algorithm questions

Interviewers (and real problems) reward a visible, steady process more than a flash of insight:

1. **Clarify.** Restate the problem. Ask about input size, value ranges, duplicates, empty input, whether the input is sorted, what to return on ties or failure. Input size tells you the target complexity.
2. **Examples.** Work one small example by hand, plus an edge case. This catches misunderstandings before you write code.
3. **Brute force first.** Say the obvious solution and its cost ("try every pair: O(n²)"). It's a correct baseline and it shows where the work goes.
4. **Find the bottleneck.** What does the brute force recompute or re-scan? That points at the technique: a repeated lookup wants a hash table; a repeated "smallest so far" wants a heap; recomputed subproblems want DP; a sorted input wants two pointers or binary search.
5. **Optimize, then code.** Write clean code with good names. Talk while you do it.
6. **Test.** Walk through your example, then the edge cases: empty, one element, all equal, the largest input.

Rough input-size budgets for about a second of work in Python:

| n up to | Aim for |
|---|---|
| 10–12 | O(n!) or O(2ⁿ · n): permutations, subsets |
| 20–25 | O(2ⁿ): subsets with pruning, bitmask DP |
| 1,000–3,000 | O(n²) |
| 100,000–1,000,000 | O(n log n) or O(n) |
| larger, or a stream | O(n) with O(1) memory, or O(log n) per query |

## Recognizing the technique

| The problem says… | Try |
|---|---|
| "sorted array", "find a pair/triplet" | two pointers, binary search |
| "contiguous subarray/substring", "longest/shortest window" | sliding window; prefix sums if values can be negative |
| "minimum X such that…", "maximum X that still…" | binary search on the answer |
| "top k", "k-th largest", "merge k sorted" | heap; quickselect |
| "all combinations/permutations/subsets", "place without conflict" | backtracking |
| "number of ways", "min/max cost", choices that overlap | dynamic programming |
| "fewest steps", "shortest path", unweighted | BFS |
| weighted shortest path, non-negative weights | Dijkstra |
| "dependencies", "order", "prerequisites" | topological sort |
| "connected?", "groups", links arriving over time | union-find, or BFS/DFS |
| "intervals", "meetings", "overlaps" | sort by start or end, then merge or sweep |
| "next greater/smaller element" | monotonic stack |
| "maximum (or minimum) of every window of k" | monotonic deque |
| "best contiguous total", negative values allowed | Kadane's algorithm (1-D DP) |
| "which items are used so far", n ≤ about 20, min cost over orderings or covers | bitmask DP |
| "the one value that appears an odd number of times", flags, small sets | XOR and bit tricks |
| "prefix", "autocomplete" | trie |

> [!mistake] Optimizing before it's correct
> A fast wrong answer scores worse than a slow right one, in interviews and in production. Get a correct brute force (or at least say it out loud) before optimizing, and use it to check the fast version on small inputs. That's exactly what this site's build does with your solutions.

> [!whynot] Why not memorize solutions to every known problem?
> There are thousands of them and their surface details change. What transfers is the mapping from **bottleneck** to **technique**: "I keep searching for the complement → hash table", "I keep finding the minimum of a changing set → heap", "I keep re-solving the same suffix → DP". Practise the reasoning on a few dozen problems and you can derive the rest.

## Worked example: subarrays summing to k

"How many contiguous runs of a list sum to exactly k? Values can be negative." Clarify: n up to 100,000, so O(n²) is too slow. Brute force: every (i, j) pair, O(n²). A sliding window doesn't apply: with negatives, growing the window can lower the sum. Bottleneck: for each end j, we're asking "how many starts i give `sum(a[i:j]) == k`?" With prefix sums, that's "how many earlier prefix sums equal `prefix[j] - k`?": a **hash-table count** of the prefix sums seen so far.

```python run
def count_runs(a, k):
    seen = {0: 1}                  # prefix sum -> how many times it has occurred
    total = runs = 0
    for x in a:
        total += x
        runs += seen.get(total - k, 0)
        seen[total] = seen.get(total, 0) + 1
    return runs

print(count_runs([1, 2, 3, -2, 2, 1], 3))
```

O(n) time, O(n) memory. That's the shape of most boss problems: a brute force, a named bottleneck, and one data structure that removes it.

> [!deep] Quickselect and median of medians
> To find the k-th smallest element you don't need to sort. **Quickselect** partitions around a random pivot like quicksort, then recurses into **only** the side that contains position k. The expected work is n + n/2 + n/4 + … = O(n). Its worst case is O(n²), like quicksort's; the 1973 **median of medians** algorithm (Blum, Floyd, Pratt, Rivest and Tarjan) picks a pivot guaranteed to split reasonably well and achieves O(n) in the worst case, though with a constant large enough that libraries usually prefer randomized quickselect, or introselect (quickselect that falls back to a guaranteed method if it detects bad pivots). C++'s `std::nth_element` and NumPy's `partition` are introselect.

:::quiz
q: An interviewer says n can be up to 10⁶. Which complexity should you aim for?
- O(n²)
- O(2ⁿ)
+ O(n log n) or better
- O(n³)
why: n² = 10¹² is far too much; n log n ≈ 2 × 10⁷ is fine.
:::

:::quiz
q: "Count contiguous runs summing to exactly k", with negative values allowed. Why doesn't a sliding window work?
- windows only work on strings
+ with negatives, growing the window can lower the sum, so there's no monotonic rule for when to shrink
- the window would be too big
- it does work
why: Use prefix sums and a hash table of prefix counts.
:::

:::quiz
q: Which technique fits "the minimum daily capacity that finishes all tasks in D days"?
- backtracking
+ binary search on the answer
- union-find
- a trie
why: "Finishes in D days" is monotonic in the capacity.
:::

:::exercise
id: algoboss-runs
level: 4
title: Runs that net to zero change
mode: python
limit: 2
---
`delta[i]` is the change in the backlog's size on day i (it can be negative). Write `runs_summing_to(delta, k)` that returns how many contiguous runs of days have a total change of exactly `k`. It must be O(n).
---starter
def runs_summing_to(delta, k):
    pass
---test
runs_summing_to([1, 2, 3, -2, 2, 1], 3)
---test
runs_summing_to([0, 0, 0], 0)
---test
runs_summing_to([], 0)
---test
runs_summing_to([5, -5, 5, -5], 0)
---test
# efficiency: 200,000 days
runs_summing_to([(i * 7919) % 11 - 5 for i in range(200_000)], 0)
---hint
Keep a running total and a dict counting how many times each running total has occurred, starting with `{0: 1}` for the empty prefix.
---hint
At each day, the number of runs ending here with sum k is the count of earlier running totals equal to `total - k`. Look it up **before** recording the current total.
---solution
def runs_summing_to(delta, k):
    seen = {0: 1}
    total = runs = 0
    for x in delta:
        total += x
        runs += seen.get(total - k, 0)
        seen[total] = seen.get(total, 0) + 1
    return runs
---explain
A run `delta[i:j]` sums to k exactly when `prefix[j] - prefix[i] == k`, so counting earlier prefixes equal to `prefix[j] - k` counts every run ending at j at once: O(n). Looking up before recording stops a prefix from pairing with itself, which would count empty runs when k is 0.
---mistake
for\s+\w+\s+in\s+range\([^)]*\):\s*\n\s*(\w+\s*=.*\n\s*)*for\s+\w+\s+in\s+range
Checking every (start, end) pair is O(n²): 20 billion pairs for 200,000 days. Count prefix sums in a dict instead.
:::

:::exercise
id: algoboss-kth
level: 4
title: The k-th smallest estimate, without sorting
mode: python
limit: 3
---
Write `kth_smallest(values, k)` that returns the k-th smallest value (k = 1 is the minimum) in expected O(n) time with quickselect, without sorting or `heapq`. Use `random.choice` for the pivot and a three-way split (less, equal, greater). Assume `1 <= k <= len(values)`.
---starter
import random


def kth_smallest(values, k):
    pass
---test
kth_smallest([7, 2, 9, 4, 1], 2)
---test
kth_smallest([5, 5, 5, 5], 3)
---test
kth_smallest([3], 1)
---test
kth_smallest([9, 8, 7, 6, 5, 4, 3, 2, 1], 9)
---test
# efficiency: 400,000 values, the median
v = [(i * 7919) % 1_000_003 for i in range(400_000)]
kth_smallest(v, 200_000)
---hint
Split the values into `less`, `equal` and `greater` than a random pivot. If `k <= len(less)`, the answer is in `less`; if `k <= len(less) + len(equal)`, it's the pivot; otherwise it's the `(k - len(less) - len(equal))`-th smallest of `greater`.
---hint
Use a loop that replaces `values` and `k` instead of recursion: the expected number of rounds is O(log n), but a loop is simpler and never hits a depth limit.
---solution
import random


def kth_smallest(values, k):
    while True:
        pivot = random.choice(values)
        less = [x for x in values if x < pivot]
        equal_count = sum(1 for x in values if x == pivot)
        if k <= len(less):
            values = less
        elif k <= len(less) + equal_count:
            return pivot
        else:
            k -= len(less) + equal_count
            values = [x for x in values if x > pivot]
---explain
Each round keeps only the side containing position k; with a random pivot that side is expected to shrink geometrically, so the total work is about n + n/2 + n/4 + … = O(n). The three-way split makes duplicates (like `[5, 5, 5, 5]`) finish in one round instead of looping.
---mistake
sorted\(|\.sort\(|heapq
Sorting is O(n log n). Quickselect only recurses into the side that holds the answer.
:::

:::exercise
id: algoboss-ladder
level: 4
title: Rename one letter at a time
mode: python
limit: 2
---
Task codes are short lowercase words. A **rename** changes exactly one letter, and every intermediate code must be in `allowed`. Write `renames(start, goal, allowed)` that returns the fewest renames to turn `start` into `goal`, or `-1` if impossible. `start` need not be in `allowed`; `goal` must be.
---starter
from collections import deque


def renames(start, goal, allowed):
    pass
---test
renames("hit", "cog", ["hot", "dot", "dog", "lot", "log", "cog"])
---test
renames("hit", "cog", ["hot", "dot", "dog", "lot", "log"])
---test
renames("same", "same", ["same"])
---test
renames("ab", "cd", ["ad", "cd"])
---test
# efficiency: 4,000 allowed codes
import itertools
codes = ["".join(p) for p in itertools.product("abcdefghij", repeat=4)][:4_000]
renames("aaaa", "djjj", codes)
---hint
Each code is a vertex; two codes are joined if they differ in one letter. BFS from `start` gives the fewest renames.
---hint
Don't compare every pair of codes. For the current code, try every position and every letter `a`–`z` and check membership in a **set** of allowed codes: 26 × length lookups.
---solution
from collections import deque
import string


def renames(start, goal, allowed):
    words = set(allowed)
    if goal not in words:
        return -1
    if start == goal:
        return 0
    dist = {start: 0}
    q = deque([start])
    while q:
        w = q.popleft()
        for i in range(len(w)):
            for ch in string.ascii_lowercase:
                if ch == w[i]:
                    continue
                nxt = w[:i] + ch + w[i + 1:]
                if nxt in words and nxt not in dist:
                    dist[nxt] = dist[w] + 1
                    if nxt == goal:
                        return dist[nxt]
                    q.append(nxt)
    return -1
---explain
The graph is implicit: neighbours are generated on demand in O(26 × L) per code instead of comparing all n² pairs. BFS gives the fewest renames because every rename costs 1. The set makes each membership check O(L).
---mistake
for\s+\w+\s+in\s+allowed\s*:[\s\S]*for\s+\w+\s+in\s+allowed
Comparing every pair of codes is O(n² × L). Generate each code's one-letter variants and look them up in a set.
:::

:::exercise
id: algoboss-debug-cache
level: 3
title: "Debug: unhashable type: 'list'"
mode: python
debug: true
---
`min_cost(costs)` returns the cheapest way to go from the first day to the last when each step can advance 1 or 2 days, paying the cost of every day you land on (including the first and last). It's memoized with `@cache`, but crashes with `TypeError: unhashable type: 'list'`. Fix it without removing the cache.
---starter
from functools import cache


def min_cost(costs):
    @cache
    def best(i, costs):
        if i == len(costs) - 1:
            return costs[i]
        if i >= len(costs):
            return float("inf")
        return costs[i] + min(best(i + 1, costs), best(i + 2, costs))

    return best(0, costs)
---test
min_cost([1, 100, 1, 1, 1, 100, 1, 1, 100, 1])
---test
min_cost([5])
---test
min_cost([1, 2])
---test
# efficiency: 150 days (memoized recursion is about 150 levels deep)
min_cost([(i * 7) % 10 for i in range(150)])
---hint
`@cache` stores results in a dict keyed by the arguments. Which argument can't be a dict key?
---hint
The list never changes, so it doesn't need to be an argument at all: the inner function can read it from the enclosing scope.
---solution
from functools import cache


def min_cost(costs):
    @cache
    def best(i):
        if i == len(costs) - 1:
            return costs[i]
        if i >= len(costs):
            return float("inf")
        return costs[i] + min(best(i + 1), best(i + 2))

    return best(0)
---explain
Cache keys must be hashable, and lists aren't. Since `costs` is fixed for the whole computation, the memoized function only needs the index; the closure reads the list. (Converting it to a tuple would also work, but would hash the whole tuple on every call.) Defining `best` inside `min_cost` also gives each call a fresh cache.
:::

:::exercise
id: algoboss-pick-1
level: 3
title: "Pick: the technique (1)"
mode: answer
placeholder: a technique
---
"Given the dependencies between 10,000 build steps, output an order in which to run them, or report that it's impossible." Name the technique (two words).
---answer
topological sort
---answer
topological order
---answer
topological sorting
---answer
kahn's algorithm
---solution
topological sort
---explain
Dependencies form a directed graph; a valid order is a topological order, and Kahn's algorithm reports a cycle when one doesn't exist.
:::

:::exercise
id: algoboss-pick-2
level: 3
title: "Pick: the technique (2)"
mode: answer
placeholder: a technique
---
"Find the longest substring of a log line that contains at most 3 distinct characters." Name the technique (two words).
---answer
sliding window
---answer
a sliding window
---answer
variable sliding window
---answer
two pointers
---solution
sliding window
---explain
Contiguous, "longest", and a condition that only gets worse as the window grows: expand on the right, shrink from the left while there are more than 3 distinct characters, with a dict of counts.
:::

:::exercise
id: algoboss-pick-3
level: 3
title: "Pick: the technique (3)"
mode: answer
placeholder: a technique
---
"How many different ways can a 3 × n floor be tiled with 2 × 1 tiles?" for n up to 1,000. Name the technique (two words).
---answer
dynamic programming
---answer
dp
---solution
dynamic programming
---explain
"How many ways" over choices that create the same remaining subproblems (the rest of the floor, given the shape of its edge) is DP.
:::

:::exercise
id: proj-algo-11-findtime
level: 4
title: "Project 11: find a time"
mode: python
path: algo/find_time.py
file: find_time.py
limit: 3
---
Write `free_slots(calendars, day_start, day_end, length)`:

- `calendars` is a list with one entry per person; each entry is a list of busy intervals `(start, end)` in minutes since midnight, half-open, unsorted, possibly overlapping.
- Return every maximal interval `[start, end]` (as lists) within `[day_start, day_end]` where **nobody** is busy and that lasts **at least** `length` minutes, sorted by start.
---starter
def free_slots(calendars, day_start, day_end, length):
    pass
---test
ana = [(540, 600), (720, 780)]
ben = [(570, 630), (900, 960)]
free_slots([ana, ben], 480, 1020, 30)
---test
free_slots([], 540, 600, 30)
---test
free_slots([[(500, 1100)]], 540, 1020, 15)
---test
free_slots([[(540, 570)], [(570, 600)]], 540, 660, 60)
---test
# efficiency: 200 people, 50 meetings each
cals = [[((p * 37 + m * 53) % 900 + 300, (p * 37 + m * 53) % 900 + 300 + (m % 4 + 1) * 5) for m in range(50)] for p in range(200)]
r = free_slots(cals, 0, 1440, 10)
(len(r), r[:2], r[-1])
---hint
Put everyone's busy intervals into one list, sort it, and merge overlapping or touching ones (the greedy lesson's `merge_busy`).
---hint
Walk the merged blocks with a cursor starting at `day_start`: each gap from the cursor to the next block's start (clipped to the day) is free. Keep gaps of at least `length`.
---solution
def free_slots(calendars, day_start, day_end, length):
    busy = sorted(iv for cal in calendars for iv in cal)
    merged = []
    for s, e in busy:
        if merged and s <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], e)
        else:
            merged.append([s, e])
    out, cursor = [], day_start
    for s, e in merged:
        if s > cursor:
            gap_end = min(s, day_end)
            if gap_end - cursor >= length:
                out.append([cursor, gap_end])
        cursor = max(cursor, e)
        if cursor >= day_end:
            break
    if day_end - cursor >= length:
        out.append([cursor, day_end])
    return out
---explain
All busy time, from everyone, is one list of intervals: sort and merge them in O(n log n), and the free time is just the gaps between merged blocks, clipped to the working day. Touching intervals merge (the fourth test: 540–570 and 570–600 leave 600–660 free, exactly 60 minutes), so half-open meetings back to back leave no phantom zero-length gap.
---mistake
for\s+\w+\s+in\s+range\(\s*day_start|range\(\s*\w+\s*,\s*\w+\s*\)\s*:\s*\n[\s\S]*for\s+\w+\s+in\s+calendars
Checking every minute of the day against every meeting is O(minutes × meetings) and breaks for second-level precision. Merge the busy intervals once and read off the gaps.
:::

:::reading
- [Big-O cheat sheet: complexity of common algorithms](https://www.bigocheatsheet.com/).
- *The Algorithm Design Manual* (Steven Skiena), part I, and its catalogue of problems in part II: how to recognize which known problem you're facing.
- [Quickselect](https://en.wikipedia.org/wiki/Quickselect) and [median of medians](https://en.wikipedia.org/wiki/Median_of_medians) on Wikipedia.
:::
