---
id: ds-linked
title: Linked lists
summary: Nodes and pointers, singly and doubly linked lists, O(1) insertion and removal once you hold a node, sentinel nodes, walking with a runner, reversing a list, Floyd's cycle detection, and when a linked list beats an array (rarely).
minutes: 40
---
> [!project] Taskboard, step 3: recently viewed
> The sidebar lists the tasks you opened most recently. Opening a task moves it to the top, from wherever it was. This step builds `RecentList` on a **doubly linked list**, so moving a task to the front is a few pointer changes instead of shifting an array.

## Nodes that point at each other

A **linked list** stores each element in its own **node**, an object holding the value and a reference to the next node. The list itself only remembers the first node, the **head**.

```python run
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next

# todo -> doing -> done
head = Node("todo", Node("doing", Node("done")))

node = head
while node is not None:       # walk until you fall off the end
    print(node.value)
    node = node.next
```

Unlike an array, the nodes can be anywhere in memory; each one says where the next one is. That makes some things cheap and others expensive:

| Operation | Array (list) | Singly linked list |
|---|---|---|
| read the i-th element | O(1) | O(i): walk from the head |
| insert or remove at the front | O(n) | **O(1)** |
| insert or remove after a node you hold | O(n) | **O(1)** |
| append at the end | O(1) amortized | O(n), or O(1) if you keep a `tail` reference |
| find a value | O(n) | O(n) |
| memory per element | one reference | a whole node object |

## Insert and remove by re-pointing

To insert after a node, point the new node at what came next, then point the old node at the new one. Order matters: do it the other way round and you lose the rest of the list.

```
before:   A ──▶ C
step 1:   B ──▶ C        (new.next = a.next)
step 2:   A ──▶ B ──▶ C   (a.next = new)
```

Removing the node after `a` is one assignment: `a.next = a.next.next`. Nothing is copied or shifted, which is the whole appeal.

> [!mistake] Losing the rest of the list
> `a.next = new_node` before `new_node.next = a.next` overwrites the only reference to the rest of the list, and it's gone (Python's garbage collector reclaims it). When re-pointing, always link the new node in **first**, then redirect the old one.

## Doubly linked lists and sentinels

A **doubly linked** node also points to the **previous** node. That lets you remove a node in O(1) when all you hold is the node itself, because you can reach both its neighbours:

```python
node.prev.next = node.next
node.next.prev = node.prev
```

Edge cases (the first node, the last node, an empty list) normally need special handling, since there's no `prev` or `next` to update. The standard trick is a **sentinel**: a dummy node that is always there, linked to itself when the list is empty. Real nodes live between `sentinel.next` (first) and `sentinel.prev` (last), so every insert and removal is the same four assignments with no `if`s.

```python run
class DNode:
    def __init__(self, value=None):
        self.value, self.prev, self.next = value, None, None

class DList:
    def __init__(self):
        self.s = DNode()                 # sentinel
        self.s.prev = self.s.next = self.s

    def push_front(self, node):
        node.prev, node.next = self.s, self.s.next
        self.s.next.prev = node
        self.s.next = node

    def unlink(self, node):
        node.prev.next = node.next
        node.next.prev = node.prev

    def values(self):
        out, n = [], self.s.next
        while n is not self.s:
            out.append(n.value)
            n = n.next
        return out

d = DList()
a, b, c = DNode("TB-1"), DNode("TB-2"), DNode("TB-3")
for n in (a, b, c):
    d.push_front(n)
print(d.values())
d.unlink(b)                 # O(1): no search, no shifting
d.push_front(b)
print(d.values())
```

## Two classic techniques

**Reversing** walks the list once, turning each `next` pointer around. You need three references: the previous node, the current one, and the next one (saved before you overwrite `current.next`).

```python
def reverse(head):
    prev = None
    cur = head
    while cur:
        nxt = cur.next      # save the rest
        cur.next = prev     # turn this pointer around
        prev = cur          # step forward
        cur = nxt
    return prev             # the old tail is the new head
```

