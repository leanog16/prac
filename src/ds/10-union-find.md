---
id: ds-unionfind
title: Union-find
summary: Disjoint sets with union and find, the parent array, union by size and path compression, why the cost is effectively constant, counting groups as edges arrive, detecting a cycle in an undirected graph, and when to choose union-find over BFS.
minutes: 35
---
> [!project] Taskboard, step 10: merging workspaces
> When two companies' workspaces are merged, every board, member and integration on both sides becomes one workspace, and later merges chain: if A merged with B and B with C, then A and C are the same workspace. Answering "are these two in the same workspace?" by walking a graph each time is O(V + E). This step builds `Workspaces` on **union-find**, where both merging and asking cost almost nothing.

## Groups that only ever merge

Many problems are about **groups** that start separate and get joined: people who become connected, network nodes that get cabled together, duplicate customer records discovered to be the same person, pixels of the same colour forming regions. You need two operations:

- **union(a, b)**: merge the group containing a with the group containing b.
- **find(a)**: which group is a in? Two items are in the same group exactly when `find(a) == find(b)`.

The groups never overlap (every item is in exactly one), so they're called **disjoint sets**, and the structure is **union-find** or a **disjoint-set union** (DSU).

The graphs lesson could already answer "are a and b connected?" with BFS. But each question costs O(V + E), and if edges keep arriving, you'd search again after every one. Union-find answers each question, and absorbs each new edge, in nearly O(1).

## A forest of parent pointers

Each group is a tree, stored as a single **parent** array (or dict): `parent[x]` is x's parent, and a root is its own parent. The root is the group's **representative**: `find(x)` follows parents up to the root.

```
parent = {a: a, b: a, c: b, d: d, e: d}

   a        d          find(c): c → b → a        group {a, b, c}
   |        |          find(e): e → d            group {d, e}
   b        e
   |
   c
```

`union(a, b)` finds both roots and, if they differ, makes one root the parent of the other: the trees join in O(1) beyond the two finds.

```python run
parent = {x: x for x in "abcde"}

def find(x):
    while parent[x] != x:
        x = parent[x]
    return x

def union(a, b):
    ra, rb = find(a), find(b)
    if ra != rb:
        parent[rb] = ra

union("a", "b"); union("b", "c"); union("d", "e")
print(find("c") == find("a"), find("c") == find("e"))
union("c", "e")
print(find("e") == find("a"))
```

That works, but nothing stops the trees getting tall: unite items in an unlucky order and you build a chain, so `find` is O(n). Two small changes fix it.

## Union by size

When joining two trees, hang the **smaller** tree under the root of the **larger** one. An item's depth grows only when its tree is merged under a bigger one, which at least doubles the size of its group. A group can double at most log₂ n times, so no item is ever deeper than log₂ n: `find` becomes O(log n). (Union by **rank**, an upper bound on height, works the same way.)

## Path compression

During `find(x)`, once you know the root, point every node on the path **directly** at it. The next `find` on any of them is one step.

```
before find(d):   a ← b ← c ← d          after:   a ← b
                                                  a ← c
                                                  a ← d
```

An iterative version walks up twice: once to find the root, once to repoint.

```python run
class DSU:
    def __init__(self, items):
        self.parent = {x: x for x in items}
        self.size = {x: 1 for x in items}
        self.groups = len(self.parent)

    def find(self, x):
        root = x
        while self.parent[root] != root:
            root = self.parent[root]
        while self.parent[x] != root:            # path compression
            self.parent[x], x = root, self.parent[x]
        return root

    def union(self, a, b):
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return False                         # already together
        if self.size[ra] < self.size[rb]:        # union by size
            ra, rb = rb, ra
        self.parent[rb] = ra
        self.size[ra] += self.size[rb]
        self.groups -= 1
        return True

d = DSU(range(6))
for a, b in [(0, 1), (2, 3), (1, 3), (4, 5)]:
    d.union(a, b)
print(d.groups, d.find(3) == d.find(0), d.size[d.find(0)])
```

> [!mistake] Comparing parents instead of roots
> `parent[a] == parent[b]` is not "same group": two items can sit at different depths of the same tree. Always compare `find(a) == find(b)`. And in `union`, link the **roots**, not a and b themselves, or you'll detach a from the rest of its tree.

## Effectively constant

With both union by size and path compression, any sequence of m operations on n items costs O(m · α(n)), where α is the **inverse Ackermann function**. α grows so slowly that α(n) ≤ 4 for any n you could ever store (it reaches 5 somewhere past 2^65536). In practice: **amortized O(1) per operation**.

