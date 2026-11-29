# Algorithms cheat sheet

## Which technique?

| The problem says… | Try | Typical cost |
|---|---|---|
| sorted input; find a pair or a position | two pointers, binary search | O(n), O(log n) |
| "minimum X such that…", "maximum X that still…" | binary search on the answer (monotonic check) | O(log range × check) |
| contiguous subarray / substring, longest or shortest | sliding window (non-negative values) | O(n) |
| range sums, or subarrays with negatives | prefix sums + dict | O(n) |
| max / min of every window of k | monotonic deque | O(n) |
| best contiguous total (negatives allowed) | Kadane: `cur = max(x, cur + x)` | O(n) |
| n ≤ 20 items, which are used so far | bitmask DP | O(2ⁿ × n) |
| top k, k-th, merge k sorted | heap; quickselect | O(n log k); O(n) expected |
| all subsets / orders / placements | backtracking with pruning | exponential, pruned |
| count ways, min/max cost over overlapping choices | dynamic programming | states × transition |
| intervals, meetings, deadlines | sort, then greedy or sweep | O(n log n) |
| fewest steps, unweighted | BFS | O(V + E) |
| cheapest path, non-negative weights | Dijkstra (heap) | O((V + E) log V) |
| dependencies, order, longest path in a DAG | topological order (+ DP) | O(V + E) |
| connect everything cheaply | Kruskal (sort + union-find) | O(E log E) |

## Input size → target complexity (about 1 s of Python)

| n | aim for |
|---|---|
| ≤ 10 | O(n!) |
| ≤ 20 | O(2ⁿ) |
| ≤ 3,000 | O(n²) |
| ≤ 10⁶ | O(n log n) or O(n) |

## Templates

```python
# binary search: first index with a[i] >= x   (bisect.bisect_left)
lo, hi = 0, len(a)
while lo < hi:
    mid = (lo + hi) // 2
    if a[mid] < x: lo = mid + 1
    else: hi = mid

# binary search on the answer: smallest x in [lo, hi] with ok(x)
while lo < hi:
    mid = (lo + hi) // 2
    if ok(mid): hi = mid
    else: lo = mid + 1

# sliding window: longest valid window
left = 0
for right, x in enumerate(a):
    add(x)
    while not valid():
        remove(a[left]); left += 1
    best = max(best, right - left + 1)

# backtracking
def go(i):
    if done(i): out.append(path[:]); return
    for c in choices(i):
        if not allowed(c): continue      # prune
        path.append(c); go(i + 1); path.pop()

# DP, bottom-up
dp = [base] + [INF] * n
for i in range(1, n + 1):
    dp[i] = best_of(dp[i - k] + cost for k in moves if k <= i)

# Dijkstra
dist, heap = {src: 0}, [(0, src)]
while heap:
    d, u = heapq.heappop(heap)
    if d > dist[u]: continue             # stale entry
    for v, w in graph[u]:
        if d + w < dist.get(v, INF):
            dist[v] = d + w; heapq.heappush(heap, (d + w, v))

# monotonic deque: maximum of every window of size k
dq, out = deque(), []                      # dq holds indexes; their values decrease
for i, x in enumerate(a):
    while dq and a[dq[-1]] <= x: dq.pop()
    dq.append(i)
    if dq[0] <= i - k: dq.popleft()
    if i >= k - 1: out.append(a[dq[0]])

# Kadane: best contiguous total (non-empty), negatives allowed
cur = best = a[0]
for x in a[1:]:
    cur = max(x, cur + x); best = max(best, cur)

# bitmask DP: best[mask] = cheapest way to have used exactly the items in mask
best = [INF] * (1 << n); best[0] = 0
for mask in range(1 << n):
    for t in range(n):
        if not (mask >> t) & 1:
            new = mask | (1 << t)
            best[new] = min(best[new], best[mask] + cost(mask, t))
```

## Bits

| Goal | Code |
|---|---|
| set / clear / toggle / read bit `i` | `x \| (1 << i)` · `x & ~(1 << i)` · `x ^ (1 << i)` · `(x >> i) & 1` |
| clear the lowest set bit | `x & (x - 1)` (power of two ⇔ `x > 0 and (x & (x - 1)) == 0`) |
| isolate the lowest set bit | `x & -x` |
| count set bits | `x.bit_count()` (Python 3.10+) |
| the one value among pairs | XOR everything: `a ^ a == 0`, `a ^ 0 == a` |
| all subsets of `n` items | `for mask in range(1 << n)` |
| subset test · union · intersection | `(a & b) == a` · `a \| b` · `a & b` |

Parenthesize mixed expressions. Revoke a flag with `x & ~flag`, never `^` (XOR toggles).

## Recursion

- Base case + a recursive case that shrinks. Trust the call for smaller inputs.
- Depth costs stack: Python's limit is ~1,000 frames. In the browser, recursion through `@cache`, generators or `sum()`/`any()` overflows at ~250 levels: use a loop.
- Recursion tree: total work = sum over all calls. Two calls on n − 1 → O(2ⁿ); halving with O(n) work per level → O(n log n).
- Repeated subproblems → `@functools.cache` → DP.

## Sorting

| | Time | Memory | Stable |
|---|---|---|---|
| insertion | O(n²), O(n) nearly sorted | O(1) | yes |
| merge | O(n log n) | O(n) | yes |
| quick (random pivot) | O(n log n) expected | O(log n) | no |
| counting (keys < k) | O(n + k) | O(n + k) | yes |
| Python `sorted` | O(n log n), O(n) on runs | O(n) | yes |

- Multi-key: `key=lambda t: (t.priority, -t.created)`. Strings descending: sort twice, least important key first.
- Comparison sorts can't beat O(n log n).

## DP recipe

1. **State**: what `dp[i]` (or `dp[i][j]`) means, in one sentence.
2. **Transition**: from smaller states, usually by the last choice.
3. **Base cases**. Unknown minimums start at `inf`; counts start at 0 with `dp[0] = 1`.
4. **Order**: dependencies first. Answer: a specific cell (or the max over cells).

Classics: on-call / house robber, maximum subarray (Kadane), coin change (min and number of ways), LIS (O(n log n) with `bisect`), 0/1 knapsack (iterate capacity high → low with one row), grid paths, LCS, edit distance.

## Greedy

- Correct only with an exchange argument; look for a counterexample first.
- Most meetings in one room: sort by **end**. Merge intervals: sort by start. Rooms needed: sweep start/end events (ends before starts at equal times). Worst lateness: earliest deadline first.

## Graphs

- Unweighted shortest path: BFS. Non-negative weights: Dijkstra (finalize on pop). Negative weights: Bellman-Ford. DAG: relax in topological order (handles longest paths too).
- Rebuild a path with `parent[v] = u` on every improvement, then walk back.
- MST: Kruskal = sort edges, skip those whose ends share a union-find root.
