---
id: ds-ranges
title: Range queries with updates
summary: Answering "what is the total (or minimum) over this range?" while the data keeps changing. Why prefix sums go stale, the Fenwick tree and its lowbit trick, the segment tree for sums, minimums and maximums, choosing between them, and counting with a Fenwick tree over ranks.
minutes: 45
requires: ds-arrays, ds-trees
---
> [!project] Taskboard, step 11: the burndown chart
> Every sprint board draws a **burndown chart**: how many story points were finished on each day, and "how many points did we finish between day 3 and day 9?" Tasks are completed all day long, so the numbers change between questions, and a board can cover thousands of days of history. This step builds `Burndown`, which records points and answers range totals in O(log n) each.

## Two operations that fight each other

You have a list of numbers, say the points finished on each day of a long project, and two operations:

- **update**: change one position (a task was completed, so day 7 gains 5 points);
- **query**: the total over a range of positions, `a[lo:hi]`.

A plain list updates in O(1) but answers a query by adding up the whole range: O(n). The usual trick for fast range totals is the **prefix sum**: build a second list where `prefix[i]` is the total of the first `i` positions. A range total is then `prefix[hi] - prefix[lo]`, one subtraction.

```python run
loads = [3, 1, 4, 1, 5, 9, 2, 6]
prefix = [0]
for x in loads:
    prefix.append(prefix[-1] + x)

print(sum(loads[2:6]), prefix[6] - prefix[2])   # the same answer, O(1) per query

loads[3] = 10                                    # one value changes...
print(sum(loads[2:6]), prefix[6] - prefix[2])    # ...and the prefix list is now wrong
```

A prefix list answers queries instantly but **goes stale**: changing position `p` changes every prefix after it, so repairing the list is O(n). With updates and queries mixed, one of the two is always O(n).

| Approach | update | query |
|---|---|---|
| plain list | O(1) | O(n) |
| prefix sums | O(n) | O(1) |
| **Fenwick tree** or **segment tree** | O(log n) | O(log n) |

Both trees give up a little speed on each operation so that neither is slow. With 100,000 positions, O(n) is 100,000 steps and O(log n) is about 17.

> [!plain] In plain English
> A prefix-sum list stores one big running total, so one change ruins all of it. These trees store **many small block totals** of different sizes. A change touches only the few blocks that contain it, and a query adds up only the few blocks that exactly cover the range.

## The Fenwick tree

A **Fenwick tree** (also called a **binary indexed tree**) stores totals of blocks whose lengths are powers of two. Number the positions from **1**. Slot `i` holds the total of the block of positions that **ends at `i`** and is as long as the **lowest set bit** of `i`.

The lowest set bit of `i` is `i & -i`. Run this to see the blocks:

```python run
for i in range(1, 17):
    low = i & -i
    print(f"{i:>2} = {i:05b}   i & -i = {low:>2}   slot {i} covers positions {i - low + 1} to {i}")
```

The pattern for eight positions:

```
slot:     1    2    3    4    5    6    7    8
covers:   1    1-2  3    1-4  5    5-6  7    1-8
```

**Querying** the total of the first `i` positions: take slot `i`, then jump to `i - (i & -i)` (strip the block you just took) and repeat until you reach 0.

```
prefix(7):  slot 7 (position 7)  +  slot 6 (positions 5-6)  +  slot 4 (positions 1-4)
            7 → 7 - 1 = 6 → 6 - 2 = 4 → 4 - 4 = 0
```

Three slots cover seven positions, and each step removes one set bit from `i`, so a query takes at most about log₂ n steps.

**Updating** position `i`: add the change to slot `i`, then jump to `i + (i & -i)`, the next slot whose block also contains position `i`, and repeat until you pass `n`.

```
add to position 3:   slot 3  →  3 + 1 = 4  →  4 + 4 = 8  →  stop
                     (slots 3, 4 and 8 all cover position 3)
```

