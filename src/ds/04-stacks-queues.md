---
id: ds-stacks
title: Stacks and queues
summary: Last in first out and first in first out, stacks on a Python list, queues and deques with collections.deque, matching brackets, the call stack, monotonic stacks for "next larger" questions, and a queue built from two stacks.
minutes: 40
---
> [!project] Taskboard, step 4: undo and redo
> Editing a task's title, moving it to another column, changing its assignee: every edit should be undoable with Ctrl+Z, and redoable with Ctrl+Shift+Z. This step builds `History`, two **stacks** that hold the edits you can undo and the edits you can redo.

## Two ways to take things out

A **stack** and a **queue** both hold a collection of items and let you add and remove them. They differ only in *which* item comes out next:

- A **stack** is **last in, first out** (LIFO): you take back the item you added most recently. Think of a stack of plates. Adding is called **push**, removing is **pop**, and looking at the top item without removing it is **peek**.
- A **queue** is **first in, first out** (FIFO): items come out in the order they went in. Think of a line at a counter. Adding is **enqueue** (at the back), removing is **dequeue** (from the front).

```
stack (push 1, 2, 3; pop)        queue (enqueue 1, 2, 3; dequeue)
        ┌───┐                     front                 back
  top → │ 3 │ ← pop gives 3        1 ← dequeue gives 1  2   3
        │ 2 │
        │ 1 │
        └───┘
```

Both restrict what you can do, and that's the point: when a problem only ever needs the newest (or oldest) item, a structure that gives exactly that in O(1) is both fast and hard to misuse.

## A stack is a Python list

A list's end is cheap to add to and remove from (last lesson: no shifting), so the end of a list is the top of a stack.

```python run
stack = []
stack.append("rename TB-4")     # push
stack.append("move TB-4")
stack.append("assign TB-4")
print(stack[-1])                # peek: the top, without removing it
print(stack.pop())              # pop: the most recent edit
print(stack.pop())
print(stack)                    # one left
print(len(stack) == 0)          # is it empty?
```

`append`, `pop()` and `stack[-1]` are all O(1). Popping or peeking an **empty** list raises `IndexError`, so check `if stack:` first (an empty list is falsy).

## A queue is a deque

A list makes a poor queue: taking from the front with `pop(0)` shifts everything left, so it's O(n). Python's `collections.deque` ("deck", **d**ouble-**e**nded **que**ue) is built for this. It adds and removes at **both** ends in O(1).

```python run
from collections import deque

q = deque()
q.append("email Ana")        # enqueue at the back
q.append("email Ben")
q.append("email Chen")
print(q.popleft())           # dequeue from the front: Ana first
print(q[0])                  # peek at the front: Ben
print(len(q), list(q))

q.appendleft("urgent: email Dee")   # a deque can also add at the front
print(list(q))
```

| Operation | `list` | `deque` |
|---|---|---|
| add / remove at the end | O(1) | O(1) |
| add / remove at the front | **O(n)** | O(1) |
| index in the middle `x[i]` | O(1) | O(n) |

> [!mistake] `list.pop(0)` as a queue
> It works, so the bug hides until the queue is long. Draining n items with `pop(0)` is O(n²): 100,000 items is about 5 billion element moves. Use `deque.popleft()`.

> [!deep] How deque gets O(1) at both ends
> CPython's deque is a doubly linked list of fixed-size **blocks** of 64 slots each, plus indexes for the first and last used slots. Adding at either end writes into the current end block, or links a new block when it's full. That's why both ends are O(1) and why the elements still sit mostly side by side in memory. It's also why `d[i]` in the middle is O(n): the deque has to walk from the nearer end, block by block, to find slot i.

## Stacks match things that nest

Anything that nests (brackets, HTML tags, function calls, folders) is a job for a stack, because the thing you must close next is always the one you opened most recently.

To check that brackets are balanced, push every opener. On every closer, the top of the stack must be its matching opener; pop it. At the end, the stack must be empty.

