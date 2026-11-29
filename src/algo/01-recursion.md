---
id: algo-recursion
title: Recursion
summary: Base case and recursive case, trusting the recursive call, the call stack and Python's depth limit, recursion on nested data, divide and conquer, analysing recursive cost with recursion trees, memoization with functools.cache, and turning recursion into a loop.
minutes: 45
requires: ds-stacks, ds-trees
---
> [!project] Taskboard, step 1: estimates that roll up
> Tasks have subtasks, which have subtasks of their own, to any depth. A parent task's estimate is its own hours plus everything below it. This step writes `rollup`, a recursive function over Taskboard's nested task data, and makes it safe for very deep nesting.

## A function that calls itself

A **recursive** function solves a problem by calling itself on a **smaller** version of the same problem. Every recursive function has two parts:

- **Base case**: an input small enough to answer directly, with no further calls.
- **Recursive case**: break the input into smaller pieces, call the function on them, and combine the answers.

```python run
def count_down(n):
    if n == 0:                 # base case
        print("liftoff")
        return
    print(n)
    count_down(n - 1)          # recursive case: a smaller problem

count_down(3)
```

Summing a list recursively: the sum of an empty list is 0 (base case); otherwise it's the first element plus the sum of the rest.

```python run
def total(hours):
    if not hours:
        return 0
    return hours[0] + total(hours[1:])

print(total([3, 5, 2]))
```

