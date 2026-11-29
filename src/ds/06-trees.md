---
id: ds-trees
title: Trees and binary search trees
summary: Roots, children, leaves, height and depth; depth-first traversals (pre-, in- and post-order) recursively and with an explicit stack; breadth-first by levels; binary search trees, their O(height) operations and range queries; why balance matters; and the B-trees inside every database index.
minutes: 50
---
> [!project] Taskboard, step 6: the due-date index
> The "Due this week" view asks for every task due between two dates, in date order. A hash table can't answer "between" (it has no order). This step builds `DueIndex`, a **binary search tree** keyed by due date, which finds a range by visiting only the branches that can hold it.

## What a tree is

A **tree** is a set of **nodes** connected by parent → child links, with one node at the top, the **root**, and no cycles: every node except the root has exactly one parent. A node with no children is a **leaf**.

```
            board                ← root (depth 0)
          /       \
      todo         done          ← depth 1
     /    \           \
  TB-1    TB-2        TB-3       ← leaves (depth 2)
```

You've already met trees: folders on disk, HTML documents, JSON values, an org chart, Spring's bean graph. Some words:

- **Depth** of a node: the number of links from the root to it.
- **Height** of a tree: the largest depth of any node (a single node has height 0).
- **Subtree**: a node together with everything below it. Every subtree is itself a tree, which is why tree code is so often recursive.

In a **binary tree**, each node has at most two children, called **left** and **right**.

```python run
class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right

#        8
#       / \
#      3   10
#     / \    \
#    1   6    14
root = Node(8, Node(3, Node(1), Node(6)), Node(10, None, Node(14)))

def height(node):
    if node is None:
        return -1                       # an empty tree is one level below a leaf
    return 1 + max(height(node.left), height(node.right))

print(height(root))
```

The recursion mirrors the definition: a tree's height is one more than its taller subtree's.

## Depth-first traversals

To **traverse** a tree is to visit every node once. **Depth-first** traversals go all the way down one branch before backing up. They differ only in *when* you visit a node relative to its subtrees:

| Order | Visit | Use it for |
|---|---|---|
| **pre-order** | node, left, right | copying a tree, printing a folder outline |
| **in-order** | left, node, right | a BST's keys in sorted order |
| **post-order** | left, right, node | deleting or sizing a tree: children before parents |

```python run
class Node:
    def __init__(self, value, left=None, right=None):
        self.value, self.left, self.right = value, left, right

root = Node(8, Node(3, Node(1), Node(6)), Node(10, None, Node(14)))

def pre(n):  return [] if n is None else [n.value] + pre(n.left) + pre(n.right)
def ino(n):  return [] if n is None else ino(n.left) + [n.value] + ino(n.right)
def post(n): return [] if n is None else post(n.left) + post(n.right) + [n.value]

print("pre ", pre(root))
print("in  ", ino(root))
print("post", post(root))
```

Recursion uses the call stack, and Python's is limited to about 1,000 frames. A tree 100,000 levels deep (a "tree" that's really a long chain) makes recursive code fail with `RecursionError`. Anything recursive can be rewritten with your **own** stack, which is limited only by memory:

```python run
class Node:
    def __init__(self, value, left=None, right=None):
        self.value, self.left, self.right = value, left, right

def inorder(root):
    out, stack, node = [], [], root
    while stack or node:
        while node:                 # go as far left as possible, remembering the path
            stack.append(node)
            node = node.left
        node = stack.pop()          # the leftmost unvisited node
        out.append(node.value)
        node = node.right           # then do its right subtree the same way
    return out

chain = None
for v in range(5000, 0, -1):        # 5,000 levels: recursion would fail
    chain = Node(v, None, chain)
print(inorder(chain)[:5], len(inorder(chain)))
```

## Breadth-first: level by level

**Breadth-first** traversal visits all nodes at depth 0, then depth 1, and so on. It uses a **queue** (last lesson): take a node from the front, add its children to the back.