```python run
PAIRS = {")": "(", "]": "[", "}": "{"}

def balanced(text):
    stack = []
    for ch in text:
        if ch in "([{":
            stack.append(ch)
        elif ch in PAIRS:
            if not stack or stack.pop() != PAIRS[ch]:
                return False
    return not stack

print(balanced("{tasks: [1, (2 + 3)]}"))
print(balanced("[(])"))      # crossed
print(balanced("(("))        # never closed
```

> [!plain] In plain English
> Every time you open something, you put it on a pile. Every time you close something, the top of the pile has to be the thing you're closing. If the pile is empty at the end, everything was closed in the right order.

## The call stack

Your program already uses a stack. Each function call pushes a **frame** (its arguments, local variables and where to return to) onto the **call stack**; returning pops it. That's why the most recently called function is always the first to finish, and why infinite recursion fails with `RecursionError: maximum recursion depth exceeded`: the stack has a size limit (1,000 frames by default in Python).

```python run
import traceback

def a(): b()
def b(): c()
def c():
    for frame in traceback.extract_stack()[-3:]:
        print(frame.name)   # the frames on the stack, oldest first

a()
```

The Algorithms track's recursion module leans on this. Anything a recursive function does can also be done with a loop and an explicit stack of your own, which avoids the depth limit.

## Monotonic stacks: "the next larger one"

A common question: for each item in a sequence, which later item is the first one larger than it? The direct way checks every later item for every item: O(n²).

A **monotonic stack** answers it in one pass. It holds the indexes of items still **waiting** for a larger one, and their values always decrease from bottom to top. When a new item arrives, it is the answer for every waiting item smaller than it: pop those, record the answer, then push the new item.

```python run
def next_larger(values):
    answer = [None] * len(values)
    waiting = []                  # indexes; their values decrease bottom to top
    for i, v in enumerate(values):
        while waiting and values[waiting[-1]] < v:
            answer[waiting.pop()] = v
        waiting.append(i)
    return answer

# tasks finished per sprint: when did the team first beat each sprint?
print(next_larger([5, 3, 4, 8, 2, 6]))
```

Every index is pushed once and popped at most once, so the whole thing is **O(n)**, even though there's a loop inside a loop. Counting the total work across the run, not per iteration, is called **amortized analysis**, the same reasoning as the dynamic array's append.

> [!whynot] Why not just a sorted list or a heap?
> Those would tell you the largest item so far, but not the *next* larger one *after* a given position. The stack keeps exactly the items whose answer is still unknown, in the order the answer will arrive. Sorting would cost O(n log n) and lose the positions.

## A queue from two stacks

Two stacks can act as a queue. Push new items onto an **in** stack. To dequeue, pop from an **out** stack; when it's empty, move everything from *in* to *out* first, which reverses the order so the oldest item ends up on top.

```
enqueue 1 2 3:   in=[1, 2, 3]  out=[]
dequeue:         move all → in=[]  out=[3, 2, 1]   pop → 1
enqueue 4:       in=[4]        out=[3, 2]
dequeue:         out not empty                     pop → 2
```

Each item is moved from *in* to *out* exactly once in its life, so a long run of operations costs O(1) per operation on average (amortized). You'd use `deque` in real Python code; this design matters where only stacks are available, and it's a classic interview question.

> [!mistake] Moving items on every dequeue
> If you move *in* to *out* even when *out* still has items, newer items land on top of older ones and come out first. Only refill *out* when it's empty.

:::quiz
q: You push A, B, C onto a stack, pop once, then push D. What does the next pop return?
- A
- B
- C
+ D
why: D is the most recent push.
:::

:::quiz
q: Why is `collections.deque` a better queue than a list?
- it uses less memory
+ removing from the front is O(1) instead of O(n)
- it keeps items sorted
- it can hold more items
why: A list shifts every element left on `pop(0)`; a deque just moves its front index.
:::

:::quiz
q: A bracket checker reads `"(]"`. What happens at `]`?
- it pushes `]`
+ the top of the stack is `(`, which doesn't match, so the text is unbalanced
- it ignores `]`
- it pops and continues, then fails at the end
why: A closer must match the most recent unclosed opener.
:::