(Slicing `hours[1:]` copies the list, so this is O(n²) overall; it's here to show the shape. Pass an index instead of slicing when it matters.)

## Trust the recursive call

The hardest habit to build is **not** tracing every call in your head. Instead, assume the function already works for smaller inputs (that's the "leap of faith"), and only check two things:

1. Does the base case return the right answer?
2. If the recursive call returns the right answer for the smaller input, does my code combine it into the right answer for this input?

If both hold, the function is correct for every input, by the same reasoning as a proof by induction. Tracing is for debugging, not for writing.

> [!mistake] A recursive case that doesn't shrink
> Every call must move toward the base case. `f(n)` calling `f(n)` (or `f(n + 1)` with a base case at 0) never stops. In Python that ends with `RecursionError: maximum recursion depth exceeded`, not an infinite loop, because each call takes a frame on the call stack.

## The call stack and its limit

Each call pushes a **frame** holding its arguments and local variables; the frame is popped when the call returns. The deepest the recursion goes is how many frames exist at once, so recursion uses **O(depth)** memory even if it allocates nothing else.

Python caps the depth at about 1,000 frames (`sys.getrecursionlimit()`). Raising it with `sys.setrecursionlimit` is possible but risky: the real C stack can overflow and crash the interpreter. So in Python: use recursion when the depth is small (a balanced tree's height, a JSON document's nesting) and use a loop with your own stack when the depth could be large (a linked list, a degenerate tree, a long chain of dependencies).

```python run
import sys
print(sys.getrecursionlimit())

def depth(n):
    return 0 if n == 0 else 1 + depth(n - 1)

print(depth(900))
try:
    depth(5000)
except RecursionError as e:
    print("RecursionError:", e)
```

> [!note] No tail-call optimization in Python
> Some languages (Scheme, and optionally Scala and Kotlin) reuse the frame when a function's last action is to return a recursive call, so that kind of recursion costs no stack. Python deliberately doesn't, to keep full tracebacks. A Python recursion as deep as n always needs n frames.

## Recursion on nested data

Recursion shines on data that **contains itself**: folders containing folders, JSON objects containing objects, tasks containing subtasks. The code's shape matches the data's shape.

```python run
task = {"title": "Launch", "hours": 2, "subtasks": [
    {"title": "API", "hours": 8, "subtasks": [
        {"title": "Auth", "hours": 5, "subtasks": []}]},
    {"title": "Docs", "hours": 3, "subtasks": []}]}

def count_tasks(t):
    return 1 + sum(count_tasks(s) for s in t["subtasks"])

def titles(t, depth=0):
    print("  " * depth + t["title"])
    for s in t["subtasks"]:
        titles(s, depth + 1)

print(count_tasks(task))
titles(task)
```

## Divide and conquer

**Divide and conquer** splits a problem into independent pieces of roughly **equal** size, solves each recursively, and combines the results. Merge sort (sorting lesson) splits a list in half, sorts each half and merges them. Binary search (next lesson) is the degenerate case with one piece.

Fast exponentiation is a small, complete example: to compute xⁿ, compute x^(n//2) once and square it, instead of multiplying n times.

```python run
def power(x, n):
    if n == 0:
        return 1
    half = power(x, n // 2)
    return half * half if n % 2 == 0 else half * half * x

print(power(2, 10), power(3, 13), 3 ** 13)
```

Each call halves n, so there are about log₂ n calls: **O(log n)** multiplications instead of n.

## What recursion costs

Draw the **recursion tree**: one node per call, children for the calls it makes. The total work is the sum of the work done at every node.

- `total(hours)` (one call per element, slicing aside): a chain of n calls doing O(1) each, O(n).
- `power(x, n)`: a chain of log n calls, O(log n).
- A function that calls itself **twice** on n − 1 builds a tree with 2ⁿ leaves: O(2ⁿ).

That last one is the classic trap:

```python run
calls = 0
def fib(n):
    global calls
    calls += 1
    return n if n < 2 else fib(n - 1) + fib(n - 2)

print(fib(20), "took", calls, "calls")
```

`fib(20)` recomputes `fib(18)` twice, `fib(17)` three times and `fib(2)` thousands of times. The tree has about 1.6ⁿ nodes.

## Memoization

If a recursive function is called again and again with the **same arguments**, remember each answer the first time and return it after that. That's **memoization**. `functools.cache` does it with one line (the arguments must be hashable, since they become dict keys):

```python run
from functools import cache

calls = 0
@cache
def fib(n):
    global calls
    calls += 1
    return n if n < 2 else fib(n - 1) + fib(n - 2)

print(fib(90), "took", calls, "calls")
```

Now each `fib(k)` is computed once: O(n) instead of O(1.6ⁿ). This is the doorway to **dynamic programming**, which has two whole lessons later in this track.

> [!warn] Cached recursion runs out of stack sooner in the browser
> The exercises on this site run Python inside your browser (Pyodide, which compiles CPython to WebAssembly). There, a recursion that passes through C code on every level (a `@cache`-decorated function, or a call like `sum(f(x) for x in …)` or `any(…)`) exhausts the browser's own stack at roughly 250 levels, well before Python's limit of about 1,000. Plain function-to-function recursion is fine to the usual limit. If a cached recursion needs to go deeper, fill a table bottom-up with a loop instead (the dynamic programming lessons show how).

> [!whynot] Why not always write a loop?
> Anything recursive can be written as a loop with an explicit stack, and in Python the loop avoids the depth limit and the per-call overhead. But for branching structures (trees, nested data, divide and conquer, backtracking) the recursive version is usually shorter and much easier to get right, because the call stack does the bookkeeping for you. A good rule: write it recursively first, and convert it only if the depth can be large or profiling says the calls are the bottleneck.

## From recursion to a loop

Conversion is mechanical: whatever the recursive version would have passed as arguments, push onto your own stack; pop and process until the stack is empty.

```python run
def count_tasks(root):
    count, stack = 0, [root]
    while stack:
        t = stack.pop()
        count += 1
        stack.extend(t["subtasks"])
    return count

deep = {"title": "t0", "subtasks": []}
node = deep
for i in range(1, 50_000):                 # 50,000 levels of nesting
    child = {"title": f"t{i}", "subtasks": []}
    node["subtasks"].append(child)
    node = child
print(count_tasks(deep))
```

> [!deep] What a frame actually holds
> In CPython 3.11+, a Python-to-Python call no longer recurses in C: the interpreter pushes a lightweight "interpreter frame" onto a per-thread data stack and jumps to the callee's bytecode. Each frame holds the function's code object, its local variables and a small evaluation stack, and is only turned into a full frame object if something asks for it (a traceback, `sys._getframe`). That made calls cheaper, but each frame still costs memory, and the recursion limit exists so a runaway recursion fails with a clean `RecursionError` instead of exhausting memory or, for calls that still go through C, overflowing the C stack.

:::quiz
q: What two things must every correct recursive function have?
- a loop and a return value
+ a base case answered directly, and a recursive case that moves toward it
- a global counter and a cache
- two recursive calls
why: Without a base case, or without progress toward it, the recursion never ends.
:::

:::quiz
q: A recursive function on a list of length n calls itself on a list one shorter, n levels deep. How much call-stack memory does it use?
- O(1)
- O(log n)
+ O(n)
- O(n²)
why: n frames are alive at the deepest point.
:::

:::quiz
q: `power(x, n)` computes `power(x, n // 2)` once and squares it. How many calls does `power(x, 1_000_000)` make?
- about 1,000,000
- about 1,000
+ about 20
- 2
why: n halves each call: log₂ 1,000,000 ≈ 20.
:::

:::quiz
q: Why is the plain recursive `fib(n)` exponential?
- recursion is always exponential
+ each call makes two calls, and the same subproblems are recomputed over and over
- integers get very large
- Python has no tail-call optimization
why: The recursion tree has about 1.6ⁿ nodes; memoization collapses it to n.
:::

:::quiz
q: What does `@functools.cache` require of a function's arguments?
- they must be integers
+ they must be hashable, because they're used as dictionary keys
- there must be exactly one argument
- they must be immutable lists
why: The cache is a dict from the arguments to the result.
:::

:::exercise
id: algo-rec-flatten
level: 2
title: Flatten the checklist
mode: python
---
A checklist item is either a string, or a list of items (which can contain lists, to any depth). Write `flatten(items)` that returns all the strings in order, as one flat list. Use recursion.
---starter
def flatten(items):
    pass
---test
flatten(["plan", ["write API", ["auth", "tests"]], "deploy"])
---test
flatten([])
---test
flatten([[[["deep"]]], "shallow"])
---test
flatten([[], ["a"], [[], []]])
---hint
Loop over the items. A string goes straight into the result; a list is flattened recursively and its result added on.
---hint
`isinstance(x, list)` tells the two cases apart. `out.extend(flatten(x))` adds a sub-result.
---solution
def flatten(items):
    out = []
    for x in items:
        if isinstance(x, list):
            out.extend(flatten(x))
        else:
            out.append(x)
    return out
---explain
Each string is appended once per level it's nested in when results are extended upward, so the cost is O(total items × depth) at worst, and the recursion depth is the nesting depth. The base case is implicit: a list with no nested lists makes no recursive calls.
:::

:::exercise
id: algo-rec-power
level: 2
title: Fast repeated growth
mode: python
limit: 2
---
Write `power_mod(base, exp, m)` that returns `(base ** exp) % m` using divide and conquer: square the result for `exp // 2`. Reduce modulo `m` after every multiplication so numbers stay small. Don't use `**` or `pow`. `exp` can be as large as 10¹⁸.
---starter
def power_mod(base, exp, m):
    pass
---test
power_mod(2, 10, 1000)
---test
power_mod(3, 0, 7)
---test
power_mod(7, 13, 11)
---test
power_mod(10, 5, 1)
---test
# efficiency: an exponent of 10**18
power_mod(3, 10**18, 1_000_000_007)
---hint
Base case: `exp == 0` gives `1 % m` (which is 0 when `m` is 1).
---hint
`half = power_mod(base, exp // 2, m)`; the result is `half * half % m`, times one more `base` (mod m) if `exp` is odd.
---solution
def power_mod(base, exp, m):
    if exp == 0:
        return 1 % m
    half = power_mod(base, exp // 2, m)
    result = half * half % m
    if exp % 2:
        result = result * base % m
    return result
---explain
The exponent halves on every call, so 10¹⁸ needs only about 60 calls: O(log exp). Reducing mod m each time keeps every number below m², instead of building a number with billions of digits. This is how RSA and other cryptography raise huge powers.
---mistake
\*\*|\bpow\(
The point is to build the squaring yourself; `**` and `pow` hide it (and `base ** exp` with a huge `exp` would never finish).
:::

:::exercise
id: algo-rec-paths
level: 3
title: Every path through the menu
mode: python
---
The app's settings menu is a nested dict: each key is a menu entry, and its value is a dict of sub-entries (an empty dict means a leaf). Write `paths(menu)` that returns every path from the top to a leaf as a string joined with `" > "`, in the dict's order.
---starter
def paths(menu):
    pass
---test
paths({"Account": {"Profile": {}, "Security": {"Password": {}, "2FA": {}}}, "Boards": {}})
---test
paths({})
---test
paths({"Only": {}})
---hint
For each `(name, sub)` in `menu.items()`: if `sub` is empty, `name` is a path by itself. Otherwise each path of `sub` gets `name + " > "` in front.
---solution
def paths(menu):
    out = []
    for name, sub in menu.items():
        if not sub:
            out.append(name)
        else:
            for rest in paths(sub):
                out.append(f"{name} > {rest}")
    return out
---explain
Trusting the recursive call: `paths(sub)` gives every path inside `sub`, and putting `name > ` in front of each gives every path through `name`. The base case is an entry with no sub-entries.
:::

:::exercise
id: algo-rec-memo
level: 2
title: Ways to climb the backlog
mode: python
limit: 2
---
Each day the team finishes either 1 or 2 of the remaining tasks. Write `ways(n)` that returns how many different day-by-day sequences finish exactly `n` tasks (for example `ways(3)` is 3: 1+1+1, 1+2, 2+1). `ways(0)` is 1 (do nothing). It must handle `n` up to 150 instantly.
---starter
def ways(n):
    pass
---test
ways(3)
---test
ways(0)
---test
ways(1)
---test
ways(10)
---test
# efficiency: n = 150
ways(150) % 1_000_000_007
---hint
On the first day you finish 1 task (leaving `n - 1`) or 2 (leaving `n - 2`). So `ways(n) = ways(n - 1) + ways(n - 2)`.
---hint
Plain recursion is exponential. Add `@functools.cache`, or compute upward from 0 with two variables.
---solution
from functools import cache


@cache
def ways(n):
    if n < 2:
        return 1
    return ways(n - 1) + ways(n - 2)
---explain
Each `ways(k)` is computed once and then served from the cache: O(n) calls. The recursion depth is n (150 here, under the limit); a loop from the bottom up would avoid even that.
---mistake
^(?<![\s\S])(?![\s\S]*(cache|lru_cache|memo|\{\s*\}|dict\())(?![\s\S]*for\s)[\s\S]*ways\(\s*n\s*-\s*1\s*\)\s*\+\s*ways\(\s*n\s*-\s*2\s*\)
Without memoization the two calls recompute the same values exponentially many times. Cache results with `@functools.cache`.
:::

:::exercise
id: algo-rec-debug-base
level: 2
title: "Debug: maximum recursion depth exceeded"
mode: python
debug: true
---
`digits_sum(n)` should return the sum of the decimal digits of a non-negative integer, but `digits_sum(0)` and every other call crash with `RecursionError`. Fix it.
---starter
def digits_sum(n):
    return n % 10 + digits_sum(n // 10)
---test
digits_sum(1234)
---test
digits_sum(0)
---test
digits_sum(9)
---test
digits_sum(10**30)
---hint
What does `n // 10` eventually become, and what should the function return then?
---solution
def digits_sum(n):
    if n == 0:
        return 0
    return n % 10 + digits_sum(n // 10)
---explain
`n // 10` reaches 0 and stays there, so without a base case the recursion never stops until it hits the depth limit. With `if n == 0: return 0` the recursion depth is the number of digits.
:::

:::exercise
id: algo-rec-predict
level: 1
title: "Predict: the order of prints"
mode: answer
placeholder: e.g. 1 2 3
---
What does `show(3)` print, as numbers separated by spaces?

```python
def show(n):
    if n == 0:
        return
    show(n - 1)
    print(n)
```
---answer
1 2 3
---answer
1, 2, 3
---answer
123
---solution
1 2 3
---explain
`show(3)` calls `show(2)` **before** printing 3, which calls `show(1)` before printing 2, and so on. The deepest call prints first, then each frame prints as it returns: 1, 2, 3.
:::

:::exercise
id: proj-algo-01-rollup
level: 3
title: "Project 1: estimates that roll up"
mode: python
path: algo/rollup.py
file: rollup.py
limit: 3
---
A task is a dict `{"id": str, "hours": number, "subtasks": [tasks]}`. Write two functions:

- `rollup(task)` returns the total hours of the task and all its subtasks at every depth. It must work on nesting 50,000 levels deep, so **don't recurse**.
- `heaviest_leaf(task)` returns the `id` of the task with **no subtasks** whose own hours are largest (the first one found in a pre-order walk, if tied). Recursion is fine here: assume depth under 500.
---starter
def rollup(task):
    pass


def heaviest_leaf(task):
    pass
---test
t = {"id": "launch", "hours": 2, "subtasks": [
    {"id": "api", "hours": 8, "subtasks": [{"id": "auth", "hours": 5, "subtasks": []}]},
    {"id": "docs", "hours": 3, "subtasks": []}]}
[rollup(t), heaviest_leaf(t)]
---test
t = {"id": "solo", "hours": 1.5, "subtasks": []}
[rollup(t), heaviest_leaf(t)]
---test
t = {"id": "p", "hours": 0, "subtasks": [{"id": "a", "hours": 4, "subtasks": []}, {"id": "b", "hours": 4, "subtasks": []}]}
heaviest_leaf(t)
---test
# efficiency: 50,000 levels deep
root = {"id": "t0", "hours": 1, "subtasks": []}
node = root
for i in range(1, 50_000):
    child = {"id": f"t{i}", "hours": 1, "subtasks": []}
    node["subtasks"].append(child)
    node = child
rollup(root)
---hint
`rollup`: a stack starting with `[task]`. Pop a task, add its hours, push its subtasks.
---hint
`heaviest_leaf`: a leaf is its own answer. Otherwise compute the answer for each subtask and keep the best. Return the leaf's id and hours together so the caller can compare.
---solution
def rollup(task):
    total, stack = 0, [task]
    while stack:
        t = stack.pop()
        total += t["hours"]
        stack.extend(t["subtasks"])
    return total


def heaviest_leaf(task):
    def best(t):
        if not t["subtasks"]:
            return (t["hours"], t["id"])
        winner = None
        for s in t["subtasks"]:
            cand = best(s)
            if winner is None or cand[0] > winner[0]:
                winner = cand
        return winner

    return best(task)[1]
---explain
`rollup` visits each task once with its own stack: O(n) time, no depth limit. `heaviest_leaf` is naturally recursive: a leaf is its own answer and a parent's answer is the best of its children's. Returning `(hours, id)` lets each level compare without a second walk, and `>` keeps the first of equal leaves.
---mistake
def\s+rollup\([^)]*\):(?:(?!\n\s*def\s)[\s\S])*rollup\(
A recursive `rollup` exceeds Python's recursion limit on 50,000 levels. Use a list as a stack.
:::

:::reading
- [Recursion](https://docs.python.org/3/faq/programming.html#how-do-i-make-a-recursive-function) and [sys.setrecursionlimit](https://docs.python.org/3/library/sys.html#sys.setrecursionlimit) in the Python docs.
- [functools.cache](https://docs.python.org/3/library/functools.html#functools.cache).
- [Recursion and divide and conquer](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-3-sets-and-sorting/) in MIT 6.006, lecture 3.
- *Structure and Interpretation of Computer Programs*, [section 1.2](https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/6515/sicp.zip/full-text/book/book-Z-H-11.html): recursive and iterative processes.
:::
