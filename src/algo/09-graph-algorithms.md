---
id: algo-graphs
title: Graph algorithms
summary: Shortest paths when edges have weights (Dijkstra's algorithm with a heap, and why negative weights break it), rebuilding the path from parent pointers, grids as graphs, shortest and longest paths in a DAG and the critical path of a project, and minimum spanning trees with Kruskal's algorithm and union-find.
minutes: 55
requires: ds-graphs, ds-heaps, ds-unionfind, algo-greedy, algo-dp
---
> [!project] Taskboard, step 9: the critical path
> A project plan is a set of tasks with durations and dependencies. "When can we ship?" is the length of the **longest** chain of dependent tasks, the **critical path**: any delay on it delays the ship date, and any task off it has slack. This step computes it with a topological order and DP, the same machinery as shortest paths in a DAG.

## Weighted shortest paths

The graphs lesson used BFS for the fewest **edges** between two vertices. When edges have **weights** (latencies between services, travel times, costs) the path with fewest edges isn't necessarily the cheapest: three fast hops can beat one slow one.

```
          api ──5── db
         /  \         \
       2/    \9        \1
       /      \         \
   gateway    search ──1── cache
```

Here gateway → api → db → cache costs 2 + 5 + 1 = 8, and gateway → api → search → cache costs 2 + 9 + 1 = 12.

## Dijkstra's algorithm

**Dijkstra's algorithm** finds the cheapest path from a source to every vertex, provided **no edge weight is negative**. It's BFS with a priority queue instead of a plain queue:

1. Put `(0, source)` in a min-heap. `dist[source] = 0`.
2. Pop the vertex u with the smallest tentative distance. If it's already **finalized**, skip it (a stale entry). Otherwise finalize it: its distance is now certain.
3. For each edge u → v with weight w, if `dist[u] + w` beats v's best known distance, record it and push `(new distance, v)`.
4. Repeat until the heap is empty.

```python run
import heapq

graph = {
    "gateway": [("api", 2)],
    "api": [("db", 5), ("search", 9)],
    "db": [("cache", 1)],
    "search": [("cache", 1)],
    "cache": [],
}

def dijkstra(graph, source):
    dist = {source: 0}
    done = set()
    heap = [(0, source)]
    while heap:
        d, u = heapq.heappop(heap)
        if u in done:
            continue                         # a stale, longer entry for u
        done.add(u)
        for v, w in graph[u]:
            nd = d + w
            if nd < dist.get(v, float("inf")):
                dist[v] = nd
                heapq.heappush(heap, (nd, v))
    return dist

print(dijkstra(graph, "gateway"))
```

Why is it safe to finalize the vertex with the smallest tentative distance? Any other route to it would have to leave the finalized region through some vertex whose distance is already at least as large, and with no negative edges, the rest of that route can only add more. So nothing can ever undercut it. That's a **greedy** choice with an exchange-style argument, which is why Dijkstra sits right after the greedy lesson.

Each edge can push one heap entry, so the cost is **O((V + E) log V)**. The `done` check plus pushing duplicates is the same lazy deletion as the heaps lesson, since `heapq` can't lower a key in place.

> [!mistake] Finalizing a vertex when you push it
> BFS marks vertices when they're queued, because the first time BFS reaches a vertex is by a shortest path. Dijkstra **can't** do that: the first route to reach a vertex may be expensive, and a cheaper one can turn up later through other vertices. Only finalize a vertex when it's **popped** with the smallest distance.

## Negative weights

If a weight can be negative (a refund, a credit, a time-zone shift) Dijkstra's argument fails: a route through a later vertex might **lower** a finalized distance. **Bellman-Ford** handles negative weights by relaxing every edge V − 1 times, in O(V × E), and can detect a **negative cycle** (a loop with negative total, which makes "cheapest path" meaningless: go round it forever). In practice negative weights are rare; when they appear, check whether they can be shifted away.

## Rebuilding the path

Distances aren't routes. Record, for each vertex, the **parent** it was reached from when its distance improved. Then walk the parents back from the target and reverse:

```python
parent[v] = u                      # inside the relaxation, next to dist[v] = nd

path, v = [], target
while v is not None:
    path.append(v)
    v = parent.get(v)
path.reverse()
```

BFS, Dijkstra and the DAG methods below all reconstruct paths the same way.

## Grids are graphs

A map of an office, a game board or a warehouse floor is a graph: each open cell is a vertex, with edges to its 4 (or 8) neighbours. BFS on a grid gives the fewest steps; if cells have different costs to enter, use Dijkstra.

```python run
from collections import deque

def steps(grid, start, goal):
    rows, cols = len(grid), len(grid[0])
    dist = {start: 0}
    q = deque([start])
    while q:
        r, c = q.popleft()
        if (r, c) == goal:
            return dist[(r, c)]
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] != "#" and (nr, nc) not in dist:
                dist[(nr, nc)] = dist[(r, c)] + 1
                q.append((nr, nc))
    return -1

office = ["....#...",
          ".##.#.#.",
          "....#.#.",
          ".##...#."]
print(steps(office, (0, 0), (0, 7)))
```

## Paths in a DAG: shortest, longest, critical

In a **directed acyclic graph** you can do better than Dijkstra, and you can even find **longest** paths (which is hopelessly hard in general graphs). Process vertices in **topological order**: by the time you reach a vertex, every edge into it has already been considered, so its best value is final. That's DP over the topological order, O(V + E), and negative weights are fine.

For a project plan, each task's **earliest finish** is its duration plus the latest earliest-finish among the tasks it depends on. The largest earliest-finish is the ship date, and following, from the last task back, whichever dependency set its start time gives the **critical path**.

```python run
from graphlib import TopologicalSorter

duration = {"spec": 2, "api": 5, "ui": 4, "tests": 3, "ship": 1}
needs = {"spec": [], "api": ["spec"], "ui": ["spec"], "tests": ["api", "ui"], "ship": ["tests"]}

finish = {}
for t in TopologicalSorter(needs).static_order():     # dependencies come first
    start = max((finish[d] for d in needs[t]), default=0)
    finish[t] = start + duration[t]
print(finish)
print("ship date:", max(finish.values()))
```

`ui` finishes at 6 but `tests` can't start until `api` finishes at 7: `ui` has one hour of **slack**, while spec → api → tests → ship is critical.

## Minimum spanning trees

You need to connect every office with network cabling, and each possible cable has a cost. Which cables connect everything for the least total cost? That's a **minimum spanning tree** (MST): a set of V − 1 edges that connects all vertices with no cycles and minimum total weight.

**Kruskal's algorithm** is greedy: sort all edges by weight; take each edge unless it would close a cycle. "Would it close a cycle?" is exactly the question union-find answers: are its ends already connected?

```python run
def kruskal(n, edges):
    parent = list(range(n))
    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x
    total, used = 0, []
    for w, a, b in sorted(edges):
        ra, rb = find(a), find(b)
        if ra != rb:                    # different components: no cycle
            parent[rb] = ra
            total += w
            used.append((a, b, w))
    return total, used

edges = [(4, 0, 1), (8, 0, 2), (2, 1, 2), (6, 1, 3), (3, 2, 3), (9, 3, 4), (5, 2, 4)]
print(kruskal(5, edges))
```

O(E log E) for the sort, then nearly O(1) per edge. **Prim's algorithm** grows one tree from a start vertex instead, always adding the cheapest edge leaving it, using a heap, like Dijkstra. Both are correct by an exchange argument: the cheapest edge crossing any split of the vertices into two groups belongs to some MST.

> [!whynot] Why not run Dijkstra from one office and use its shortest-path tree?
> A shortest-path tree minimizes each office's distance **from the source**, not the **total cable**. With a hub connected to two offices by cables of cost 3, and the two offices connected to each other by a cable of cost 1, the shortest-path tree from the hub uses both 3s (total 6), while the MST uses one 3 and the 1 (total 4). Different objective, different algorithm. Use shortest paths for routing and latency; use an MST for the cheapest way to connect everything.

> [!deep] A*: Dijkstra with a sense of direction
> Dijkstra explores outward in every direction equally. **A\*** adds a **heuristic** h(v): an estimate of the remaining distance from v to the goal, such as the straight-line distance on a map. It pops the vertex with the smallest `dist[v] + h(v)`, so it explores towards the goal first. If h never **overestimates** the true remaining distance (it's **admissible**), A\* still finds the shortest path, often after exploring a tiny fraction of the graph. With h = 0, it's exactly Dijkstra. Route planners, game pathfinding and robot motion planning all use A\* or descendants of it; road-network routers add preprocessing such as contraction hierarchies to answer continent-scale queries in milliseconds.

:::quiz
q: Why can't Dijkstra's algorithm handle negative edge weights?
- the heap can't store negative numbers
+ a negative edge found later could lower the distance of a vertex that was already finalized
- negative weights make the graph undirected
- it can; it just runs slower
why: Finalizing the closest vertex relies on paths only getting longer as they extend.
:::

:::quiz
q: In Dijkstra's algorithm, when is a vertex's distance final?
- when it's first pushed onto the heap
+ when it's popped from the heap for the first time
- when all its neighbours are pushed
- at the end of the algorithm only
why: The first pop has the smallest possible distance; later entries for it are stale.
:::

:::quiz
q: Why can you find a longest path efficiently in a DAG but not in a general graph?
+ in topological order, every edge into a vertex is processed before the vertex, so its best value is final; general graphs have cycles that break this
- DAGs have fewer edges
- longest paths are always shortest paths reversed
- you can't, in either
why: DP needs an order where dependencies come first; only acyclic graphs have one.
:::

:::quiz
q: Kruskal's algorithm skips an edge when:
- its weight is larger than the previous edge's
+ its two ends are already connected by edges taken so far
- it touches a vertex with degree 2
- it was already in the shortest-path tree
why: Taking it would close a cycle; union-find checks this in nearly O(1).
:::

:::exercise
id: algo-g-latency
level: 3
title: The lowest-latency route
mode: python
limit: 2
---
`links` is a list of directed `(a, b, ms)` links between services. Write `latency(links, src, dst)` that returns the smallest total milliseconds from `src` to `dst`, or `-1` if `dst` can't be reached. Latencies are non-negative. Use Dijkstra with `heapq`.
---starter
import heapq


def latency(links, src, dst):
    pass
---test
latency([("gateway", "api", 2), ("api", "db", 5), ("api", "search", 9), ("db", "cache", 1), ("search", "cache", 1)], "gateway", "cache")
---test
latency([("a", "b", 1)], "b", "a")
---test
latency([], "x", "x")
---test
latency([("a", "b", 10), ("a", "c", 1), ("c", "b", 1)], "a", "b")
---test
# efficiency: 10,000 services, 50,000 links
links = [(i, (i * 7 + 1) % 10_000, (i * 13) % 50 + 1) for i in range(10_000)] + [((i * 31) % 10_000, (i * 17 + 3) % 10_000, (i * 3) % 40 + 1) for i in range(40_000)]
latency(links, 0, 9_999)
---hint
Build an adjacency dict from `links`. Then the lesson's Dijkstra loop: pop, skip if done, relax neighbours.
---hint
You can return as soon as `dst` is **popped**: its distance is final then.
---solution
import heapq


def latency(links, src, dst):
    graph = {}
    for a, b, ms in links:
        graph.setdefault(a, []).append((b, ms))
    dist = {src: 0}
    done = set()
    heap = [(0, src)]
    while heap:
        d, u = heapq.heappop(heap)
        if u in done:
            continue
        if u == dst:
            return d
        done.add(u)
        for v, w in graph.get(u, []):
            nd = d + w
            if nd < dist.get(v, float("inf")):
                dist[v] = nd
                heapq.heappush(heap, (nd, v))
    return -1
---explain
O((V + E) log V). Returning when `dst` is popped (not when it's first reached) is the key point: the last test reaches `b` first at cost 10 via the direct link, but the route via `c` costs 2 and is found later.
---mistake
deque|popleft
A plain queue (BFS) finds the fewest links, not the lowest total latency. Use a heap ordered by distance.
:::

:::exercise
id: algo-g-route
level: 3
title: Show me the route
mode: python
---
Extend shortest paths to return the route itself. Write `route(graph, src, dst)` where `graph` is a dict from each vertex to a list of `(neighbour, weight)` pairs (every vertex is a key). Return `(cost, path)` with `path` the list of vertices from `src` to `dst`, or `None` if unreachable. When two routes tie, keep the one found **first** (only replace a parent on a strictly better distance).
---starter
import heapq


def route(graph, src, dst):
    pass
---test
g = {"gateway": [("api", 2)], "api": [("db", 5), ("search", 9)], "db": [("cache", 1)], "search": [("cache", 1)], "cache": []}
route(g, "gateway", "cache")
---test
route({"a": [], "b": []}, "a", "b")
---test
route({"a": []}, "a", "a")
---test
route({"a": [("b", 1), ("c", 1)], "b": [("d", 1)], "c": [("d", 1)], "d": []}, "a", "d")
---hint
Keep `parent = {src: None}`. Whenever `dist[v]` improves, set `parent[v] = u`.
---hint
After the search, walk `parent` back from `dst` and reverse the list.
---solution
import heapq


def route(graph, src, dst):
    dist, parent = {src: 0}, {src: None}
    done = set()
    heap = [(0, src)]
    while heap:
        d, u = heapq.heappop(heap)
        if u in done:
            continue
        done.add(u)
        if u == dst:
            break
        for v, w in graph[u]:
            nd = d + w
            if nd < dist.get(v, float("inf")):
                dist[v] = nd
                parent[v] = u
                heapq.heappush(heap, (nd, v))
    if dst not in done:
        return None
    path, v = [], dst
    while v is not None:
        path.append(v)
        v = parent[v]
    return dist[dst], path[::-1]
---explain
Parent pointers record the last improving edge into each vertex; following them back from `dst` traces the cheapest route in reverse. Using `<` keeps the first of equally cheap routes: in the last test, `d` is reached via `b` first and the equal route via `c` doesn't replace it.
:::

:::exercise
id: algo-g-grid
level: 2
title: Fewest steps across the office
mode: python
limit: 2
---
Write `steps(grid, start, goal)`: `grid` is a list of strings (`.` open, `#` wall), `start` and `goal` are `(row, col)` tuples on open cells. Moving up, down, left or right, return the fewest steps from start to goal, or `-1` if it's walled off.
---starter
from collections import deque


def steps(grid, start, goal):
    pass
---test
steps(["....#...", ".##.#.#.", "....#.#.", ".##...#."], (0, 0), (0, 7))
---test
steps(["..", ".."], (0, 0), (0, 0))
---test
steps([".#.", "###", "..."], (0, 0), (2, 2))
---test
# efficiency: a 300 x 300 open floor with a long wall
g = ["." * 300 for _ in range(300)]
g[150] = "#" * 299 + "."
steps(g, (0, 0), (299, 0))
---hint
BFS from `start` with a `deque`, storing each cell's distance in a dict when it's first queued.
---hint
For each neighbour `(r + dr, c + dc)`, check it's inside the grid, not `#`, and not seen.
---solution
from collections import deque


def steps(grid, start, goal):
    rows, cols = len(grid), len(grid[0])
    dist = {start: 0}
    q = deque([start])
    while q:
        r, c = q.popleft()
        if (r, c) == goal:
            return dist[(r, c)]
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] != "#" and (nr, nc) not in dist:
                dist[(nr, nc)] = dist[(r, c)] + 1
                q.append((nr, nc))
    return -1
---explain
Every cell is a vertex with up to four edges, all of weight 1, so BFS gives the fewest steps in O(rows × cols). The last test forces the route around the end of the wall: 299 steps across, 299 down, 299 back.
:::

:::exercise
id: algo-g-cabling
level: 3
title: The cheapest cabling
mode: python
limit: 2
---
Offices are numbered `0` to `n - 1`. `cables` lists possible cables as `(cost, a, b)`. Write `cheapest_network(n, cables)` that returns the minimum total cost to connect every office (directly or indirectly), or `-1` if they can't all be connected. Use Kruskal's algorithm with union-find.
---starter
def cheapest_network(n, cables):
    pass
---test
cheapest_network(5, [(4, 0, 1), (8, 0, 2), (2, 1, 2), (6, 1, 3), (3, 2, 3), (9, 3, 4), (5, 2, 4)])
---test
cheapest_network(3, [(1, 0, 1)])
---test
cheapest_network(1, [])
---test
cheapest_network(3, [(3, 0, 1), (3, 0, 2), (1, 1, 2)])
---test
# efficiency: 10,000 offices, 60,000 possible cables
c = [((i * 7919) % 1000 + 1, i % 10_000, (i * 31 + 7) % 10_000) for i in range(50_000)] + [(5_000, i, i + 1) for i in range(9_999)]
cheapest_network(10_000, c)
---hint
Sort the cables. Use union-find; take a cable when its ends have different roots, adding its cost and counting edges.
---hint
All offices are connected exactly when you've taken `n - 1` cables.
---solution
def cheapest_network(n, cables):
    parent = list(range(n))

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    total, taken = 0, 0
    for cost, a, b in sorted(cables):
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra
            total += cost
            taken += 1
            if taken == n - 1:
                break
    return total if taken == n - 1 else -1
---explain
Sorting is O(E log E); each union-find step is nearly O(1). A spanning tree of n offices has exactly n − 1 cables, so stopping there is safe, and falling short means the offices can't all be connected. The fourth test is the hub example from the lesson: 3 + 1 = 4, not 3 + 3.
---mistake
heapq|dijkstra
Shortest paths from one office minimize distance from that office, not total cable. Sort the cables and take each one that joins two separate groups.
:::

:::exercise
id: algo-g-debug-final
level: 3
title: "Debug: the first route wins"
mode: python
debug: true
---
`cheapest(graph, src)` returns the cost from `src` to every reachable vertex. On some graphs it reports a cost that's too high. Fix it so it's correct for every graph with non-negative weights.
---starter
import heapq


def cheapest(graph, src):
    dist = {src: 0}
    heap = [(0, src)]
    while heap:
        d, u = heapq.heappop(heap)
        for v, w in graph[u]:
            if v not in dist:
                dist[v] = d + w
                heapq.heappush(heap, (d + w, v))
    return dist
---test
cheapest({"a": [("b", 10), ("c", 1)], "c": [("b", 1)], "b": []}, "a")
---test
cheapest({"a": [("b", 2)], "b": [("c", 2)], "c": []}, "a")
---test
cheapest({"x": []}, "x")
---hint
`if v not in dist` fixes `v`'s cost the first time it's **reached**. In the first test, `b` is reached at cost 10 before the route via `c` is explored.
---hint
Update `dist[v]` whenever a **cheaper** cost turns up, and skip heap entries that are worse than the best known cost when they're popped.
---solution
import heapq


def cheapest(graph, src):
    dist = {src: 0}
    heap = [(0, src)]
    while heap:
        d, u = heapq.heappop(heap)
        if d > dist[u]:
            continue
        for v, w in graph[u]:
            nd = d + w
            if nd < dist.get(v, float("inf")):
                dist[v] = nd
                heapq.heappush(heap, (nd, v))
    return dist
---explain
That's BFS's "mark on first sight" rule, which only works when every edge costs the same. With weights, a vertex's cost is final only when it's popped as the cheapest. `if d > dist[u]: continue` is another way to skip stale entries, without a separate `done` set.
:::

:::exercise
id: algo-g-predict
level: 1
title: "Predict: Dijkstra's answer"
mode: answer
placeholder: a number
---
Edges (directed): A→B 4, A→C 1, C→B 2, B→D 1, C→D 5. What is the cheapest cost from A to D?
---answer
4
---answer
four
---solution
4
---explain
A→C (1) → B (1 + 2 = 3) → D (3 + 1 = 4). The direct A→B is 4 and A→C→D is 6.
:::

:::exercise
id: proj-algo-09-critical
level: 4
title: "Project 9: the critical path"
mode: python
path: algo/critical_path.py
file: critical_path.py
limit: 3
---
Write `critical_path(durations, needs)`:

- `durations` maps each task id to its duration in days.
- `needs` maps each task id to the list of task ids that must **finish** before it can start (every task is a key in both dicts; the graph has no cycles).

Return `(ship_day, path)`: `ship_day` is the earliest day all tasks can be finished (starting at day 0, with unlimited people), and `path` is a critical path: a chain of tasks from one with no dependencies to one that finishes on `ship_day`, where each task starts exactly when the previous one finishes.

To make `path` unique: the last task is the one finishing on `ship_day` with the smallest id; going backwards, each task's predecessor is the dependency with the **latest** finish, smallest id on ties.
---starter
from graphlib import TopologicalSorter


def critical_path(durations, needs):
    pass
---test
d = {"spec": 2, "api": 5, "ui": 4, "tests": 3, "ship": 1}
n = {"spec": [], "api": ["spec"], "ui": ["spec"], "tests": ["api", "ui"], "ship": ["tests"]}
critical_path(d, n)
---test
critical_path({"a": 3, "b": 3}, {"a": [], "b": []})
---test
critical_path({"x": 1, "y": 2, "z": 3}, {"x": [], "y": ["x"], "z": ["x"]})
---test
# efficiency: 20,000 tasks
d = {f"t{i}": (i * 7) % 5 + 1 for i in range(20_000)}
n = {f"t{i}": [f"t{j}" for j in {(i * 31) % i, (i * 17) % i} if j < i] if i else [] for i in range(20_000)}
day, path = critical_path(d, n)
(day, len(path), path[0], path[-1])
---hint
Compute `finish[t]` in topological order: `max(finish of its needs, default 0) + durations[t]`.
---hint
Walk back from the last task: among `needs[t]`, take the one with the largest finish (smallest id on ties) and repeat until a task has no needs. Reverse.
---solution
from graphlib import TopologicalSorter


def critical_path(durations, needs):
    finish = {}
    for t in TopologicalSorter(needs).static_order():
        finish[t] = max((finish[d] for d in needs[t]), default=0) + durations[t]
    if not finish:
        return 0, []
    ship = max(finish.values())
    t = min(x for x in finish if finish[x] == ship)
    path = [t]
    while needs[t]:
        t = min(needs[t], key=lambda d: (-finish[d], d))
        path.append(t)
    return ship, path[::-1]
---explain
Topological order guarantees every dependency's finish is known before it's used: O(V + E). The task's start equals the latest finish among its dependencies, so the dependency with that latest finish is exactly the one with no slack: following those back gives a chain where each task starts the moment the previous one ends. Shortening any task on it moves the ship date; shortening any other task doesn't (up to its slack).
:::

:::reading
- [Dijkstra's algorithm](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-13-dijkstras-algorithm/) in MIT 6.006, lecture 13 (and lectures 11 and 12 for weighted shortest paths and Bellman-Ford).
- [graphlib](https://docs.python.org/3/library/graphlib.html) in the Python standard library.
- [Minimum spanning trees](https://algs4.cs.princeton.edu/43mst/) in *Algorithms* (Sedgewick and Wayne), section 4.3.
- [Introduction to A\*](https://www.redblobgames.com/pathfinding/a-star/introduction.html), Red Blob Games: interactive diagrams from BFS to Dijkstra to A\*.
:::
