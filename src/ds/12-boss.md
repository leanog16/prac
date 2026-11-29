---
id: ds-boss
title: "Boss round: choose the structure"
summary: Interview-style problems where the hard part is picking and combining structures: a decision guide, an LRU cache from a hash table and a linked list, a leaderboard, the first unique item in a stream, and a per-user rate limiter.
minutes: 60
requires: ds-cost, ds-hash, ds-heaps, ds-linked, ds-stacks, ds-ranges
---
> [!project] Taskboard, final step: the rate limiter
> Taskboard's API must stop one runaway script from flooding it: each user may make at most N requests in any rolling window of W seconds. This step builds `RateLimiter` out of the structures from this track, a dict of deques, so each request is checked in amortized O(1).

## How to choose

Start from the **operations** the problem needs and how often each happens, then pick the structure that makes the frequent ones cheap. Most real designs **combine** two structures, each covering what the other is bad at.

| You need… | Reach for | Cost |
|---|---|---|
| look up by key, "seen before?", count, group | `dict` / `set` | O(1) |
| the newest item (undo, nesting, backtracking) | stack (`list`) | O(1) |
| the oldest item (jobs, BFS, sliding windows) | queue (`deque`) | O(1) |
| the smallest/largest item, repeatedly, while items arrive | heap (`heapq`) | O(log n) |
| sorted order, ranges, "next larger key" | balanced tree / sorted list + `bisect` | O(log n) |
| everything starting with a prefix | trie | O(L + answers) |
| "are these connected?" while links arrive | union-find | ~O(1) |
| range totals or counts while values change | Fenwick tree | O(log n) |
| range minimum or maximum while values change | segment tree | O(log n) |
| relationships and paths | graph + BFS/DFS | O(V + E) |
| O(1) move/remove in the middle, given the node | doubly linked list (+ dict to find nodes) | O(1) |

Then say the trade-off out loud: memory, worst case vs average, how big n really is. For n under a few thousand, the simplest correct structure usually wins.

## Combining structures

Three combinations come up again and again:

- **Hash table + doubly linked list** = an **LRU cache**: the dict finds a key's node in O(1); the list keeps recency order so the least recently used item is always at one end. Python's `collections.OrderedDict` is exactly this pair, with `move_to_end` and `popitem(last=False)`.
- **Hash table + heap** = a priority queue whose priorities change: the dict tracks each item's current entry; stale heap entries are skipped (lazy deletion, as in Next up).
- **Hash table + queue** = per-key sliding windows: the dict finds a user's queue, the queue holds their recent timestamps in arrival order.

```python run
from collections import OrderedDict

cache = OrderedDict()
for key in ["a", "b", "c"]:
    cache[key] = key.upper()
cache.move_to_end("a")                 # "a" was just used: most recent now
print(list(cache))                     # oldest first
print(cache.popitem(last=False))       # evict the least recently used
```

> [!mistake] Evicting from the wrong end
> `popitem()` with no argument removes the **most recently** inserted item (it behaves like a stack). For least-recently-used eviction you need `popitem(last=False)`.

> [!whynot] Why not a plain dict for an LRU cache, evicting `next(iter(d))`?
> A plain dict does keep insertion order, so `next(iter(d))` is the oldest **inserted** key. But reading a key doesn't move it, and re-inserting means `del` then insert, which works but is easy to get wrong and leaves gaps that make `next(iter(d))` slower on a dict that churns. `OrderedDict` is built for reordering: `move_to_end` is O(1), and that's its whole purpose.

:::quiz
q: Which pair of structures makes an LRU cache with O(1) get and put?
- a heap and a list
+ a hash table and a doubly linked list
- a trie and a stack
- two stacks
why: The hash table finds the node; the linked list moves it to the front and evicts from the back in O(1).
:::

:::quiz
q: A leaderboard must return the top 10 of a million players after each update. Updates are far more frequent than reads. What's a reasonable design?
+ a dict of scores, and `heapq.nlargest(10, …)` when the board is read
- re-sort a list of all players after every update
- a trie keyed by score
- union-find over players with equal scores
why: Updates stay O(1); each read is O(n log 10). If reads became frequent, you'd switch to a sorted structure.
:::

:::quiz
q: Which structure answers "how many requests did this user make in the last 60 seconds?" while timestamps arrive in order?
- a heap of all timestamps
+ a deque of the user's timestamps, dropping old ones from the front
- a sorted list rebuilt each request
- a stack per user
why: Timestamps arrive in increasing order, so expired ones are always at the front.
:::

:::exercise
id: dsboss-lru
level: 4
title: An LRU cache for rendered boards
mode: python
limit: 2
---
Write a class `LRUCache(capacity)` for rendered board pages:

- `get(key)` returns the cached value or `None`. A hit makes the key the **most** recently used.
- `put(key, value)` stores or updates a value and makes it most recently used. If that exceeds `capacity`, evict the **least** recently used key.
- `stats()` returns `(hits, misses)` counted over all `get` calls.

Both must be O(1). `collections.OrderedDict` is allowed.
---starter
from collections import OrderedDict


class LRUCache:
    def __init__(self, capacity):
        pass

    def get(self, key):
        pass

    def put(self, key, value):
        pass

    def stats(self):
        pass
---test
c = LRUCache(2)
c.put("b1", "<board 1>"); c.put("b2", "<board 2>")
c.get("b1")
c.put("b3", "<board 3>")
[c.get("b2"), c.get("b1"), c.get("b3"), c.stats()]
---test
c = LRUCache(1)
c.put("a", 1); c.put("a", 2)
[c.get("a"), c.stats()]
---test
c = LRUCache(2)
c.put("a", 1); c.put("b", 2); c.put("a", 3); c.put("c", 4)
[c.get("a"), c.get("b"), c.get("c")]
---test
# efficiency: 300,000 operations on a cache of 1,000
c = LRUCache(1_000)
for i in range(150_000):
    c.put(i % 3_000, i)
    c.get((i * 7) % 3_000)
c.stats()
---hint
`self.data = OrderedDict()`. On a hit, `self.data.move_to_end(key)`. On a put, assign, then `move_to_end`.
---hint
Evict with `self.data.popitem(last=False)` while `len(self.data) > self.capacity`.
---solution
from collections import OrderedDict


class LRUCache:
    def __init__(self, capacity):
        self.capacity = capacity
        self.data = OrderedDict()
        self.hits = 0
        self.misses = 0

    def get(self, key):
        if key not in self.data:
            self.misses += 1
            return None
        self.hits += 1
        self.data.move_to_end(key)
        return self.data[key]

    def put(self, key, value):
        self.data[key] = value
        self.data.move_to_end(key)
        if len(self.data) > self.capacity:
            self.data.popitem(last=False)

    def stats(self):
        return (self.hits, self.misses)