> [!deep] Where α(n) comes from
> Robert Tarjan proved the O(m α(n)) bound in 1975, and in 1989 Fredman and Saks proved no structure of this kind can do better, so it's optimal. The intuition: path compression flattens trees every time you look into them, and union by size keeps them shallow to begin with; together, after a few finds, almost every node points straight at its root. Each layer of the analysis groups nodes by how fast their rank grows, and those groups are defined by towers of exponents, which is where a function as fast as Ackermann's (and so an inverse as slow as α) comes in.

## Patterns

**Count groups as edges arrive.** Start with n groups; every successful union reduces the count by one. That answers "how many separate networks are there after each new cable?" with no re-searching.

**Cycle in an undirected graph.** Process the edges one by one. If an edge's two ends are **already** in the same group, adding it creates a cycle. This is exactly what Kruskal's minimum spanning tree algorithm (Algorithms track) uses to skip edges.

**Equivalences.** "a is a duplicate of b", "x and y are the same account": union them, then each group's root is a canonical id.

> [!whynot] Why not BFS or DFS?
> For one question on a fixed graph, BFS is fine and also gives you paths. Union-find wins when edges **arrive over time** and you ask many "same group?" questions in between, or when you only need connectivity, not paths. Its limitation: it can't **split** groups. Removing an edge (un-merging) isn't supported; if you need deletions, recompute or use a more advanced dynamic-connectivity structure.

:::quiz
q: In union-find, how do you check whether a and b are in the same group?
- `parent[a] == parent[b]`
+ `find(a) == find(b)`
- `size[a] == size[b]`
- check whether there's an edge between a and b
why: Two items are in one group exactly when they share a root.
:::

:::quiz
q: What does union by size do?
+ attaches the smaller tree's root under the larger tree's root
- keeps every group the same size
- sorts the items by size
- merges the two largest groups first
why: An item gets deeper only when its group at least doubles, so depth stays ≤ log₂ n.
:::

:::quiz
q: What does path compression change during `find(x)`?
- it deletes x from the structure
+ it points every node on x's path directly at the root
- it merges x's group with its parent's group
- it recomputes all group sizes
why: Later finds on those nodes take one step.
:::

:::quiz
q: You add the edges of an undirected graph to a union-find one by one. An edge's two ends already have the same root. What does that mean?
+ adding this edge closes a cycle
- the graph is disconnected
- the edge is a duplicate of an earlier one, and nothing else
- the union-find has a bug
why: They're already connected by another path, so this edge makes a loop.
:::

:::quiz
q: Which operation can't union-find support efficiently?
- merging two groups
- counting groups
- asking whether two items are connected
+ splitting a group back into two
why: Unions are permanent; the structure doesn't remember which edges caused them.
:::

:::exercise
id: ds-uf-class
level: 2
title: Build union-find
mode: python
limit: 2
---
Complete `DSU(n)` for items `0` to `n - 1` with **union by size** and **path compression**:

- `find(x)` returns x's root (iteratively: no recursion).
- `union(a, b)` merges their groups and returns `True`, or returns `False` if they were already together.
- `connected(a, b)` returns whether they're in one group.
- `group_size(x)` returns the size of x's group.
---starter
class DSU:
    def __init__(self, n):
        self.parent = list(range(n))
        self.size = [1] * n

    def find(self, x):
        pass

    def union(self, a, b):
        pass

    def connected(self, a, b):
        pass

    def group_size(self, x):
        pass
---test
d = DSU(5)
[d.union(0, 1), d.union(1, 2), d.union(0, 2), d.connected(0, 2), d.connected(0, 3), d.group_size(1)]
---test
d = DSU(3)
[d.connected(1, 1), d.group_size(2)]
---test
# efficiency: a 200,000-item chain of unions (unbalanced linking would be O(n) per find)
n = 200_000
d = DSU(n)
for i in range(1, n):
    d.union(i, i - 1)
(d.group_size(0), sum(d.connected(0, i) for i in range(0, n, 1000)))
---hint
`find`: first walk up to the root; then walk up again from `x`, setting each node's parent to the root.
---hint
`union`: find both roots. If equal, return `False`. Otherwise make the root with the larger size the parent, add the sizes, return `True`.
---solution
class DSU:
    def __init__(self, n):
        self.parent = list(range(n))
        self.size = [1] * n

    def find(self, x):
        root = x
        while self.parent[root] != root:
            root = self.parent[root]
        while self.parent[x] != root:
            self.parent[x], x = root, self.parent[x]
        return root

    def union(self, a, b):
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return False
        if self.size[ra] < self.size[rb]:
            ra, rb = rb, ra
        self.parent[rb] = ra
        self.size[ra] += self.size[rb]
        return True

    def connected(self, a, b):
        return self.find(a) == self.find(b)

    def group_size(self, x):
        return self.size[self.find(x)]
