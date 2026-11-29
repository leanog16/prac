:::interview
id: approach
kind: concept
q: Walk me through how you approach an algorithm problem you've never seen before.
---
1. **Clarify** the problem: input size and ranges, duplicates, negatives, empty input, sorted or not, what to return on ties or failure. Input size tells you the target complexity.
2. **Work an example** by hand, plus an edge case.
3. **State a brute force** and its complexity. It's a correct baseline and it shows where the work goes.
4. **Find the bottleneck**: what does the brute force repeat? Repeated lookups suggest a hash map; repeated minimum queries, a heap; recomputed subproblems, DP; sorted input, two pointers or binary search; a contiguous range, a sliding window or prefix sums.
5. **Code** the improved version cleanly, explaining as you go.
6. **Test**: trace the example, then edge cases (empty, one element, duplicates, the largest input), and state the final time and space complexity.

Thinking out loud matters: interviewers assess the reasoning, and it lets them give hints before you go far down a wrong path.
:::

:::interview
id: two-sum-variants
kind: coding
q: Find two numbers in an array that add up to a target. Give solutions for unsorted and sorted input, with their trade-offs.
---
**Unsorted**: one pass with a hash map from value to index; for each `x`, check whether `target - x` has been seen. O(n) time, O(n) space.

```python
def two_sum(nums, target):
    seen = {}
    for i, x in enumerate(nums):
        if target - x in seen:
            return seen[target - x], i
        seen[x] = i
    return None
```

**Sorted**: two pointers from both ends; if the sum is too small move the left pointer right, if too big move the right pointer left. O(n) time, **O(1)** space.

Sorting unsorted input first and using two pointers is O(n log n) time and loses the original indexes unless you sort pairs. Mention variants: all pairs (watch duplicates), three-sum (sort, then two pointers inside a loop: O(n²)), and the "closest sum" version.
:::

:::interview
id: dp-recognize
kind: concept
q: How do you recognize that a problem needs dynamic programming, and how do you set it up?
---
Signals: the question asks for a **count** of ways, a **minimum or maximum**, or whether something is **possible**, over a sequence of choices; a recursive brute force solves the same subproblems repeatedly (overlapping subproblems); and the best answer is built from best answers to smaller versions (optimal substructure). Greedy attempts fail on small counterexamples.

Setup:
1. **State**: define what a subproblem's answer means in one sentence ("`dp[i]` = fewest blocks summing to i").
2. **Transition**: express it from smaller states, usually by considering the **last** choice.
3. **Base cases**.
4. **Order**: an evaluation order where dependencies come first (or memoize a recursion).
5. Extract the answer, and reconstruct choices if asked.

Then optimize memory if each state only depends on the previous row. The complexity is states × work per state.
:::

:::interview
id: greedy-vs-dp
kind: concept
q: How do you know whether a greedy algorithm is correct, or whether you need DP?
---
A greedy algorithm is correct only if you can argue that the locally best choice is always part of **some** optimal solution, usually with an **exchange argument**: take any optimal solution and show you can swap in the greedy choice without making it worse. Interval scheduling by earliest end time, Huffman coding, Dijkstra and Kruskal all have such proofs.

In practice: try to **break** the greedy rule with a small counterexample before trusting it. Coin change with denominations {1, 3, 4} and target 6 breaks "biggest coin first" (4+1+1 vs 3+3); 0/1 knapsack breaks "best value per weight". If you find a counterexample, or the choice affects which options remain later in complex ways, you need DP (or search).
:::

:::interview
id: binary-search-answer
kind: scenario
q: "Find the minimum ship capacity to deliver all packages within D days, keeping their order." How do you solve it, and why does your approach work?
---
**Binary search on the answer.** For a capacity c, check feasibility greedily: walk the packages, starting a new day whenever the next one doesn't fit; count days. If c works, any larger capacity also works: feasibility is **monotonic** in c. So search c between `max(weights)` (every package must fit) and `sum(weights)` (one day) for the smallest feasible value.

Each check is O(n), and there are O(log(sum)) checks: O(n log(sum)) total. Pitfalls: get the search bounds right, make sure the loop converges (`lo < hi`, `hi = mid` when feasible, `lo = mid + 1` otherwise), and confirm monotonicity explicitly, since that's what makes binary search valid. The same pattern solves "minimize the largest workload", "split an array into k parts with the smallest maximum sum" and many scheduling questions.
:::

