---
id: ds-graphs
title: Graphs
summary: Vertices and edges, directed and undirected, weighted; adjacency lists vs adjacency matrices; breadth-first search and fewest hops; depth-first search with an explicit stack; connected components; cycles in directed graphs with three colours; and topological order for dependencies (Kahn's algorithm).
minutes: 50
---
> [!project] Taskboard, step 8: task dependencies
> "Deploy" can't start until "Write the API" and "Set up CI" are done. Tasks that block other tasks form a **graph**. This step builds `Dependencies`: what can start right now, a valid order to do everything in, and refusing a new dependency that would create a loop where tasks wait on each other forever.

## Vertices and edges

A **graph** is a set of **vertices** (also called nodes) and **edges** connecting pairs of them. Trees were a special case: connected, no cycles, one root. General graphs can have cycles, several separate pieces, and no root.

- In an **undirected** graph an edge goes both ways: "Ana works with Ben" means Ben works with Ana.
- In a **directed** graph each edge has a direction: "TB-1 blocks TB-2" is not "TB-2 blocks TB-1". A directed edge u → v is often called an **arc**.
- In a **weighted** graph each edge carries a number: a distance, a cost, a latency.

Graphs model networks of every kind: road maps, the web's links, social networks, package dependencies, network routers, the services in a microservice system, and task dependencies.

Two words you'll need: v's **neighbours** are the vertices it has edges to; its **degree** is how many. We write V for the number of vertices and E for the number of edges.

## Storing a graph

**Adjacency list**: for each vertex, the list (or set) of its neighbours. In Python, a dict of lists. Space O(V + E), and walking v's neighbours costs O(degree of v).

**Adjacency matrix**: a V × V grid where `m[u][v]` is 1 (or the weight) if there's an edge u → v. Checking one edge is O(1), but it takes O(V²) space and listing v's neighbours costs O(V) even if v has two of them.

```python run
from collections import defaultdict

edges = [("ana", "ben"), ("ben", "chen"), ("ana", "dee"), ("eve", "fay")]
graph = defaultdict(list)
for u, v in edges:              # undirected: add both directions
    graph[u].append(v)
    graph[v].append(u)
for person in sorted(graph):
    print(person, "->", graph[person])
```

Real graphs are usually **sparse**: each vertex has a few neighbours out of millions of vertices. Adjacency lists are the default; matrices suit small or dense graphs.

## Breadth-first search

**Breadth-first search** (BFS) explores outward from a start vertex in rings: first everything one edge away, then everything two edges away, and so on. Like the tree's level order it uses a **queue**, plus a **visited** set, because unlike a tree a graph can lead you back to a vertex you've already seen.

```python run
from collections import deque

graph = {"ana": ["ben", "dee"], "ben": ["ana", "chen"], "chen": ["ben", "gus"],
         "dee": ["ana", "gus"], "gus": ["chen", "dee"], "eve": []}

def hops_from(graph, start):
    dist = {start: 0}               # doubles as the visited set
    q = deque([start])
    while q:
        u = q.popleft()
        for v in graph[u]:
            if v not in dist:       # mark when you ENQUEUE, not when you dequeue
                dist[v] = dist[u] + 1
                q.append(v)
    return dist

print(hops_from(graph, "ana"))      # eve is unreachable, so she's missing
```

Because BFS reaches vertices in order of distance, the first time it reaches a vertex is by a path with the **fewest edges**. That's the shortest path in an unweighted graph. Each vertex is queued once and each edge examined once (twice if undirected): **O(V + E)**.

> [!mistake] Marking visited too late
> If you only mark a vertex visited when you **dequeue** it, it can be enqueued many times by different neighbours before that happens. The answers stay right but the queue can grow far beyond V. If you never mark it at all, a cycle makes BFS run forever. Mark a vertex the moment you enqueue it.

## Depth-first search

**Depth-first search** (DFS) goes as deep as it can along one path before backing up, like the tree traversals. Recursive DFS is short, but deep graphs hit Python's recursion limit, so here's the version with your own stack:

```python run
graph = {"ana": ["ben", "dee"], "ben": ["ana", "chen"], "chen": ["ben", "gus"],
         "dee": ["ana", "gus"], "gus": ["chen", "dee"], "eve": []}

def reachable(graph, start):
    seen = {start}
    stack = [start]
    while stack:
        u = stack.pop()
        for v in graph[u]:
            if v not in seen:
                seen.add(v)
                stack.append(v)
    return seen

print(sorted(reachable(graph, "ana")))
print(sorted(reachable(graph, "eve")))
```

It's BFS with a stack instead of a queue. It finds the same set of reachable vertices, in a different order, in O(V + E). It doesn't find shortest paths, but its "go deep, then back up" order is what cycle detection and topological sort need.

## Connected components

An undirected graph may fall into separate pieces, its **connected components**: within one, every vertex can reach every other; between them, nothing. To count them, loop over all vertices and start a search from each one not yet seen. Each search marks one whole component.

```python run
graph = {"ana": ["ben"], "ben": ["ana"], "chen": [], "dee": ["eve"], "eve": ["dee"]}

def components(graph):
    seen, count = set(), 0
    for start in graph:
        if start in seen:
            continue
        count += 1
        stack = [start]
        seen.add(start)
        while stack:
            for v in graph[stack.pop()]:
                if v not in seen:
                    seen.add(v)
                    stack.append(v)
    return count

print(components(graph))    # {ana, ben}, {chen}, {dee, eve}
```

The union-find lesson answers the same question in another way, one that copes with edges arriving over time.

## Cycles in a directed graph

In a dependency graph, a **cycle** (TB-1 waits on TB-2, which waits on TB-1) means none of those tasks can ever start. In an undirected graph, meeting any visited vertex again (other than the one you came from) means a cycle. In a directed graph that's not enough: in a diamond A → B → D, A → C → D, you reach D twice but there's no cycle.

The fix is **three colours**. A vertex is *white* (not visited), *grey* (on the current path: you're still exploring its descendants) or *black* (finished). During DFS, an edge to a **grey** vertex goes back to an ancestor on the current path: that's a cycle. An edge to a black vertex just reaches something already finished.

## Topological order

A **topological order** of a directed graph lists every vertex so that every edge points forward: each task comes after everything it depends on. It exists exactly when the graph has **no cycle** (a directed acyclic graph, or **DAG**). Build systems, package managers, spreadsheet recalculation, database migrations and CI pipelines (`needs:` in GitHub Actions) all compute one.

**Kahn's algorithm** works from the vertices with nothing pointing into them:

1. Count each vertex's **in-degree** (edges coming into it).
2. Put every vertex with in-degree 0 (nothing it's waiting for) in a queue.
3. Take one out and add it to the order. "Remove" its outgoing edges by decrementing each neighbour's in-degree; any neighbour that drops to 0 joins the queue.
4. If the order ends up shorter than V, the leftover vertices are all waiting on a cycle.

```python run
from collections import deque

blocks = {"api": ["deploy"], "ci": ["deploy"], "schema": ["api"], "deploy": []}

def topo(graph):
    indeg = {v: 0 for v in graph}
    for u in graph:
        for v in graph[u]:
            indeg[v] += 1
    ready = deque(v for v in graph if indeg[v] == 0)
    order = []
    while ready:
        u = ready.popleft()
        order.append(u)
        for v in graph[u]:
            indeg[v] -= 1
            if indeg[v] == 0:
                ready.append(v)
    return order if len(order) == len(graph) else None   # None: there's a cycle

print(topo(blocks))
print(topo({"a": ["b"], "b": ["a"]}))
```

O(V + E). There are often many valid orders; using a heap instead of a queue for `ready` picks the smallest ready vertex each time, which makes the order deterministic.

> [!whynot] Why not just sort tasks by how many dependencies they have?
> Counts don't capture *which* tasks must come first. A task with one dependency might depend on a task with five. Only following the edges (Kahn's algorithm or DFS finishing order) guarantees every task comes after everything it waits on, and only that detects cycles.

> [!deep] DFS finishing order is a topological order too
> Run DFS over the whole graph and record each vertex when it turns **black**, that is, when all its descendants are finished. Every vertex finishes after everything reachable from it, so the finishing order **reversed** puts every vertex before its descendants: a topological order. Kahn's algorithm is easier to make iterative and tells you which vertices are stuck; the DFS version falls out of the cycle check for free. `make`, Bazel and `pip`'s resolver all do a variant of one or the other. Python ships one in the standard library, `graphlib.TopologicalSorter`, which even hands out batches of tasks that can run in parallel.

:::quiz
q: A social graph has 10 million people with about 200 friends each. Which representation fits?
+ an adjacency list
- an adjacency matrix
- either: they use the same memory
- a single sorted list of edges with no index
why: A matrix needs 10¹⁴ cells; a list needs about 2 × 10⁹ entries.
:::

:::quiz
q: Why does BFS find the path with the fewest edges in an unweighted graph?
- it tries every possible path
+ it reaches vertices in order of their distance from the start, so the first visit is by a shortest path
- it always picks the neighbour with the fewest edges
- it uses a stack
why: Everything at distance d is dequeued before anything at distance d + 1.
:::

:::quiz
q: DFS on a directed graph meets an edge to a vertex that is already visited and finished (black). What does that mean?
- there is a cycle
+ nothing special: that vertex was fully explored from another path
- the graph is undirected
- the DFS has a bug
why: Only an edge to a grey vertex, one still on the current path, closes a cycle.
:::

:::quiz
q: Kahn's algorithm stops with 7 of 10 vertices in its order. What does that tell you?
- the graph has 3 components
+ the remaining 3 vertices are on or behind a cycle, so no topological order exists
- the order is still valid for all 10
- 3 vertices had no edges
why: Vertices on a cycle never reach in-degree 0.
:::

:::exercise
id: ds-graph-build
level: 1
title: Who works with whom
mode: python
---
Write `adjacency(people, pairs)` that builds an undirected graph. `people` is a list of names (some may have no pairs) and `pairs` is a list of `(a, b)` tuples meaning a and b work together. Return a dict mapping **every** person to the **sorted list** of the people they work with, without duplicates.
---starter
def adjacency(people, pairs):
    pass
---test
adjacency(["ana", "ben", "chen"], [("ana", "ben"), ("chen", "ana")])
---test
adjacency(["ana", "ben", "eve"], [("ana", "ben"), ("ben", "ana")])
---test
adjacency([], [])
---hint
Start with `{p: set() for p in people}`. Add each pair in both directions.
---hint
Convert each set to a sorted list at the end.
---solution
def adjacency(people, pairs):
    graph = {p: set() for p in people}
    for a, b in pairs:
        graph[a].add(b)
        graph[b].add(a)
    return {p: sorted(n) for p, n in graph.items()}
---explain
O(V + E) to build, plus sorting each neighbour list. Using sets while building drops the repeated `("ben", "ana")` pair; seeding every person first keeps people with no pairs (like `eve`) in the graph.
:::

:::exercise
id: ds-graph-hops
level: 2
title: Fewest introductions
mode: python
limit: 2
---
Members can only message people they share a board with. Given an undirected graph as a dict of neighbour lists, write `hops(graph, a, b)` that returns the fewest edges on a path from `a` to `b` (0 if they're the same person), or `-1` if `b` can't be reached.
---starter
def hops(graph, a, b):
    pass
---test
hops({"ana": ["ben"], "ben": ["ana", "chen"], "chen": ["ben"]}, "ana", "chen")
---test
hops({"ana": ["ben", "chen"], "ben": ["ana", "chen"], "chen": ["ana", "ben"]}, "ana", "chen")
---test
hops({"ana": [], "eve": []}, "ana", "eve")
---test
hops({"ana": []}, "ana", "ana")
---test
# efficiency: a ring of 200,000 members
n = 200_000
g = {i: [(i - 1) % n, (i + 1) % n] for i in range(n)}
hops(g, 0, n // 2)
---hint
Breadth-first search from `a` with a `collections.deque`, recording each vertex's distance when you first queue it.
---hint
Return as soon as you assign a distance to `b`. If the queue empties first, return -1.
---solution
from collections import deque


def hops(graph, a, b):
    if a == b:
        return 0
    dist = {a: 0}
    q = deque([a])
    while q:
        u = q.popleft()
        for v in graph[u]:
            if v not in dist:
                dist[v] = dist[u] + 1
                if v == b:
                    return dist[v]
                q.append(v)
    return -1
---explain
BFS reaches vertices in order of distance, so the first time it reaches `b` is along a shortest path. O(V + E) at worst, and it stops early once `b` is found.
---mistake
\bstack\b|\.pop\(\s*\)
A stack makes this depth-first search, which finds *a* path but not necessarily the shortest. Use a queue.
:::

:::exercise
id: ds-graph-groups
level: 2
title: Count the separate teams
mode: python
limit: 2
---
Write `teams(graph)` that returns how many connected components an undirected graph has. The graph is a dict of neighbour lists that includes every vertex as a key. It must work on 200,000 vertices, so don't use recursion.
---starter
def teams(graph):
    pass
---test
teams({"ana": ["ben"], "ben": ["ana"], "chen": [], "dee": ["eve"], "eve": ["dee"]})
---test
teams({})
---test
teams({1: [2], 2: [1, 3], 3: [2]})
---test
# efficiency: a chain of 200,000 (recursion would fail) plus 1,000 loners
g = {i: [] for i in range(201_000)}
for i in range(199_999):
    g[i].append(i + 1)
    g[i + 1].append(i)
teams(g)
---hint
Loop over every vertex. If it's not yet seen, that's a new team: count it and mark everything reachable from it.
---hint
Mark with an explicit stack (a list) and a `seen` set, adding to `seen` when you push.
---solution
def teams(graph):
    seen, count = set(), 0
    for start in graph:
        if start in seen:
            continue
        count += 1
        seen.add(start)
        stack = [start]
        while stack:
            for v in graph[stack.pop()]:
                if v not in seen:
                    seen.add(v)
                    stack.append(v)
    return count
---explain
Every vertex is pushed once and every edge examined twice: O(V + E). The outer loop only starts a search from unseen vertices, so the total work is still linear.
---mistake
def\s+(\w+)\([^)]*\):[\s\S]*\b\1\(
A recursive search a chain 200,000 long exceeds Python's recursion limit. Use your own stack.
:::

:::exercise
id: ds-graph-debug-cycle
level: 3
title: "Debug: a cycle that isn't there"
mode: python
debug: true
---
`has_cycle(graph)` checks a **directed** dependency graph (a dict from each task to the tasks it blocks) for a cycle. It reports a cycle on the diamond `api → deploy, ci → deploy, setup → api, setup → ci`, which has none. Fix it.
---starter
def has_cycle(graph):
    visited = set()

    def visit(u):
        if u in visited:
            return True
        visited.add(u)
        return any(visit(v) for v in graph[u])

    return any(visit(u) for u in graph if u not in visited)
---test
has_cycle({"setup": ["api", "ci"], "api": ["deploy"], "ci": ["deploy"], "deploy": []})
---test
has_cycle({"a": ["b"], "b": ["c"], "c": ["a"]})
---test
has_cycle({"a": ["a"]})
---test
has_cycle({"a": [], "b": []})
---hint
Reaching `deploy` a second time, through `ci`, isn't a cycle: `deploy` was already finished. A cycle is an edge back to a task that is still **on the current path**.
---hint
Use two sets (or three colours): `on_path` for grey tasks being explored, `done` for black ones. Add to `on_path` on entry; on exit move the task to `done`. An edge into `on_path` is a cycle; an edge into `done` can be skipped.
---solution
def has_cycle(graph):
    on_path, done = set(), set()

    def visit(u):
        if u in on_path:
            return True
        if u in done:
            return False
        on_path.add(u)
        if any(visit(v) for v in graph[u]):
            return True
        on_path.discard(u)
        done.add(u)
        return False

    return any(visit(u) for u in graph)
---explain
One visited set can't tell "on my current path" (a real cycle) from "finished earlier via another route" (a shared dependency). Grey and black make that distinction, and each vertex is still entered once: O(V + E).
:::

:::exercise
id: ds-graph-predict
level: 1
title: "Predict: BFS order"
mode: answer
placeholder: a list of letters
---
BFS starts at `A`, visits neighbours in the listed order, and marks a vertex when it's enqueued. In what order are the vertices **dequeued**?

```python
graph = {"A": ["B", "C"], "B": ["D"], "C": ["D", "E"], "D": ["F"], "E": [], "F": []}
```
---answer
['A', 'B', 'C', 'D', 'E', 'F']
---answer
A, B, C, D, E, F
---answer
A B C D E F
---answer
ABCDEF
---solution
A, B, C, D, E, F
---explain
Distance 0: A. Distance 1: B, C. From B, D is queued; from C, D is already marked so only E is queued: distance 2 is D, E. From D, F: distance 3.
:::

:::exercise
id: proj-ds-08-deps
level: 3
title: "Project 8: task dependencies"
mode: python
path: dsa/dependencies.py
file: dependencies.py
limit: 3
---
Write a class `Dependencies` for tasks identified by integers:

- `add_task(t)` registers a task (registering twice is harmless).
- `block(a, b)` records that task `a` must be done before task `b` (both are registered automatically). If that edge would create a cycle, **don't add it** and return `False`; otherwise add it and return `True`. Repeating an existing edge returns `True` and changes nothing.
- `ready(done)` takes a set of finished task ids and returns the sorted list of unfinished tasks whose blockers are all in `done`.
- `plan()` returns a full order to do every task in: a topological order that, whenever several tasks are ready, takes the **smallest id first** (use a heap).
---starter
import heapq


class Dependencies:
    def __init__(self):
        pass

    def add_task(self, t):
        pass

    def block(self, a, b):
        pass

    def ready(self, done):
        pass

    def plan(self):
        pass
---test
d = Dependencies()
d.block(1, 3); d.block(2, 3); d.block(3, 4)
[d.plan(), d.ready(set()), d.ready({1, 2})]
---test
d = Dependencies()
[d.block(1, 2), d.block(2, 3), d.block(3, 1), d.block(1, 2), d.plan()]
---test
d = Dependencies()
d.add_task(5); d.add_task(5); d.block(9, 1)
[d.plan(), d.ready({9}), d.block(1, 1)]
---test
# efficiency: 2,000 tasks in a long chain, then 100 shortcuts that would close a loop
d = Dependencies()
for i in range(1_999):
    d.block(i, i + 1)
refused = sum(1 for i in range(100) if not d.block(1_999 - i, i))
p = d.plan()
(refused, p[:3], p[-1], len(p))
---hint
Keep `self.after = {}` (task → set of tasks it blocks) and `self.before = {}` (task → set of its blockers).
---hint
`block(a, b)` creates a cycle exactly when `a` is reachable from `b` already (or `a == b`). Check that with a DFS from `b` using an explicit stack before adding the edge.
---hint
`plan`: Kahn's algorithm, with `heapq` instead of a queue for the ready tasks.
---solution
import heapq


class Dependencies:
    def __init__(self):
        self.after = {}
        self.before = {}

    def add_task(self, t):
        self.after.setdefault(t, set())
        self.before.setdefault(t, set())

    def _reaches(self, src, dst):
        seen, stack = {src}, [src]
        while stack:
            u = stack.pop()
            if u == dst:
                return True
            for v in self.after[u]:
                if v not in seen:
                    seen.add(v)
                    stack.append(v)
        return False

    def block(self, a, b):
        self.add_task(a)
        self.add_task(b)
        if b in self.after[a]:
            return True
        if self._reaches(b, a):
            return False
        self.after[a].add(b)
        self.before[b].add(a)
        return True

    def ready(self, done):
        return sorted(t for t in self.after if t not in done and self.before[t] <= done)

    def plan(self):
        indeg = {t: len(self.before[t]) for t in self.after}
        heap = [t for t, n in indeg.items() if n == 0]
        heapq.heapify(heap)
        order = []
        while heap:
            u = heapq.heappop(heap)
            order.append(u)
            for v in self.after[u]:
                indeg[v] -= 1
                if indeg[v] == 0:
                    heapq.heappush(heap, v)
        return order
---explain
Refusing edges that close a loop keeps the graph a DAG, so `plan` always orders every task. The reachability check is O(V + E) per new edge, fine for a board's few thousand tasks. `plan` is Kahn's algorithm with a heap: O((V + E) log V), and deterministic. `before[t] <= done` is a subset test on sets.
---mistake
\.pop\(\s*0\s*\)
`list.pop(0)` is O(n). Use `heapq` for the ready set (the smallest id first), or a `deque` where order doesn't matter.
:::

:::reading
- [graphlib.TopologicalSorter](https://docs.python.org/3/library/graphlib.html) in the Python standard library.
- [Breadth-first search](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-9-breadth-first-search/) and [depth-first search](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-10-depth-first-search/) in MIT 6.006, lectures 9 and 10.
- [Using needs to make jobs depend on each other](https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/using-jobs-in-a-workflow) in the GitHub Actions docs: a topological order you've already written.
:::