:::quiz
q: The next-larger algorithm has a `while` loop inside a `for` loop. Why is it still O(n)?
- the while loop runs at most once per iteration
+ each index is pushed once and popped at most once over the whole run
- Python optimizes nested loops
- it isn't; it's O(n²)
why: Count the total pops across the run, not per iteration: at most n.
:::

:::quiz
q: A two-stack queue refills the *out* stack only when it is empty. Why?
+ so items already in *out* (older ones) come out before newer ones
- to save memory
- because popping a non-empty stack is slow
- it doesn't matter when it refills
why: Moving newer items on top of older ones would break first-in, first-out order.
:::

:::exercise
id: ds-sq-brackets
level: 2
title: Check a template's brackets
mode: python
---
Taskboard lets admins write task templates such as `"Fix {area} [{priority}] (due {date})"`. Write `balanced(text)` that returns `True` if every `(`, `[` and `{` is closed by the matching bracket in the right order, and `False` otherwise. Other characters don't matter.
---starter
def balanced(text):
    pass
---test
balanced("Fix {area} [{priority}] (due {date})")
---test
balanced("([)]")
---test
balanced("((")
---test
balanced("no brackets at all")
---test
balanced("}{")
---test
balanced("")
---hint
Push each opener onto a list. For a closer, the list must be non-empty and its top must be the matching opener.
---hint
A dict `{")": "(", "]": "[", "}": "{"}` maps each closer to its opener. At the end, return `not stack`.
---solution
PAIRS = {")": "(", "]": "[", "}": "{"}


def balanced(text):
    stack = []
    for ch in text:
        if ch in "([{":
            stack.append(ch)
        elif ch in PAIRS:
            if not stack or stack.pop() != PAIRS[ch]:
                return False
    return not stack
---explain
One pass with a stack: O(n) time, and O(n) space in the worst case (all openers). Checking `not stack` before popping handles a closer with nothing open, like `"}{"`; returning `not stack` at the end catches openers that were never closed.
---mistake
count\(
Counting brackets can't see order: `"([)]"` has one of each pair but is crossed. The most recent opener must be closed first, which is what a stack tracks.
:::

:::exercise
id: ds-sq-next-larger
level: 3
title: Days until a busier day
mode: python
limit: 2
---
`loads` is the number of tasks created on each day. Write `wait_for_busier(loads)` that returns a list where position *i* is the number of days you'd wait after day *i* for a day with **strictly more** tasks, or `0` if no later day is busier.

`wait_for_busier([3, 1, 4, 2, 5])` is `[2, 1, 2, 1, 0]`. It must handle 200,000 days quickly.
---starter
def wait_for_busier(loads):
    pass
---test
wait_for_busier([3, 1, 4, 2, 5])
---test
wait_for_busier([5, 4, 3])
---test
wait_for_busier([2, 2, 3])
---test
wait_for_busier([])
---test
# efficiency: 200,000 days, falling then rising
days = list(range(100_000, 0, -1)) + list(range(100_000))
r = wait_for_busier(days)
(r[0], r[99_999], r[-1], sum(r) % 1000)
---hint
Keep a stack of day indexes still waiting for a busier day. Their loads never increase from bottom to top.
---hint
For each day `i`: while the stack's top day has a smaller load than day `i`, pop it and set its answer to `i - top`. Then push `i`.
---solution
def wait_for_busier(loads):
    answer = [0] * len(loads)
    waiting = []
    for i, v in enumerate(loads):
        while waiting and loads[waiting[-1]] < v:
            j = waiting.pop()
            answer[j] = i - j
        waiting.append(i)
    return answer
---explain
Each day is pushed once and popped at most once: O(n) in total. Days never popped keep the answer `0`. Using `<` rather than `<=` means an equal day doesn't count as busier.
---mistake
for\s+\w+\s+in\s+range\([^)]*\):\s*\n\s*for\s+\w+\s+in\s+range
Checking every later day for every day is O(n²): about 20 billion steps for 200,000 days. Keep a stack of the days still waiting.
:::

