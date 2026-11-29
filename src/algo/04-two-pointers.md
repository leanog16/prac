---
id: algo-pointers
title: Two pointers and sliding windows
summary: Turning O(n²) pair and subarray searches into O(n) passes: pointers moving in from both ends of a sorted list, read and write pointers, fixed-size and variable-size sliding windows with the "expand, then shrink" loop, windows that track counts in a dict, the monotonic deque for window maximums, and prefix sums for instant range totals.
minutes: 45
requires: algo-sorting, ds-hash
---
> [!project] Taskboard, step 4: busy and calm stretches
> The workload chart answers two questions for a team: "what's the most tasks we ever had due within any 7-day window?" and "what's the longest run of consecutive days our total load stayed under capacity?" Checking every possible start and end is O(n²) windows. This step answers both in a single pass with **sliding windows**.

## The problem these solve

Many questions are about **pairs** of elements or **contiguous runs** (subarrays) of a list: "two estimates that add up to 8", "the 7 consecutive days with the most activity", "the longest stretch without a repeated assignee". The direct approach tries every pair or every (start, end): O(n²), or O(n³) if each window is summed from scratch.

Two pointers and sliding windows exploit **structure** (sorted order, or a window that changes by one element at a time) so each pointer only moves forward, and the whole search is O(n).

## Pointers from both ends

In a **sorted** list, to find two values adding up to a target, start one pointer at each end. If their sum is too small, the only way to grow it is to move the left pointer right; if too big, move the right pointer left.

```python run
def pair_sum(sorted_vals, target):
    i, j = 0, len(sorted_vals) - 1
    while i < j:
        s = sorted_vals[i] + sorted_vals[j]
        if s == target:
            return (sorted_vals[i], sorted_vals[j])
        if s < target:
            i += 1          # need a bigger sum
        else:
            j -= 1          # need a smaller sum
    return None

print(pair_sum([1, 2, 3, 5, 8, 13], 11))
print(pair_sum([1, 2, 3], 100))
```

Why is it safe to discard `sorted_vals[i]` when the sum is too small? It was paired with the **largest** remaining value and still fell short, so no other partner can work. Each step discards one element: O(n) and O(1) extra space. (The hash-table version from the Data Structures track also takes O(n) but needs O(n) memory, and works on unsorted data.)

Reversing a list in place and checking a palindrome use the same inward-moving pair.

## Read and write pointers

You've already seen this in the arrays lesson: a **read** pointer visits every element and a **write** pointer marks where the next kept element goes. It removes or deduplicates elements in place in one pass. Merging two sorted lists (merge sort's merge step) is two read pointers, one per list, always advancing the one with the smaller element.

## Fixed-size sliding windows

For "the k consecutive days with the most tasks", don't sum each window from scratch. When the window slides one step right, **one** element enters and **one** leaves: add the new one, subtract the old one.

```
loads: [3, 1, 4, 1, 5, 9, 2]     k = 3
window [3 1 4]                   sum 8
        [1 4 1]                  8 - 3 + 1 = 6
           [4 1 5]               6 - 1 + 5 = 10
              [1 5 9]            10 - 4 + 9 = 15  ← best
                 [5 9 2]         15 - 1 + 2 = 16  ← better
```

```python run
def best_window(loads, k):
    s = sum(loads[:k])
    best = s
    for i in range(k, len(loads)):
        s += loads[i] - loads[i - k]     # one enters, one leaves
        best = max(best, s)
    return best

print(best_window([3, 1, 4, 1, 5, 9, 2], 3))
```

O(n) instead of O(n × k).

> [!mistake] Forgetting what leaves the window
> Adding the new element without subtracting `loads[i - k]` turns the window sum into a running total that only grows. Write the two updates as one line, `s += new - old`, so you can't do one without the other.

## Variable-size windows: expand, then shrink

When the window's size isn't fixed ("the **longest** run whose total stays ≤ capacity", "the **shortest** run whose total reaches a target"), use two pointers `left` and `right` that both only move forward:

1. Move `right` one step to **expand** the window, adding the new element.
2. While the window breaks the rule, move `left` to **shrink** it, removing elements.
3. Now the window is valid: update the answer.