---explain
Union by size keeps trees at most log₂ n deep, and path compression flattens them as they're used; together each operation is amortized nearly O(1). Only a root's `size` entry is kept up to date, which is why `group_size` reads it through `find`.
---mistake
def\s+find\([^)]*\):(?:(?!\n\s*def\s)[\s\S])*self\.find\(
Recursive `find` can exceed Python's recursion limit before compression flattens a long chain. Walk up with a loop.
:::

:::exercise
id: ds-uf-networks
level: 2
title: Networks after each cable
mode: python
limit: 2
---
`n` servers start unconnected. Cables are added one at a time as pairs `(a, b)`. Write `groups_after(n, cables)` that returns a list with the number of separate networks **after each cable** is added.
---starter
def groups_after(n, cables):
    pass
---test
groups_after(5, [(0, 1), (1, 2), (0, 2), (3, 4)])
---test
groups_after(3, [])
---test
groups_after(2, [(0, 0), (1, 0)])
---test
# efficiency: 100,000 servers, 100,000 cables
n = 100_000
r = groups_after(n, [((i * 7919) % n, (i * 104_729 + 1) % n) for i in range(n)])
(r[0], r[-1], len(r))
---hint
Start a counter at `n`. A union-find `union` that actually merges two groups lowers it by one.
---hint
A cable inside one network (including `(0, 0)`) changes nothing; still record the count.
---solution
def groups_after(n, cables):
    parent = list(range(n))
    size = [1] * n

    def find(x):
        root = x
        while parent[root] != root:
            root = parent[root]
        while parent[x] != root:
            parent[x], x = root, parent[x]
        return root

    count, out = n, []
    for a, b in cables:
        ra, rb = find(a), find(b)
        if ra != rb:
            if size[ra] < size[rb]:
                ra, rb = rb, ra
            parent[rb] = ra
            size[ra] += size[rb]
            count -= 1
        out.append(count)
    return out
---explain
Each cable costs two nearly-O(1) finds, so the whole run is about O(n + m). Re-running BFS after every cable would be O(m × (n + m)).
---mistake
deque|popleft
Searching the graph again after each cable repeats all the work. Keep a union-find and adjust the count when a union merges.
:::

:::exercise
id: ds-uf-redundant
level: 3
title: The redundant cable
mode: python
---
A network of servers `0` to `n - 1` was meant to be a tree, but one extra cable created a loop. Given the cables in the order they were laid (`(a, b)` pairs), write `redundant(n, cables)` that returns the **first** cable whose two ends were already connected when it was laid, or `None` if no cable is redundant.
---starter
def redundant(n, cables):
    pass
---test
redundant(3, [(0, 1), (0, 2), (1, 2)])
---test
redundant(5, [(0, 1), (1, 2), (2, 3), (1, 3), (3, 4)])
---test
redundant(3, [(0, 1), (1, 2)])
---hint
Union each cable's ends. The first time `find(a) == find(b)` **before** the union, that cable is redundant.
---solution
def redundant(n, cables):
    parent = list(range(n))

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    for a, b in cables:
        ra, rb = find(a), find(b)
        if ra == rb:
            return (a, b)
        parent[rb] = ra
    return None
---explain
Two ends that already share a root are joined by another path, so this cable closes a loop. This `find` uses **path halving** (point each node at its grandparent while walking), a one-pass variant of path compression with the same guarantees.
:::

:::exercise
id: ds-uf-debug-union
level: 2
title: "Debug: merges that come undone"
mode: python
debug: true
---
After `union(0, 1)` and `union(2, 1)`, items 0 and 2 should be together, but `connected(0, 2)` says no. Fix `union`.
---starter
class DSU:
    def __init__(self, n):
        self.parent = list(range(n))

    def find(self, x):
        while self.parent[x] != x:
            x = self.parent[x]
        return x

    def union(self, a, b):
        self.parent[b] = a

    def connected(self, a, b):
        return self.find(a) == self.find(b)
---test
d = DSU(3)
d.union(0, 1); d.union(2, 1)
[d.connected(0, 2), d.connected(0, 1), d.connected(1, 2)]
---test
d = DSU(4)
d.union(0, 1); d.union(2, 3); d.union(1, 3)
[d.connected(0, 2), d.connected(0, 3)]
---test
d = DSU(2)
d.connected(0, 1)
---hint
`union(2, 1)` sets `parent[1] = 2`. What was 1 attached to before, and what happened to that link?
---solution
class DSU:
    def __init__(self, n):
        self.parent = list(range(n))

    def find(self, x):
        while self.parent[x] != x:
            x = self.parent[x]
        return x

    def union(self, a, b):
        ra, rb = self.find(a), self.find(b)
        if ra != rb:
            self.parent[rb] = ra

    def connected(self, a, b):
        return self.find(a) == self.find(b)
---explain
Linking `b` itself overwrites its parent pointer and detaches it from the rest of its group. Link the two **roots**: every member of both trees stays attached. (Union by size and path compression would make it faster; this fix is about correctness.)
:::

:::exercise
id: ds-uf-predict
level: 1
title: "Predict: how many groups?"
mode: answer
placeholder: a number
---
Items `0` to `7` start in their own groups. After `union(0, 1)`, `union(2, 3)`, `union(1, 3)`, `union(4, 5)`, `union(0, 2)` and `union(6, 6)`, how many groups are there?
---answer
4
---answer
four
---solution
4
---explain
{0, 1, 2, 3}, {4, 5}, {6}, {7}. `union(0, 2)` joins two items already together, and `union(6, 6)` joins 6 with itself, so neither changes anything.
:::

:::exercise
id: proj-ds-10-workspaces
level: 3
title: "Project 10: merging workspaces"
mode: python
path: dsa/workspaces.py
file: workspaces.py
limit: 3
---
Workspaces have string ids. Write a class `Workspaces`:

- `add(ws)` registers a workspace (registering twice is harmless).
- `merge(a, b)` merges the two workspaces' groups (registering unknown ids automatically). The merged group's **canonical id** is the canonical id of whichever group was **larger** before the merge; on a tie, `a`'s group's. Return the canonical id of the merged group.
- `canonical(ws)` returns the canonical id of `ws`'s group (a registered workspace that was never merged is its own canonical id).
- `members(ws)` returns the sorted list of every workspace in `ws`'s group.
- `count()` returns the number of separate groups.

Use union-find with union by size and path compression, and make the larger group's root the parent so the root **is** the canonical id.
---starter
class Workspaces:
    def __init__(self):
        pass

    def add(self, ws):
        pass

    def merge(self, a, b):
        pass

    def canonical(self, ws):
        pass

    def members(self, ws):
        pass

    def count(self):
        pass
---test
w = Workspaces()
for x in ["acme", "beta", "corp"]:
    w.add(x)
first = w.merge("beta", "acme")
second = w.merge("corp", "acme")
[first, second, w.canonical("corp"), w.members("acme"), w.count()]
---test
w = Workspaces()
w.merge("x", "y"); w.merge("z", "y")
[w.canonical("z"), w.merge("x", "z"), w.count()]
---test
w = Workspaces()
w.add("solo"); w.add("solo")
[w.canonical("solo"), w.members("solo"), w.count()]
---test
# efficiency: 50,000 workspaces merged in a long chain, then 50,000 queries
w = Workspaces()
for i in range(1, 50_000):
    w.merge(f"w{i}", f"w{i - 1}")
(w.count(), w.canonical("w0"), len({w.canonical(f"w{i}") for i in range(50_000)}))
---hint
Keep `self.parent`, `self.size` and `self.groups` (a count). `add` sets `parent[ws] = ws`, `size[ws] = 1` and increments the count, but only for a new id.
---hint
`members` can afford to scan: collect every registered id whose `find` equals this one's root, then sort.
---solution
class Workspaces:
    def __init__(self):
        self.parent = {}
        self.size = {}
        self.groups = 0

    def add(self, ws):
        if ws not in self.parent:
            self.parent[ws] = ws
            self.size[ws] = 1
            self.groups += 1

    def _find(self, x):
        root = x
        while self.parent[root] != root:
            root = self.parent[root]
        while self.parent[x] != root:
            self.parent[x], x = root, self.parent[x]
        return root

    def merge(self, a, b):
        self.add(a)
        self.add(b)
        ra, rb = self._find(a), self._find(b)
        if ra == rb:
            return ra
        if self.size[ra] < self.size[rb]:
            ra, rb = rb, ra
        self.parent[rb] = ra
        self.size[ra] += self.size[rb]
        self.groups -= 1
        return ra

    def canonical(self, ws):
        return self._find(ws)

    def members(self, ws):
        root = self._find(ws)
        return sorted(x for x in self.parent if self._find(x) == root)

    def count(self):
        return self.groups
---explain
`merge` and `canonical` are amortized nearly O(1). Making the larger group's root the parent is both the efficiency rule (union by size) and the business rule (the bigger workspace's id survives), so the two agree. `members` is O(n), fine for an admin page; if it were hot, you'd also keep a member list per root and concatenate lists on merge.
---mistake
def\s+_?find\([^)]*\):(?:(?!\n\s*def\s)[\s\S])*self\._?find\(
A recursive find on a 50,000-long chain exceeds Python's recursion limit. Use a loop.
:::

:::reading
- [Disjoint-set data structure](https://en.wikipedia.org/wiki/Disjoint-set_data_structure) on Wikipedia, with the history of the α(n) bound.
- [Union-find](https://algs4.cs.princeton.edu/15uf/) in *Algorithms* (Sedgewick and Wayne), section 1.5, which builds it up from the naive version step by step.
- [Kruskal's algorithm](https://algs4.cs.princeton.edu/43mst/), where union-find decides which edges to keep.
:::