```python run
class Fenwick:
    def __init__(self, n):
        self.n = n
        self.tree = [0] * (n + 1)          # slot 0 is unused: positions start at 1

    def add(self, pos, delta):             # pos counts from 0, like a list index
        i = pos + 1
        while i <= self.n:
            self.tree[i] += delta
            i += i & -i                    # the next block that contains this position

    def prefix(self, count):               # total of the first `count` positions
        total = 0
        i = count
        while i > 0:
            total += self.tree[i]
            i -= i & -i                    # strip the block we just took
        return total

    def range_sum(self, lo, hi):           # total of positions lo up to, not including, hi
        return self.prefix(hi) - self.prefix(lo)

f = Fenwick(8)
for pos, points in enumerate([3, 1, 4, 1, 5, 9, 2, 6]):
    f.add(pos, points)
print(f.range_sum(2, 6))                   # 4 + 1 + 5 + 9
f.add(3, 9)                                # position 3 gains 9 more points
print(f.range_sum(2, 6))
```

`range_sum(lo, hi)` works like a slice: `lo` is included and `hi` is not. Subtracting two prefixes is what makes a range query; it only works because addition can be **undone** by subtraction, which matters in a moment.

> [!mistake] Position 0
> The lowbit trick needs positions that start at 1: `0 & -0` is `0`, so a loop that jumps by it never moves and runs forever. Keep the public methods 0-based like a list, and add 1 once when you enter the tree (`i = pos + 1`).

## The segment tree

A Fenwick tree can only combine values in a way you can undo (sums, counts, xor). Asking for the **minimum** over a range breaks it: you can't "subtract" a minimum. The **segment tree** is a binary tree in which every node stores the answer for a range of positions, and it works for any combining operation that is **associative** (grouping doesn't matter): sum, minimum, maximum, gcd.

Store it in an array of size `2n`. The `n` values sit in the second half, as the **leaves**; slot `i` has children `2i` and `2i + 1`, and its parent is `i // 2`. Each internal slot holds the combination of its two children.

```
values:  5  2  7  1  4  3  6  8      (n = 8, leaves at slots 8 to 15)

slot 1:                  1
                  ┌──────┴──────┐
slots 2-3:        1             3          ← min of slots 4,5 / of 6,7
                ┌─┴─┐         ┌─┴─┐
slots 4-7:      2   1         3   6
               ┌┴┐ ┌┴┐       ┌┴┐ ┌┴┐
slots 8-15:    5 2 7 1       4 3 6 8
```

**Update** one leaf, then recompute its parent, its grandparent and so on up to the root: log₂ n steps.

**Query** a range `[lo, hi)`: start with `lo` and `hi` at the leaf level and move both up one level at a time. When `lo` is a **right** child (odd), its parent would include a value outside the range, so take `lo` itself and step right; when `hi` is odd, step left and take that slot. Stop when they meet.

```python run
INF = float("inf")

class MinTree:
    def __init__(self, values):
        self.n = len(values)
        self.t = [INF] * self.n + list(values)       # leaves at n .. 2n - 1
        for i in range(self.n - 1, 0, -1):           # fill the parents, bottom-up
            self.t[i] = min(self.t[2 * i], self.t[2 * i + 1])

    def set(self, pos, value):
        i = pos + self.n
        self.t[i] = value
        while i > 1:
            i //= 2                                  # recompute each ancestor
            self.t[i] = min(self.t[2 * i], self.t[2 * i + 1])

    def lowest(self, lo, hi):                        # minimum of positions lo up to, not including, hi
        best = INF
        lo += self.n
        hi += self.n
        while lo < hi:
            if lo % 2 == 1:                          # lo is a right child: take it and step right
                best = min(best, self.t[lo])
                lo += 1
            if hi % 2 == 1:                          # hi is exclusive: step left, then take it
                hi -= 1
                best = min(best, self.t[hi])
            lo //= 2
            hi //= 2
        return best

tree = MinTree([5, 2, 7, 1, 4, 3, 6, 8])
print(tree.t)                      # slot 0 is unused; slot 1 is the minimum of everything
print(tree.lowest(2, 6))           # min of 7, 1, 4, 3
tree.set(3, 10)                    # the 1 becomes a 10
print(tree.lowest(2, 6))
```

For `lowest(2, 6)`, the leaves are slots 10 and 14. Slot 10 is even and 14 is even, so both move up to slots 5 and 7. Now `lo = 5` is odd: take slot 5 (the minimum of positions 2 and 3, which is 1), then step to 6. `hi = 7` is odd: step to 6 and take slot 6 (positions 4 and 5, which is 3). They meet. The answer is `min(1, 3) = 1`, from two slots instead of four values.