:::interview
id: shortest-path-choice
kind: concept
q: Which shortest-path algorithm would you use for: an unweighted graph, non-negative weights, negative weights, a DAG, and all pairs?
---
- **Unweighted**: BFS, O(V + E).
- **Non-negative weights**: Dijkstra with a binary heap, O((V + E) log V). A* if you have an admissible heuristic toward a single target.
- **Negative weights** (no negative cycles): Bellman-Ford, O(V × E), which also detects negative cycles.
- **DAG**: relax edges in topological order, O(V + E). It handles negative weights, and also gives **longest** paths (the critical path).
- **All pairs**: Floyd-Warshall, O(V³), for small dense graphs; or run Dijkstra from every vertex on sparse graphs.
- **Edge weights of only 0 and 1**: 0-1 BFS with a deque, O(V + E).

Mention that in a grid, every cell is a vertex with up to four edges, so the same choices apply.
:::

:::interview
id: complexity-recursion
kind: concept
q: How do you find the time complexity of a recursive algorithm? Give merge sort and naive Fibonacci as examples.
---
Draw the **recursion tree** (or write a recurrence) and add up the work at every node.

- **Merge sort**: T(n) = 2T(n/2) + O(n). The tree has log₂ n levels, and the merging at each level totals n, so **O(n log n)**. The master theorem gives the same result.
- **Naive Fibonacci**: T(n) = T(n − 1) + T(n − 2) + O(1). Each call branches into two, giving a tree with about φⁿ ≈ 1.6ⁿ nodes: **exponential**. Memoization turns it into O(n), because each distinct argument is computed once.

