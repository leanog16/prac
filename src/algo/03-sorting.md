---
id: algo-sorting
title: Sorting
summary: Why sorted data is so useful, insertion sort, merge sort and quicksort with their costs, why comparison sorting can't beat O(n log n), counting sort when keys are small integers, stability, and sorting in practice with Python's sorted, key functions and multi-key orders.
minutes: 50
requires: algo-recursion, algo-bsearch
---
> [!project] Taskboard, step 3: ordering the board
> A column shows its tasks by a rule the product team agreed on: blocked tasks first, then by priority (1 is most urgent), then the earliest due date (tasks with no due date last), then by title, ignoring case. Then the PM asks for a second view: "priority ascending, but newest-created first within a priority". This step writes `sort_board`, getting multi-key orders exactly right, including mixed ascending and descending keys.

## Why sort?

Sorted data makes other problems easy: binary search (last lesson), finding duplicates (they end up next to each other), merging, finding the median or the top k, grouping by key, and showing humans a list they can scan. Databases sort to run `ORDER BY`, `GROUP BY` and merge joins, and to build B-tree indexes. Many algorithms start with "first, sort the input".

## Insertion sort

Keep a sorted prefix; take the next element and shift it left until it's in place, the way you sort playing cards in your hand.

```python run
def insertion_sort(a):
    for i in range(1, len(a)):
        x, j = a[i], i - 1
        while j >= 0 and a[j] > x:     # shift bigger elements right
            a[j + 1] = a[j]
            j -= 1
        a[j + 1] = x
    return a

print(insertion_sort([5, 2, 4, 6, 1, 3]))
```

Worst case (reverse order) is O(n²): every element shifts past all the earlier ones. But on **nearly sorted** data each element moves only a little, so it's close to O(n). That's why real sorting libraries use insertion sort for short runs.

## Merge sort

Divide and conquer: split the list in half, sort each half recursively, then **merge** the two sorted halves by repeatedly taking the smaller front element.

```python run
def merge_sort(a):
    if len(a) <= 1:
        return a
    mid = len(a) // 2
    left, right = merge_sort(a[:mid]), merge_sort(a[mid:])
    out, i, j = [], 0, 0
    while i < len(left) and j < len(right):
        if left[i] <= right[j]:            # <= keeps equal elements in order: stable
            out.append(left[i]); i += 1
        else:
            out.append(right[j]); j += 1
    out.extend(left[i:])
    out.extend(right[j:])
    return out

print(merge_sort([38, 27, 43, 3, 9, 82, 10]))
```

The recursion tree has log₂ n levels, and each level merges n elements in total: **O(n log n)** in every case. It needs O(n) extra memory for the merged lists, and it's **stable** (explained below).

## Quicksort

Pick a **pivot**, **partition** the list into elements smaller than the pivot and elements larger, then sort each side recursively. No merge step: once both sides are sorted, the whole thing is.

```python run
import random

def quicksort(a):
    if len(a) <= 1:
        return a
    pivot = random.choice(a)
    less = [x for x in a if x < pivot]
    equal = [x for x in a if x == pivot]
    more = [x for x in a if x > pivot]
    return quicksort(less) + equal + quicksort(more)

print(quicksort([38, 27, 43, 3, 9, 82, 10, 27]))
```

If the pivot splits the list roughly in half, there are log n levels of O(n) partitioning: O(n log n). If it's always the smallest or largest element (picking the first element of already-sorted data does that), one side is empty every time: n levels, **O(n²)**. A **random** pivot makes that astronomically unlikely, so quicksort's **expected** time is O(n log n). Real implementations partition **in place** with swaps, using O(log n) stack and no extra lists, which makes quicksort very fast in practice; C's `qsort` and Java's sort for primitives are quicksort variants.

> [!mistake] First-element pivots on sorted input
> A textbook quicksort that always picks `a[0]` as its pivot is O(n²) on input that's already sorted, which is exactly the input you get most often in real life (re-sorting a list that barely changed). Pick the pivot at random, or take the median of the first, middle and last elements.

## The O(n log n) barrier

Any sort that only learns about the data by **comparing** pairs of elements needs at least about n log₂ n comparisons in the worst case. There are n! possible orderings of n elements, each comparison answers one yes/no question, and you need enough answers to tell all n! apart: log₂(n!) ≈ n log₂ n. Merge sort and (expected) quicksort are optimal.

## Counting sort: beating the barrier with small keys

If the keys are small integers, you don't need to compare at all. Count how many times each key appears, then write them out in key order: **O(n + k)** for keys `0..k-1`.