```python run
def longest_under(loads, cap):
    left, total, best = 0, 0, 0
    for right, x in enumerate(loads):
        total += x                       # expand
        while total > cap:               # shrink until valid again
            total -= loads[left]
            left += 1
        best = max(best, right - left + 1)
    return best

print(longest_under([2, 1, 3, 1, 1, 4, 1], 5))   # [1, 3, 1] or [3, 1, 1]: length 3
```

The `while` inside the `for` looks like O(n²), but `left` only moves forward and never past `right`, so over the whole run it moves at most n times. Each element enters once and leaves at most once: **O(n)**, the same amortized argument as the monotonic stack.

This only works when shrinking the window can only help and expanding can only hurt (or vice versa). With **non-negative** loads, adding an element never decreases the total, so the rule is monotonic. With negative numbers, it isn't, and you need prefix sums instead.

## Windows that count things

A window's state can be richer than a sum: a dict of counts inside the window answers "longest stretch with no repeated assignee" or "with at most 2 distinct labels".

```python run
def longest_distinct(people):
    count, left, best = {}, 0, 0
    for right, p in enumerate(people):
        count[p] = count.get(p, 0) + 1
        while count[p] > 1:                      # p is now repeated: shrink
            count[people[left]] -= 1
            left += 1
        best = max(best, right - left + 1)
    return best

print(longest_distinct(["ana", "ben", "ana", "chen", "dee", "ben"]))
```

## The largest value in a window: a monotonic deque

A window's **sum** is easy to maintain: add what enters, subtract what leaves. Its **maximum** isn't: when the current maximum slides out, nothing tells you the next one without looking at the whole window again, which makes the pass O(n × k).

The fix is a **deque of indexes** whose values are in decreasing order, front to back. The front is always the current maximum. For each new value `x`:

1. **Pop from the back** every index whose value is `<= x`. They are older and no larger than `x`, so they can never be the maximum again while `x` is in the window.
2. Push the new index at the back.
3. If the front index has slid out of the window (`front <= i - k`), pop it from the front.
4. Once the first window is full, `values[deque[0]]` is the window's maximum.

```
values: [1, 3, -1, -3, 5, 3, 6, 7]     k = 3
i=0  x=1    deque of values: [1]
i=1  x=3    pop 1 (<= 3)        [3]
i=2  x=-1                       [3, -1]            window [1 3 -1]: max 3
i=3  x=-3                       [3, -1, -3]        window [3 -1 -3]: max 3
i=4  x=5    pop -3, -1, 3       [5]                window [-1 -3 5]: max 5
i=5  x=3                        [5, 3]             window [-3 5 3]: max 5
i=6  x=6    pop 3, 5            [6]                window [5 3 6]: max 6
i=7  x=7    pop 6               [7]                window [3 6 7]: max 7
```

```python run
from collections import deque

def window_max(values, k):
    dq = deque()                       # indexes; their values decrease from front to back
    out = []
    for i, x in enumerate(values):
        while dq and values[dq[-1]] <= x:    # these can never be a maximum again
            dq.pop()
        dq.append(i)
        if dq[0] <= i - k:                   # the front slid out of the window
            dq.popleft()
        if i >= k - 1:                       # the first full window ends at index k - 1
            out.append(values[dq[0]])
    return out

print(window_max([1, 3, -1, -3, 5, 3, 6, 7], 3))
```

Each index is pushed once and popped at most once, so the whole pass is O(n), the same argument as the monotonic stack in the Data Structures track. The deque stores **indexes**, not values, so it can tell when the front has left the window. Swap `<=` for `>=` to track the window minimum.

## Prefix sums

When you need the totals of **many** different ranges, precompute **prefix sums**: `prefix[i]` is the total of the first i elements. Then the sum of `a[i:j]` is `prefix[j] - prefix[i]`: O(1) per query after O(n) setup.

```python run
from itertools import accumulate

loads = [3, 1, 4, 1, 5, 9, 2]
prefix = [0] + list(accumulate(loads))      # [0, 3, 4, 8, 9, 14, 23, 25]
def range_sum(i, j):                         # sum of loads[i:j]
    return prefix[j] - prefix[i]
print(prefix)
print(range_sum(2, 5), sum(loads[2:5]))
```