```python run
from collections import deque

class Node:
    def __init__(self, value, left=None, right=None):
        self.value, self.left, self.right = value, left, right

root = Node(8, Node(3, Node(1), Node(6)), Node(10, None, Node(14)))

def levels(root):
    if root is None:
        return []
    out, q = [], deque([root])
    while q:
        row = []
        for _ in range(len(q)):          # exactly the nodes on this level
            n = q.popleft()
            row.append(n.value)
            for child in (n.left, n.right):
                if child:
                    q.append(child)
        out.append(row)
    return out

print(levels(root))
```

Breadth-first finds things closest to the root first, which is why it's how you find the shortest path in the graphs lesson.

## Binary search trees

A **binary search tree** (BST) is a binary tree with an ordering rule at every node:

> every key in the **left** subtree is smaller than the node's key, and every key in the **right** subtree is larger.

The tree above is a BST. The rule lets you search like binary search: compare with the node, then go left or right, discarding a whole subtree each step.

```python run
class Node:
    def __init__(self, key, left=None, right=None):
        self.key, self.left, self.right = key, left, right

def insert(node, key):
    if node is None:
        return Node(key)
    if key < node.key:
        node.left = insert(node.left, key)
    elif key > node.key:
        node.right = insert(node.right, key)
    return node                       # equal keys: already there

def contains(node, key):
    while node:
        if key == node.key:
            return True
        node = node.left if key < node.key else node.right
    return False

root = None
for k in [8, 3, 10, 1, 6, 14, 4]:
    root = insert(root, k)
print(contains(root, 6), contains(root, 7))
```

Search, insert and delete each follow one path from the root, so they cost **O(h)**, where h is the tree's height. An in-order traversal of a BST yields its keys **sorted**, so a BST also gives you minimum, maximum, "next larger key" and range queries, none of which a hash table can do.

> [!mistake] Checking only the children
> A BST's rule is about **whole subtrees**, not just the two children. In the tree `5 → left 3 → right 7`, 7 is a valid right child of 3, but it sits in 5's **left** subtree while being larger than 5, so it isn't a BST. Validate by passing down the allowed range `(low, high)` for each subtree.

## Balance is everything

The height depends on insertion order. Insert random keys and the height is about 2 log₂ n: around 40 for a million keys. Insert keys **already sorted** and every new key goes right of the last one: the tree is a chain of height n − 1, and every operation is O(n), no better than a list.

```
insert 1 2 3 4 5:        1
                           \
                            2
                             \
                              3     ← a linked list in disguise
```

**Self-balancing** BSTs fix this by restructuring the tree (with small local moves called **rotations**) as keys are added and removed, keeping the height O(log n) whatever the order. **AVL trees** keep the two subtrees of every node within one level of each other; **red-black trees** use a looser rule that needs fewer rotations. Java's `TreeMap`, C++'s `std::map` and the Linux scheduler use red-black trees.

Python has no built-in balanced tree. For a sorted collection in Python you normally use a sorted list with the `bisect` module (O(log n) search, O(n) insert, very fast in practice for up to about a million items), or the third-party `sortedcontainers` package.

> [!whynot] Why not always use a hash table?
> Hash tables find an exact key in O(1), faster than a balanced tree's O(log n). But they keep no order, so "the next due date after Friday", "everything between Monday and Friday" or "the 10 earliest" means scanning everything. When you need order or ranges, a tree is the right structure. Many systems keep both: a hash index for exact lookups and a tree for ranges.

> [!deep] B-trees: the trees inside your database
> Disks and SSDs read in **pages** of 4–16 KB, and each page read is slow compared with memory. A binary tree with a million keys has about 20 levels, so a lookup could cost 20 page reads. A **B-tree** instead stores hundreds of sorted keys per node, one node per page, so each node has hundreds of children. A million keys fit in 3 levels, and the top levels stay cached in memory, so a lookup costs about one disk read. A **B+ tree**, the variant in PostgreSQL, MySQL's InnoDB and SQLite, keeps all the rows (or row pointers) in the leaves and links the leaves left to right, so a range scan finds the first key and then just walks along the leaf level. That's what a SQL `CREATE INDEX` builds, and why an index helps `WHERE due BETWEEN … AND …` as well as `=`.