---explain
`OrderedDict` is a hash table plus a doubly linked list, so lookup, `move_to_end` and evicting the oldest are all O(1). Updating an existing key (the third test) must also refresh its recency, which is why `put` always moves the key to the end.
---mistake
popitem\(\s*\)
`popitem()` removes the most recently used key. Evict the least recently used with `popitem(last=False)`.
---mistake
\.remove\(|\.index\(|\.pop\(\s*0\s*\)
Keeping recency in a plain list makes every access O(capacity). Let `OrderedDict` move keys in O(1).
:::

:::exercise
id: dsboss-leaderboard
level: 4
title: The team leaderboard
mode: python
limit: 3
---
Write a class `Leaderboard`:

- `add(member, points)` adds points to a member's total (a new member starts at 0).
- `top(k)` returns up to `k` `(member, total)` pairs, highest total first; ties go to the alphabetically smaller name.
- `reset(member)` removes the member from the board.

Updates must be O(1); `top(k)` may be O(n log k).
---starter
import heapq


class Leaderboard:
    def __init__(self):
        pass

    def add(self, member, points):
        pass

    def top(self, k):
        pass

    def reset(self, member):
        pass
---test
lb = Leaderboard()
lb.add("ana", 5); lb.add("ben", 7); lb.add("ana", 4); lb.add("chen", 9)
lb.top(2)
---test
lb = Leaderboard()
lb.add("zed", 3); lb.add("amy", 3); lb.add("kim", 1)
lb.reset("kim"); lb.reset("nobody")
lb.top(5)
---test
Leaderboard().top(3)
---test
# efficiency: 100,000 updates over 10,000 members, 20 reads of the top 10
lb = Leaderboard()
tops = []
for i in range(100_000):
    lb.add(f"m{(i * 7919) % 10_000}", i % 13)
    if i % 5_000 == 0:
        tops.append(lb.top(10)[0])
(tops[-1], lb.top(3))
---hint
Keep totals in a dict. `top` builds `(-total, member)` pairs and takes the k smallest with `heapq.nsmallest`.
---solution
import heapq


class Leaderboard:
    def __init__(self):
        self.totals = {}

    def add(self, member, points):
        self.totals[member] = self.totals.get(member, 0) + points

    def top(self, k):
        best = heapq.nsmallest(k, ((-t, m) for m, t in self.totals.items()))
        return [(m, -t) for t, m in best]

    def reset(self, member):
        self.totals.pop(member, None)
---explain
Updates are a dict write: O(1). `nsmallest` keeps a heap of size k while scanning the n members: O(n log k), much cheaper than sorting all of them each read. Negating the total sorts highest first while the name, compared normally, breaks ties alphabetically.
---mistake
sorted\(\s*self\.\w+|\.sort\(
Sorting every member on each read is O(n log n). A size-k heap (`heapq.nsmallest`) gets the top k in O(n log k).
:::

:::exercise
id: dsboss-first-unique
level: 3
title: The first label used only once
mode: python
limit: 2
---
Write a class `FirstUnique` over a stream of labels: `add(label)` records a use, and `first()` returns the **earliest-added** label that has been used **exactly once** so far, or `None`. Both must be amortized O(1).
---starter
from collections import deque


class FirstUnique:
    def __init__(self):
        pass

    def add(self, label):
        pass

    def first(self):
        pass
---test
f = FirstUnique()
out = []
for l in ["bug", "ux", "bug", "api", "ux"]:
    f.add(l)
    out.append(f.first())
out
---test
f = FirstUnique()
f.add("a"); f.add("a")
f.first()
---test
FirstUnique().first()
---test
# efficiency: 200,000 adds, first() after each
f = FirstUnique()
r = []
for i in range(200_000):
    f.add(i // 2)
    r.append(f.first())
(r[0], r[1], r[-1], r.count(None))
---hint
A dict counts uses; a deque holds candidates in arrival order (each label appended on its **first** use).
---hint
In `first()`, pop from the front of the deque while the front label's count is more than 1. Each label is popped at most once over the whole run.
---solution
from collections import deque


class FirstUnique:
    def __init__(self):
        self.count = {}
        self.queue = deque()

    def add(self, label):
        self.count[label] = self.count.get(label, 0) + 1
        if self.count[label] == 1:
            self.queue.append(label)

    def first(self):
        while self.queue and self.count[self.queue[0]] > 1:
            self.queue.popleft()
        return self.queue[0] if self.queue else None
---explain
Each label enters the queue once and leaves at most once, so `first()` is amortized O(1) even though a single call may pop several labels. Once a label repeats it can never be unique again, which is what makes dropping it from the front safe.
---mistake
for\s+\w+\s+in\s+self\.\w+[\s\S]*==\s*1
Scanning all labels for the first count of 1 is O(n) per call. Keep candidates in a queue and drop repeated ones from the front.
:::

:::exercise
id: dsboss-debug-lru
level: 3
title: "Debug: the cache forgets what you just used"
mode: python
debug: true
---
This session cache is meant to drop the **least** recently used session when it's full, but users who just logged in keep getting logged out. Fix it.
---starter
from collections import OrderedDict


class Sessions:
    def __init__(self, capacity):
        self.capacity = capacity
        self.data = OrderedDict()

    def touch(self, sid):
        self.data[sid] = True
        self.data.move_to_end(sid)
        if len(self.data) > self.capacity:
            self.data.popitem()

    def active(self):
        return list(self.data)
---test
s = Sessions(2)
for sid in ["s1", "s2", "s3"]:
    s.touch(sid)
s.active()
---test
s = Sessions(2)
for sid in ["s1", "s2", "s1", "s3"]:
    s.touch(sid)
s.active()
---test
s = Sessions(3)
s.touch("only")
s.active()
---hint
`move_to_end` puts the newest session at the end. Which end does `popitem()` remove from by default?
---solution
from collections import OrderedDict


class Sessions:
    def __init__(self, capacity):
        self.capacity = capacity
        self.data = OrderedDict()

    def touch(self, sid):
        self.data[sid] = True
        self.data.move_to_end(sid)
        if len(self.data) > self.capacity:
            self.data.popitem(last=False)

    def active(self):
        return list(self.data)
---explain
`popitem()` defaults to `last=True`, which removes the item just moved to the end: the session that was just used. `last=False` removes from the front, the least recently used.
:::

:::exercise
id: dsboss-pick-1
level: 3
title: "Pick: the right structure (1)"
mode: answer
placeholder: one word
---
A text editor needs to answer: "which bracket does this closing bracket match?" as the user types code. Which structure from this track tracks the currently open brackets? Answer with one word.
---answer
stack
---answer
a stack
---solution
stack
---explain
The bracket to close next is always the one opened most recently: last in, first out.
:::

:::exercise
id: dsboss-pick-2
level: 3
title: "Pick: the right structure (2)"
mode: answer
placeholder: one or two words
---
A ride-hailing service receives driver locations constantly and must, many times a second, dispatch the waiting ride request that has waited **longest among the highest-priority** requests, while new requests arrive and some are cancelled. Which structure (one or two words)?
---answer
heap
---answer
a heap
---answer
priority queue
---answer
a priority queue
---answer
min-heap
---answer
binary heap
---solution
a priority queue
---explain
Repeatedly taking the best of a changing set is a priority queue: `(priority, arrival time, request)` in a heap, with lazy deletion for cancellations.
:::

:::exercise
id: dsboss-pick-3
level: 3
title: "Pick: the right structure (3)"
mode: answer
placeholder: one or two words
---
A network monitoring tool receives "router X is now linked to router Y" messages and must answer "can X currently reach Y?" thousands of times a second. Links are never removed. Which structure?
---answer
union-find
---answer
union find
---answer
unionfind
---answer
disjoint set
---answer
disjoint-set
---answer
dsu
---answer
disjoint set union
---solution
union-find
---explain
Links only ever merge groups and queries only ask about connectivity: that's union-find, nearly O(1) per message and per question.
:::

:::exercise
id: proj-ds-12-ratelimit
level: 4
title: "Project 12: the rate limiter"
mode: python
path: dsa/rate_limiter.py
file: rate_limiter.py
limit: 3
---
Write a class `RateLimiter(limit, window)`:

- `allow(user, t)` is called for each API request at time `t` (seconds, a number; calls arrive in non-decreasing `t`). Return `True` and record the request if the user has made **fewer than** `limit` allowed requests in the half-open window `(t - window, t]`; otherwise return `False` and don't record it.
- `usage(user, t)` returns how many of the user's allowed requests fall in `(t - window, t]`.

Use a dict from user to a `deque` of their allowed request times. Drop expired times from the front. Users that go quiet shouldn't keep growing memory.
---starter
from collections import deque


class RateLimiter:
    def __init__(self, limit, window):
        pass

    def allow(self, user, t):
        pass

    def usage(self, user, t):
        pass
---test
r = RateLimiter(2, 10)
[r.allow("ana", 0), r.allow("ana", 1), r.allow("ana", 2), r.allow("ben", 2), r.allow("ana", 10), r.allow("ana", 11)]
---test
r = RateLimiter(3, 5)
for t in [0, 1, 2, 3]:
    r.allow("x", t)
[r.usage("x", 3), r.usage("x", 5), r.usage("x", 8), r.usage("nobody", 8)]
---test
r = RateLimiter(1, 1)
[r.allow("a", 0.5), r.allow("a", 1.4), r.allow("a", 1.5)]
---test
# efficiency: 300,000 requests from 1,000 users
r = RateLimiter(5, 60)
allowed = sum(r.allow(f"u{(i * 7919) % 1_000}", i / 100) for i in range(300_000))
(allowed, r.usage("u0", 2_999.99))
---hint
Write `_trim(q, t)`: while `q` is non-empty and `q[0] <= t - window`, `popleft()`.
---hint
`allow`: get (or create) the user's deque, trim it, and compare its length with `limit`.
---solution
from collections import deque


class RateLimiter:
    def __init__(self, limit, window):
        self.limit = limit
        self.window = window
        self.log = {}

    def _trim(self, q, t):
        while q and q[0] <= t - self.window:
            q.popleft()

    def allow(self, user, t):
        q = self.log.get(user)
        if q is None:
            q = self.log[user] = deque()
        self._trim(q, t)
        if len(q) >= self.limit:
            return False
        q.append(t)
        return True

    def usage(self, user, t):
        q = self.log.get(user)
        if q is None:
            return 0
        self._trim(q, t)
        if not q:
            del self.log[user]
            return 0
        return len(q)
---explain
Times arrive in order, so the expired ones are always at the front: each recorded time is appended once and popped once, making `allow` amortized O(1). A deque never holds more than `limit` times, so memory per user is bounded; deleting empty deques in `usage` keeps quiet users from piling up. This is the "sliding log" algorithm; production limiters often use a "sliding window counter" or "token bucket" to keep O(1) memory per user however large the limit is.
---mistake
\.pop\(\s*0\s*\)
`list.pop(0)` shifts the list on every expiry. Use a deque and `popleft()`.
---mistake
for\s+\w+\s+in\s+(self\.\w+\[|q\b)[\s\S]*if\s+\w+\s*>
Counting recent requests by scanning every stored time is O(limit) per call and keeps expired times around. Trim from the front of the deque instead.
:::

:::reading
- [collections.OrderedDict](https://docs.python.org/3/library/collections.html#collections.OrderedDict), including its LRU recipe.
- [functools.lru_cache](https://docs.python.org/3/library/functools.html#functools.lru_cache): the standard library's LRU cache for function results.
- [Rate limiting strategies](https://cloud.google.com/architecture/rate-limiting-strategies-techniques) in Google Cloud's architecture guide: token buckets, fixed windows and sliding windows.
:::