Prefix sums also handle negative numbers, where sliding windows fail: "a subarray summing to exactly k" becomes "two prefix sums that differ by k", found with a dict of prefix sums seen so far.

> [!whynot] Why not check every window?
> There are n(n + 1)/2 contiguous windows: 5 billion for 100,000 days, before even summing them. Two pointers and windows work by noticing that most of those windows can never be the answer, and skipping them without looking. The price is that you need a monotonic rule (non-negative numbers, sorted input); when you don't have one, prefix sums plus a hash table are the next tool to try.

> [!deep] Sliding windows in real systems
> TCP's flow control is literally a sliding window: the receiver advertises how many bytes past the last acknowledged one the sender may have in flight, and the window slides forward as acknowledgements arrive. Rate limiters (the Data Structures boss round) use sliding windows over timestamps. Time-series databases and stream processors (Kafka Streams, Flink) compute "tumbling" (fixed, non-overlapping) and "hopping" or "sliding" (overlapping) windows for metrics like "requests per minute, updated every 10 seconds", keeping running aggregates exactly as `best_window` does instead of re-scanning.

:::quiz
q: In the sorted pair-sum search, the current sum is too small. Why is it safe to move the left pointer right?
- the left element is the largest
+ the left element was paired with the largest remaining value and still fell short, so no partner can work for it
- the list is reversed
- it isn't safe; you must try every pair
why: Every other partner is smaller than the right element, so the sum would be even smaller.
:::

:::quiz
q: A fixed window of size k slides one step. What changes in its sum?
- everything must be re-added
+ one element is added and one is subtracted
- only the new element is added
- the sum doubles
why: That's what makes each step O(1).
:::

:::quiz
q: The variable-window loop has a `while` inside a `for`. Why is it O(n)?
- the while loop runs once per iteration
+ `left` only moves forward, at most n times over the whole run
- Python optimizes it
- because the window is small
why: Each element enters once and leaves at most once.
:::

:::quiz
q: With `prefix = [0, 3, 4, 8, 9]` for `a = [3, 1, 4, 1]`, what is the sum of `a[1:4]`?
- 9
+ 6
- 8
- 5
why: `prefix[4] - prefix[1]` = 9 − 3 = 6, which is 1 + 4 + 1.
:::

:::quiz
q: In the window-maximum deque, a new value `x` arrives. Why is it safe to pop every back entry whose value is `<= x`?
- they are the oldest entries, so they must leave the window first
+ they are older than `x` and not larger, so `x` will outlast and outrank them in every window that contains them
- they would make the deque unsorted by index
- the deque can only hold k values
why: A popped entry would only be the maximum of a window if nothing bigger were in it, but `x` is in every later window that contains the entry, and `x` is at least as large.
:::

:::exercise
id: algo-tp-pair
level: 2
title: Two estimates that fill a slot
mode: python
limit: 2
---
`estimates` is sorted ascending. Write `fill(estimates, target)` that returns a pair of **values** `(a, b)` from two different positions with `a + b == target` and `a <= b`, using two pointers and O(1) extra memory. If several pairs work, return the one with the **smallest** `a`. Return `None` if none does.
---starter
def fill(estimates, target):
    pass
---test
fill([1, 2, 3, 5, 8, 13], 11)
---test
fill([1, 2, 4, 4, 6], 8)
---test
fill([4], 8)
---test
fill([1, 2, 3], 100)
---test
# efficiency: 300,000 sorted estimates
fill(list(range(300_000)), 599_997)
---hint
`i = 0`, `j = len - 1`. Compare `estimates[i] + estimates[j]` with the target and move one pointer inward.
---hint
The first pair you meet already has the smallest possible `a`: every smaller `a` was ruled out before `i` moved past it.
---solution
def fill(estimates, target):
    i, j = 0, len(estimates) - 1
    while i < j:
        s = estimates[i] + estimates[j]
        if s == target:
            return (estimates[i], estimates[j])
        if s < target:
            i += 1
        else:
            j -= 1
    return None