To use a different operation, change `min` and `INF` (the "nothing here" value): `+` and `0` for sums, `max` and `-INF` for maximums.

## Choosing

| Need | Use | Why |
|---|---|---|
| range totals, no updates | prefix sums | O(1) queries, nothing to maintain |
| range totals or counts **with** updates | Fenwick tree | shortest code, small constant |
| range min, max, gcd with updates | segment tree | works for any associative operation |
| "k-th smallest" or "how many are below x" while values change | Fenwick tree over counts | see below |
| changing every position in a range at once | segment tree with lazy propagation | beyond this lesson |

> [!whynot] Why not rebuild the prefix list after every update?
> If updates are rare, do. A report that loads data once and answers a million queries should use a plain prefix list: it is simpler and faster. The trees earn their place when updates and queries are **interleaved** and both are frequent, as on a live burndown chart. With 100,000 positions and 100,000 updates, rebuilding the prefix list each time is 10¹⁰ steps; the Fenwick tree needs a few million.

## Counting with a Fenwick tree

A Fenwick tree doesn't have to hold sums of money or points: it can hold **counts**. Position `v` holds "how many values equal to `v` have I seen so far?", and `prefix(v)` answers "how many values **below** `v` have I seen?" in O(log n).

To count, for each element, how many **later** elements are smaller, read the list from the right, ask the tree how many smaller values it has seen, then add the current value. Values can be huge, so first replace each one by its **rank** (its position among the distinct values in sorted order), which keeps the tree small. (In the Algorithms track you'll meet the same job again, solved with merge sort.)

```python run
class Fenwick:                              # the same class as above, shortened
    def __init__(self, n):
        self.n, self.tree = n, [0] * (n + 1)

    def add(self, pos, delta):
        i = pos + 1
        while i <= self.n:
            self.tree[i] += delta
            i += i & -i

    def prefix(self, count):
        total, i = 0, count
        while i > 0:
            total += self.tree[i]
            i -= i & -i
        return total

def count_smaller(nums):
    rank = {v: i for i, v in enumerate(sorted(set(nums)))}    # value -> 0, 1, 2, ...
    seen = Fenwick(len(rank))
    out = []
    for x in reversed(nums):
        out.append(seen.prefix(rank[x]))     # how many smaller values are to my right
        seen.add(rank[x], 1)
    return out[::-1]

print(count_smaller([5, 2, 6, 1]))
```

> [!deep] Lazy propagation, and where these trees show up
> What if a query is "add 3 to every position from `lo` to `hi`" and then "what is the total over this range?" Updating each position is O(n). A segment tree with **lazy propagation** stores a pending "add" on a node and pushes it down to the children only when a later query needs to look inside, so range updates also take O(log n). Fenwick trees can do the same with a second tree. Range data structures like these power leaderboards that need "my rank among all players", time-series databases that sum a metric over any time window, and competitive-programming solutions to "k-th element" problems. Databases use B-trees for ranges over disk-resident keys; these trees are the in-memory equivalent for numeric aggregates. When the data never changes after loading, a **sparse table** answers minimum queries in O(1) with O(n log n) memory, and prefix sums remain the right tool for totals.

:::quiz
q: A prefix-sum list for 100,000 daily totals is built once. One day's total then changes. What does it cost to make the whole list correct again?
- O(1)
- O(log n)
+ O(n), because every prefix after that day changes
- nothing: the other prefixes don't include that day
why: Each prefix total from that position onwards includes the changed value, so each must be adjusted.
:::

:::quiz
q: What is `12 & -12` in Python, and what does it mean in a Fenwick tree?
- 12, the slot's own index
- 0, so the loop stops
+ 4, the length of the block of positions that slot 12 covers
- 3, the number of set bits
why: 12 is `1100` in binary and its lowest set bit is `100`, which is 4. Slot 12 holds the total of the 4 positions 9 to 12.
:::

:::quiz
q: A Fenwick tree answers range totals. Why can't the same code answer range minimums?
- a minimum can't be stored in a list
+ a range answer is two prefix answers subtracted, and you can't subtract a minimum to remove the part you don't want
- Fenwick trees only work for positive numbers
- minimums need O(n) memory
why: Sums can be undone by subtraction, so `prefix(hi) - prefix(lo)` works. A segment tree combines exactly the blocks covering the range and never needs to undo anything.
:::

:::quiz
q: In the iterative segment tree with `n` leaves at slots `n` to `2n - 1`, which slot is the parent of slot 13?
- 12
- 14
+ 6
- 26
why: The parent of slot `i` is `i // 2`, and 13 // 2 = 6. The children of slot 6 are 12 and 13.
:::

:::exercise
id: ds-range-predict
level: 1
title: "Predict: which slots does a query add?"
mode: answer
placeholder: slot numbers, in order
---
In a Fenwick tree, `prefix(6)` loops `i = 6`, adds `tree[i]`, then does `i -= i & -i`, until `i` reaches 0. Which slots does it add together, in the order it visits them?
---answer
6, 4
---answer
6 4
---answer
[6, 4]
---answer
6,4
---solution
6, 4
---explain
`6 & -6` is 2, so after slot 6 the loop goes to 4. `4 & -4` is 4, so then it reaches 0 and stops. Slot 6 covers positions 5 to 6 and slot 4 covers positions 1 to 4, which together are the first six positions.
:::

:::exercise
id: ds-range-fenwick
level: 3
title: Build a Fenwick tree
mode: python
limit: 3
---
Complete the class `Fenwick(n)` for `n` positions numbered `0` to `n - 1`, all starting at 0:

- `add(pos, delta)` adds `delta` to position `pos`.
- `prefix(count)` returns the total of the first `count` positions (`prefix(0)` is 0).
- `range_sum(lo, hi)` returns the total of positions `lo` up to but **not including** `hi`, like the slice `a[lo:hi]`.

Both `add` and `prefix` must take O(log n) steps: no loop over the positions. Keep the slot array 1-based with `self.tree = [0] * (n + 1)`.
---starter
class Fenwick:
    def __init__(self, n):
        self.n = n
        self.tree = [0] * (n + 1)

    def add(self, pos, delta):
        pass

    def prefix(self, count):
        pass

    def range_sum(self, lo, hi):
        pass
---test
f = Fenwick(8)
for pos, v in enumerate([3, 1, 4, 1, 5, 9, 2, 6]):
    f.add(pos, v)
[f.prefix(8), f.range_sum(2, 6), f.range_sum(0, 1), f.range_sum(5, 5)]
---test
f = Fenwick(5)
f.add(4, 7)
f.add(0, 2)
f.add(4, -3)
[f.range_sum(0, 5), f.range_sum(1, 4), f.range_sum(4, 5)]
---test
Fenwick(3).prefix(0)
---test
f = Fenwick(1)
f.add(0, 5)
[f.prefix(1), f.range_sum(0, 1)]
---test
# efficiency: 100,000 positions, 100,000 updates and 100,000 queries
n = 100_000
f = Fenwick(n)
for i in range(n):
    f.add(i, i % 7)
total = 0
for i in range(0, n, 1):
    f.add(i, 1)
    total += f.range_sum(i // 2, i + 1)
total
---hint
The loops are the two from the lesson. In `add`, start at `i = pos + 1` and jump with `i += i & -i`. In `prefix`, start at `i = count` and jump with `i -= i & -i`.
---hint
Stop `add` when `i` passes `self.n`, and `prefix` when `i` reaches 0.
---solution
class Fenwick:
    def __init__(self, n):
        self.n = n
        self.tree = [0] * (n + 1)

    def add(self, pos, delta):
        i = pos + 1
        while i <= self.n:
            self.tree[i] += delta
            i += i & -i

    def prefix(self, count):
        total = 0
        i = count
        while i > 0:
            total += self.tree[i]
            i -= i & -i
        return total

    def range_sum(self, lo, hi):
        return self.prefix(hi) - self.prefix(lo)
---explain
Each `add` touches the slots whose blocks contain the position (at most about log₂ n of them) and each `prefix` adds the blocks that exactly tile the first `count` positions. `range_sum` subtracts two prefixes, which works because sums can be undone.
---mistake
for\s+\w+\s+in\s+range\(\s*(lo|self\.n|pos|count)
A loop over the positions makes each call O(n). Walk the slots instead: `i += i & -i` to update, `i -= i & -i` to query.
:::

:::exercise
id: ds-range-debug
level: 3
title: "Debug: the last position never counts"
mode: python
debug: true
limit: 2
---
This `Fenwick` gives correct totals for most positions, but after `add(4, 10)` on a tree of 5 positions, `prefix(5)` doesn't include the 10. Find the off-by-one in `add` and fix it (`prefix` is correct).
---starter
class Fenwick:
    def __init__(self, n):
        self.n = n
        self.tree = [0] * (n + 1)

    def add(self, pos, delta):
        i = pos + 1
        while i < self.n:
            self.tree[i] += delta
            i += i & -i

    def prefix(self, count):
        total = 0
        i = count
        while i > 0:
            total += self.tree[i]
            i -= i & -i
        return total
---test
f = Fenwick(5)
for p, d in [(0, 1), (2, 4), (4, 10)]:
    f.add(p, d)
[f.prefix(k) for k in range(6)]
---test
f = Fenwick(8)
f.add(7, 5)
f.prefix(8)
---test
f = Fenwick(1)
f.add(0, 9)
f.prefix(1)
---hint
Slots are numbered 1 to `n`. Is slot `n` itself allowed by the loop condition?
---solution
class Fenwick:
    def __init__(self, n):
        self.n = n
        self.tree = [0] * (n + 1)

    def add(self, pos, delta):
        i = pos + 1
        while i <= self.n:
            self.tree[i] += delta
            i += i & -i

    def prefix(self, count):
        total = 0
        i = count
        while i > 0:
            total += self.tree[i]
            i -= i & -i
        return total
---explain
The slots run from 1 to `n` inclusive, so the update loop must continue while `i <= self.n`. With `<`, slot `n` (and any block whose chain ends at `n`) was never updated, so the last position and any prefix that ends exactly at `n` came out wrong.
:::

:::exercise
id: ds-range-mintree
level: 3
title: The lightest day in a range
mode: python
limit: 3
---
Taskboard's workload chart shows how many tasks are planned for each day, and managers drag tasks between days. Complete the class `LoadTree(loads)`, where `loads[d]` is the number of tasks on day `d`:

- `set(day, load)` replaces the load on one day.
- `lightest(first, last)` returns the **smallest** load among days `first` to `last` **inclusive**. `first <= last` and both are valid days.

Use a segment tree stored in a list of size `2n` (leaves at `n` to `2n - 1`) so that both operations are O(log n).
---starter
class LoadTree:
    def __init__(self, loads):
        pass

    def set(self, day, load):
        pass

    def lightest(self, first, last):
        pass
---test
t = LoadTree([5, 2, 7, 1, 4, 3, 6, 8])
[t.lightest(0, 7), t.lightest(2, 5), t.lightest(0, 0), t.lightest(6, 7)]
---test
t = LoadTree([5, 2, 7, 1, 4, 3, 6, 8])
t.set(3, 10)
[t.lightest(2, 5), t.lightest(0, 7)]
---test
t = LoadTree([4, 9, 2])
[t.lightest(0, 2), t.lightest(1, 1), t.lightest(0, 1)]
---test
t = LoadTree([6])
t.set(0, 2)
t.lightest(0, 0)
---test
# efficiency: 100,000 days, 100,000 updates and queries
n = 100_000
t = LoadTree([(i * 7919) % 1000 for i in range(n)])
total = 0
for i in range(n):
    t.set(i, (i * 31) % 997)
    total += t.lightest(i // 3, i)
total
---hint
The lesson's `MinTree` is almost exactly this. The one difference: its `lowest(lo, hi)` excludes `hi`, and here `last` is included, so query `[first, last + 1)`.
---solution
class LoadTree:
    def __init__(self, loads):
        self.n = len(loads)
        self.t = [float("inf")] * self.n + list(loads)
        for i in range(self.n - 1, 0, -1):
            self.t[i] = min(self.t[2 * i], self.t[2 * i + 1])

    def set(self, day, load):
        i = day + self.n
        self.t[i] = load
        while i > 1:
            i //= 2
            self.t[i] = min(self.t[2 * i], self.t[2 * i + 1])

    def lightest(self, first, last):
        best = float("inf")
        lo = first + self.n
        hi = last + 1 + self.n
        while lo < hi:
            if lo % 2 == 1:
                best = min(best, self.t[lo])
                lo += 1
            if hi % 2 == 1:
                hi -= 1
                best = min(best, self.t[hi])
            lo //= 2
            hi //= 2
        return best
---explain
Setting a day rewrites one leaf and recomputes its ancestors. A query takes at most two slots per level on its way up, so both are O(log n). Using `last + 1` converts the inclusive range into the half-open range the loop works with.
---mistake
min\(\s*self\.\w+\[\s*first\s*:|min\(\s*loads\[
Taking `min` of a slice is O(n) per query. Combine tree slots instead.
:::

:::exercise
id: ds-range-smaller
level: 4
title: How many later tasks are smaller?
mode: python
limit: 3
---
Tasks are listed in the order they were created, with their estimates in hours. For each task, Taskboard's "easy wins behind you" hint needs the number of **later** tasks with a **strictly smaller** estimate. Write `count_smaller(estimates)` that returns that count for every position.

`count_smaller([5, 2, 6, 1])` is `[2, 1, 1, 0]`: after the 5 come two smaller ones (2 and 1), after the 2 comes one (1), after the 6 comes one (1), and after the 1 comes none.

A `Fenwick` class with `add(pos, delta)` and `prefix(count)` is provided in the starter; use it. It must handle 50,000 estimates quickly, so comparing every pair won't do. Estimates can be any integers, including large ones.
---starter
class Fenwick:
    def __init__(self, n):
        self.n = n
        self.tree = [0] * (n + 1)

    def add(self, pos, delta):
        i = pos + 1
        while i <= self.n:
            self.tree[i] += delta
            i += i & -i

    def prefix(self, count):
        total = 0
        i = count
        while i > 0:
            total += self.tree[i]
            i -= i & -i
        return total


def count_smaller(estimates):
    pass
---test
count_smaller([5, 2, 6, 1])
---test
count_smaller([3, 3, 3])
---test
count_smaller([1, 2, 3, 4])
---test
count_smaller([4, 3, 2, 1])
---test
count_smaller([])
---test
count_smaller([10**12, 5, 10**12, -7])
---test
# efficiency: 50,000 estimates
xs = [(i * 7919) % 50_021 for i in range(50_000)]
r = count_smaller(xs)
(sum(r), r[:5])
---hint
Replace each estimate by its **rank** among the distinct estimates, so the Fenwick tree needs only as many positions as there are distinct values. `{v: i for i, v in enumerate(sorted(set(estimates)))}` does it.
---hint
Read the list from the right. Before adding the current estimate to the tree, `prefix(rank)` is the number of seen estimates with a smaller rank, which are exactly the later, smaller ones.
---solution
class Fenwick:
    def __init__(self, n):
        self.n = n
        self.tree = [0] * (n + 1)

    def add(self, pos, delta):
        i = pos + 1
        while i <= self.n:
            self.tree[i] += delta
            i += i & -i

    def prefix(self, count):
        total = 0
        i = count
        while i > 0:
            total += self.tree[i]
            i -= i & -i
        return total


def count_smaller(estimates):
    rank = {v: i for i, v in enumerate(sorted(set(estimates)))}
    seen = Fenwick(len(rank))
    out = []
    for x in reversed(estimates):
        out.append(seen.prefix(rank[x]))
        seen.add(rank[x], 1)
    out.reverse()
    return out
---explain
`prefix(rank[x])` counts seen values whose rank is **below** `x`'s rank, so equal values are not counted (strictly smaller). Ranking keeps the tree at most n slots even for huge values. Sorting is O(n log n) and each of the n steps is O(log n).
---mistake
for\s+\w+\s+in\s+range\(\s*\w+\s*\+\s*1|\[\s*\w+\s*\+\s*1\s*:\s*\]
Comparing each task with every later one is O(n²), which is far too slow for 50,000 estimates. Use the tree to count.
:::

:::exercise
id: proj-ds-11-burndown
level: 3
title: "Project 11: the burndown chart"
mode: python
path: dsa/burndown.py
file: burndown.py
limit: 3
---
Write a class `Burndown(days)` that tracks story points finished on each of `days` days, numbered `0` to `days - 1` (assume `days >= 1`). Every day starts with 0 points.

- `done(day, points)` records `points` more points (never negative) finished on that day.
- `between(first, last)` returns the points finished on days `first` to `last` **inclusive**.
- `total()` returns all points finished so far.
- `reached_on(target)` returns the **earliest day** by whose end the running total is at least `target` (assume `target >= 1`), or `None` if the total is still below `target`.

`done`, `between` and `reached_on` must each be O(log n) or O(log² n); `total` must be O(1). Use a Fenwick tree, and don't loop over the days in a range.
---starter
class Burndown:
    def __init__(self, days):
        pass

    def done(self, day, points):
        pass

    def between(self, first, last):
        pass

    def total(self):
        pass

    def reached_on(self, target):
        pass
---test
b = Burndown(10)
b.done(2, 5)
b.done(2, 3)
b.done(7, 4)
[b.between(0, 9), b.between(2, 2), b.between(3, 6), b.total()]
---test
b = Burndown(10)
b.done(2, 5)
b.done(2, 3)
b.done(7, 4)
[b.reached_on(1), b.reached_on(8), b.reached_on(9), b.reached_on(12), b.reached_on(13)]
---test
b = Burndown(1)
[b.reached_on(1), b.total()]
---test
b = Burndown(3)
b.done(0, 2)
b.done(2, 2)
[b.between(1, 1), b.between(0, 2), b.reached_on(2), b.reached_on(3)]
---test
# efficiency: 100,000 days, 100,000 updates and queries
n = 100_000
b = Burndown(n)
for i in range(n):
    b.done((i * 7919) % n, 1 + i % 3)
t = b.total()
(t, b.between(10, n - 10), b.reached_on(t // 2), b.reached_on(t), sum(b.between(i, i + 5) for i in range(0, n - 5, 1000)))
---hint
Fenwick's `add` for `done` and two `prefix` calls for `between`: the points on days `first` to `last` are the first `last + 1` days minus the first `first` days.
---hint
`total()` is easy to keep as a running number. For `reached_on`, the running total through day `d` never decreases as `d` grows, so you can binary search on `d` using a prefix query.
---solution
class Burndown:
    def __init__(self, days):
        self.days = days
        self.tree = [0] * (days + 1)
        self.sum = 0

    def done(self, day, points):
        self.sum += points
        i = day + 1
        while i <= self.days:
            self.tree[i] += points
            i += i & -i

    def _through(self, count):
        total = 0
        i = count
        while i > 0:
            total += self.tree[i]
            i -= i & -i
        return total

    def between(self, first, last):
        return self._through(last + 1) - self._through(first)

    def total(self):
        return self.sum

    def reached_on(self, target):
        if self.sum < target:
            return None
        lo, hi = 0, self.days - 1
        while lo < hi:
            mid = (lo + hi) // 2
            if self._through(mid + 1) >= target:
                hi = mid
            else:
                lo = mid + 1
        return lo
---explain
`done` and `_through` are the two Fenwick loops, so every update and range total is O(log n). Because points are never negative, the running total only grows, so "the first day it reaches `target`" is a binary search over days using `_through`: O(log² n). Keeping `sum` separately makes `total` O(1).
---mistake
for\s+\w+\s+in\s+range\(\s*first
Looping over the days in the range makes `between` O(n). Subtract two prefix queries instead.
:::

:::reading
- [Fenwick tree](https://en.wikipedia.org/wiki/Fenwick_tree) on Wikipedia: the structure and its history (Peter Fenwick, 1994).
- [Segment tree](https://cp-algorithms.com/data_structures/segment_tree.html) on cp-algorithms: the recursive and iterative versions, and lazy propagation.
- [Fenwick Tree](https://cp-algorithms.com/data_structures/fenwick.html) on cp-algorithms: range updates and 2D trees.
- [CLRS](https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/), chapter 14 ("Augmenting Data Structures"): the general idea of storing an aggregate in every node.
:::
