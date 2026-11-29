---
id: ds-arrays
title: Arrays and dynamic arrays
summary: Contiguous memory and O(1) indexing, why inserting at the front is O(n), how a dynamic array grows and why append is amortized O(1), circular buffers, in-place algorithms with two indexes, and 2D grids.
minutes: 40
---
> [!project] Taskboard, step 2: the activity feed
> Every board shows its latest activity: "Ana moved TB-12 to done", "Ben commented on TB-40". Only the newest 50 events matter, and new ones arrive constantly. This step builds `ActivityFeed`, a fixed-size **ring buffer** that adds an event in O(1) and never shifts anything.

## An array is one block of memory

An **array** stores its elements side by side in one contiguous block. Element *i* lives at `start + i × size`, so reading or writing any position is one multiplication and one memory access: **O(1)**, whether the array holds 10 elements or 10 million.

Python's `list` is an array (of references, as the last lesson showed). So is a Java `ArrayList`, a C++ `vector` and a JavaScript array.

```python run
feed = ["created TB-1", "assigned TB-1", "commented TB-1"]
print(feed[0])      # first: O(1)
print(feed[-1])     # last: O(1)
feed[1] = "assigned TB-1 to Ana"   # overwrite in place: O(1)
print(feed)
```

## Inserting and deleting means shifting

Positions are fixed by arithmetic, so there's no gap to put a new element into. Inserting at index *i* shifts every element from *i* onwards one place to the right; deleting shifts them left.

```
insert "X" at index 1:   [A, B, C, D]  →  [A, _, B, C, D]  →  [A, X, B, C, D]
                                           3 elements moved
```

| Operation | Cost | Why |
|---|---|---|
| read or write `a[i]` | O(1) | address arithmetic |
| append at the end | O(1) amortized | no shifting (see below) |
| remove from the end | O(1) | no shifting |
| insert or remove at index *i* | O(n − i) | shift everything after *i* |
| insert or remove at the front | O(n) | shift everything |
| find a value | O(n) | check each slot |

> [!mistake] Using a list as a queue
> `events.pop(0)` takes the oldest element, but shifts every other element left: O(n) each time. A loop that drains a list with `pop(0)` is O(n²). Use `collections.deque` (lesson 4) or a ring buffer (below).

## How a dynamic array grows