**Fast and slow runners**: two references walk the list, one moving two nodes per step and one moving one. When the fast one reaches the end, the slow one is in the middle. If the list has a **cycle** (some node points back to an earlier one), the fast runner laps the slow one and they meet. This is **Floyd's cycle detection**: O(n) time, O(1) memory.

> [!plain] In plain English
> Two people run round a track, one twice as fast. On a straight road the fast one just finishes first. On a loop, the fast one eventually comes up behind the slow one. Meeting means there's a loop.

> [!whynot] Why not use a linked list for everyday lists?
> Big-O makes linked lists look good, but they lose to arrays far more often than they win. Every node is a separate object (in Python, around 50–60 bytes for a tiny class instance, against 8 bytes for a list slot), nodes are scattered in memory so walking them misses the CPU cache, and you can't jump to the i-th element. The O(1) insert only helps if you **already hold** the node; finding it is O(n). Use a linked list when you keep references to nodes and move them around a lot: the LRU cache in the boss round and `RecentList` below are the textbook cases. Otherwise use `list`, or `collections.deque` for a queue.

> [!deep] How `collections.deque` is built
> CPython's `deque` is a doubly linked list of **blocks**, each a fixed array of 64 slots. Appending or popping at either end touches one block: O(1), with almost the memory density of an array. When a block fills, a new block is linked on. This hybrid gets O(1) at both ends without paying one node per element, which is why it beats both a plain list (O(n) at the front) and a plain linked list (memory and cache misses). The price: indexing the middle, `d[i]`, is O(n), because it walks block by block.

:::quiz
q: You hold a reference to a node in a doubly linked list. What does removing it cost?
+ O(1)
- O(log n)
- O(n)
- O(n²)
why: Its prev and next are right there; two assignments unlink it.
:::

:::quiz
q: What is the cost of reading the 1,000th element of a singly linked list?
- O(1)
+ O(n): you walk 1,000 nodes from the head
- O(log n)
- it can't be done
why: There's no address arithmetic; you follow next pointers one at a time.
:::

:::quiz
q: Why do many linked-list implementations use a sentinel node?
- it makes lookups O(1)
+ every node always has a real prev and next, so inserts and removals need no special cases
- it stores the length
- it prevents cycles
why: The empty list, the first node and the last node stop being special.
:::

:::quiz
q: In Floyd's algorithm, a fast runner (2 steps) and a slow runner (1 step) start at the head. What does it mean if they ever land on the same node?
- the list is empty
+ the list has a cycle
- the list has an even length
- the slow runner is at the middle
why: On a list without a cycle, the fast runner reaches the end first and they never meet.
:::

:::exercise
id: ds-ll-to-list
level: 1
title: Walk the chain
mode: python
---
Each test builds a linked list from `Node` objects. Write `to_list(head)` that returns the values in order as a Python list. `head` is `None` for an empty list. (The `Node` class is provided in the starter; keep it.)
---starter
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next


def to_list(head):
    pass
---test
to_list(Node("todo", Node("doing", Node("done"))))
---test
to_list(None)
---test
to_list(Node(42))
---hint
Start with `node = head` and loop `while node is not None`, moving `node = node.next`.
---solution
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next


def to_list(head):
    out = []
    node = head
    while node is not None:
        out.append(node.value)
        node = node.next
    return out
---explain
One step per node: O(n).
:::

:::exercise
id: ds-ll-reverse
level: 3
title: Reverse a linked list
mode: python
limit: 2
---
Write `reverse(head)` that reverses a singly linked list **in place** (by changing `next` pointers, not by creating new nodes) and returns the new head. The tests convert the result to a Python list with `to_list`, which is provided.
---starter
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next


def to_list(head):
    out = []
    while head:
        out.append(head.value)
        head = head.next
    return out


def reverse(head):
    pass
---test
to_list(reverse(Node(1, Node(2, Node(3)))))
---test
to_list(reverse(None))
---test
to_list(reverse(Node("only")))
---test
nodes = [Node(i) for i in range(4)]
for a, b in zip(nodes, nodes[1:]):
    a.next = b