Also account for **space**: the recursion depth (log n for merge sort's calls, n for naive linear recursion) plus any copies made at each level (slicing a list costs O(n) each time).
:::

:::interview
id: sliding-window-explain
kind: coding
q: Find the length of the longest substring without repeating characters. Explain why your solution is O(n).
---
A sliding window with a map of each character's last index:

```python
def longest_unique(s):
    last, left, best = {}, 0, 0
    for right, ch in enumerate(s):
        if ch in last and last[ch] >= left:
            left = last[ch] + 1          # jump past the previous occurrence
        last[ch] = right
        best = max(best, right - left + 1)
    return best
```

The window `s[left:right + 1]` always has unique characters. `right` visits each character once, and `left` only ever moves **forward**, at most n times in total, so the whole run is O(n) even though the window's start can jump. Space is O(alphabet size). The `last[ch] >= left` check ignores occurrences that are already outside the window.
:::

:::interview
id: topk-stream
kind: design
q: Find the 100 most frequent search queries from a stream of billions, with limited memory.
---
On one machine with enough memory for the distinct queries: count with a hash map, then keep a **min-heap of size 100** over the counts (O(n log 100)) instead of sorting everything.

When distinct queries don't fit in memory:
- **Partition** by hashing the query into many files or partitions (each query lands in one), count each partition separately, take its top 100, and merge the partial top-100 lists. This is the MapReduce/Spark approach.
- For an **approximate**, streaming answer in small fixed memory: a **Count-Min Sketch** estimates frequencies (never underestimating) plus a heap of current heavy hitters, or the Misra-Gries / Space-Saving algorithms, which keep k counters and guarantee finding everything above a frequency threshold.

Clarify whether the answer must be exact, over what time window (sliding windows suggest bucketed counts per minute), and how fresh it must be.
:::

:::interview
id: backtracking-prune
kind: concept
q: Generating all valid combinations is exponential. How do you make a backtracking solution fast enough in practice?
---
- **Prune early**: check constraints as soon as each choice is made, not only at the end; abandon a branch the moment it can't lead to a solution (sorted input lets you `break` once a value is too big).
- **Order choices well**: try the most constrained variable first (fewest remaining options) so dead ends appear near the root.
- **Bound**: for optimization problems, abandon a branch when an optimistic estimate of its best possible result can't beat the best found so far (branch and bound).
- **Avoid duplicate work**: skip equal values at the same depth to avoid repeated combinations; memoize states that recur (at which point it's becoming DP).
- **Cheap state updates**: keep sets or counters you update and undo in O(1), rather than re-validating the whole partial solution.

It stays exponential in the worst case, but good pruning routinely cuts the explored tree by orders of magnitude.
:::

:::interview
id: window-maximum
kind: coding
q: Given an array and a window size k, return the maximum of every window of k consecutive elements in O(n).
---
Maintaining a window's **sum** is easy (add one, subtract one), but a maximum isn't: when the maximum leaves the window, you need the next one. Use a **monotonic deque** of indexes whose values decrease from front to back, so the front is always the window's maximum.

For each index `i`: pop from the back while the back's value is `<= a[i]` (those can never be a maximum again, since `a[i]` is later and at least as large); append `i`; pop the front if it has left the window (`front <= i - k`); once `i >= k - 1`, record `a[front]`.

```python
from collections import deque

def window_max(a, k):
    dq, out = deque(), []
    for i, x in enumerate(a):
        while dq and a[dq[-1]] <= x:
            dq.pop()
        dq.append(i)
        if dq[0] <= i - k:
            dq.popleft()
        if i >= k - 1:
            out.append(a[dq[0]])
    return out
```

Each index is pushed and popped at most once: O(n) time, O(k) space. A heap with lazy deletion also works in O(n log n); `max()` on every window is O(n × k).
:::

:::interview
id: max-subarray
kind: coding
q: Find the largest sum of a contiguous subarray (it must contain at least one element; values may be negative).
---
**Kadane's algorithm**, a one-dimensional DP: let `ending_here` be the best sum of a subarray that ends at the current element. It either extends the previous best run or starts fresh: `ending_here = max(x, ending_here + x)`. The answer is the largest `ending_here` seen. O(n) time, O(1) space.

```python
def max_subarray(a):
    ending_here = best = a[0]
    for x in a[1:]:
        ending_here = max(x, ending_here + x)
        best = max(best, ending_here)
    return best
```

Start from `a[0]`, not 0, so an all-negative array returns its largest element. A sliding window doesn't work here because negative values break the rule that growing the window can only increase the sum. An equivalent view: the best subarray ending at `j` is `prefix[j]` minus the smallest earlier prefix. Mention the follow-up (return the indexes too: remember where the current run started).
:::

:::interview
id: bit-tricks
kind: concept
q: How do you check whether a number is a power of two, count its set bits, or find the one unpaired number in an array, using bit operations?
---
- **Power of two:** `x > 0 and (x & (x - 1)) == 0`. Subtracting 1 clears the lowest set bit, so the result is 0 only when exactly one bit was set.
- **Counting set bits:** repeat `x &= x - 1` until `x` is 0, counting the rounds (that's one round per set bit), or use `x.bit_count()` in Python 3.10+. For every number up to n, `counts[i] = counts[i >> 1] + (i & 1)`.
- **The unpaired number:** XOR everything. `a ^ a == 0` and `a ^ 0 == a`, and XOR is commutative and associative, so pairs cancel and the single value remains: O(n) time, O(1) space.
- **Flags:** set with `|`, clear with `& ~flag`, toggle with `^`, test with `& flag`. Revoking with `^` is a classic bug, because it toggles.

State the precedence trap (`&`, `^`, `|` bind looser than `+` and `<<`; use parentheses) and that Python integers are unbounded, so `~x` is `-x - 1` rather than a fixed-width flip.
:::

:::interview
id: bitmask-dp
kind: concept
q: When would you use bitmask dynamic programming, and what does it cost?
---
When a problem asks for the best way to choose or order a **small set of items** (about 20 or fewer) and the state is "which items have I used so far". Examples: assign n people to n tasks at minimum cost, the travelling salesman problem, the smallest group of people that covers a set of skills.

Encode the used set as an integer mask, so `best[mask]` is the best result for exactly that set. Moving to a new item is `mask | (1 << item)`, and iterating masks in increasing order is a valid DP order, because adding a bit makes a number larger. There are `2ⁿ` states and each tries up to `n` transitions: O(2ⁿ × n) time and O(2ⁿ) memory, against `n!` for trying every ordering (a million states instead of 2.4 × 10¹⁸ at n = 20).

The limit is memory and time at roughly n = 20 to 25; beyond that you need a different formulation (greedy, approximation, or exploiting structure). A mask also needs the items to have a fixed numbering, which is why you sort or index them first.
:::
