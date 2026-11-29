---
id: ds-cost
title: Cost and Big-O
summary: Why the same data stored differently costs different amounts of work, counting steps, Big-O and the common growth rates, best and worst cases, space, the real costs of Python's lists, dicts and sets, and spotting the hidden loops that make code slow.
minutes: 35
requires: fastapi-python
---
> [!project] Track project: Taskboard's in-memory toolkit
> Taskboard's database stores the tasks, but its features run on data structures in memory: the activity feed, undo, the label filter, "due this week", the work queue, task dependencies, title autocomplete and a cache in front of it all. Across this track you'll build each one in Python, in the `dsa/` folder of your Taskboard repo, and learn what every operation costs. This first step builds the index that turns "find task 4182" from a scan into a single lookup.

## Who this track is for

You need the Python from the [FastAPI track's first lesson](#fastapi-python): lists, dicts, sets, loops, functions and classes. Nothing else. Unlike most tracks here, the code in these exercises **really runs**: a Python interpreter loads in your browser (about 10 MB, once), runs your function against tests and reports what came back.

## Same data, different cost

Taskboard keeps its open tasks in memory. Here are two ways to store them, and the same question asked of each:

```python run
tasks = [{"id": n, "title": f"Task {n}"} for n in range(100_000)]   # a list
by_id = {t["id"]: t for t in tasks}                                  # a dict: id -> task

def find_in_list(task_id):
    for t in tasks:            # look at each task in turn
        if t["id"] == task_id:
            return t
    return None

def find_in_dict(task_id):
    return by_id.get(task_id)  # jump straight to it

import time
for find in (find_in_list, find_in_dict):
    start = time.perf_counter()
    for _ in range(200):
        find(99_999)
    print(f"{find.__name__}: {(time.perf_counter() - start) * 1000:.1f} ms")
```

Run it. Both return the same task; the list version is thousands of times slower, and the gap **grows** with the number of tasks. With 1,000 tasks you wouldn't notice. With a million, the list version is a bug.

That is what this track is about: a **data structure** is a way of laying data out in memory, and the layout decides which questions are cheap to ask.

## Counting steps instead of seconds

Timings depend on the machine, what else is running, and the input. To compare approaches, count **basic steps** (a comparison, an assignment, reading one element) as a function of the input size, called **n**.

```python
def total_estimate(tasks):          # n tasks
    total = 0                       # 1 step
    for t in tasks:                 # the loop body runs n times
        total += t["estimate"]      # 1 step each time
    return total                    # 1 step
```

That's about `n + 2` steps. Double the tasks, double the work: the cost grows **linearly**.

```python
def has_duplicate_title(tasks):     # n tasks
    for i in range(len(tasks)):
        for j in range(i + 1, len(tasks)):         # compare every pair
            if tasks[i]["title"] == tasks[j]["title"]:
                return True
    return False
```

The inner loop runs n−1 times, then n−2, … down to 0: about n²/2 comparisons. Double the tasks, **quadruple** the work.

## Big-O

Exact counts like `n + 2` or `n²/2 − n/2` are more detail than we need. **Big-O** keeps only how the cost *grows* as n gets large:

1. Keep the fastest-growing term: `n²/2 − n/2` → `n²/2`.
2. Drop constant factors: `n²/2` → `n²`.

So `total_estimate` is **O(n)** and `has_duplicate_title` is **O(n²)**. Constants matter in practice, but they don't change which approach wins once n is large, and growth is what bites in production.

> [!plain] In plain English
> Big-O answers one question: "if the input gets 10 times bigger, how much more work is it?" O(n): 10 times. O(n²): 100 times. O(1): no more at all.

| Big-O | Name | Steps for n = 1,000 | n = 1,000,000 | Typical example |
|---|---|---|---|---|
| O(1) | constant | 1 | 1 | dict lookup, list index |
| O(log n) | logarithmic | ~10 | ~20 | binary search, balanced tree |
| O(n) | linear | 1,000 | 1,000,000 | one pass over the data |
| O(n log n) | linearithmic | ~10,000 | ~20,000,000 | good sorting |
| O(n²) | quadratic | 1,000,000 | 10¹² | all pairs, nested loops |
| O(2ⁿ) | exponential | ≈ 10³⁰¹ | forget it | all subsets |

A computer does very roughly 10⁷ to 10⁸ simple Python steps per second. Read the table with that in mind: O(n²) on a million items is hours; O(n log n) is a fraction of a second.

**log n** appears whenever each step halves the problem: from 1,000,000, halving reaches 1 in about 20 steps (2²⁰ ≈ 1,000,000). In this track, log always means log base 2, though for Big-O the base doesn't matter.

## Reading the cost of code

| Pattern | Cost |
|---|---|
| statements one after another | add: O(n) then O(n) is O(n) |
| a loop over n items doing O(1) work | O(n) |
| a loop inside a loop, both over n | O(n²) |
| a loop that halves (or doubles) a counter | O(log n) |
| a loop over n items doing O(log n) work | O(n log n) |
| calling a function | the cost of what the function does |

The last row is where people go wrong: one line of Python can hide a whole loop.

## What Python's built-ins cost

| Operation | list | dict | set |
|---|---|---|---|
| `x[i]`, `d[k]`, `len(x)` | O(1) | O(1) | n/a, O(1) |
| `append(v)`, `d[k] = v`, `s.add(v)` | O(1)* | O(1)* | O(1)* |
| `pop()` from the end | O(1) | n/a | n/a |
| `pop(0)`, `insert(0, v)` | **O(n)** | n/a | n/a |
| `v in x` | **O(n)** | O(1) | O(1) |
| `x.index(v)`, `x.remove(v)`, `x.count(v)` | O(n) | n/a | O(1) for `remove` |
| `x[a:b]` (a slice) | O(b − a): it copies | n/a | n/a |
| `sorted(x)`, `x.sort()` | O(n log n) | | |
| `min(x)`, `max(x)`, `sum(x)` | O(n) | | |

\* *amortized*: usually O(1), occasionally O(n) when the structure grows. The next lesson shows why that still averages to O(1).

> [!mistake] Hidden loops inside a loop
> `if tag in seen_tags` looks like one step. If `seen_tags` is a **list**, it's a scan, and inside a loop over n tasks the function is O(n²). The same goes for `list.index`, `list.remove`, `list.pop(0)` and slicing. Make `seen_tags` a `set` and the whole loop is O(n).

## Best, worst and average case

`find_in_list` might find the task first time (best case, O(1)) or check every task (worst case, O(n)). When people state one Big-O without saying which, they mean the **worst case**, because that's the one that takes your service down. Average cases matter too: a hash table's lookups are O(1) on average and O(n) in a pathological worst case (lesson 5).

## Space

Memory is a cost too. `by_id` stores a second reference to every task: **O(n) extra space** to make lookups O(1). Trading memory for time is the most common move in this whole subject, and usually a good one: memory is cheap, latency isn't.

> [!deep] What a Python list actually stores
> A Python list is an array of **references** (pointers), each 8 bytes on a 64-bit machine, pointing at objects that live elsewhere in memory. That's why `items[50_000]` is O(1): the address of slot *i* is `start + 8 × i`, one multiplication, no matter how long the list is. It's also why `v in items` is O(n): the list has no idea where a value is, only what's at each position, so it compares slot after slot. A dict or set instead computes *where a value should be* from its hash (lesson 5). The objects themselves aren't in the list: `[task] * 3` holds three references to **one** dict, which is why changing `items[0]["title"]` changes all three.

> [!whynot] Why not just time the code?
> Do time it: measurement beats guessing, and constant factors are real. But a timing tells you about *this* input on *this* machine. With 100 test tasks, O(n²) and O(n) code both finish in a millisecond, and the slow one ships. Big-O predicts what happens at 100,000 tasks before you have them. Use Big-O to choose the approach and a profiler to tune it.

:::quiz
q: A function loops over n tasks and, for each, loops over all n tasks again. What is its Big-O?
- O(n)
- O(2n)
+ O(n²)
- O(n log n)
why: n iterations of an O(n) inner loop is n × n.
:::

:::quiz
q: Which line is O(n) for a Python list `ids` of length n?
- `ids[-1]`
- `ids.append(7)`
+ `7 in ids`
- `len(ids)`
why: Membership on a list compares element by element. Indexing, append and len are O(1).
:::

:::quiz
q: How many times can you halve 1,000,000 before reaching 1?
- about 1,000
+ about 20
- about 500,000
- about 6
why: 2²⁰ is about a million, so log₂(1,000,000) ≈ 20. This is why O(log n) is so fast.
:::

:::quiz
q: Building `by_id = {t["id"]: t for t in tasks}` makes lookups O(1). What does it cost?
- nothing
+ O(n) time once, and O(n) extra memory
- O(n²) time
- O(1) memory
why: It visits every task once and stores a reference to each.
:::

:::exercise
id: ds-cost-predict
level: 1
title: "Predict: the cost of a loop"
mode: answer
placeholder: O(…)
---
What is the Big-O of this function, for a list of n numbers?

```python
def pairs_summing_to(nums, target):
    count = 0
    for i in range(len(nums)):
        for j in range(i + 1, len(nums)):
            if nums[i] + nums[j] == target:
                count += 1
    return count
```
---answer
O(n^2)
---answer
O(n²)
---answer
O(n*n)
---answer
O(n**2)
---answer
quadratic
---hint
How many times does the inner `if` run in total?
---solution
O(n^2)
---explain
The inner loop runs n−1, n−2, … 1 times: about n²/2 in total. Dropping the constant leaves O(n²).
:::

:::exercise
id: ds-cost-dupes
level: 2
title: Any duplicates?
mode: python
limit: 2
---
Write `has_duplicates(ids)` that returns `True` if any value appears more than once in the list `ids`, and `False` otherwise. It must handle 200,000 ids in well under two seconds, so comparing every pair won't do.
---starter
def has_duplicates(ids):
    pass
---test
has_duplicates([3, 1, 4, 1, 5])
---test
has_duplicates([3, 1, 4, 5])
---test
has_duplicates([])
---test
has_duplicates(["TB-1", "TB-2", "TB-1"])
---test
# efficiency: 200,000 ids, no duplicates
has_duplicates(list(range(200_000)))
---hint
Keep the ids you've already seen in a structure where "have I seen this?" is O(1).
---hint
A `set`: for each id, if it's in the set you've found a duplicate; otherwise add it.
---solution
def has_duplicates(ids):
    seen = set()
    for x in ids:
        if x in seen:
            return True
        seen.add(x)
    return False
---explain
One pass with O(1) set lookups: O(n) time and O(n) extra space. `len(set(ids)) != len(ids)` is also O(n) and fine, though it can't stop early.
---mistake
seen\s*=\s*\[\]
`seen` is a list, so `x in seen` scans it: O(n) per check and O(n²) overall. Make it a `set()`.
:::

:::exercise
id: ds-cost-first-repeat
level: 2
title: The first task opened twice
mode: python
limit: 2
---
Taskboard logs the id of every task a person opens, in order. Write `first_repeat(opened)` that returns the first id that appears for the **second** time as you read the list from the start, or `None` if nothing repeats.

For `[7, 3, 9, 3, 7]` the answer is `3`: it's the first id whose second appearance comes earliest.
---starter
def first_repeat(opened):
    pass
---test
first_repeat([7, 3, 9, 3, 7])
---test
first_repeat([1, 2, 3])
---test
first_repeat([5, 5])
---test
first_repeat([])
---test
# efficiency: 300,000 ids, the repeat is at the very end
first_repeat(list(range(300_000)) + [42])
---hint
Walk the list once. What do you need to remember about the ids you've passed?
---solution
def first_repeat(opened):
    seen = set()
    for task_id in opened:
        if task_id in seen:
            return task_id
        seen.add(task_id)
    return None
---explain
The first time you meet an id that's already in `seen`, that's the earliest second appearance. O(n) time, O(n) space.
---mistake
\.count\(
`opened.count(x)` scans the whole list each time it's called. Inside a loop, that's O(n²).
:::

:::exercise
id: ds-cost-debug-tags
level: 3
title: "Debug: the slow label filter"
mode: python
debug: true
limit: 2
---
`shared_labels(a, b)` should return the labels that appear in both lists, in the order they appear in `a`, without repeats. It gives the right answers, but on two lists of 50,000 labels it takes over a minute. Find the hidden loop and fix it, keeping the output the same.
---starter
def shared_labels(a, b):
    result = []
    for label in a:
        if label in b and label not in result:
            result.append(label)
    return result
---test
shared_labels(["bug", "ui", "api"], ["api", "bug"])
---test
shared_labels(["bug", "bug", "ui"], ["bug"])
---test
shared_labels([], ["x"])
---test
# efficiency: two lists of 50,000 labels
len(shared_labels([f"l{i}" for i in range(50_000)], [f"l{i}" for i in range(25_000, 75_000)]))
---hint
There are two membership tests inside the loop. What type is each one checked against?
---hint
Turn `b` into a set once, before the loop, and keep a second set of labels you've already added.
---solution
def shared_labels(a, b):
    in_b = set(b)
    added = set()
    result = []
    for label in a:
        if label in in_b and label not in added:
            result.append(label)
            added.add(label)
    return result
---explain
`label in b` and `label not in result` were both list scans, so the loop was O(n·m). With two sets each check is O(1) and the function is O(n + m). The list `result` still keeps the order.
---mistake
set\(\s*a\s*\)\s*&|&\s*set\(
A set intersection is fast, but sets have no order: the result must follow the order of `a`.
:::

:::exercise
id: ds-cost-predict-log
level: 2
title: "Predict: a halving loop"
mode: answer
placeholder: O(…)
---
What is the Big-O of this loop, in terms of n?

```python
steps = 0
while n > 1:
    n = n // 2
    steps += 1
```
---answer
O(log n)
---answer
O(logn)
---answer
O(log(n))
---answer
logarithmic
---solution
O(log n)
---explain
Each pass halves n, so it takes about log₂ n passes to reach 1.
:::

:::exercise
id: proj-ds-01-index
level: 2
title: "Project 1: the task index"
mode: python
path: dsa/task_index.py
file: task_index.py
limit: 2
---
Taskboard's API kept looking tasks up with a loop over every task. Write two functions:

- `build_index(tasks)` takes a list of task dicts (each has an `"id"`) and returns a dict mapping each id to its task.
- `find_task(index, task_id)` returns the task with that id, or `None` if there isn't one. It must be O(1).
---starter
def build_index(tasks):
    pass


def find_task(index, task_id):
    pass
---test
idx = build_index([{"id": 1, "title": "Write the API"}, {"id": 2, "title": "Add login"}])
find_task(idx, 2)
---test
idx = build_index([{"id": 1, "title": "Write the API"}])
find_task(idx, 99)
---test
build_index([])
---test
# efficiency: 200,000 lookups in 100,000 tasks
idx = build_index([{"id": n} for n in range(100_000)])
sum(find_task(idx, n % 100_000)["id"] for n in range(200_000))
---hint
A dict comprehension: `{t["id"]: t for t in tasks}`.
---hint
`dict.get(key)` returns `None` when the key is missing, instead of raising `KeyError`.
---solution
def build_index(tasks):
    return {t["id"]: t for t in tasks}


def find_task(index, task_id):
    return index.get(task_id)
---explain
Building the index is O(n) once; every lookup after that is O(1). Ids are unique, so no task is lost.
---mistake
for\s+\w+\s+in\s+index
Looping over the index to find a task throws away the reason to have it. Look the id up directly.
:::

:::reading
- [TimeComplexity](https://wiki.python.org/moin/TimeComplexity) on the Python wiki: the cost of every list, dict and set operation in CPython.
- [Data structures](https://docs.python.org/3/tutorial/datastructures.html) in the official Python tutorial.
- [MIT 6.006 Introduction to Algorithms](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/), lecture 1 and 2: the model of computation and asymptotic notation.
:::