---explain
Each step discards one value that can't be in any remaining pair: O(n) time, O(1) memory. `i < j` keeps the two positions different, so `[4]` can't pair 4 with itself while `[4, 4]` would.
---mistake
\{\s*\}|set\(|dict\(
A set or dict works, but uses O(n) memory. On sorted input, two pointers need none.
:::

:::exercise
id: algo-tp-window
level: 2
title: The busiest week
mode: python
limit: 2
---
`created[i]` is the number of tasks created on day i. Write `busiest(created, k)` that returns `(start, total)`: the start index of the `k` consecutive days with the largest total, and that total. On ties, return the **earliest** start. Assume `1 <= k <= len(created)`. Slide the window in O(n).
---starter
def busiest(created, k):
    pass
---test
busiest([3, 1, 4, 1, 5, 9, 2], 3)
---test
busiest([2, 2, 2, 2], 2)
---test
busiest([7], 1)
---test
# efficiency: 200,000 days, k = 1,000
busiest([(i * 7919) % 101 for i in range(200_000)], 1_000)
---hint
Start with `s = sum(created[:k])`. For each `i` from `k`, update `s += created[i] - created[i - k]`; that window starts at `i - k + 1`.
---hint
Use `>` (not `>=`) when comparing with the best, so ties keep the earliest start.
---solution
def busiest(created, k):
    s = sum(created[:k])
    best, best_start = s, 0
    for i in range(k, len(created)):
        s += created[i] - created[i - k]
        if s > best:
            best, best_start = s, i - k + 1
    return (best_start, best)
---explain
One addition and one subtraction per step: O(n), regardless of k. Summing each window from scratch would be O(n × k): 200 million additions here.
---mistake
sum\(\s*created\[\s*\w+\s*:\s*\w+\s*\+\s*k\s*\]\s*\)
Summing each window from scratch is O(n × k). Keep a running sum: add the day entering, subtract the day leaving.
:::

:::exercise
id: algo-tp-distinct
level: 3
title: The longest stretch, nobody twice
mode: python
limit: 2
---
`log` is the sequence of members who closed tasks, in order. Write `longest_unique(log)` that returns the length of the longest **contiguous** stretch in which no member appears twice. One pass, O(n).
---starter
def longest_unique(log):
    pass
---test
longest_unique(["ana", "ben", "ana", "chen", "dee", "ben"])
---test
longest_unique(["ana", "ana", "ana"])
---test
longest_unique([])
---test
longest_unique(["a", "b", "c"])
---test
# efficiency: 150,000 entries over 500 members
longest_unique([(i * 7919) % 500 for i in range(150_000)])
---hint
Keep a dict of counts inside the window `[left, right]`. Add `log[right]`; while it now appears twice, remove `log[left]` and move `left` right.
---hint
Alternatively, remember each member's **last index**; when you see a member again inside the window, jump `left` to one past that index.
---solution
def longest_unique(log):
    last, left, best = {}, 0, 0
    for right, m in enumerate(log):
        if m in last and last[m] >= left:
            left = last[m] + 1
        last[m] = right
        best = max(best, right - left + 1)
    return best
---explain
Remembering each member's last position lets `left` jump straight past the duplicate instead of stepping, but either version is O(n): `left` never moves backwards. The `last[m] >= left` check ignores occurrences that already slid out of the window.
---mistake
for\s+\w+\s+in\s+range\([^)]*\):\s*\n\s*(\w+\s*=.*\n\s*)*for\s+\w+\s+in\s+range
Trying every start and extending is O(n²). Slide one window: grow the right end, and move the left end past any repeat.
:::

:::exercise
id: algo-tp-shortest
level: 3
title: The shortest stretch to hit the target
mode: python
limit: 2
---
`points[i]` (all non-negative) is the story points completed on day i. Write `shortest_to(points, target)` that returns the length of the **shortest** run of consecutive days whose points total **at least** `target`, or `0` if no run does.
---starter
def shortest_to(points, target):
    pass
---test
shortest_to([2, 3, 1, 2, 4, 3], 7)
---test
shortest_to([1, 1, 1], 10)
---test
shortest_to([5, 1, 9], 9)
---test
shortest_to([], 1)
---test
# efficiency: 200,000 days
shortest_to([(i * 7919) % 13 for i in range(200_000)], 60)
---hint
Expand `right` and add to a running total. **While** the total is ≥ target, the window is valid: record its length, then remove `points[left]` and move `left` to try a shorter one.
---solution
def shortest_to(points, target):
    left, total, best = 0, 0, None
    for right, p in enumerate(points):
        total += p
        while total >= target:
            length = right - left + 1
            if best is None or length < best:
                best = length
            total -= points[left]
            left += 1
    return best if best is not None else 0
---explain
For a **shortest** window you shrink while the window is still valid (to see how short it can get); for a **longest** window you shrink while it's invalid. Both pointers only move forward: O(n). Non-negative points are what make it correct: removing a day can never increase the total.
:::

:::exercise
id: algo-tp-window-max
level: 3
title: The peak load of every window
mode: python
limit: 3
---
`loads[i]` is the number of tasks due on day i. Write `weekly_peaks(loads, k)` that returns a list with the **largest** load in each window of `k` consecutive days, from the first window to the last (so `len(loads) - k + 1` values). Assume `1 <= k <= len(loads)`. It must handle 200,000 days with `k = 1,000`, so calling `max` on each window won't do.

`weekly_peaks([1, 3, -1, -3, 5, 3, 6, 7], 3)` is `[3, 3, 5, 5, 6, 7]`.
---starter
from collections import deque


def weekly_peaks(loads, k):
    pass
---test
weekly_peaks([1, 3, -1, -3, 5, 3, 6, 7], 3)
---test
weekly_peaks([4, 2, 12, 3], 1)
---test
weekly_peaks([4, 2, 12, 3], 4)
---test
weekly_peaks([5, 5, 5, 5], 2)
---test
weekly_peaks([9, 8, 7, 6, 5], 3)
---test
# efficiency: 200,000 days, windows of 1,000
loads = [(i * 7919) % 10_007 for i in range(200_000)]
r = weekly_peaks(loads, 1_000)
(len(r), r[0], r[-1], sum(r))
---hint
Keep a `deque` of **indexes** whose loads decrease from front to back. The front index is the maximum of the current window.
---hint
For each new day, pop from the back while the back's load is `<=` the new load, push the new index, and pop from the front if it's `<= i - k`. Record `loads[dq[0]]` once `i >= k - 1`.
---solution
from collections import deque


def weekly_peaks(loads, k):
    dq = deque()
    out = []
    for i, x in enumerate(loads):
        while dq and loads[dq[-1]] <= x:
            dq.pop()
        dq.append(i)
        if dq[0] <= i - k:
            dq.popleft()
        if i >= k - 1:
            out.append(loads[dq[0]])
    return out
---explain
Every index enters the deque once and leaves once, so the pass is O(n) however large k is. The front of the deque is always the largest load still inside the window.
---mistake
max\(\s*loads\[\s*\w+\s*(-\s*\w+\s*)?:
`max(loads[i:i + k])` scans every window from scratch: O(n × k). That is 200 million steps here. Keep a monotonic deque instead.
:::

:::exercise
id: algo-tp-debug-window
level: 2
title: "Debug: the window that never forgets"
mode: python
debug: true
---
`moving_totals(created, k)` should return the total of each window of `k` consecutive days, from left to right. Its totals keep growing. Fix it.
---starter
def moving_totals(created, k):
    s = sum(created[:k])
    out = [s]
    for i in range(k, len(created)):
        s += created[i]
        out.append(s)
    return out
---test
moving_totals([3, 1, 4, 1, 5], 2)
---test
moving_totals([1, 2, 3], 3)
---test
moving_totals([4, 4, 4, 4], 1)
---hint
When day `i` enters a window of size `k`, which day leaves it?
---solution
def moving_totals(created, k):
    s = sum(created[:k])
    out = [s]
    for i in range(k, len(created)):
        s += created[i] - created[i - k]
        out.append(s)
    return out
---explain
Sliding the window right by one adds `created[i]` and drops `created[i - k]`. Without the subtraction, `s` is a running total of everything so far, not a window.
:::

:::exercise
id: algo-tp-predict
level: 1
title: "Predict: a prefix sum"
mode: answer
placeholder: a number
---
`prefix = [0, 2, 5, 6, 10, 12]` is the prefix-sum list of some list `a` (so `prefix[i]` is the sum of the first `i` elements). What is `sum(a[1:4])`?
---answer
8
---answer
eight
---solution
8
---explain
`sum(a[1:4]) = prefix[4] - prefix[1] = 10 - 2 = 8`. (The list was `[2, 3, 1, 4, 2]`, and 3 + 1 + 4 = 8.)
:::

:::exercise
id: proj-algo-04-stretches
level: 3
title: "Project 4: busy and calm stretches"
mode: python
path: algo/stretches.py
file: stretches.py
limit: 3
---
Write two functions for the workload chart:

- `peak_due(due_days, w)`: `due_days` is a **sorted** list of integers (the day number each task is due; repeats allowed). Return the largest number of tasks due within any window of `w` consecutive days, i.e. any range `[d, d + w - 1]`.
- `longest_calm(loads, cap)`: `loads[i] >= 0` is the team's load on day i. Return `(start, length)` of the longest run of consecutive days whose **total** load is at most `cap` (earliest start on ties; `(0, 0)` if no single day fits).
---starter
def peak_due(due_days, w):
    pass


def longest_calm(loads, cap):
    pass
---test
[peak_due([1, 2, 2, 5, 6, 7, 7, 20], 3), peak_due([], 7), peak_due([4, 4, 4], 1)]
---test
[longest_calm([2, 1, 3, 1, 1, 4, 1], 5), longest_calm([9, 9], 5), longest_calm([], 3)]
---test
longest_calm([1, 1, 1, 1], 2)
---test
# efficiency: 100,000 due dates and 100,000 days of load
due = sorted((i * 7919) % 20_000 for i in range(100_000))
loads = [(i * 7919) % 7 for i in range(100_000)]
(peak_due(due, 7), longest_calm(loads, 20))
---hint
`peak_due`: a variable window over the sorted list. For each `right`, move `left` forward while `due_days[left] < due_days[right] - w + 1`; the window holds `right - left + 1` tasks.
---hint
`longest_calm`: expand, shrink while the total exceeds `cap`, then compare `right - left + 1` with the best (strictly greater, to keep the earliest start).
---solution
def peak_due(due_days, w):
    left, best = 0, 0
    for right, d in enumerate(due_days):
        while due_days[left] < d - w + 1:
            left += 1
        best = max(best, right - left + 1)
    return best


def longest_calm(loads, cap):
    left, total = 0, 0
    best_start, best_len = 0, 0
    for right, x in enumerate(loads):
        total += x
        while total > cap and left <= right:
            total -= loads[left]
            left += 1
        if right - left + 1 > best_len:
            best_start, best_len = left, right - left + 1
    return (best_start, best_len)
---explain
Both are variable windows whose pointers only move forward: O(n) each. In `peak_due` the window is defined by **values** (days) on a sorted list, not by positions, which is why it can count all tasks due in a date range. In `longest_calm`, a day heavier than `cap` empties the window entirely (`left` passes `right`), giving length 0 there.
---mistake
for\s+\w+\s+in\s+range\([^)]*\):\s*\n\s*(\w+\s*=.*\n\s*)*for\s+\w+\s+in\s+range
Checking every (start, end) pair is O(n²) windows. Move a left and right pointer forward together instead.
:::

:::reading
- [itertools.accumulate](https://docs.python.org/3/library/itertools.html#itertools.accumulate): prefix sums (and running maxima) in one call.
- [Sliding window protocol](https://en.wikipedia.org/wiki/Sliding_window_protocol) on Wikipedia: the same idea in TCP.
- [Windowing](https://nightlies.apache.org/flink/flink-docs-stable/docs/dev/datastream/operators/windows/) in the Apache Flink docs: tumbling, sliding and session windows over streams.
:::
