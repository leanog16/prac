---
id: algo-bsearch
title: Binary search
summary: Halving a sorted range, the loop invariant that keeps it correct, lower and upper bounds for duplicates, the bisect module, the off-by-one traps, and binary search on the answer, where you search over a monotonic yes/no question instead of an array.
minutes: 40
requires: algo-recursion
---
> [!project] Taskboard, step 2: capacity planning
> A team lead asks: "We have these tasks, in this order, and 10 working days. What's the fewest hours a day we must work to finish on time?" Trying every possible number of hours is slow. But "can we finish if we work h hours a day?" is a yes/no question whose answer flips once, from no to yes, as h grows. This step **binary searches the answer**.

## Halving

To find a value in a **sorted** list, look at the middle element. If it's the target, you're done. If the target is smaller, it can only be in the left half; if larger, only in the right half. Throw the other half away and repeat.

```
find 42 in  [3, 8, 15, 23, 42, 57, 61, 88]
             lo         mid            hi
 23 < 42 →  discard the left half
                       [42, 57, 61, 88]
                        lo  mid     hi
 57 > 42 →  discard the right half
                       [42]  found
```

Each step halves the range, so a list of n elements needs at most about log₂ n steps: 20 for a million, 30 for a billion. Compare that with a linear scan's n.

```python run
def search(a, target):
    lo, hi = 0, len(a) - 1          # the target, if present, is in a[lo..hi]
    while lo <= hi:
        mid = (lo + hi) // 2
        if a[mid] == target:
            return mid
        if a[mid] < target:
            lo = mid + 1            # a[mid] and everything left of it are too small
        else:
            hi = mid - 1            # a[mid] and everything right of it are too big
    return -1

ids = [3, 8, 15, 23, 42, 57, 61, 88]
print(search(ids, 42), search(ids, 3), search(ids, 88), search(ids, 50))
```

The list **must be sorted** by the same comparison you search with. Binary search on unsorted data doesn't fail loudly; it just returns wrong answers.

## The invariant

Binary search is famous for off-by-one bugs. The cure is to state an **invariant**, something true at the start of every loop iteration, and make each line preserve it. Above, it's "if the target is anywhere, it's in `a[lo..hi]`, inclusive":

- It's true at the start: `lo = 0`, `hi = len(a) - 1` covers everything.
- `lo = mid + 1` is safe because `a[mid] < target`, and everything left of `mid` is even smaller.
- `hi = mid - 1` is safe for the mirror reason.
- The loop runs while the range is non-empty, `lo <= hi`. When it ends, the range is empty, so the target isn't there.
- Every iteration shrinks the range by at least one (`mid` itself is excluded), so the loop ends.

> [!mistake] `lo = mid` or `hi = mid` with the wrong loop condition
> If an update can leave the range unchanged (`lo = mid` when `mid == lo`), the loop never ends. Every version of binary search needs an argument for why the range always shrinks. Pick one template, with its invariant, and use it every time.

## First and last: lower and upper bound

With duplicates, "is it there?" isn't enough. You usually want:

- **lower bound**: the first index whose value is **≥** target (where target would be inserted to stay sorted, before any equal values);
- **upper bound**: the first index whose value is **>** target.

Then the equal values occupy `[lower, upper)`, and `upper - lower` counts them. This half-open template has a different invariant, "the answer is in `[lo, hi]`", where `hi = len(a)` means "past the end":

```python run
def lower_bound(a, target):
    lo, hi = 0, len(a)                  # answer is in [lo, hi]
    while lo < hi:
        mid = (lo + hi) // 2
        if a[mid] < target:
            lo = mid + 1                # answer is after mid
        else:
            hi = mid                    # mid might be the answer
    return lo

due = ["03-01", "03-04", "03-04", "03-04", "03-09"]
print(lower_bound(due, "03-04"), lower_bound(due, "03-05"), lower_bound(due, "01-01"), lower_bound(due, "12-31"))
```

Here `hi = mid` is fine because the loop runs only while `lo < hi`, so `mid < hi` and the range still shrinks.

## The bisect module

Python ships both bounds, implemented in C:

```python run
import bisect

due = ["03-01", "03-04", "03-04", "03-04", "03-09"]
print(bisect.bisect_left(due, "03-04"))    # lower bound
print(bisect.bisect_right(due, "03-04"))   # upper bound
print(bisect.bisect_right(due, "03-04") - bisect.bisect_left(due, "03-04"), "tasks due 03-04")

# everything due from 03-02 to 03-08 inclusive
lo, hi = bisect.bisect_left(due, "03-02"), bisect.bisect_right(due, "03-08")
print(due[lo:hi])

bisect.insort(due, "03-05")                 # insert, keeping it sorted (O(n) for the shift)
print(due)
```

Since Python 3.10 they take a `key=` function, so you can search a list of task dicts by their due date without building a separate list of dates.

## Binary search on the answer

The most useful form of binary search doesn't search an array at all. Suppose you need the **smallest** value x for which some yes/no question `ok(x)` is true, and `ok` is **monotonic**: once it's true, it stays true for every larger x.

```
x:      1    2    3    4    5    6    7    8
ok(x):  no   no   no   no   yes  yes  yes  yes
                            ↑ the answer
```

That's a sorted array of booleans, and the answer is its lower bound for "yes". You never build the array; you just call `ok(mid)`:

```python run
def smallest_ok(lo, hi, ok):
    """Smallest x in [lo, hi] with ok(x) true; assumes ok(hi) is true."""
    while lo < hi:
        mid = (lo + hi) // 2
        if ok(mid):
            hi = mid
        else:
            lo = mid + 1
    return lo

# integer square root: the largest r with r*r <= n is (smallest r with r*r > n) - 1
n = 10**12 + 7
print(smallest_ok(0, n + 1, lambda r: r * r > n) - 1)
```

The cost is O(log(range) × cost of `ok`). Problems that look like "minimize the maximum", "the fewest machines that can do it in time", "the largest batch size that fits in memory" often hide a monotonic `ok`.

> [!whynot] Why not just try every value from the bottom up?
> That's O(answer × cost of `ok`), and answers can be huge: hours (up to the total of all estimates), byte sizes, timestamps. Binary search makes it logarithmic in the range: 10¹² candidates take about 40 checks. The only requirement is monotonicity, so always ask: "if x works, does every bigger x work too?"

> [!deep] The bug in (lo + hi) / 2
> In 2006 Joshua Bloch reported that the binary search in Java's standard library, and in the textbook it came from, had been broken for nine years: `(low + high) / 2` overflows a 32-bit int when the array has more than about a billion elements, giving a negative index. The fix is `low + (high - low) / 2` or an unsigned shift. Python's integers never overflow, so `(lo + hi) // 2` is safe here, but you'll see the defensive form in Java, C and Go code, and the story is a good reminder that "obviously correct" code still needs its edge cases checked.

:::quiz
q: About how many comparisons does binary search need for a sorted list of 1,000,000 items?
- 1,000
- 500,000
+ 20
- 1
why: log₂ 1,000,000 ≈ 20.
:::

:::quiz
q: In the inclusive template (`while lo <= hi`), why is it `lo = mid + 1` and not `lo = mid`?
+ `a[mid]` is already known to be too small, and excluding it guarantees the range shrinks
- `mid + 1` is faster to compute
- `lo = mid` would skip the target
- they're equivalent
why: With `lo = mid` the range can stay the same size forever.
:::

:::quiz
q: In `[1, 3, 3, 3, 7]`, what do `bisect_left(a, 3)` and `bisect_right(a, 3)` return?
- 1 and 3
+ 1 and 4
- 0 and 4
- 2 and 2
why: The 3s occupy indexes 1, 2, 3: the half-open range [1, 4).
:::

:::quiz
q: What property must `ok(x)` have to binary search for the smallest x where it's true?
- it must be fast
- it must return an integer
+ once true, it stays true for every larger x
- it must be true for exactly one x
why: Monotonicity makes the yes/no values a sorted sequence.
:::

:::exercise
id: algo-bs-first-after
level: 2
title: The first event after a timestamp
mode: python
limit: 2
---
`times` is a sorted list of event timestamps (integers, possibly with repeats). Write `first_at_or_after(times, t)` that returns the **index** of the first timestamp that is **≥ t**, or `len(times)` if there's none. Write the binary search yourself (no `bisect`).
---starter
def first_at_or_after(times, t):
    pass