:::quiz
q: Which traversal of a binary search tree visits its keys in sorted order?
- pre-order
+ in-order
- post-order
- breadth-first
why: Left subtree (smaller), node, right subtree (larger).
:::

:::quiz
q: You insert 1, 2, 3, …, 1000 into an empty (unbalanced) BST in that order. What is its height?
- about 10
- about 20
+ 999
- 500
why: Each key is larger than every key before it, so every insert goes right: a chain.
:::

:::quiz
q: Why does recursive traversal fail on a 100,000-level-deep tree in Python?
- recursion is O(n²)
+ each call adds a frame to the call stack, and Python limits its depth to about 1,000
- trees deeper than 1,000 can't be built
- Python can't recurse on objects
why: Use an explicit stack (a list) to avoid the limit.
:::

:::quiz
q: Which structure does breadth-first traversal use to decide which node to visit next?
- a stack
+ a queue
- a hash table
- a sorted list
why: First in, first out: nodes are visited in the order they were discovered, level by level.
:::

:::quiz
q: Why do databases use B-trees rather than binary search trees for indexes?
- B-trees use less memory
+ each node holds hundreds of keys in one disk page, so the tree is only a few levels deep and a lookup needs few page reads
- binary trees can't store strings
- B-trees are always perfectly balanced binary trees
why: Height is what costs page reads; a wide node keeps the height tiny.
:::

:::exercise
id: ds-tree-height
level: 1
title: How deep is the folder tree?
mode: python
---
Taskboard stores nested task folders as a binary tree of `Node`s. Write `height(node)` that returns the tree's height: the number of links on the longest path from the root down to a leaf. A single node has height 0 and an empty tree (`None`) has height `-1`.
---starter
class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right


def height(node):
    pass
---test
height(Node("root", Node("a", Node("b")), Node("c")))
---test
height(Node("only"))
---test
height(None)
---test
height(Node(1, None, Node(2, None, Node(3, Node(4)))))
---hint
The height of a tree is 1 more than the larger of its two subtrees' heights.
---hint
The base case: `None` has height `-1`, which makes a leaf `1 + max(-1, -1) = 0`.
---solution
class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right


def height(node):
    if node is None:
        return -1
    return 1 + max(height(node.left), height(node.right))
---explain
Each node is visited once: O(n) time, and O(h) stack space for the recursion. Choosing `-1` for the empty tree makes the leaf case fall out of the same formula with no special case.
:::

:::exercise
id: ds-tree-levels
level: 2
title: The org chart by level
mode: python
---
Write `by_level(root)` that returns the tree's values as a list of lists, one list per level, from the root down, and left to right within a level. An empty tree gives `[]`.
---starter
class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right


def by_level(root):
    pass
---test
by_level(Node("CEO", Node("CTO", Node("dev")), Node("CFO", None, Node("accountant"))))
---test
by_level(None)
---test
by_level(Node(1, Node(2, Node(3, Node(4)))))
---hint
Use `collections.deque` as a queue, starting with the root.
---hint
At the start of each level, `len(q)` is exactly the number of nodes on that level. Pop that many, collecting their values and queuing their children.
---solution
from collections import deque


class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right


def by_level(root):
    if root is None:
        return []
    out, q = [], deque([root])
    while q:
        row = []
        for _ in range(len(q)):
            n = q.popleft()
            row.append(n.value)
            if n.left:
                q.append(n.left)
            if n.right:
                q.append(n.right)
        out.append(row)
    return out
---explain
Every node is queued and dequeued once: O(n). Taking `len(q)` at the start of each round separates the levels without storing depths.
---mistake
\.pop\(\s*0\s*\)
`list.pop(0)` shifts the whole list each time. Use `deque.popleft()`.
:::

:::exercise
id: ds-tree-inorder-iter
level: 3
title: In order, without recursion
mode: python
limit: 3
---
Write `inorder(root)` that returns the values of a binary tree in in-order (left, node, right) **without recursion**, so it works on a tree 100,000 levels deep.
---starter
class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right


def inorder(root):
    pass