A plain array has a fixed size. A **dynamic array** (Python's `list`) hides that by keeping spare room, its **capacity**, beyond its length. `append` writes into the spare room. When it's full, the list allocates a bigger block, copies every element across, and frees the old one.

That copy is O(n). The trick is to grow by a **multiple** of the current size (CPython grows by about 1.125×; many languages double). With doubling, starting from capacity 1:

```
appends:   1  2  3  4  5  6  7  8  9 ... 16  17
copies:    -  1  2  -  4  -  -  -  8 ... -   16
```

To reach n elements, the copies total 1 + 2 + 4 + … + n/2 < n. Spread over n appends, that's **less than one copy per append**: append is **amortized O(1)**. Any single append might be slow; a long run of them is fast on average.

```python run
import sys
items = []
last = sys.getsizeof(items)
for i in range(40):
    items.append(i)
    size = sys.getsizeof(items)
    if size != last:
        print(f"len {len(items):>2}: grew to {size} bytes")
        last = size
```

> [!plain] In plain English
> **Amortized O(1)** means "occasionally expensive, but cheap on average over many operations", like paying rent monthly: one big payment, spread over 30 days.

> [!whynot] Why not grow by a fixed amount, say 100 slots each time?
> Then reaching n elements takes n/100 resizes, each copying up to n elements: about n²/200 copies in total. That's O(n²) for n appends, so append would be O(n) amortized. Growing by a *factor* is what keeps the total linear. The cost is some wasted space: up to half the capacity can be empty right after doubling.

## Ring buffers: a fixed-size queue

A **ring buffer** (circular buffer) is an array of fixed capacity with a `start` index. Writing past the end wraps around to position 0, overwriting the oldest element. Nothing ever shifts.

```
capacity 4, after adding A B C D:   [A B C D]  start=0  (oldest is A)
add E (overwrites the oldest):      [E B C D]  start=1  (oldest is B)
add F:                              [E F C D]  start=2
oldest to newest:  C D E F   =  slots start, start+1, … wrapping with % 4
```

The wrap is the `%` (modulo) operator: slot `(start + i) % capacity`. Ring buffers are everywhere a stream must keep its last N items: logs, audio, network packets, "recent activity".

## Two indexes, in place

Many array problems are solved by walking two indexes through the same array, so no second array is needed: **O(1) extra space**. Reversing in place swaps the ends and moves inwards:

```python run
def reverse_in_place(a):
    i, j = 0, len(a) - 1
    while i < j:
        a[i], a[j] = a[j], a[i]   # swap
        i += 1
        j -= 1

cols = ["todo", "doing", "review", "done"]
reverse_in_place(cols)
print(cols)
```

Removing elements in place uses a **read** index and a **write** index: read every element, copy only the keepers to the write position, then cut the tail.

```python run
def drop_done(statuses):
    w = 0
    for r in range(len(statuses)):
        if statuses[r] != "done":
            statuses[w] = statuses[r]
            w += 1
    del statuses[w:]          # cut once at the end: O(n) total, not O(n) per removal
    return statuses

print(drop_done(["todo", "done", "doing", "done", "todo"]))
```

## 2D arrays: grids

A grid is a list of rows. `grid[r][c]` is row *r*, column *c*. Build it with a comprehension, never with `*` on the outer list:

```python run
rows, cols = 3, 4
good = [[0] * cols for _ in range(rows)]   # 3 separate rows
bad = [[0] * cols] * rows                  # 3 references to ONE row
good[0][0] = 1
bad[0][0] = 1
print(good)
print(bad)
```

> [!mistake] `[[0] * cols] * rows`
> The outer `*` copies the **reference** to the same inner list, so every "row" is the same list. Changing one cell changes the whole column. Use `[[0] * cols for _ in range(rows)]`.

> [!deep] Why arrays are fast in practice, not just in theory
> CPUs don't fetch single bytes from memory; they fetch 64-byte **cache lines**, and they prefetch the next ones when you read sequentially. Walking an array touches memory in order, so most reads come from the CPU cache, roughly 100 times faster than main memory. A linked list (next lesson) scatters its nodes around memory, so the same O(n) walk can be several times slower. Big-O hides this constant; for real code it's often the deciding factor, and it's why "just use an array" is so often the right call. In Python the effect is muted, because a list holds references to objects that may themselves be scattered, which is part of why numeric libraries like NumPy store raw numbers contiguously.

:::quiz
q: Why is reading `a[500_000]` from a list O(1)?
- the list keeps a dict of positions
+ the element's address is computed from the start address and the index
- Python caches recently read elements
- it isn't; it's O(n)
why: Contiguous storage means address = start + index × size: one calculation.
:::

:::quiz
q: A dynamic array doubles its capacity when full. What is the amortized cost of append?
+ O(1)
- O(log n)
- O(n)
- O(n²)
why: The copies add up to less than n over n appends, so less than one copy per append on average.
:::

:::quiz
q: In a ring buffer of capacity 8 whose oldest element is at index `start`, where is the i-th oldest element?
- `start + i`
+ `(start + i) % 8`
- `i % start`
- `8 - i`
why: Positions wrap around past the end with modulo.
:::

:::quiz
q: What does `grid = [[0] * 3] * 3; grid[0][0] = 1` leave in `grid`?
- [[1, 0, 0], [0, 0, 0], [0, 0, 0]]
+ [[1, 0, 0], [1, 0, 0], [1, 0, 0]]
- an error
- [[1, 1, 1], [0, 0, 0], [0, 0, 0]]
why: All three rows are the same list object.
:::

:::exercise
id: ds-arr-rotate
level: 2
title: Rotate the columns
mode: python
---
Write `rotate(items, k)` that returns a **new** list with the elements shifted `k` places to the right, wrapping around the end. `k` can be larger than the list's length; an empty list stays empty.

`rotate(["a", "b", "c", "d"], 1)` is `["d", "a", "b", "c"]`.
---starter
def rotate(items, k):
    pass
---test
rotate(["a", "b", "c", "d"], 1)
---test
rotate(["a", "b", "c", "d"], 3)
---test
rotate([1, 2, 3], 7)
---test
rotate([], 5)
---test
rotate([1, 2], 0)
---hint
Rotating by `len(items)` changes nothing, so reduce `k` with `% len(items)` first. Guard the empty list before you do.
---hint
The last `k` elements move to the front: `items[-k:] + items[:-k]`, but check what `items[-0:]` means.
---solution
def rotate(items, k):
    if not items:
        return []
    k %= len(items)
    if k == 0:
        return items[:]
    return items[-k:] + items[:-k]
---explain
After `k %= n`, the result is the last k elements followed by the rest: O(n). The `k == 0` case matters because `items[-0:]` is the whole list, not an empty one.
---mistake
%\s*len\(\s*items\s*\)(?![\s\S]*if\s+not\s+items)(?![\s\S]*len\(\s*items\s*\)\s*==\s*0)
`k % len(items)` raises `ZeroDivisionError` on an empty list. Return early when `items` is empty.
:::

:::exercise
id: ds-arr-compact
level: 2
title: Drop archived tasks in place
mode: python
limit: 2
---
Write `compact(ids, archived)` that removes from the list `ids` every id that is in the set `archived`, **in place** (modify `ids` itself, keeping the order of what remains), and returns the number of ids removed. It must handle 200,000 ids quickly, so no `remove()` or `pop(i)` in a loop.
---starter
def compact(ids, archived):
    pass
---test
ids = [1, 2, 3, 4, 5]
n = compact(ids, {2, 4})
(n, ids)
---test
ids = [7, 7, 7]
n = compact(ids, {7})
(n, ids)
---test
ids = []
(compact(ids, {1}), ids)
---test
# efficiency: 200,000 ids, half of them archived
ids = list(range(200_000))
n = compact(ids, set(range(0, 200_000, 2)))
(n, len(ids), ids[:3])
---hint
Use a read index and a write index. Copy each id you keep to the write position.
---hint
When you're done, `del ids[w:]` cuts the leftover tail in one go.
---solution
def compact(ids, archived):
    w = 0
    for r in range(len(ids)):
        if ids[r] not in archived:
            ids[w] = ids[r]
            w += 1
    removed = len(ids) - w
    del ids[w:]
    return removed
---explain
Each element is read once and written at most once, and the tail is cut once: O(n) time, O(1) extra space. Calling `ids.remove(x)` for each archived id would shift the list each time: O(n²).
---mistake
\.remove\(|\.pop\(\s*\w
Removing elements one at a time shifts the rest of the list every time: O(n) each, O(n²) in total. Use a write index and cut the tail once.
---mistake
^(?<![\s\S])(?![\s\S]*ids\[\s*\w+\s*\]\s*=)(?![\s\S]*ids\[:\]\s*=)(?![\s\S]*del\s+ids)[\s\S]*ids\s*=\s*\[
`ids = [...]` builds a new list and rebinds your local name; the caller's list doesn't change. Modify `ids` itself (assign to `ids[w]`, or `ids[:] = ...`).
:::

:::exercise
id: ds-arr-grid
level: 2
title: Count the busy cells
mode: python
---
Taskboard's calendar view is a grid of days (rows) by members (columns), where each cell is the number of tasks due. Write `busiest_day(grid)` that returns the **index** of the row with the largest total. If several tie, return the smallest index. The grid has at least one row.
---starter
def busiest_day(grid):
    pass
---test
busiest_day([[1, 0, 2], [3, 1, 0], [0, 0, 0]])
---test
busiest_day([[2, 2], [4, 0], [1, 1]])
---test
busiest_day([[0]])
---test
busiest_day([[1, 1], [0, 5], [6, 0]])
---hint
`sum(row)` is the total of one row. Keep the best total and its index as you go.
---solution
def busiest_day(grid):
    best, best_i = None, 0
    for i, row in enumerate(grid):
        total = sum(row)
        if best is None or total > best:
            best, best_i = total, i
    return best_i
---explain
One pass over every cell: O(rows × columns). Using `>` rather than `>=` keeps the first of any tied rows.
:::

:::exercise
id: ds-arr-debug-matrix
level: 2
title: "Debug: every row changes"
mode: python
debug: true
---
`empty_calendar(days, members)` should build a `days × members` grid of zeros, and `assign(grid, day, member)` adds one to a cell. But assigning one task to day 0 shows up on every day. Fix `empty_calendar`.
---starter
def empty_calendar(days, members):
    return [[0] * members] * days


def assign(grid, day, member):
    grid[day][member] += 1
    return grid
---test
assign(empty_calendar(3, 2), 0, 1)
---test
assign(assign(empty_calendar(2, 2), 1, 0), 1, 0)
---test
empty_calendar(0, 4)
---hint
Run `g = empty_calendar(3, 2); print(g[0] is g[1])`.
---solution
def empty_calendar(days, members):
    return [[0] * members for _ in range(days)]


def assign(grid, day, member):
    grid[day][member] += 1
    return grid
---explain
`[row] * days` repeats a reference to the same row object. The comprehension evaluates `[0] * members` once per day, so each row is its own list.
:::

:::exercise
id: ds-arr-predict-growth
level: 1
title: "Predict: the cost of n appends"
mode: answer
placeholder: O(…)
---
A dynamic array doubles its capacity whenever it's full. What is the **total** cost of appending n elements, one at a time, to an empty one?
---answer
O(n)
---answer
linear
---solution
O(n)
---explain
The copies total less than n (1 + 2 + 4 + … + n/2), plus n writes: O(n) in total, so O(1) amortized per append.
:::

:::exercise
id: proj-ds-02-feed
level: 3
title: "Project 2: the activity feed"
mode: python
path: dsa/activity_feed.py
file: activity_feed.py
limit: 2
---
Write a class `ActivityFeed` that keeps the newest `capacity` events in a ring buffer:

- `ActivityFeed(capacity)` creates an empty feed backed by a list of `capacity` slots (`[None] * capacity`).
- `add(event)` stores an event in O(1). When the feed is full, it overwrites the oldest one.
- `latest(n)` returns up to `n` events, **newest first**.
- `len(feed)` returns how many events are stored (implement `__len__`).

Don't use `pop(0)`, `insert(0, …)` or slicing in `add`: the point is that nothing moves.
---starter
class ActivityFeed:
    def __init__(self, capacity):
        pass

    def add(self, event):
        pass

    def latest(self, n):
        pass

    def __len__(self):
        pass
---test
f = ActivityFeed(3)
for e in ["created", "assigned", "commented"]:
    f.add(e)
f.latest(2)
---test
f = ActivityFeed(3)
for e in "ABCDE":
    f.add(e)
(len(f), f.latest(5))
---test
f = ActivityFeed(2)
(len(f), f.latest(3))
---test
f = ActivityFeed(1)
f.add("x"); f.add("y")
f.latest(1)
---test
# efficiency: 500,000 events into a feed of 50
f = ActivityFeed(50)
for i in range(500_000):
    f.add(i)
f.latest(3)
---hint
Keep `self.slots = [None] * capacity`, `self.start` (index of the oldest event) and `self.count`.
---hint
While not full, the next free slot is `(start + count) % capacity`. When full, write at `start` and move `start` on by one (with `%`).
---hint
The newest event is at `(start + count - 1) % capacity`; step backwards from there for `latest`.
---solution
class ActivityFeed:
    def __init__(self, capacity):
        self.slots = [None] * capacity
        self.capacity = capacity
        self.start = 0
        self.count = 0

    def add(self, event):
        if self.count < self.capacity:
            self.slots[(self.start + self.count) % self.capacity] = event
            self.count += 1
        else:
            self.slots[self.start] = event
            self.start = (self.start + 1) % self.capacity

    def latest(self, n):
        out = []
        for i in range(min(n, self.count)):
            out.append(self.slots[(self.start + self.count - 1 - i) % self.capacity])
        return out

    def __len__(self):
        return self.count
---explain
`add` writes one slot and moves at most one index: O(1), however many events have passed through. `latest(n)` is O(n) for the n events it returns, and memory stays fixed at `capacity` slots.
---mistake
\.pop\(\s*0\s*\)|\.insert\(\s*0|del\s+self\.\w+\[\s*0\s*\]
Removing from the front of a list shifts every element: O(capacity) per event. Overwrite the oldest slot instead.
:::

:::reading
- [Lists](https://docs.python.org/3/tutorial/introduction.html#lists) and [More on lists](https://docs.python.org/3/tutorial/datastructures.html#more-on-lists) in the Python tutorial.
- [How lists are implemented](https://docs.python.org/3/faq/design.html#how-are-lists-implemented-in-cpython) in the Python design FAQ.
- [Amortized analysis](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-2-data-structures-and-dynamic-arrays/) in MIT 6.006, lecture 2.
:::