new_head = reverse(nodes[0])
(new_head is nodes[3], nodes[0].next is None)
---test
# efficiency: 200,000 nodes
head = None
for i in range(200_000):
    head = Node(i, head)
to_list(reverse(head))[:3]
---hint
Keep `prev = None` and `cur = head`. In each step, save `cur.next` before you overwrite it.
---hint
`nxt = cur.next; cur.next = prev; prev = cur; cur = nxt`. When `cur` is `None`, `prev` is the new head.
---solution
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next


def to_list(head):
    out = []
    while head:
        out.append(head.value)
        head = head.next
    return out


def reverse(head):
    prev = None
    cur = head
    while cur:
        nxt = cur.next
        cur.next = prev
        prev = cur
        cur = nxt
    return prev
---explain
Each node's pointer is turned around exactly once: O(n) time and O(1) extra memory. The fourth test checks that you reused the original nodes rather than building new ones.
---mistake
Node\(\s*\w+\.value
Creating new nodes builds a reversed copy, not an in-place reversal; the original nodes are left as they were.
:::

:::exercise
id: ds-ll-cycle
level: 3
title: Is there a loop?
mode: python
limit: 2
---
Task dependencies are stored as a chain: each task points to the `next` task it unblocks. A data bug can make a chain loop back on itself. Write `has_cycle(head)` that returns `True` if following `next` from `head` ever revisits a node, using **O(1) extra memory** (no set of visited nodes).
---starter
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next


def has_cycle(head):
    pass
---test
a, b, c = Node(1), Node(2), Node(3)
a.next, b.next = b, c
has_cycle(a)
---test
a, b, c = Node(1), Node(2), Node(3)
a.next, b.next, c.next = b, c, a
has_cycle(a)
---test
a = Node(1)
a.next = a
has_cycle(a)
---test
has_cycle(None)
---test
# efficiency: a 300,000-node chain whose tail loops back to the middle
nodes = [Node(i) for i in range(300_000)]
for x, y in zip(nodes, nodes[1:]):
    x.next = y
nodes[-1].next = nodes[150_000]
has_cycle(nodes[0])
---hint
Two references: `slow` moves one node per step, `fast` moves two. Stop when `fast` or `fast.next` is `None`.
---hint
If `slow is fast` at any point after they start moving, there's a cycle.
---solution
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next


def has_cycle(head):
    slow = fast = head
    while fast is not None and fast.next is not None:
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            return True
    return False
---explain
Without a cycle, `fast` reaches the end after n/2 steps. With one, once both are in the loop the gap between them shrinks by one each step, so they meet within one lap: O(n) time, O(1) memory. Comparing with `is` checks identity, which is what "the same node" means.
---mistake
set\(\)|\[\]\s*$|visited|seen
A set of visited nodes works but uses O(n) memory. The exercise asks for O(1): two runners.
:::

:::exercise
id: ds-ll-debug-insert
level: 2
title: "Debug: the vanishing tasks"
mode: python
debug: true
---
`insert_after(node, value)` should insert a new node holding `value` right after `node`. Instead, everything that came after `node` disappears. Fix it.
---starter
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next


def to_list(head):
    out = []
    while head:
        out.append(head.value)
        head = head.next
    return out


def insert_after(node, value):
    node.next = Node(value)
---test
head = Node("todo", Node("done"))
insert_after(head, "doing")
to_list(head)
---test
head = Node("a")
insert_after(head, "b")
to_list(head)
---test
head = Node(1, Node(2, Node(3)))
insert_after(head.next, 2.5)
to_list(head)
---hint
Before `node.next` is overwritten it holds the rest of the list. Where does that go?
---solution
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next


def to_list(head):
    out = []
    while head:
        out.append(head.value)
        head = head.next
    return out


def insert_after(node, value):
    new = Node(value, node.next)
    node.next = new
---explain
The new node must take over the old `node.next` **before** `node.next` is redirected. The broken version overwrote `node.next` with a new node whose `next` is `None`, so nothing pointed at the rest of the list any more.
:::

:::exercise
id: proj-ds-03-recent
level: 3
title: "Project 3: recently viewed tasks"
mode: python
path: dsa/recent.py
file: recent.py
limit: 3
---
Write `RecentList(limit)`, the "recently viewed" sidebar:

- `view(task_id)` records that a task was opened. If it's already in the list, it moves to the front; otherwise it's added at the front. If that makes the list longer than `limit`, the **least** recently viewed task is dropped. Must be O(1).
- `items()` returns the task ids, most recent first.

Use a doubly linked list with a sentinel for the order, plus a dict from task id to its node, so you can find a node without walking the list.
---starter
class _Node:
    def __init__(self, key=None):
        self.key = key
        self.prev = None
        self.next = None


class RecentList:
    def __init__(self, limit):
        pass

    def view(self, task_id):
        pass

    def items(self):
        pass
---test
r = RecentList(3)
for t in [1, 2, 3]:
    r.view(t)
r.items()
---test
r = RecentList(3)
for t in [1, 2, 3, 1]:
    r.view(t)
r.items()
---test
r = RecentList(2)
for t in [1, 2, 3]:
    r.view(t)
r.items()
---test
r = RecentList(2)
r.view(5); r.view(5)
r.items()
---test
# efficiency: 300,000 views over 1,000 tasks, limit 100
r = RecentList(100)
for i in range(300_000):
    r.view((i * 7919) % 1_000)
r.items()[:3]
---hint
In `__init__`: a sentinel `self.s` linked to itself, `self.nodes = {}` and `self.limit`. Write two helpers: `_unlink(node)` and `_push_front(node)`.
---hint
`view`: if the id is in `self.nodes`, unlink its node and push it to the front. Otherwise make a node, store it in the dict, push it to the front, and if `len(self.nodes) > self.limit`, unlink `self.s.prev` (the oldest) and delete its key from the dict.
---solution
class _Node:
    def __init__(self, key=None):
        self.key = key
        self.prev = None
        self.next = None


class RecentList:
    def __init__(self, limit):
        self.limit = limit
        self.nodes = {}
        self.s = _Node()
        self.s.prev = self.s.next = self.s

    def _unlink(self, node):
        node.prev.next = node.next
        node.next.prev = node.prev

    def _push_front(self, node):
        node.prev = self.s
        node.next = self.s.next
        self.s.next.prev = node
        self.s.next = node

    def view(self, task_id):
        node = self.nodes.get(task_id)
        if node is not None:
            self._unlink(node)
        else:
            node = _Node(task_id)
            self.nodes[task_id] = node
        self._push_front(node)
        if len(self.nodes) > self.limit:
            oldest = self.s.prev
            self._unlink(oldest)
            del self.nodes[oldest.key]

    def items(self):
        out = []
        node = self.s.next
        while node is not self.s:
            out.append(node.key)
            node = node.next
        return out
---explain
The dict finds a task's node in O(1) and the doubly linked list moves or drops it in O(1), so `view` is O(1) however long the list is. This dict-plus-linked-list pairing is exactly how an LRU cache works; you'll build one in the boss lesson.
---mistake
\.remove\(|\.insert\(\s*0|\.index\(
A Python list here makes every view O(n): `remove`, `index` and `insert(0, …)` all scan or shift. Use the node dict and the linked list.
:::

:::reading
- [collections.deque](https://docs.python.org/3/library/collections.html#collections.deque) in the Python docs, and its [implementation notes](https://github.com/python/cpython/blob/main/Modules/_collectionsmodule.c) in CPython's source.
- [Linked lists](https://opendatastructures.org/ods-python/3_Linked_Lists.html) in Open Data Structures (Pat Morin), a free textbook with Python code.
- [Cycle detection](https://en.wikipedia.org/wiki/Cycle_detection#Floyd's_tortoise_and_hare) on Wikipedia, for the proof that the runners meet.
:::
