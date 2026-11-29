---
id: ds-heaps
title: Heaps and priority queues
summary: A priority queue's operations, the binary heap stored in an array, sifting up and down, building a heap in O(n), Python's heapq, max-heaps by negation, tie-breaking, top-k, merging sorted streams, running medians with two heaps, and updating priorities with lazy deletion.
minutes: 45
---
> [!project] Taskboard, step 7: what should I work on next?
> The "Next up" button picks the most urgent open task: highest priority first, earliest due date among equals. Tasks are added and finished all day, and priorities change. Sorting the whole list on every click is O(n log n). This step builds `NextUp` on a **heap**: O(log n) to add or take a task.

## A priority queue

A **priority queue** is a collection where every item has a priority and you always take out the item with the **best** priority (lowest number, by convention) next, whatever order they arrived in. It's a queue where urgency beats arrival.

Operations: **push** an item, **pop** the best one, **peek** at the best one. Uses are everywhere: job schedulers, the "next event" in a simulation, Dijkstra's shortest paths (Algorithms track), "the 10 largest" of a stream, and merging sorted files.

You could keep a sorted list (pop is O(1), push is O(n)) or an unsorted one (push O(1), pop O(n)). A **heap** makes both O(log n).

## A binary heap is a tree in an array

A **binary min-heap** is a binary tree with two rules:

1. **Shape**: every level is full except possibly the last, which fills from the left. (A "complete" tree.)
2. **Heap order**: every node is **less than or equal to** its children. So the smallest item is always the root.

Unlike a BST, there's no left/right ordering: siblings can be in any order. That weaker rule is what makes heaps cheap to maintain.

The shape rule means the tree packs perfectly into an array, level by level, with no pointers:

```
          1                 index:  0  1  2  3  4  5
        /   \               value: [1, 3, 2, 7, 4, 5]
       3     2
      / \   /               children of i:  2i + 1 and 2i + 2
     7   4 5                parent of i:    (i - 1) // 2
```

## Push: add at the end, sift up

Append the new item at the end of the array (the next free spot in the last level), then **sift up**: while it's smaller than its parent, swap them. It climbs at most the tree's height, and a complete tree with n nodes has height ⌊log₂ n⌋.

## Pop: move the last to the root, sift down

The root is the minimum. Remove it by moving the **last** item into the root's place, then **sift down**: while it's larger than its smaller child, swap with that child. Again at most the height: O(log n).

```python run
def push(heap, x):
    heap.append(x)
    i = len(heap) - 1
    while i > 0 and heap[i] < heap[(i - 1) // 2]:          # sift up
        p = (i - 1) // 2
        heap[i], heap[p] = heap[p], heap[i]
        i = p

def pop(heap):
    top, last = heap[0], heap.pop()
    if heap:
        heap[0] = last
        i = 0
        while True:                                       # sift down
            small, l, r = i, 2 * i + 1, 2 * i + 2
            if l < len(heap) and heap[l] < heap[small]: small = l
            if r < len(heap) and heap[r] < heap[small]: small = r
            if small == i:
                break
            heap[i], heap[small] = heap[small], heap[i]
            i = small
    return top

h = []
for x in [5, 3, 8, 1, 9, 2]:
    push(h, x)
print(h)                                 # heap order, not sorted order
print([pop(h) for _ in range(6)])        # sorted: that's heapsort
```

| Operation | Heap | Sorted list | Unsorted list |
|---|---|---|---|
| push | O(log n) | O(n) | O(1) |
| pop min | O(log n) | O(1) from the right end | O(n) |
| peek min | O(1) | O(1) | O(n) |
| build from n items | **O(n)** | O(n log n) | O(1) |

> [!deep] Why building a heap is O(n), not O(n log n)
> Pushing n items one by one costs O(n log n). `heapify` does better by sifting **down** from the last parent back to the root. Half the nodes are leaves and need no work; a quarter are one level up and sift at most 1 step; an eighth sift at most 2 steps; and so on. The total is n × (1/4 + 2/8 + 3/16 + …), and that series converges to n. Most nodes are near the bottom, and sifting down from near the bottom is short. Sifting *up* has it backwards: the many bottom nodes would have the longest trips.

## Python's heapq

