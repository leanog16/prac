:::interview
id: array-vs-linked
kind: concept
q: When is a linked list better than a dynamic array? Is it ever, in practice?
---
In theory a linked list wins when you insert or remove in the middle **at a node you already hold**: O(1) pointer changes versus O(n) shifting. It also never needs a large contiguous block or a resize.

In practice, dynamic arrays usually win anyway: elements sit side by side, so iteration is cache-friendly and fast, indexing is O(1), and there's no per-node pointer overhead. Finding the node to insert at in a linked list is O(n), which usually dominates.

Linked lists earn their place when you **already hold a reference** to the node: an LRU cache (hash map from key to node, move to front in O(1)), a scheduler's run queue, the free lists in a memory allocator, or intrusive lists in kernels. For a queue, use a deque (a list of blocks) rather than a plain linked list.
:::

:::interview
id: hash-worst
kind: concept
q: Hash table lookups are "O(1)". When aren't they, and how do real implementations defend against that?
---
O(1) is the **average** case under a good hash function and a bounded load factor. The worst case is O(n): when many keys land in the same bucket, a lookup walks all of them. That happens with a poor hash function, keys that are adversarially chosen to collide (hash-flooding attacks against web servers parsing request parameters), or a load factor allowed to grow.

Defences:
- **Resizing** when the load factor passes a threshold, keeping buckets short on average.
- **Randomized hashing**: Python randomizes string hashes per process (`PYTHONHASHSEED`), and many languages use SipHash, so attackers can't precompute collisions.
- **Tree bins**: Java's `HashMap` turns a long bucket into a balanced tree, capping the damage at O(log n).
- A **good mixing function**, so similar keys spread out.

Resizing also means a single insert can be O(n), which is why the bound is amortized.
:::

:::interview
id: choose-structure
kind: scenario
q: You need to store tasks and support: look up by id, list all tasks due before a date in order, and get the highest-priority open task. Which structures would you use?
---
No single structure does all three well, so combine them, each indexing the same task objects:
- **Lookup by id**: a hash map, `id → task`, O(1).
- **Due before a date, in order**: a sorted structure keyed by due date: a balanced tree (or a sorted list with `bisect` in Python, or a B-tree index in a database) gives O(log n + k) range queries.
- **Highest-priority open task**: a heap keyed by `(priority, due, id)`, O(log n) push and pop, with lazy deletion when a task is closed or its priority changes.

The cost is keeping them consistent on every update, so wrap them in one class whose methods update all three. In a real system, this is exactly what a database does with a primary key and secondary indexes, and often the right answer is "put it in PostgreSQL with two indexes".
:::

:::interview
id: heap-vs-bst
kind: concept
q: Both a heap and a balanced BST can give you the minimum element. Why would you pick one over the other?
---
A **heap** only maintains the parent ≤ child order: the minimum is always at the root (O(1) peek, O(log n) pop and push), it builds from n items in O(n), and it lives in a compact array with excellent memory locality. But it can't search for an arbitrary key, list items in order without destroying the heap, or answer range queries efficiently.

A **balanced BST** keeps full sorted order: min, max, search, successor, deletion of any key and range queries are all O(log n), and an in-order walk lists everything sorted. It costs more memory (node pointers) and constant-factor time.

Use a heap for a pure priority queue (schedulers, Dijkstra, top-k, merging). Use a balanced tree when you also need ordered iteration, arbitrary deletes or ranges (an order book, a sorted index).
:::

:::interview
id: lru-design
kind: coding
q: Implement an LRU cache with O(1) `get` and `put`. Explain the structure before you code.
---
Combine a **hash map** from key to node with a **doubly linked list** ordered by recency. The map finds a key's node in O(1); the list moves a node to the front, or removes the tail (the least recently used), in O(1) because each node knows its neighbours. Sentinel head and tail nodes remove edge cases.

```python
from collections import OrderedDict

class LRUCache:
    def __init__(self, capacity):
        self.cap = capacity
        self.data = OrderedDict()

    def get(self, key):
        if key not in self.data:
            return None
        self.data.move_to_end(key)          # most recently used at the end
        return self.data[key]

    def put(self, key, value):
        self.data[key] = value
        self.data.move_to_end(key)
        if len(self.data) > self.cap:
            self.data.popitem(last=False)   # evict least recently used
```

`OrderedDict` is exactly that map plus linked list. In an interview, expect to be asked to build the list yourself: nodes with `prev`/`next`, `_unlink(node)` and `_push_front(node)` helpers, and the map storing nodes. Discuss thread safety (a lock around both operations) and alternatives such as LFU or TTL-based eviction.
:::

:::interview
id: graph-repr
kind: concept
q: Adjacency list or adjacency matrix: how do you decide?
---
It depends on **density** and the operations you need.
- An **adjacency list** uses O(V + E) memory and lists a vertex's neighbours in O(degree). Most real graphs are sparse (each vertex has few edges relative to V), so this is the default for BFS, DFS, Dijkstra and topological sort.
- An **adjacency matrix** uses O(V²) memory and answers "is there an edge u–v?" in O(1), but listing neighbours costs O(V). It suits small or dense graphs and algorithms that look up arbitrary pairs (Floyd-Warshall all-pairs shortest paths).