:::exercise
id: ds-sq-two-stacks
level: 3
title: A queue from two stacks
mode: python
limit: 2
---
Write a class `StackQueue` that behaves like a queue but stores its items in **two Python lists used only as stacks** (only `append`, `pop()` with no argument, `[-1]` and `len`):

- `enqueue(item)` adds an item at the back.
- `dequeue()` removes and returns the item at the front, or returns `None` if the queue is empty.
- `peek()` returns the front item without removing it, or `None`.
- `len(q)` is the number of items.

Every operation must be amortized O(1).
---starter
class StackQueue:
    def __init__(self):
        self.inbox = []
        self.outbox = []

    def enqueue(self, item):
        pass

    def dequeue(self):
        pass

    def peek(self):
        pass

    def __len__(self):
        pass
---test
q = StackQueue()
for x in [1, 2, 3]:
    q.enqueue(x)
[q.dequeue(), q.dequeue(), len(q)]
---test
q = StackQueue()
q.enqueue("a"); q.enqueue("b")
first = q.dequeue()
q.enqueue("c")
[first, q.peek(), q.dequeue(), q.dequeue(), q.dequeue()]
---test
q = StackQueue()
[q.dequeue(), q.peek(), len(q)]
---test
# efficiency: 300,000 mixed operations
q = StackQueue()
out = 0
for i in range(300_000):
    q.enqueue(i)
    if i % 3 == 0:
        out += q.dequeue()
(len(q), out, q.peek())
---hint
`enqueue` only ever appends to `inbox`. `dequeue` and `peek` read from `outbox`.
---hint
Write a helper that moves everything from `inbox` to `outbox` (pop from one, append to the other), but **only when `outbox` is empty**.
---solution
class StackQueue:
    def __init__(self):
        self.inbox = []
        self.outbox = []

    def enqueue(self, item):
        self.inbox.append(item)

    def _refill(self):
        if not self.outbox:
            while self.inbox:
                self.outbox.append(self.inbox.pop())

    def dequeue(self):
        self._refill()
        return self.outbox.pop() if self.outbox else None

    def peek(self):
        self._refill()
        return self.outbox[-1] if self.outbox else None

    def __len__(self):
        return len(self.inbox) + len(self.outbox)