The `heapq` module implements a binary min-heap on a plain list, with exactly the functions above:

```python run
import heapq

tasks = [5, 3, 8, 1, 9, 2]
heapq.heapify(tasks)                 # in place, O(n)
heapq.heappush(tasks, 0)
print(tasks[0])                      # peek: the smallest is always at index 0
print(heapq.heappop(tasks), heapq.heappop(tasks))
print(heapq.nsmallest(3, [7, 2, 9, 4, 1]), heapq.nlargest(2, [7, 2, 9, 4, 1]))
```

There's no max-heap. To pop the **largest** first, push the **negated** key, and negate again when you pop.

## Priorities with ties

Real items aren't bare numbers. Push **tuples**: they compare element by element, so `(priority, due, task)` orders by priority, then due date. But if two tuples tie on everything before the task, Python compares the tasks themselves, and dicts (or your own objects) can't be compared:

```python run
import heapq
h = []
heapq.heappush(h, (1, {"id": "TB-1"}))
try:
    heapq.heappush(h, (1, {"id": "TB-2"}))     # tie on 1, so it compares the dicts
except TypeError as e:
    print("TypeError:", e)
```

> [!mistake] Comparing the payload
> Put a unique, increasing counter before the payload: `(priority, count, task)`. The counter breaks every tie, so the payload is never compared, and equal priorities come out in insertion order (first come, first served).

## Patterns

**Top k of many.** To keep the k **largest** of a stream, keep a **min**-heap of size k. Each new item that beats the heap's smallest replaces it. The heap's root is always the "bar to beat". O(n log k), and memory O(k), even if the stream is endless.

**Merge sorted streams.** To merge k sorted lists, put the first item of each in a heap; repeatedly pop the smallest and push the next item from the list it came from. O(n log k). `heapq.merge` does exactly this.

**Running median.** Keep the smaller half of the numbers in a **max**-heap and the larger half in a **min**-heap, with sizes differing by at most one. The median is at one or both roots: O(log n) per number, O(1) per query.

> [!whynot] Why not just sort?
> If you have all the data up front and need all of it in order, sorting is simpler and just as fast. A heap wins when items **keep arriving** while you take the best ones out (a scheduler), when you only need the **top k** of n items (O(n log k) instead of O(n log n)), or when the data doesn't fit in memory and you're merging sorted chunks.

## Changing a priority: lazy deletion