```python run
def counting_sort(priorities, k=5):
    counts = [0] * k
    for p in priorities:
        counts[p] += 1
    out = []
    for p in range(k):
        out.extend([p] * counts[p])
    return out

print(counting_sort([3, 0, 4, 1, 3, 3, 0]))
```

That only works when k is small: sorting 64-bit ids with counting sort would need an array of 2⁶⁴ counters. **Radix sort** extends the idea by sorting on one digit at a time, using a stable counting sort for each digit.

| Sort | Best | Average | Worst | Extra memory | Stable |
|---|---|---|---|---|---|
| insertion | O(n) | O(n²) | O(n²) | O(1) | yes |
| merge | O(n log n) | O(n log n) | O(n log n) | O(n) | yes |
| quick (random pivot) | O(n log n) | O(n log n) | O(n²), vanishingly rare | O(log n) | no |
| heap (heapify + pops) | O(n log n) | O(n log n) | O(n log n) | O(1) | no |
| counting (keys < k) | O(n + k) | O(n + k) | O(n + k) | O(n + k) | yes |
| Python's `sorted` (Timsort/Powersort) | O(n) | O(n log n) | O(n log n) | O(n) | yes |

## Stability

A sort is **stable** if elements with **equal keys** keep their original relative order. That matters as soon as you sort records by one field:

```python run
tasks = [("TB-1", 2), ("TB-2", 1), ("TB-3", 2), ("TB-4", 1)]   # (id, priority), in creation order
print(sorted(tasks, key=lambda t: t[1]))
```

Within priority 1, TB-2 still comes before TB-4; within priority 2, TB-1 before TB-3. Python's sort is guaranteed stable, and that guarantee is what lets you build a multi-key order out of several simple sorts.

## Sorting in practice

In Python you almost never write a sort. You use `sorted(iterable)` (returns a new list) or `list.sort()` (sorts in place, returns `None`), and you describe the order with a **key** function: Python calls it once per element and sorts by the results.

```python run
tasks = [
    {"id": "TB-1", "priority": 2, "due": "2025-03-10", "title": "write docs"},
    {"id": "TB-2", "priority": 1, "due": "2025-03-12", "title": "Fix login"},
    {"id": "TB-3", "priority": 1, "due": "2025-03-08", "title": "add tests"},
    {"id": "TB-4", "priority": 2, "due": "2025-03-10", "title": "Deploy"},
]
# priority ascending, then due date ascending, then title ignoring case
for t in sorted(tasks, key=lambda t: (t["priority"], t["due"], t["title"].lower())):
    print(t["id"], t["priority"], t["due"], t["title"])
```

A **tuple key** sorts by its first element, then the second to break ties, and so on.

**Mixed directions.** For "priority ascending, but due date **descending**": negate numeric keys (`-t["created"]`). Strings can't be negated, so sort **twice**, least important key first, relying on stability:

```python run
tasks = [("b", 1), ("a", 2), ("c", 1), ("d", 2)]     # (title, priority)
# priority ascending, title DESCENDING within a priority
step1 = sorted(tasks, key=lambda t: t[0], reverse=True)   # secondary key first
step2 = sorted(step1, key=lambda t: t[1])                 # primary key last: stable keeps step 1's order for ties
print(step2)
```

> [!mistake] `reverse=True` on a tuple key
> `sorted(tasks, key=lambda t: (t["priority"], t["due"]), reverse=True)` reverses **both** keys, not just the one you meant. For mixed directions, negate the numeric key, or do two stable sorts.

> [!whynot] Why not write your own sort?
> Python's built-in sort is implemented in C, adaptive (nearly sorted data takes close to O(n)), stable, and tuned for real-world data patterns. A hand-written merge sort in Python is 10 to 50 times slower. Writing sorts is how you learn divide and conquer, partitioning and stability, and their ideas reappear everywhere (counting inversions, quickselect, external sorting); in production code, use `sorted` with a key.

> [!deep] Timsort and Powersort
> Python's sort, from 2002 to 3.10, was **Timsort**, designed by Tim Peters for real data, which is rarely random. It scans the list for **runs** (stretches already ascending, or strictly descending ones, which it reverses), extends short runs to a minimum length with binary insertion sort, and merges runs with a stack of pending runs whose sizes must satisfy rules that keep merges balanced. Its "galloping mode" uses exponential search when one run keeps winning, so merging a run that fits almost entirely before another is nearly free. Since Python 3.11 the merge order follows **Powersort** (Munro and Wild), which chooses which runs to merge more cleverly and provably comes close to the best possible merge cost. Java uses Timsort for objects, and Android, V8 (JavaScript) and Swift adopted it too.