A middle ground is an adjacency **set** per vertex: O(1) edge checks with sparse-graph memory. For a social network with millions of users and hundreds of friends each, a matrix would need 10¹² cells or more, so it's lists (or sets) every time.
:::

:::interview
id: cycle-detection
kind: concept
q: How do you detect a cycle in a linked list, an undirected graph, and a directed graph?
---
- **Linked list**: Floyd's tortoise and hare: one pointer moves one step, another two; if they ever meet, there's a cycle. O(n) time, O(1) memory. (A set of visited nodes also works, with O(n) memory.)
- **Undirected graph**: DFS or BFS, and finding an already-visited vertex that isn't the one you just came from means a cycle. Or union-find over the edges: an edge whose ends already share a root closes a cycle.
- **Directed graph**: DFS with three states: unvisited, **on the current path** (grey) and finished (black). An edge to a grey vertex is a back edge, which means a cycle; an edge to a black vertex doesn't. Alternatively run Kahn's topological sort: if it can't order every vertex, the leftovers are on or behind a cycle.

The directed case is the one people get wrong: a single "visited" set reports false cycles on diamonds, where two paths reach the same vertex.
:::

:::interview
id: trie-vs-hash
kind: concept
q: When would you use a trie instead of a hash set of strings?
---
A hash set answers "is this exact string present?" in O(L) for a string of length L, with less memory and simpler code. Use it when that's all you need.

A trie stores strings by their characters, so it also answers **prefix** questions efficiently: every word starting with `dep` (autocomplete), how many words share a prefix, the longest stored prefix of an input (IP routing tables, URL routers), and incremental lookups as a user types one more character. It can keep per-prefix data in its nodes (counts, top-k suggestions).

The cost is memory: one node per character, each with a child map. Compressed tries (radix trees) collapse single-child chains to cut that. And a sorted list with binary search also handles prefix ranges well for static word lists.
:::

:::interview
id: amortized
kind: concept
q: Explain amortized analysis with the example of appending to a dynamic array.
---
**Amortized** cost is the total cost of a sequence of operations divided by the number of operations: some single operations may be expensive, but they're rare enough that the average stays low.

A dynamic array with capacity c appends in O(1) while it has room. When it's full, it allocates 2c slots and copies c elements: one expensive O(n) append. Starting from capacity 1 and appending n items, the copies cost 1 + 2 + 4 + … + n/2 < n in total, plus n cheap writes: under 2n work for n appends, so **O(1) amortized** per append.

Growing by a constant amount instead (say +100 slots) makes total copying O(n²), so appends become O(n) amortized: the multiplicative growth is what matters. Amortized is a worst-case guarantee over the sequence; it differs from average-case analysis, which depends on random inputs.
:::

:::interview
id: union-find-use
kind: scenario
q: Users can merge duplicate accounts, and merges chain (A with B, later B with C). Support "are these two accounts the same person?" efficiently as merges keep happening.
---
Use **union-find** (disjoint-set union). Each account starts as its own set. A merge is `union(a, b)`; the question is `find(a) == find(b)`. With **union by size** and **path compression**, each operation is amortized nearly O(1) (inverse Ackermann), however long the chain of merges.

Store the parent pointers persistently (a table `account_id → parent_id`) so the structure survives restarts, and use each set's root as the **canonical account id** for reads. Re-running BFS over a graph of merges for every question would be O(V + E) per query.

The limitation: union-find can't **un-merge**. If merges can be undone, keep the merge history and rebuild, or model it as a graph and recompute affected components.
:::

:::interview
id: range-queries
kind: scenario
q: A dashboard stores one number per minute for a year. Users ask for the total over any time range, and new numbers keep arriving and being corrected. How do you serve it?
---
A plain list makes each range total O(n). A **prefix-sum** array makes it O(1) but each correction is O(n), because every later prefix changes. With frequent updates and queries, use a **Fenwick tree** (binary indexed tree): both operations are O(log n) with about n extra memory.

The idea: slot `i` stores the total of the block of positions ending at `i` whose length is the lowest set bit of `i` (`i & -i`). A prefix query adds slot `i`, then `i -= i & -i`, repeating until 0. An update adds to slot `i`, then `i += i & -i`, until past `n`. A range total is `prefix(hi) - prefix(lo)`.

If the question is a **minimum or maximum** instead of a sum, a Fenwick tree can't answer it (you can't subtract a minimum); use a **segment tree**, which works for any associative operation. If the data never changes, prefix sums (or a sparse table for minimums) are simpler and faster. If whole ranges get adjusted at once, add lazy propagation.
:::

:::interview
id: count-smaller-after
kind: coding
q: For each element of an array, count how many later elements are smaller. Beat O(n²).
---
Replace the values by their **ranks** (position among the distinct sorted values), then scan from the right with a Fenwick tree of counts. Before inserting `x`, `prefix(rank[x])` is the number of already-seen (later) values with a smaller rank. O(n log n).

```python
def count_smaller(nums):
    rank = {v: i for i, v in enumerate(sorted(set(nums)))}
    seen = Fenwick(len(rank))
    out = []
    for x in reversed(nums):
        out.append(seen.prefix(rank[x]))
        seen.add(rank[x], 1)
    return out[::-1]
```

An alternative with the same complexity is merge sort that counts, while merging, how many right-half elements jump ahead of each left-half element. Mention both, and that equal values must not be counted (strictly smaller).
:::