---test
first_at_or_after([10, 20, 20, 30], 20)
---test
first_at_or_after([10, 20, 20, 30], 25)
---test
first_at_or_after([10, 20], 5)
---test
first_at_or_after([10, 20], 99)
---test
first_at_or_after([], 1)
---test
# efficiency: 500,000 timestamps, 20,000 searches
times = list(range(0, 1_000_000, 2))
sum(first_at_or_after(times, q) for q in range(0, 1_000_000, 50)) % 1_000_007
---hint
`lo, hi = 0, len(times)`. While `lo < hi`: if `times[mid] < t` the answer is after `mid` (`lo = mid + 1`), otherwise `mid` might be it (`hi = mid`).
---solution
def first_at_or_after(times, t):
    lo, hi = 0, len(times)
    while lo < hi:
        mid = (lo + hi) // 2
        if times[mid] < t:
            lo = mid + 1
        else:
            hi = mid
    return lo
---explain
This is the lower bound: O(log n) per search. The half-open range `[lo, hi]` with `hi = len(times)` lets "not found" come out naturally as `len(times)`.
---mistake
bisect
Write the search yourself here; in real code, `bisect.bisect_left(times, t)` is exactly this.
---mistake
for\s+\w+\s*(,\s*\w+\s*)?in\s+(range\(\s*len\(\s*times|enumerate\(\s*times)
A linear scan is O(n) per search: 20,000 searches over 500,000 timestamps is 10¹⁰ steps. Halve the range instead.
:::

:::exercise
id: algo-bs-count-range
level: 2
title: How many tasks are due in a range?
mode: python
limit: 2
---
`due` is a sorted list of due dates as ISO strings. Write `count_between(due, start, end)` that returns how many dates are between `start` and `end` **inclusive**, in O(log n). Use `bisect`.
---starter
import bisect


def count_between(due, start, end):
    pass
---test
count_between(["2025-03-01", "2025-03-04", "2025-03-04", "2025-03-09"], "2025-03-02", "2025-03-04")
---test
count_between(["2025-03-01", "2025-03-09"], "2025-03-09", "2025-03-09")
---test
count_between(["2025-03-01"], "2025-04-01", "2025-05-01")
---test
count_between([], "a", "z")
---test
# efficiency: 100,000 dates, 20,000 queries
from datetime import date, timedelta
iso = [(date(2020, 1, 1) + timedelta(d)).isoformat() for d in range(2_000)]
days = sorted(iso[i % 2_000] for i in range(100_000))
sum(count_between(days, days[i], days[i + 999]) for i in range(20_000))
---hint
Dates ≥ `start` begin at `bisect_left(due, start)`. Dates > `end` begin at `bisect_right(due, end)`.
---solution
import bisect


def count_between(due, start, end):
    return bisect.bisect_right(due, end) - bisect.bisect_left(due, start)
---explain
Two binary searches, O(log n). `bisect_left` on the start includes dates equal to `start`; `bisect_right` on the end includes dates equal to `end`. If `start > end` the difference is ≤ 0; real code would clamp it with `max(0, …)`.
---mistake
for\s+\w+\s+in\s+due|sum\(
Counting by checking every date is O(n) per query. Two `bisect` calls find the range's ends in O(log n).
:::

:::exercise
id: algo-bs-isqrt
level: 2
title: Integer square root
mode: python
---
Write `isqrt(n)` that returns the largest integer `r` with `r * r <= n`, for any `n >= 0` (up to 10³⁰). Use binary search on the answer; don't use `math.isqrt`, `** 0.5` or floats.
---starter
def isqrt(n):
    pass
---test
isqrt(26)
---test
isqrt(25)
---test
isqrt(0)
---test
isqrt(1)
---test
isqrt(10**30 + 12345)
---hint
`r * r > n` is false for small r and true from some point on: monotonic. Find the smallest r where it's true, then subtract 1.
---hint
Search `r` in `[0, n + 1]`: `(n + 1) * (n + 1) > n` always, so the answer exists in the range.
---solution
def isqrt(n):
    lo, hi = 0, n + 1
    while lo < hi:
        mid = (lo + hi) // 2
        if mid * mid > n:
            hi = mid
        else:
            lo = mid + 1
    return lo - 1
---explain
About log₂(n) ≈ 100 iterations for n = 10³⁰, each one multiplication. Floats can't do this: `int((10**30 + 12345) ** 0.5)` loses precision because a float only holds about 16 significant digits.
---mistake
math\.|\*\*\s*0?\.5|\bsqrt\(
Floats and library square roots skip the exercise (and floats are wrong for huge n). Binary search on the answer with integers.
:::

:::exercise
id: algo-bs-debug-missing
level: 2
title: "Debug: the last task is never found"
mode: python
debug: true
---
`find(ids, target)` should return the index of `target` in the sorted list `ids`, or `-1`. It misses the target when it's the **last** element. Fix it.
---starter
def find(ids, target):
    lo, hi = 0, len(ids) - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if ids[mid] == target:
            return mid
        if ids[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
---test
find([3, 8, 15, 23], 23)
---test
find([7], 7)
---test
find([3, 8, 15, 23], 8)
---test
find([3, 8, 15, 23], 9)
---test
find([], 1)
---hint
`hi` is an **inclusive** index here: `ids[hi]` is a candidate. What does `while lo < hi` do when exactly one candidate is left?
---solution
def find(ids, target):
    lo, hi = 0, len(ids) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if ids[mid] == target:
            return mid
        if ids[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
---explain
The invariant says the target is in `ids[lo..hi]` inclusive, so the range is non-empty while `lo <= hi`. With `lo < hi` the loop stops with one candidate left unchecked: the single-element list `[7]` never enters the loop at all.
:::

:::exercise
id: algo-bs-predict
level: 1
title: "Predict: how many guesses?"
mode: answer
placeholder: a number
---
A game asks you to guess a number between 1 and 1,000, saying "higher" or "lower" after each wrong guess. With binary search, how many guesses do you need in the **worst** case?
---answer
10
---answer
ten
---solution
10
---explain
Each guess halves the remaining range: 1,000 → 500 → 250 → 125 → 63 → 32 → 16 → 8 → 4 → 2 → 1. 2¹⁰ = 1,024 ≥ 1,000, so 10 guesses always suffice.
:::

:::exercise
id: proj-algo-02-capacity
level: 3
title: "Project 2: capacity planning"
mode: python
path: algo/capacity.py
file: capacity.py
limit: 2
---
Tasks must be done **in order**, and a task can't be split across days. Each day the team works up to `h` hours: it takes the next tasks in order as long as their total fits in `h`, then the day ends. Write:

- `days_needed(estimates, h)` returns how many days that takes (assume every estimate ≤ h).
- `min_hours(estimates, days)` returns the **smallest whole number** `h` that finishes all the tasks within `days` days.

`min_hours([3, 2, 2, 4, 1, 4], 3)` is 6: days `[3, 2] [2, 4] [1, 4]`.
---starter
def days_needed(estimates, h):
    pass


def min_hours(estimates, days):
    pass
---test
[days_needed([3, 2, 2, 4, 1, 4], 6), min_hours([3, 2, 2, 4, 1, 4], 3)]
---test
min_hours([5, 5, 5], 1)
---test
min_hours([5, 5, 5], 10)
---test
min_hours([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5)
---test
# efficiency: 50,000 tasks, 40 days
est = [(i * 7919) % 97 + 1 for i in range(50_000)]
min_hours(est, 40)
---hint
`days_needed`: walk the estimates with a running total; when the next one doesn't fit, start a new day.
---hint
`ok(h) = days_needed(estimates, h) <= days` is monotonic in h. Search h between `max(estimates)` (every task must fit in a day) and `sum(estimates)` (one day).
---solution
def days_needed(estimates, h):
    days, used = 1, 0
    for e in estimates:
        if used + e > h:
            days += 1
            used = 0
        used += e
    return days


def min_hours(estimates, days):
    lo, hi = max(estimates), sum(estimates)
    while lo < hi:
        mid = (lo + hi) // 2
        if days_needed(estimates, mid) <= days:
            hi = mid
        else:
            lo = mid + 1
    return lo
---explain
More hours a day never needs more days, so "fits within `days`" is monotonic and the smallest fitting h can be binary searched. Each check is O(n) and there are O(log(sum)) checks: O(n log(sum)). Trying every h from `max` to `sum` would be O(n × sum).
---mistake
for\s+\w+\s+in\s+range\(\s*max\(
Trying every h from the bottom is O(n × total hours). "Finishes in time" only flips once, from no to yes: binary search for that point.
:::

:::reading
- [bisect](https://docs.python.org/3/library/bisect.html) in the Python library reference, including the `key=` parameter and its searching recipes.
- [Extra, extra: read all about it, nearly all binary searches and mergesorts are broken](https://research.google/blog/extra-extra-read-all-about-it-nearly-all-binary-searches-and-mergesorts-are-broken/), Joshua Bloch on the Google Research blog.
- *Programming Pearls* (Jon Bentley), column 4: writing correct programs, using binary search as the example.
:::