:::quiz
q: Which sort runs in close to O(n) on a list that is already almost sorted?
+ insertion sort
- merge sort (it always splits and merges every level)
- quicksort with a random pivot
- counting sort with k = n²
why: Each element only shifts a short distance.
:::

:::quiz
q: Why does merge sort take O(n log n) in every case?
- it compares each pair once
+ the list halves log n times, and each level of the recursion merges n elements in total
- it uses a random pivot
- it only works on integers
why: log n levels × O(n) merging per level.
:::

:::quiz
q: When is quicksort O(n²)?
- always
- when there are duplicates
+ when the pivot is repeatedly the smallest or largest element, such as first-element pivots on sorted input
- when the list has more than a million elements
why: Each partition then removes only one element.
:::

:::quiz
q: What does it mean for a sort to be stable?
- it never crashes
- it uses O(1) extra memory
+ elements with equal keys keep their original relative order
- it gives the same output for the same input
why: Stability is about ties.
:::

:::quiz
q: You want tasks by priority ascending, then title **descending**. Which works with Python's stable sort?
- `sorted(t, key=lambda x: (x.priority, x.title), reverse=True)`
+ sort by title with `reverse=True`, then sort that result by priority
- sort by priority, then sort that result by title with `reverse=True`
- `sorted(t, key=lambda x: (x.priority, -x.title))`
why: Sort by the least important key first; the stable final sort by priority keeps the title order for ties. Strings can't be negated.
:::

:::exercise
id: algo-sort-merge
level: 3
title: Write merge sort
mode: python
limit: 3
---
Write `merge_sort(a)` that returns a **new** sorted list without using `sorted`, `.sort` or `heapq`. It must be stable when given `key`: `merge_sort(a, key=f)` orders by `f(x)` and keeps equal keys in their original order (default: the elements themselves).
---starter
def merge_sort(a, key=lambda x: x):
    pass
---test
merge_sort([38, 27, 43, 3, 9, 82, 10])
---test
merge_sort([])
---test
merge_sort([("TB-1", 2), ("TB-2", 1), ("TB-3", 2), ("TB-4", 1)], key=lambda t: t[1])
---test
merge_sort(["b", "a", "b", "a"])
---test
# efficiency: 40,000 numbers
r = merge_sort([(i * 7919) % 40_009 for i in range(40_000)])
(r[:3], r[-1], len(r))
---hint
Base case: a list of 0 or 1 elements is sorted. Otherwise sort `a[:mid]` and `a[mid:]` recursively and merge.
---hint
In the merge, take from the left half when `key(left[i]) <= key(right[j])`. Using `<=` (not `<`) is what keeps equal keys in their original order.
---solution
def merge_sort(a, key=lambda x: x):
    if len(a) <= 1:
        return list(a)
    mid = len(a) // 2
    left = merge_sort(a[:mid], key)
    right = merge_sort(a[mid:], key)
    out, i, j = [], 0, 0
    while i < len(left) and j < len(right):
        if key(left[i]) <= key(right[j]):
            out.append(left[i])
            i += 1
        else:
            out.append(right[j])
            j += 1
    out.extend(left[i:])
    out.extend(right[j:])
    return out
