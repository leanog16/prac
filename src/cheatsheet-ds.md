# Data structures cheat sheet

## Big-O, fastest to slowest

| | Name | 1,000 items | 1,000,000 items | Typical cause |
|---|---|---|---|---|
| O(1) | constant | 1 | 1 | index, hash lookup |
| O(log n) | logarithmic | ~10 | ~20 | halving: binary search, balanced tree, heap |
| O(n) | linear | 1,000 | 1,000,000 | one pass |
| O(n log n) | linearithmic | ~10⁴ | ~2 × 10⁷ | sorting |
| O(n²) | quadratic | 10⁶ | 10¹² | a loop inside a loop over the same data |
| O(2ⁿ) | exponential | 2¹⁰⁰⁰ | ∞ | all subsets |

Drop constants and smaller terms. **Amortized** = averaged over a long run of operations (dynamic array append, hash table insert).

## Python's built-ins

| Operation | `list` | `deque` | `dict` / `set` | `heapq` (list) |
|---|---|---|---|---|
| index `x[i]` | O(1) | O(n) | — | — |
| append / pop at end | O(1)* | O(1) | — | — |
| add / remove at front | **O(n)** | O(1) | — | — |
| insert / delete in middle | O(n) | O(n) | — | — |
| `x in c` | **O(n)** | O(n) | O(1) | O(n) |
| get / set by key | — | — | O(1)* | — |
| push / pop smallest | — | — | — | O(log n) |
| peek smallest | — | — | — | O(1) `h[0]` |
| build from n | O(n) | O(n) | O(n) | O(n) `heapify` |
| sort | O(n log n) | — | — | — |

\* amortized

## Which structure?

| Need | Use |
|---|---|
| lookup by key, "seen before?", counts, grouping | `dict`, `set`, `Counter`, `defaultdict(list)` |
| newest first: undo, nesting, backtracking, DFS | stack: `list` with `append` / `pop()` |
| oldest first: jobs, BFS, sliding windows | queue: `deque` with `append` / `popleft()` |
| smallest/largest repeatedly, top k, merging sorted | heap: `heapq` (negate for max) |
| sorted order, ranges, next larger key | sorted list + `bisect`, or a balanced tree |
| prefixes, autocomplete | trie |
| connectivity while links arrive | union-find |
| range totals or counts while values change | Fenwick tree |
| range min / max while values change | segment tree |
| relationships, paths, dependencies | graph (dict of lists) + BFS / DFS / topological sort |
| LRU cache | `OrderedDict` (hash table + doubly linked list) |

## Snippets

```python
# stack / queue
stack = []; stack.append(x); top = stack.pop()
from collections import deque
q = deque(); q.append(x); first = q.popleft()

# counting and grouping
from collections import Counter, defaultdict
Counter(words).most_common(3)
groups = defaultdict(list); groups[key].append(item)

# heap
import heapq, itertools
h = []; heapq.heappush(h, (priority, next(counter), item)); heapq.heappop(h)
heapq.nlargest(k, items); heapq.nsmallest(k, items, key=f)

# sorted list
import bisect
i = bisect.bisect_left(a, x)        # first position >= x
bisect.insort(a, x)                 # insert keeping order: O(n)

# grid without shared rows
grid = [[0] * cols for _ in range(rows)]
```

## Trees

- Height h: search, insert, delete in a BST are O(h). Balanced: h ≈ log₂ n. Sorted inserts into a plain BST: h = n − 1.
- Pre-order: node, left, right. **In-order: left, node, right (sorted for a BST).** Post-order: left, right, node.
- Level order (BFS) uses a queue. Deep trees: use an explicit stack, not recursion (Python's limit is ~1,000 frames).
- Databases use **B+ trees**: hundreds of keys per node, ~3 levels for a million rows.

## Heaps

- Array layout: children of `i` are `2i + 1`, `2i + 2`; parent is `(i − 1) // 2`.
- Push: append, sift up. Pop: move last to root, sift down. Both O(log n). `heapify`: O(n).
- Top k largest of a stream: **min**-heap of size k. Running median: max-heap low half + min-heap high half.
- Changing priorities: push a new entry, mark the old one stale (lazy deletion).

## Graphs

| | Adjacency list | Adjacency matrix |
|---|---|---|
| space | O(V + E) | O(V²) |
| neighbours of v | O(degree) | O(V) |
| is u–v an edge? | O(degree) (O(1) with sets) | O(1) |

- BFS (queue + visited, mark on enqueue): fewest edges, O(V + E).
- DFS (stack): reachability, components, cycles (grey/black in directed graphs), O(V + E).
- Topological order (Kahn): repeatedly take in-degree-0 vertices; fewer than V in the order means a cycle.

## Union-find

```python
def find(x):
    root = x
    while parent[root] != root:
        root = parent[root]
    while parent[x] != root:              # path compression
        parent[x], x = root, parent[x]
    return root

def union(a, b):
    ra, rb = find(a), find(b)
    if ra == rb: return False
    if size[ra] < size[rb]: ra, rb = rb, ra   # union by size
    parent[rb] = ra; size[ra] += size[rb]; return True
```

Same group ⇔ `find(a) == find(b)`. Amortized ~O(1). Can't split groups.

## Range queries with updates

| | update | range query | combines |
|---|---|---|---|
| plain list | O(1) | O(n) | anything |
| prefix sums | O(n) | O(1) | sums (rebuild on change) |
| Fenwick tree | O(log n) | O(log n) | operations you can undo: sum, count, xor |
| segment tree | O(log n) | O(log n) | any associative one: min, max, gcd, sum |

```python
class Fenwick:                                   # positions 0..n-1, slots 1..n
    def __init__(self, n): self.n, self.tree = n, [0] * (n + 1)
    def add(self, pos, delta):
        i = pos + 1
        while i <= self.n: self.tree[i] += delta; i += i & -i
    def prefix(self, count):                     # sum of the first `count`
        total, i = 0, count
        while i > 0: total += self.tree[i]; i -= i & -i
        return total
```

`i & -i` is the lowest set bit. Range sum of `a[lo:hi]` is `prefix(hi) - prefix(lo)`. Segment tree: leaves at `n + i`, parent `i // 2`, query `[lo, hi)` by walking both ends up. Count "how many smaller" by indexing a Fenwick tree with **ranks**.

## Traps

- `list.pop(0)` / `insert(0, x)` in a loop: O(n²). Use `deque`.
- `x in some_list` inside a loop: O(n²). Use a `set`.
- `[[0] * c] * r`: every row is the same list.
- Lists, dicts and sets can't be dict keys or set members; use tuples / frozensets.
- `1`, `1.0` and `True` are the same key.
- Heap ties compare the payload: add a counter.
- `OrderedDict.popitem()` removes the **newest**; LRU eviction is `popitem(last=False)`.
- Directed cycle check needs "on current path", not just "visited".
- Fenwick slots start at 1: `0 & -0` is 0, so position 0 loops forever unless you add 1 first.