---test
inorder(Node(8, Node(3, Node(1), Node(6)), Node(10, None, Node(14))))
---test
inorder(None)
---test
inorder(Node("b", Node("a"), Node("c")))
---test
# efficiency: a chain 100,000 levels deep, every node a left child
root = None
for v in range(100_000):
    root = Node(v, root)
r = inorder(root)
(len(r), r[:3], r[-1])
---hint
Keep a list as a stack and a current `node`. While `node` isn't `None`, push it and go left.
---hint
When you can't go left any more, pop a node, record its value, then set `node` to its right child and repeat. Stop when both the stack is empty and `node` is `None`.
---solution
class Node:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right


def inorder(root):
    out, stack, node = [], [], root
    while stack or node:
        while node:
            stack.append(node)
            node = node.left
        node = stack.pop()
        out.append(node.value)
        node = node.right
    return out
---explain
Each node is pushed and popped exactly once: O(n) time, O(h) space for the stack. The stack holds the path of ancestors still waiting to be visited, exactly what the call stack held in the recursive version, but in a list that can grow as long as memory allows.
---mistake
def\s+(\w+)\([^)]*\):[\s\S]*\1\(\s*\w+\.(left|right)
A recursive call per level hits Python's recursion limit (about 1,000) on a deep tree. Keep the path in your own list instead.
:::

:::exercise
id: ds-tree-debug-valid
level: 3
title: "Debug: a BST that isn't"
mode: python
debug: true
---
`is_bst(root)` should return `True` only if the tree is a binary search tree (all keys distinct). It wrongly accepts trees where a key deep inside a subtree is on the wrong side of an ancestor. Fix it.
---starter
class Node:
    def __init__(self, key, left=None, right=None):
        self.key = key
        self.left = left
        self.right = right


def is_bst(node):
    if node is None:
        return True
    if node.left and node.left.key >= node.key:
        return False
    if node.right and node.right.key <= node.key:
        return False
    return is_bst(node.left) and is_bst(node.right)
---test
is_bst(Node(8, Node(3, Node(1), Node(6)), Node(10, None, Node(14))))
---test
is_bst(Node(5, Node(3, None, Node(7))))
---test
is_bst(Node(5, None, Node(8, Node(4))))
---test
is_bst(None)
---hint
7 is greater than its parent 3, so the local check passes. But 7 is in 5's **left** subtree. What range must every key in 5's left subtree fall in?
---hint
Pass the allowed range down: `check(node, low, high)`. Going left, the node's key becomes the new `high`; going right, the new `low`.
---solution
class Node:
    def __init__(self, key, left=None, right=None):
        self.key = key
        self.left = left
        self.right = right


def is_bst(node, low=None, high=None):
    if node is None:
        return True
    if low is not None and node.key <= low:
        return False
    if high is not None and node.key >= high:
        return False
    return is_bst(node.left, low, node.key) and is_bst(node.right, node.key, high)
---explain
Every ancestor narrows the range a key may fall in. Passing `(low, high)` down checks each node against **all** its ancestors in O(1), so the whole check is O(n).
:::

:::exercise
id: ds-tree-predict
level: 1
title: "Predict: insertion order and shape"
mode: answer
placeholder: a list of keys
---
Insert the keys `5, 2, 8, 1, 4, 9` in that order into an empty binary search tree. What does a **pre-order** traversal (node, left, right) give?
---answer
[5, 2, 1, 4, 8, 9]
---answer
5, 2, 1, 4, 8, 9
---answer
5 2 1 4 8 9
---solution
[5, 2, 1, 4, 8, 9]
---explain
5 is the root; 2 and 8 are its children; 1 and 4 go under 2; 9 goes right of 8. Pre-order visits 5, then 2's subtree (2, 1, 4), then 8's (8, 9).
:::

:::exercise
id: proj-ds-06-due
level: 3
title: "Project 6: the due-date index"
mode: python
path: dsa/due_index.py
file: due_index.py
limit: 3
---
Write a class `DueIndex`, a binary search tree keyed by due date. Dates are ISO strings like `"2025-03-14"`, which compare correctly as strings. Several tasks can share a date.

- `add(due, task_id)` files a task under its date. Each tree node holds one date and the list of task ids due that day, in the order they were added.
- `between(start, end)` returns the task ids due from `start` to `end` **inclusive**, ordered by date (and by insertion order within a date). It must only visit subtrees that can hold dates in the range.
- `earliest()` returns the earliest date in the index, or `None`.

Don't sort anything: the tree is the order.
---starter
class _Node:
    def __init__(self, due):
        self.due = due
        self.tasks = []
        self.left = None
        self.right = None


class DueIndex:
    def __init__(self):
        self.root = None

    def add(self, due, task_id):
        pass

    def between(self, start, end):
        pass

    def earliest(self):
        pass
---test
ix = DueIndex()
for due, t in [("2025-03-14", 1), ("2025-03-10", 2), ("2025-03-20", 3), ("2025-03-14", 4), ("2025-03-12", 5)]:
    ix.add(due, t)
[ix.between("2025-03-11", "2025-03-14"), ix.earliest()]
---test
ix = DueIndex()
ix.add("2025-01-01", "a")
[ix.between("2025-02-01", "2025-03-01"), ix.between("2025-01-01", "2025-01-01")]
---test
DueIndex().earliest()
---test
# efficiency: 60,000 tasks on 600 shuffled dates, 300 small range queries
from datetime import date, timedelta
days = [(date(2025, 1, 1) + timedelta(d)).isoformat() for d in range(600)]
ix = DueIndex()
for i in range(60_000):
    ix.add(days[(i * 7919) % 600], i)
r = [len(ix.between(days[k], days[k + 6])) for k in range(0, 600, 2) if k + 6 < 600]
(len(r), r[0], ix.earliest())
---hint
`add`: walk down from the root comparing dates; if you find the date, append the task; if you reach `None`, create a node there. A loop with a `parent` variable avoids recursion.
---hint
`between(node)`: if `start < node.due`, there may be matches on the left, so recurse left. Then, if `start <= node.due <= end`, add the node's tasks. Then if `node.due < end`, recurse right. Doing it in that order gives date order.
---hint
`earliest`: keep going left from the root.
---solution
class _Node:
    def __init__(self, due):
        self.due = due
        self.tasks = []
        self.left = None
        self.right = None


class DueIndex:
    def __init__(self):
        self.root = None

    def add(self, due, task_id):
        if self.root is None:
            self.root = _Node(due)
            self.root.tasks.append(task_id)
            return
        node = self.root
        while True:
            if due == node.due:
                node.tasks.append(task_id)
                return
            side = "left" if due < node.due else "right"
            child = getattr(node, side)
            if child is None:
                child = _Node(due)
                child.tasks.append(task_id)
                setattr(node, side, child)
                return
            node = child

    def between(self, start, end):
        out = []

        def walk(node):
            if node is None:
                return
            if start < node.due:
                walk(node.left)
            if start <= node.due <= end:
                out.extend(node.tasks)
            if node.due < end:
                walk(node.right)

        walk(self.root)
        return out

    def earliest(self):
        node = self.root
        if node is None:
            return None
        while node.left:
            node = node.left
        return node.due
---explain
`add` follows one path: O(h). `between` skips every subtree that lies wholly outside the range, so it costs O(h + k) for k matching dates, instead of O(n) to scan everything. With shuffled dates the height stays around 2 log₂ n; dates inserted in order would make the tree a chain, which is why production code uses a balanced tree or a B-tree.
---mistake
sorted\(|\.sort\(
The tree already keeps dates in order: an in-order walk restricted to the range returns them sorted without sorting.
:::

:::reading
- [Binary search trees](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-6-binary-trees-part-1/) and [balanced trees (AVL)](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-7-binary-trees-part-2-avl/) in MIT 6.006, lectures 6 and 7.
- [bisect](https://docs.python.org/3/library/bisect.html): binary search on a sorted list, the usual way to keep sorted data in Python.
- [B-tree indexes](https://www.postgresql.org/docs/current/btree.html) in the PostgreSQL documentation.
- [SQLite's file format](https://www.sqlite.org/fileformat2.html#b_tree_pages): how a real database lays B-tree pages out on disk.
:::