---explain
log₂ n levels of merging, n elements per level: O(n log n), with O(n) extra memory for the merged lists. The recursion depth is only log₂ n (about 16 here), so recursion is safe. Taking from the left on ties keeps it stable.
---mistake
sorted\(|\.sort\(|heapq
Write the merging yourself; `sorted` would skip the exercise.
---mistake
key\(\s*left\[\s*i\s*\]\s*\)\s*<\s*key\(\s*right
With `<`, a tie takes the element from the right half first, so equal keys swap order: the sort isn't stable. Use `<=`.
:::

:::exercise
id: algo-sort-inversions
level: 4
title: How far from sorted?
mode: python
limit: 3
---
A team ranked its backlog, then the PM ranked the same tasks. To measure how much they disagree, count the **inversions** in the PM's ranking expressed as team ranks: pairs `i < j` with `ranks[i] > ranks[j]`. Write `inversions(ranks)` in O(n log n) by counting during a merge sort.
---starter
def inversions(ranks):
    pass
---test
inversions([2, 4, 1, 3, 5])
---test
inversions([1, 2, 3])
---test
inversions([3, 2, 1])
---test
inversions([])
---test
# efficiency: 40,000 ranks (an O(n²) pair check would be 800 million pairs)
inversions([(i * 7919) % 40_009 for i in range(40_000)])
---hint
Return both the sorted list and the count from a helper. The total is (inversions in the left half) + (in the right half) + (pairs split across the halves).
---hint
During the merge, when you take `right[j]` because it's smaller than `left[i]`, it's smaller than **every** element still remaining in `left`: that's `len(left) - i` split inversions at once.
---solution
def inversions(ranks):
    def sort_count(a):
        if len(a) <= 1:
            return list(a), 0
        mid = len(a) // 2
        left, x = sort_count(a[:mid])
        right, y = sort_count(a[mid:])
        out, i, j, split = [], 0, 0, 0
        while i < len(left) and j < len(right):
            if left[i] <= right[j]:
                out.append(left[i])
                i += 1
            else:
                out.append(right[j])
                split += len(left) - i
                j += 1
        out.extend(left[i:])
        out.extend(right[j:])
        return out, x + y + split

    return sort_count(ranks)[1]
---explain
Merge sort already compares every element of the right half against the remaining left half in order, so the split inversions can be counted in bulk while merging. The total stays O(n log n). This number (Kendall tau distance) is how search engines and recommendation systems compare two rankings.
---mistake
for\s+\w+\s+in\s+range\([^)]*\):\s*\n\s*for\s+\w+\s+in\s+range
Checking every pair is O(n²): 800 million pairs here. Count the split pairs during a merge sort.
:::

:::exercise
id: algo-sort-counting
level: 2
title: Sort by priority, fast
mode: python
limit: 2
---
Priorities are integers from `0` to `4`. Write `by_priority(tasks)` where each task is a `(task_id, priority)` tuple, returning the tasks ordered by priority and keeping the original order within a priority. Use counting (bucket) sort, in O(n), without `sorted` or `.sort`.
---starter
def by_priority(tasks):
    pass
---test
by_priority([("a", 3), ("b", 0), ("c", 3), ("d", 1), ("e", 0)])
---test
by_priority([])
---test
by_priority([("x", 4)])
---test
# efficiency: 300,000 tasks
r = by_priority([(i, (i * 7919) % 5) for i in range(300_000)])
(r[:3], r[-1])
---hint
Make five empty lists, one per priority. Append each task to its list, then concatenate the lists in order.
---solution
def by_priority(tasks):
    buckets = [[] for _ in range(5)]
    for t in tasks:
        buckets[t[1]].append(t)
    out = []
    for b in buckets:
        out.extend(b)
    return out
---explain
One pass to distribute and one to collect: O(n + k) with k = 5 buckets. Appending in input order keeps it stable. No comparisons between tasks are made at all, which is how it sidesteps the O(n log n) bound.
---mistake
sorted\(|\.sort\(
A comparison sort is O(n log n). With only five possible keys, buckets do it in O(n).
:::

:::exercise
id: algo-sort-debug-direction
level: 2
title: "Debug: newest first, but not like that"
mode: python
debug: true
---
The "Recently created" view must show tasks by **priority ascending** (1 first) and, within a priority, **newest first** (larger `created` timestamps first). `recent_view` gets the priorities backwards. Fix it.
---starter
def recent_view(tasks):
    return [t["id"] for t in sorted(tasks, key=lambda t: (t["priority"], t["created"]), reverse=True)]
---test
recent_view([{"id": "a", "priority": 2, "created": 10}, {"id": "b", "priority": 1, "created": 5}, {"id": "c", "priority": 1, "created": 9}, {"id": "d", "priority": 2, "created": 20}])
---test
recent_view([{"id": "x", "priority": 3, "created": 1}])
---test
recent_view([])
---hint
`reverse=True` flips the whole order, including the priority. Only `created` should be reversed. It's a number.
---solution
def recent_view(tasks):
    return [t["id"] for t in sorted(tasks, key=lambda t: (t["priority"], -t["created"]))]
---explain
Negating the numeric `created` key reverses just that key while priority stays ascending. For a string key that can't be negated, sort twice instead: by the secondary key with `reverse=True`, then by the primary key.
:::

:::exercise
id: algo-sort-predict
level: 1
title: "Predict: a stable sort"
mode: answer
placeholder: a list of ids
---
What does this print?

```python
tasks = [("TB-5", 2), ("TB-1", 1), ("TB-9", 2), ("TB-3", 1)]
print([t[0] for t in sorted(tasks, key=lambda t: t[1])])
```
---answer
['TB-1', 'TB-3', 'TB-5', 'TB-9']
---answer
TB-1, TB-3, TB-5, TB-9
---answer
TB-1 TB-3 TB-5 TB-9
---solution
['TB-1', 'TB-3', 'TB-5', 'TB-9']
---explain
Priority 1 first: TB-1 and TB-3, in their original order. Then priority 2: TB-5 and TB-9, in their original order. Stability keeps the input order within each priority. (Here it happens to match id order too; it wouldn't if TB-9 came before TB-5 in the input.)
:::

:::exercise
id: proj-algo-03-board
level: 3
title: "Project 3: ordering the board"
mode: python
path: algo/board_order.py
file: board_order.py
limit: 3
---
Write `sort_board(tasks, mode)`, returning the list of task ids in display order. Each task is a dict with `id`, `blocked` (bool), `priority` (int, 1 = most urgent), `due` (ISO date string, or `None` for no due date), `title` and `created` (int timestamp).

- `mode == "default"`: blocked tasks first; then priority ascending; then due date ascending with **no due date last**; then title, case-insensitively.
- `mode == "recent"`: priority ascending; then `created` **descending** (newest first).
- `mode == "title-desc"`: title descending, case-insensitively; ties by `id` **ascending**.

Use `sorted` with key functions (and two stable sorts where a string key must go descending).
---starter
def sort_board(tasks, mode):
    pass
---test
T = [
    {"id": "TB-1", "blocked": False, "priority": 2, "due": "2025-03-10", "title": "write docs", "created": 3},
    {"id": "TB-2", "blocked": True, "priority": 3, "due": None, "title": "Fix login", "created": 1},
    {"id": "TB-3", "blocked": False, "priority": 2, "due": None, "title": "add tests", "created": 4},
    {"id": "TB-4", "blocked": False, "priority": 2, "due": "2025-03-10", "title": "Deploy", "created": 2},
    {"id": "TB-5", "blocked": False, "priority": 1, "due": "2025-04-01", "title": "audit", "created": 5},
]
[sort_board(T, "default"), sort_board(T, "recent"), sort_board(T, "title-desc")]
---test
T = [{"id": "b", "blocked": False, "priority": 1, "due": None, "title": "Same", "created": 1},
     {"id": "a", "blocked": False, "priority": 1, "due": None, "title": "same", "created": 2}]
[sort_board(T, "default"), sort_board(T, "title-desc")]
---test
sort_board([], "default")
---test
# efficiency: 40,000 tasks
T = [{"id": f"t{i}", "blocked": i % 17 == 0, "priority": i % 4 + 1, "due": None if i % 5 == 0 else f"2025-{i % 12 + 1:02d}-{i % 28 + 1:02d}", "title": f"Task {(i * 7919) % 1000}", "created": i} for i in range(40_000)]
r = sort_board(T, "default")
(r[:3], r[-1], sort_board(T, "recent")[:2])
---hint
`default` key: `(not t["blocked"], t["priority"], t["due"] is None, t["due"] or "", t["title"].lower())`. `False` sorts before `True`, so `not blocked` puts blocked first and `due is None` puts missing dates last.
---hint
`title-desc`: sort by `id` ascending first, then by `title.lower()` with `reverse=True`. Stability keeps the id order among equal titles. (`reverse=True` keeps equal elements in their original order too.)
---solution
def sort_board(tasks, mode):
    if mode == "default":
        key = lambda t: (not t["blocked"], t["priority"], t["due"] is None, t["due"] or "", t["title"].lower())
        ordered = sorted(tasks, key=key)
    elif mode == "recent":
        ordered = sorted(tasks, key=lambda t: (t["priority"], -t["created"]))
    elif mode == "title-desc":
        by_id = sorted(tasks, key=lambda t: t["id"])
        ordered = sorted(by_id, key=lambda t: t["title"].lower(), reverse=True)
    else:
        raise ValueError(mode)
    return [t["id"] for t in ordered]
---explain
Tuple keys handle several ascending keys at once. `None` can't be compared with strings, so the `due is None` flag sorts missing dates last and `t["due"] or ""` gives the date slot a comparable value. Descending numbers are negated; a descending string is a separate stable sort. Python's `reverse=True` still keeps equal elements in their original order, which is what makes the two-pass trick work. Each sort is O(n log n).
---mistake
,\s*reverse\s*=\s*True\s*\)[\s\S]*"recent"|"recent"[\s\S]*priority[^\n]*reverse\s*=\s*True
`reverse=True` on the whole recent-view key would also reverse priority. Negate `created` instead.
:::

:::reading
- [Sorting HOW TO](https://docs.python.org/3/howto/sorting.html) in the Python docs: key functions, stability and multi-pass sorts.
- [listsort.txt](https://github.com/python/cpython/blob/main/Objects/listsort.txt): Tim Peters' own description of Timsort, in the CPython source.
- [Sorting lower bounds and linear-time sorts](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-5-linear-sorting/) in MIT 6.006, lecture 5.
:::