---explain
Each item is appended to `inbox` once, moved to `outbox` once and popped once: three O(1) steps over its lifetime, so the operations are amortized O(1) even though a single `dequeue` can move many items.
---mistake
\.pop\(\s*0\s*\)|\.insert\(\s*0|\bdeque\b
The exercise is to build the queue from two stacks, so only take from the end of a list. `pop(0)` is also O(n).
:::

:::exercise
id: ds-sq-debug-jobs
level: 2
title: "Debug: the newest job runs first"
mode: python
debug: true
---
Taskboard sends reminder emails through a job queue: jobs should run **in the order they were added**. `run_all` runs the jobs and returns their names in the order they ran, but the newest job keeps running first. Fix `JobQueue` (keep the `deque`).
---starter
from collections import deque


class JobQueue:
    def __init__(self):
        self.jobs = deque()

    def add(self, name):
        self.jobs.append(name)

    def next_job(self):
        return self.jobs.pop()


def run_all(q):
    ran = []
    while q.jobs:
        ran.append(q.next_job())
    return ran
---test
q = JobQueue()
for j in ["remind Ana", "remind Ben", "remind Chen"]:
    q.add(j)
run_all(q)
---test
q = JobQueue()
q.add("only")
run_all(q)
---test
run_all(JobQueue())
---hint
`append` adds at the right-hand end. Which end does `pop()` take from?
---solution
from collections import deque


class JobQueue:
    def __init__(self):
        self.jobs = deque()

    def add(self, name):
        self.jobs.append(name)

    def next_job(self):
        return self.jobs.popleft()


def run_all(q):
    ran = []
    while q.jobs:
        ran.append(q.next_job())
    return ran
---explain
`append` plus `pop()` uses one end for both, which is a stack. A queue adds at one end and removes at the other: `append` with `popleft`, both O(1) on a deque.
:::

:::exercise
id: ds-sq-predict
level: 1
title: "Predict: a deque at both ends"
mode: answer
placeholder: a list, e.g. [1, 2]
---
What does this print?

```python
from collections import deque
d = deque([2, 3])
d.appendleft(1)
d.append(4)
d.pop()
d.popleft()
d.append(5)
print(list(d))
```
---answer
[2, 3, 5]
---solution
[2, 3, 5]
---explain
`[2, 3]` → appendleft 1 → `[1, 2, 3]` → append 4 → `[1, 2, 3, 4]` → pop (right end) → `[1, 2, 3]` → popleft → `[2, 3]` → append 5 → `[2, 3, 5]`.
:::

:::exercise
id: proj-ds-04-history
level: 3
title: "Project 4: undo and redo"
mode: python
path: dsa/history.py
file: history.py
limit: 2
---
Write a class `History` that tracks edits to a task's title. An edit is a pair `(old, new)`.

- `History(title)` starts with the task's current title.
- `edit(new_title)` changes the title (record the edit). **Any new edit clears the redo history**, as in every editor.
- `undo()` reverts the most recent edit and returns the title after undoing. With nothing to undo, it changes nothing and returns the current title.
- `redo()` re-applies the most recently undone edit and returns the title. With nothing to redo, it changes nothing.
- `title` is an attribute holding the current title.
---starter
class History:
    def __init__(self, title):
        self.title = title

    def edit(self, new_title):
        pass

    def undo(self):
        pass

    def redo(self):
        pass
---test
h = History("Draft")
h.edit("Write API")
h.edit("Write the API")
[h.undo(), h.undo(), h.undo()]
---test
h = History("a")
h.edit("b"); h.edit("c")
h.undo(); h.undo()
[h.redo(), h.redo(), h.redo()]
---test
h = History("a")
h.edit("b")
h.undo()
h.edit("c")
[h.redo(), h.title, h.undo()]
---test
h = History("same")
[h.undo(), h.redo(), h.title]
---test
# efficiency: 100,000 edits, then undo them all
h = History(0)
for i in range(1, 100_001):
    h.edit(i)
for _ in range(100_000):
    h.undo()
(h.title, h.redo(), h.redo())
---hint
Keep two lists used as stacks: `self.undo_stack` and `self.redo_stack`, each holding `(old, new)` pairs.
---hint
`edit` pushes `(self.title, new_title)` onto the undo stack, sets the title and clears the redo stack. `undo` pops a pair, sets the title back to `old` and pushes the pair onto the redo stack. `redo` is the mirror image.
---solution
class History:
    def __init__(self, title):
        self.title = title
        self.undo_stack = []
        self.redo_stack = []

    def edit(self, new_title):
        self.undo_stack.append((self.title, new_title))
        self.title = new_title
        self.redo_stack.clear()

    def undo(self):
        if self.undo_stack:
            old, new = self.undo_stack.pop()
            self.title = old
            self.redo_stack.append((old, new))
        return self.title

    def redo(self):
        if self.redo_stack:
            old, new = self.redo_stack.pop()
            self.title = new
            self.undo_stack.append((old, new))
        return self.title
---explain
Undo and redo are each a pop from one stack and a push onto the other: O(1). Clearing the redo stack on a new edit is what every editor does: once you've changed history, the undone edits no longer apply to the current state.
---mistake
!clear\(\)|redo_stack\s*=\s*\[\]|del\s+self\.redo_stack
A new edit must clear the redo stack. Otherwise redo can re-apply an edit on top of a state it was never made from.
:::

:::reading
- [Using lists as stacks](https://docs.python.org/3/tutorial/datastructures.html#using-lists-as-stacks) and [as queues](https://docs.python.org/3/tutorial/datastructures.html#using-lists-as-queues) in the Python tutorial.
- [collections.deque](https://docs.python.org/3/library/collections.html#collections.deque) in the Python library reference.
- [queue](https://docs.python.org/3/library/queue.html): thread-safe queues, for when producers and consumers run in different threads.
:::