`heapq` can't find an item inside the heap to change its priority: that's an O(n) search. The standard trick is **lazy deletion**: push a new entry with the new priority and mark the old entry as stale (for example, keep a dict of each task's current entry). When a stale entry reaches the top, pop it and ignore it. The heap carries some dead entries, but every operation stays O(log n).

:::quiz
q: In a min-heap stored as an array, where are the children of the item at index 4?
- 5 and 6
+ 9 and 10
- 8 and 9
- 2 and 3
why: Children of i are 2i + 1 and 2i + 2.
:::

:::quiz
q: Which is always true of a binary min-heap?
- it is sorted from left to right
- the left child is smaller than the right child
+ every node is less than or equal to its children
- it is a binary search tree
why: Only the heap order between parent and child is kept; siblings are unordered.
:::

:::quiz
q: How do you get the largest item first from Python's `heapq`?
- pass `reverse=True` to `heappop`
- use `heapq.maxheap`
+ push negated keys and negate them back when popping
- sort the list after every push
why: heapq only provides a min-heap.
:::

:::quiz
q: To keep the 100 largest values from a stream of a billion, which heap do you keep?
+ a min-heap of size 100
- a max-heap of size 100
- a max-heap of all billion values
- a min-heap of all billion values
why: The min-heap's root is the smallest of your top 100: the value a newcomer has to beat.
:::

:::quiz
q: Why do priority-queue entries often look like `(priority, counter, task)`?
- the counter makes heappush faster
+ the counter breaks ties so the tasks themselves are never compared, and equal priorities stay first-come, first-served
- heapq requires three-element tuples
- the counter is the task's position in the heap
why: Comparing tasks can raise TypeError, and ties would otherwise come out in an arbitrary order.
:::

:::exercise
id: ds-heap-topk
level: 2
title: The k biggest estimates
mode: python
limit: 2
---
Write `biggest(estimates, k)` that returns the `k` largest numbers from the list, **largest first**. If the list has fewer than `k` numbers, return them all, largest first. It must handle 300,000 estimates with a small `k` quickly, using a heap of size `k`.
---starter
def biggest(estimates, k):
    pass
---test
biggest([3, 8, 1, 9, 4], 2)
---test
biggest([5, 5, 2], 2)
---test
biggest([1], 3)
---test
biggest([], 2)
---test
# efficiency: 300,000 estimates, top 5
biggest([(i * 7919) % 1_000_003 for i in range(300_000)], 5)
---hint
Keep a min-heap of at most `k` items. Push each number; if the heap grows past `k`, pop its smallest.
---hint
At the end the heap holds the k largest. `sorted(heap, reverse=True)` orders them (that's only k items).
---solution
import heapq


def biggest(estimates, k):
    heap = []
    for x in estimates:
        if len(heap) < k:
            heapq.heappush(heap, x)
        elif k and x > heap[0]:
            heapq.heapreplace(heap, x)
    return sorted(heap, reverse=True)
---explain
Each of the n numbers costs at most O(log k), so O(n log k) overall and O(k) memory. `heapreplace` pops the smallest and pushes the newcomer in one sift. Comparing with `heap[0]` first skips the heap entirely for most numbers once the heap is full.
---mistake
sorted\(\s*estimates|estimates\.sort\(
Sorting all n numbers is O(n log n) and needs them all in memory. A heap of size k does it in O(n log k).
:::

:::exercise
id: ds-heap-merge
level: 3
title: Merge the activity logs
mode: python
limit: 2
---
Each Taskboard server writes its own activity log, a list of `(timestamp, event)` tuples already sorted by timestamp. Write `merge_logs(logs)` that takes a list of such lists and returns one list of all the tuples sorted by timestamp. On equal timestamps, earlier logs in the list come first, and within one log keep its order. Don't sort everything again: use a heap with one entry per log.
---starter
def merge_logs(logs):
    pass
---test
merge_logs([[(1, "a1"), (4, "a4")], [(2, "b2"), (3, "b3")], [(0, "c0")]])
---test
merge_logs([[(5, "x")], [(5, "y")], []])
---test
merge_logs([])
---test
# efficiency: 20 logs of 5,000 entries each
logs = [[(t * 20 + s, f"s{s}") for t in range(5_000)] for s in range(20)]
m = merge_logs(logs)
(len(m), m[:2], m[-1])
---hint
Push `(timestamp, log_index, position)` for the first entry of each non-empty log. The log index breaks ties, and also means the event strings are never compared.
---hint
Pop the smallest, append `logs[li][pos]`, and if that log has a next entry, push `(its timestamp, li, pos + 1)`.
---solution
import heapq


def merge_logs(logs):
    heap = [(log[0][0], li, 0) for li, log in enumerate(logs) if log]
    heapq.heapify(heap)
    out = []
    while heap:
        ts, li, pos = heapq.heappop(heap)
        out.append(logs[li][pos])
        if pos + 1 < len(logs[li]):
            heapq.heappush(heap, (logs[li][pos + 1][0], li, pos + 1))
    return out
---explain
The heap never holds more than k entries (one per log), so each of the n output entries costs O(log k): O(n log k) in total. `(timestamp, log index, position)` orders ties by log, then by position, which is exactly the required tie-break.
---mistake
sorted\(|\.sort\(
Sorting the concatenated logs is O(n log n) and ignores the fact that each log is already sorted. Merge with a heap of one entry per log.
:::

:::exercise
id: ds-heap-median
level: 4
title: The running median cycle time
mode: python
limit: 3
---
Write a class `RunningMedian`. `add(x)` records a task's cycle time (hours from start to done) and `median()` returns the median of everything added so far: the middle value, or the average of the two middle values (as a float) when the count is even. `median()` on no data returns `None`. Both must be O(log n) or better.
---starter
class RunningMedian:
    def __init__(self):
        pass

    def add(self, x):
        pass

    def median(self):
        pass
---test
r = RunningMedian()
out = []
for x in [5, 15, 1, 3]:
    r.add(x)
    out.append(r.median())
out
---test
RunningMedian().median()
---test
r = RunningMedian()
for x in [2, 2, 2]:
    r.add(x)
r.median()
---test
# efficiency: 100,000 adds, a median after each
r = RunningMedian()
total = 0
for i in range(100_000):
    r.add((i * 7919) % 10_007)
    total += r.median()
(r.median(), round(total))
---hint
Two heaps: `low` is a **max**-heap (store negated numbers) of the smaller half; `high` is a min-heap of the larger half. Keep `len(low)` equal to `len(high)` or one more.
---hint
`add`: push onto `low` (negated), then move `low`'s largest to `high` (so the halves stay ordered). If `high` is now bigger than `low`, move `high`'s smallest back to `low`.
---hint
`median`: if `low` is bigger, it's `-low[0]`; otherwise `(-low[0] + high[0]) / 2`.
---solution
import heapq


class RunningMedian:
    def __init__(self):
        self.low = []    # max-heap of the smaller half, negated
        self.high = []   # min-heap of the larger half

    def add(self, x):
        heapq.heappush(self.low, -x)
        heapq.heappush(self.high, -heapq.heappop(self.low))
        if len(self.high) > len(self.low):
            heapq.heappush(self.low, -heapq.heappop(self.high))

    def median(self):
        if not self.low:
            return None
        if len(self.low) > len(self.high):
            return -self.low[0]
        return (-self.low[0] + self.high[0]) / 2
---explain
Every number in `low` is ≤ every number in `high`, and the sizes differ by at most one, so the median sits at one or both roots. `add` does a constant number of pushes and pops: O(log n). `median` only peeks: O(1).
---mistake
sorted\(|\.sort\(
Sorting on every `median()` call is O(n log n) per call. Keep the two halves in heaps so the middle is always at the top.
:::

:::exercise
id: ds-heap-debug-ties
level: 2
title: "Debug: two tasks, same priority"
mode: python
debug: true
---
`Scheduler` hands out task dicts by priority (lower number first). It works until two tasks share a priority, then `add` crashes with `TypeError: '<' not supported between instances of 'dict' and 'dict'`. Fix it so ties come out in the order they were added.
---starter
import heapq


class Scheduler:
    def __init__(self):
        self.heap = []

    def add(self, priority, task):
        heapq.heappush(self.heap, (priority, task))

    def next(self):
        return heapq.heappop(self.heap)[-1]["id"] if self.heap else None
---test
s = Scheduler()
s.add(2, {"id": "TB-1"}); s.add(1, {"id": "TB-2"}); s.add(2, {"id": "TB-3"})
[s.next(), s.next(), s.next(), s.next()]
---test
s = Scheduler()
for i in range(5):
    s.add(0, {"id": i})
[s.next() for _ in range(5)]
---hint
Tuples compare left to right. When the priorities are equal, the next thing compared is the dict. Put something between them that's never equal.
---hint
`itertools.count()` gives 0, 1, 2, … each time you call `next()` on it.
---solution
import heapq
import itertools


class Scheduler:
    def __init__(self):
        self.heap = []
        self.counter = itertools.count()

    def add(self, priority, task):
        heapq.heappush(self.heap, (priority, next(self.counter), task))

    def next(self):
        return heapq.heappop(self.heap)[-1]["id"] if self.heap else None
---explain
The counter is unique and increasing, so a tie on priority is settled by the counter and the dicts are never compared. Because earlier tasks get smaller counts, equal priorities come out first-come, first-served.
:::

:::exercise
id: ds-heap-predict
level: 1
title: "Predict: the heap's array"
mode: answer
placeholder: a list
---
What does this print?

```python
import heapq
h = []
for x in [4, 1, 3, 2]:
    heapq.heappush(h, x)
print(h)
```
---answer
[1, 2, 3, 4]
---solution
[1, 2, 3, 4]
---explain
Push 4: `[4]`. Push 1: append → `[4, 1]`, sift up past 4 → `[1, 4]`. Push 3: `[1, 4, 3]` (3 ≥ its parent 1, stays). Push 2: `[1, 4, 3, 2]`; 2 is at index 3, parent index 1 holds 4, swap → `[1, 2, 3, 4]`; its new parent 1 is smaller, stop. It happens to look sorted here, but heaps are usually not sorted: push 5, 4, 3 and you get `[3, 5, 4]`.
:::

:::exercise
id: proj-ds-07-nextup
level: 3
title: "Project 7: Next up"
mode: python
path: dsa/next_up.py
file: next_up.py
limit: 3
---
Write a class `NextUp` that picks the next task to work on:

- `add(task_id, priority, due)` adds an open task. Lower `priority` numbers are more urgent; among equal priorities the earlier `due` date (an ISO string) goes first; if both tie, the task added first goes first. Adding a task id that's already open **replaces** its priority and due date.
- `take()` removes and returns the id of the most urgent open task, or `None`.
- `finish(task_id)` removes a task without taking it (finishing an unknown task is harmless).
- `len(n)` is the number of open tasks.

Every operation must be O(log n) amortized. Use lazy deletion: don't search the heap.
---starter
import heapq
import itertools


class NextUp:
    def __init__(self):
        pass

    def add(self, task_id, priority, due):
        pass

    def take(self):
        pass

    def finish(self, task_id):
        pass

    def __len__(self):
        pass
---test
n = NextUp()
n.add("TB-1", 2, "2025-03-10"); n.add("TB-2", 1, "2025-03-20"); n.add("TB-3", 1, "2025-03-15")
[n.take(), n.take(), n.take(), n.take()]
---test
n = NextUp()
n.add("TB-1", 3, "2025-01-01"); n.add("TB-2", 2, "2025-01-01")
n.add("TB-1", 1, "2025-01-01")
[len(n), n.take(), n.take(), len(n)]
---test
n = NextUp()
n.add("a", 1, "2025-01-01"); n.add("b", 1, "2025-01-01"); n.add("c", 1, "2025-01-01")
n.finish("a"); n.finish("zzz")
[len(n), n.take(), n.take(), n.take()]
---test
# efficiency: 100,000 adds, 50,000 re-prioritizations, then drain
n = NextUp()
for i in range(100_000):
    n.add(i, (i * 7919) % 97, "2025-01-01")
for i in range(0, 100_000, 2):
    n.add(i, 500, "2025-01-01")
first = [n.take() for _ in range(3)]
while n.take() is not None:
    pass
(first, len(n))
---hint
Keep `self.heap` of entries `[priority, due, count, task_id]` and `self.entry = {}` from task id to its **current** entry. Lists, not tuples, so you can mark one stale by setting its task id to `None`.
---hint
`add`: if the id is already open, mark its old entry stale. Push a fresh entry and record it in `self.entry`. `finish`: pop the id's entry from the dict and mark it stale.
---hint
`take`: pop entries until you find one whose task id isn't `None`; delete it from the dict and return its id.
---solution
import heapq
import itertools


class NextUp:
    def __init__(self):
        self.heap = []
        self.entry = {}
        self.counter = itertools.count()

    def add(self, task_id, priority, due):
        if task_id in self.entry:
            self.entry[task_id][-1] = None
        e = [priority, due, next(self.counter), task_id]
        self.entry[task_id] = e
        heapq.heappush(self.heap, e)

    def take(self):
        while self.heap:
            priority, due, count, task_id = heapq.heappop(self.heap)
            if task_id is not None:
                del self.entry[task_id]
                return task_id
        return None

    def finish(self, task_id):
        e = self.entry.pop(task_id, None)
        if e is not None:
            e[-1] = None

    def __len__(self):
        return len(self.entry)
---explain
`add` and `finish` are O(log n) and O(1); each stale entry is popped and skipped once in a later `take`, so `take` is O(log n) amortized. The counter breaks ties first-come, first-served and stops Python from comparing task ids (which might not be comparable with `None`). The dict is the source of truth for what's open, which is why `len` uses it.
---mistake
\.remove\(|\.index\(|in\s+self\.heap
Searching the heap for an entry is O(n) per change. Mark the old entry stale and skip it when it reaches the top.
:::

:::reading
- [heapq](https://docs.python.org/3/library/heapq.html) in the Python library reference, including its notes on priority queues and lazy deletion.
- [Heaps and heapsort](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-8-binary-heaps/) in MIT 6.006, lecture 8.
- [queue.PriorityQueue](https://docs.python.org/3/library/queue.html#queue.PriorityQueue): the thread-safe version for producer and consumer threads.
:::
