---
id: ds-hash
title: Hash tables
summary: How dict and set find a key in O(1), hash functions and buckets, collisions with chaining and open addressing, load factor and resizing, which values can be keys, Counter and defaultdict, and the "seen before" and "group by key" patterns.
minutes: 45
---
> [!project] Taskboard, step 5: the label index
> Boards filter tasks by label: show everything tagged `bug` **and** `backend`. Scanning every task for every filter is O(n) per click. This step builds `LabelIndex`, a dict from each label to the **set** of task ids carrying it, so a filter is a lookup and a set intersection.

## The promise: find any key in O(1)

You've used `dict` and `set` since the Python lesson, and the first lesson of this track showed that `key in d` stays fast however big `d` gets. A **hash table** is the structure behind both, and the same idea runs Java's `HashMap`, Redis, database hash indexes and every cache.

It's an array (fast indexing by position) plus a function that turns a key into a position.

## Hashing a key to a slot

A **hash function** turns a value into an integer, its **hash**. Python's built-in `hash()` is the one dict and set use:

```python run
print(hash("TB-12"))
print(hash("TB-12") == hash("TB-12"))   # same value, same hash, always (within one run)
print(hash(42), hash(42.0), hash(True), hash(1))  # equal values hash equal
```

The table is an array of **buckets** (slots). To store a key, take its hash modulo the number of buckets: that's the bucket index. To look it up later, compute the same index and look there, without searching the other buckets.

```
8 buckets                      hash("bug") % 8 = 3   →  bucket 3
 0   1   2   3     4   5   6   7
[ ] [ ] [ ] [bug] [ ] [ ] [ ] [ ]
```

A good hash function has two properties. It's **deterministic**: equal keys always produce the same hash, otherwise you'd look in the wrong bucket. And it **spreads** keys evenly, so buckets fill up evenly.

> [!note] Hashes change between runs
> Python randomizes string hashes each time the interpreter starts (`PYTHONHASHSEED`), so attackers can't craft keys that all land in one bucket. That's also why you must never store `hash()` values in a file or database, and why the order of a `set` of strings can differ from run to run.

## Collisions

Two different keys can land in the same bucket: a **collision**. With more possible keys than buckets, collisions are unavoidable. There are two classic ways to handle them.

**Chaining**: each bucket holds a small list of `(key, value)` pairs. A lookup goes to the bucket, then checks the few pairs in it.

```
bucket 3: [("bug", {12, 40}), ("ux", {7})]    ← "bug" and "ux" collided
```

**Open addressing**: every bucket holds at most one entry. On a collision, **probe** other buckets in a fixed sequence (the next one, or one chosen by a second hash) until a free one turns up. Lookups follow the same sequence until they find the key or an empty bucket. CPython's `dict` and `set` use open addressing; Java's `HashMap` uses chaining.

Either way, the lookup compares keys with `==` after the hash narrows the search, which is why a key's `__eq__` must agree with its `__hash__`.

## Load factor and resizing

The **load factor** is entries ÷ buckets. As it rises, chains get longer (or probe sequences do) and lookups slow down. So the table **resizes**: when the load factor passes a threshold (2/3 in CPython, 0.75 in Java), it allocates a bigger array, usually about double, and re-inserts every entry, because each key's bucket index depends on the number of buckets.

A resize is O(n), but it happens after the table doubles, just like a dynamic array's growth: insertion is **amortized O(1)**.

| Operation | Average | Worst case |
|---|---|---|
| `d[k]`, `k in d`, `d[k] = v`, `del d[k]` | O(1) | O(n) |
| `s.add(x)`, `x in s`, `s.remove(x)` | O(1) | O(n) |
| `a & b` (intersection) | O(min(len(a), len(b))) | |
| iterate over all keys | O(n) | |

The worst case is every key in one bucket. With a decent hash function and resizing it doesn't happen by accident, which is why "O(1)" is what people quote.

> [!deep] How CPython lays out a dict
> Since Python 3.6, a dict is two arrays. The **entries** array holds `(hash, key, value)` in insertion order, densely packed. The **index** array is the actual hash table: small integers pointing into the entries array, using open addressing with a perturbed probe sequence (it mixes in the hash's upper bits so keys with similar low bits spread out). The index array is sparse but its slots are tiny (1 byte each for small dicts), so this uses about a third less memory than storing entries in the table directly, and it's why dicts remember insertion order: iteration just walks the dense entries array. Deleting a key leaves a "dummy" marker in the index so probe sequences that passed through it still work.

## What can be a key?

A key must be **hashable**: its hash must never change while it's in the table. If it did, the key would sit in a bucket that no longer matches its hash, and lookups would miss it.

So Python only lets **immutable** built-in values be keys: `int`, `float`, `str`, `bytes`, `tuple` (if everything inside is hashable), `frozenset`, `None`. Lists, dicts and sets are mutable, so they're unhashable:

```python run
seen = set()
seen.add(("Write the API", "ana"))       # a tuple: fine
print(seen)
try:
    seen.add(["Write the API", "ana"])   # a list: rejected
except TypeError as e:
    print("TypeError:", e)
```

Your own class instances are hashable by default, hashed by identity: two different objects are different keys even if their fields are equal. If you define `__eq__`, define `__hash__` from the same fields (or use `@dataclass(frozen=True)`, which writes both).

> [!mistake] Equal values, one key
> `1`, `1.0` and `True` are equal in Python, so they hash equal and count as **one** key: `{1: "a", True: "b"}` is `{1: "b"}`. It rarely bites, but it surprises people who mix ids of different types.

## Patterns you'll use constantly

**Seen before?** Keep a set of what you've met. One pass, O(n), instead of comparing every pair.

**Look up the complement.** To find two numbers adding to a target, remember each number's position in a dict; for each new number, check whether `target - number` is already there.

```python run
def pair_with_sum(nums, target):
    where = {}                       # value -> index
    for i, n in enumerate(nums):
        if target - n in where:
            return (where[target - n], i)
        where[n] = i
    return None

# two tasks whose estimates (hours) fill an 8-hour day
print(pair_with_sum([3, 6, 2, 5], 8))
```

**Count things.** `collections.Counter` is a dict that counts:

```python run
from collections import Counter
labels = ["bug", "ux", "bug", "backend", "bug", "ux"]
counts = Counter(labels)
print(counts["bug"], counts["missing"])   # missing keys count as 0
print(counts.most_common(2))
```

**Group by a key.** `collections.defaultdict(list)` creates an empty list the first time you touch a key:

```python run
from collections import defaultdict
tasks = [("TB-1", "todo"), ("TB-2", "done"), ("TB-3", "todo")]
by_status = defaultdict(list)
for tid, status in tasks:
    by_status[status].append(tid)
print(dict(by_status))
```

> [!whynot] Why not keep a sorted list and binary search it?
> A sorted list finds a key in O(log n) and also answers range questions ("every id between 100 and 200") and keeps keys in order, which a hash table can't. But inserting into a sorted list shifts elements: O(n). Hash tables win when you only need exact-key lookups and lots of inserts. When you need order or ranges, use a sorted structure: a balanced tree (the trees lesson) or a database B-tree index.

:::quiz
q: Why must a key's hash never change while it's in a dict?
- changing hashes are slow to compute
+ the key would sit in a bucket that no longer matches its hash, so lookups would look in the wrong place
- Python would raise an error on the next resize
- dicts would lose their insertion order
why: The bucket is computed from the hash at insertion; lookups recompute it.
:::

:::quiz
q: A hash table with 8 buckets holds 6 entries. What is its load factor?
- 8/6
+ 0.75
- 6
- 2
why: Load factor = entries ÷ buckets = 6 ÷ 8.
:::

:::quiz
q: Why is insertion into a hash table O(1) amortized even though a resize is O(n)?
- resizes never copy entries
+ the table grows by a factor, so the re-insertion work averages out to a constant per insert
- only half the entries are moved
- the resize happens in the background
why: The same argument as the dynamic array's append.
:::

:::quiz
q: Which of these can be a set element?
- `[1, 2]`
- `{"a": 1}`
+ `(1, "a")`
- `{1, 2}`
why: Tuples of hashable values are hashable; lists, dicts and sets are mutable, so they aren't.
:::

:::quiz
q: What is `len({1, 1.0, True})`?
+ 1
- 2
- 3
- it raises TypeError
why: They're equal and hash equal, so the set keeps one of them.
:::

:::exercise
id: ds-hash-pair
level: 2
title: Fill an 8-hour day
mode: python
limit: 2
---
Write `pair_for(hours, target)` that returns a tuple `(i, j)` with `i < j` of two **different** positions whose estimates add up to `target`, choosing the pair whose second position `j` is as small as possible. Return `None` if there is no such pair. It must handle 200,000 estimates quickly.

`pair_for([3, 6, 2, 5], 8)` is `(1, 2)`: 6 + 2.
---starter
def pair_for(hours, target):
    pass
---test
pair_for([3, 6, 2, 5], 8)
---test
pair_for([4, 4], 8)
---test
pair_for([4], 8)
---test
pair_for([1, 2, 3], 100)
---test
# efficiency: 200,000 estimates, the only pair at the very end
h = list(range(1, 200_001))
pair_for(h, 399_999)
---hint
Walk the list once. Keep a dict from each estimate you've already seen to its position.
---hint
At position `j`, if `target - hours[j]` is in the dict, return `(that position, j)`. Check **before** you add `hours[j]` itself, so a value can't pair with itself.
---solution
def pair_for(hours, target):
    where = {}
    for j, h in enumerate(hours):
        if target - h in where:
            return (where[target - h], j)
        if h not in where:
            where[h] = j
    return None
---explain
One pass and an O(1) lookup per element: O(n) time and space. Checking before inserting stops `[4]` from pairing 4 with itself while still allowing `[4, 4]`. Keeping the first position of each value gives the smallest `i` for a given `j`.
---mistake
for\s+\w+\s+in\s+range\([^)]*\):\s*\n\s*for\s+\w+\s+in\s+range
Trying every pair is O(n²): 20 billion pairs for 200,000 estimates. Remember what you've seen in a dict and look up the complement.
:::

:::exercise
id: ds-hash-group
level: 2
title: Group tasks by assignee
mode: python
---
Write `by_assignee(tasks)` where each task is a tuple `(task_id, assignee)`. Return a dict mapping each assignee to the **list** of their task ids, in the order they appear. Tasks with assignee `None` go under the key `"unassigned"`.
---starter
def by_assignee(tasks):
    pass
---test
by_assignee([("TB-1", "ana"), ("TB-2", "ben"), ("TB-3", "ana")])
---test
by_assignee([("TB-9", None), ("TB-4", "ana"), ("TB-5", None)])
---test
by_assignee([])
---hint
`collections.defaultdict(list)` gives you an empty list for a new key. Or use `d.setdefault(key, []).append(x)`.
---hint
Convert back with `dict(...)` so the result is a plain dict.
---solution
from collections import defaultdict


def by_assignee(tasks):
    groups = defaultdict(list)
    for task_id, who in tasks:
        groups[who if who is not None else "unassigned"].append(task_id)
    return dict(groups)
---explain
One pass, O(1) per append: O(n). Dicts keep insertion order, so assignees appear in the order you first met them and each list keeps the tasks' order.
:::

:::exercise
id: ds-hash-top-label
level: 2
title: The most used label
mode: python
---
Write `top_label(labels)` that returns the label used most often in the list. If several tie, return the one that comes **first alphabetically**. Return `None` for an empty list.
---starter
def top_label(labels):
    pass
---test
top_label(["bug", "ux", "bug", "backend"])
---test
top_label(["ux", "bug", "ux", "bug"])
---test
top_label([])
---test
top_label(["solo"])
---hint
Count with `collections.Counter`. Then find the highest count.
---hint
Among the labels with that count, `min()` picks the alphabetically first.
---solution
from collections import Counter


def top_label(labels):
    if not labels:
        return None
    counts = Counter(labels)
    best = max(counts.values())
    return min(label for label, c in counts.items() if c == best)
---explain
Counting is O(n); finding the maximum and the tied labels is O(k) for k distinct labels. `most_common(1)` alone doesn't apply the alphabetical tie-break: it keeps insertion order for ties.
---mistake
most_common\(\s*1\s*\)\s*\[\s*0\s*\]\s*\[\s*0\s*\]
`most_common(1)` breaks ties by first appearance, not alphabetically. Find the top count, then the smallest label with it.
:::

:::exercise
id: ds-hash-map
level: 4
title: Build a hash map
mode: python
limit: 3
---
Write a class `HashMap` that stores key → value pairs using **separate chaining**, without using a `dict` or `set` anywhere:

- Start with 8 buckets: `self.buckets = [[] for _ in range(8)]`, each a list of `[key, value]` pairs.
- `put(key, value)` inserts or replaces. After inserting a **new** key, if the number of entries exceeds 0.75 × the number of buckets, double the buckets and re-insert every pair.
- `get(key, default=None)` returns the value or `default`.
- `remove(key)` deletes the key and returns `True`, or returns `False` if it wasn't there.
- `len(m)` is the number of entries; `m.capacity()` returns the number of buckets.

Use `hash(key) % len(self.buckets)` for the bucket index.
---starter
class HashMap:
    def __init__(self):
        self.buckets = [[] for _ in range(8)]
        self.size = 0

    def put(self, key, value):
        pass

    def get(self, key, default=None):
        pass

    def remove(self, key):
        pass

    def __len__(self):
        return self.size

    def capacity(self):
        return len(self.buckets)
---test
m = HashMap()
m.put("bug", 3); m.put("ux", 1); m.put("bug", 4)
[m.get("bug"), m.get("ux"), m.get("nope"), m.get("nope", 0), len(m)]
---test
m = HashMap()
m.put("a", 1)
[m.remove("a"), m.remove("a"), m.get("a"), len(m)]
---test
m = HashMap()
for i in range(6):
    m.put(i, i * i)
grew_at_6 = m.capacity()
m.put(6, 36)
[grew_at_6, m.capacity(), m.get(5), len(m)]
---test
m = HashMap()
m.put((1, 2), "tuple key"); m.put(None, "none key")
[m.get((1, 2)), m.get(None)]
---test
# efficiency: 100,000 puts and gets
m = HashMap()
for i in range(100_000):
    m.put(f"task-{i}", i)
(len(m), m.capacity(), sum(m.get(f"task-{i}") for i in range(0, 100_000, 7)))
---hint
Write `_bucket(key)` that returns `self.buckets[hash(key) % len(self.buckets)]`. Every method starts from it, then walks the few pairs in that bucket comparing keys with `==`.
---hint
To grow: keep the old buckets, set `self.buckets` to twice as many empty lists, then append every old pair into its new bucket. Each key's bucket changes, because the modulus did.
---solution
class HashMap:
    def __init__(self):
        self.buckets = [[] for _ in range(8)]
        self.size = 0

    def _bucket(self, key):
        return self.buckets[hash(key) % len(self.buckets)]

    def put(self, key, value):
        bucket = self._bucket(key)
        for pair in bucket:
            if pair[0] == key:
                pair[1] = value
                return
        bucket.append([key, value])
        self.size += 1
        if self.size > 0.75 * len(self.buckets):
            self._grow()

    def _grow(self):
        old = self.buckets
        self.buckets = [[] for _ in range(len(old) * 2)]
        for bucket in old:
            for pair in bucket:
                self._bucket(pair[0]).append(pair)

    def get(self, key, default=None):
        for k, v in self._bucket(key):
            if k == key:
                return v
        return default

    def remove(self, key):
        bucket = self._bucket(key)
        for i, pair in enumerate(bucket):
            if pair[0] == key:
                bucket.pop(i)
                self.size -= 1
                return True
        return False

    def __len__(self):
        return self.size

    def capacity(self):
        return len(self.buckets)
---explain
With the load factor kept under 0.75, each bucket holds about one pair on average, so `put`, `get` and `remove` are O(1) on average. Doubling keeps the total re-insertion work linear, so `put` is amortized O(1). `bucket.pop(i)` is fine here because a bucket is tiny.
---mistake
\bdict\(|\{\s*\}|=\s*\{[^}]|\bset\(
The point is to build the table yourself: use only the bucket lists, no dict or set.
---mistake
!_grow|resize|len\(\s*self\.buckets\s*\)\s*\*\s*2|\*\s*2
Without resizing, 100,000 keys in 8 buckets means chains of 12,500 pairs: every lookup is a long scan. Double the buckets when the load factor passes 0.75.
:::

:::exercise
id: ds-hash-debug-dedupe
level: 2
title: "Debug: unhashable type"
mode: python
debug: true
---
`dedupe(tasks)` should drop tasks that repeat an earlier task's **title and assignee**, keeping the first one, but it crashes with `TypeError: unhashable type: 'list'`. Fix it.
---starter
def dedupe(tasks):
    seen = set()
    out = []
    for t in tasks:
        key = [t["title"], t["assignee"]]
        if key not in seen:
            seen.add(key)
            out.append(t)
    return out
---test
dedupe([{"id": 1, "title": "API", "assignee": "ana"}, {"id": 2, "title": "API", "assignee": "ana"}, {"id": 3, "title": "API", "assignee": "ben"}])
---test
dedupe([])
---test
[t["id"] for t in dedupe([{"id": i, "title": "x", "assignee": None} for i in range(3)])]
---hint
Which built-in sequence type is immutable, and so hashable?
---solution
def dedupe(tasks):
    seen = set()
    out = []
    for t in tasks:
        key = (t["title"], t["assignee"])
        if key not in seen:
            seen.add(key)
            out.append(t)
    return out
---explain
A set stores elements by hash, so they must be hashable. A list can change after it's added, so Python refuses to hash it. A tuple of the same values is immutable and works as a key.
:::

:::exercise
id: ds-hash-predict
level: 1
title: "Predict: equal keys"
mode: answer
placeholder: a dict
---
What does this print?

```python
d = {}
d[1] = "int"
d[1.0] = "float"
d[True] = "bool"
print(d)
```
---answer
{1: 'bool'}
---answer
{1: "bool"}
---solution
{1: 'bool'}
---explain
`1 == 1.0 == True` and they hash equal, so all three assignments write the same key. The dict keeps the first key object it saw (`1`) and the last value written (`'bool'`).
:::

:::exercise
id: proj-ds-05-labels
level: 3
title: "Project 5: the label index"
mode: python
path: dsa/label_index.py
file: label_index.py
limit: 3
---
Write a class `LabelIndex`:

- `tag(task_id, label)` adds a label to a task (tagging twice is harmless).
- `untag(task_id, label)` removes it (untagging a label the task doesn't have is harmless). Don't leave empty sets behind.
- `tasks_with(label)` returns the **sorted list** of task ids with that label.
- `tasks_with_all(labels)` returns the sorted list of task ids that carry **every** label in the list. An empty list of labels matches nothing (return `[]`).
- `labels()` returns the sorted list of labels that are on at least one task.
---starter
class LabelIndex:
    def __init__(self):
        pass

    def tag(self, task_id, label):
        pass

    def untag(self, task_id, label):
        pass

    def tasks_with(self, label):
        pass

    def tasks_with_all(self, labels):
        pass

    def labels(self):
        pass
---test
ix = LabelIndex()
ix.tag(1, "bug"); ix.tag(2, "bug"); ix.tag(2, "backend"); ix.tag(3, "backend")
[ix.tasks_with("bug"), ix.tasks_with_all(["bug", "backend"]), ix.labels()]
---test
ix = LabelIndex()
ix.tag(1, "ux"); ix.tag(1, "ux")
ix.untag(1, "ux"); ix.untag(1, "ux"); ix.untag(5, "nope")
[ix.tasks_with("ux"), ix.labels()]
---test
ix = LabelIndex()
ix.tag(1, "a")
[ix.tasks_with_all([]), ix.tasks_with_all(["a", "missing"]), ix.tasks_with("missing")]
---test
# efficiency: 100,000 tags, then 300 filters
ix = LabelIndex()
for t in range(50_000):
    ix.tag(t, f"team-{t % 10}")
    ix.tag(t, "bug" if t % 3 == 0 else "feature")
r = [len(ix.tasks_with_all(["team-3", "bug"])) for _ in range(300)]
(r[0], ix.labels()[:3])
---hint
Store `self.by_label = {}`, mapping each label to a set of task ids. `setdefault(label, set()).add(task_id)` creates the set on first use.
---hint
For `tasks_with_all`, start from the **smallest** set and intersect the others into it with `&`: the work is bounded by the smallest set.
---solution
class LabelIndex:
    def __init__(self):
        self.by_label = {}

    def tag(self, task_id, label):
        self.by_label.setdefault(label, set()).add(task_id)

    def untag(self, task_id, label):
        ids = self.by_label.get(label)
        if ids is None:
            return
        ids.discard(task_id)
        if not ids:
            del self.by_label[label]

    def tasks_with(self, label):
        return sorted(self.by_label.get(label, ()))

    def tasks_with_all(self, labels):
        if not labels:
            return []
        sets = [self.by_label.get(l, set()) for l in labels]
        sets.sort(key=len)
        result = set(sets[0])
        for s in sets[1:]:
            result &= s
        return sorted(result)

    def labels(self):
        return sorted(self.by_label)
---explain
`tag` and `untag` are O(1). Intersecting from the smallest set means the work is about the size of the rarest label, not the number of tasks: a filter on a rare label stays fast however big the board is. Sorting the result costs O(k log k) for the k ids returned.
---mistake
for\s+\w+\s*,\s*\w+\s+in\s+self\.\w+\.items\(\)[\s\S]*if\s+\w+\s+in
Scanning every label's set for each query is the O(n) filter this step replaces. Look up each requested label directly and intersect.
:::

:::reading
- [Mapping types: dict](https://docs.python.org/3/library/stdtypes.html#mapping-types-dict) and [set types](https://docs.python.org/3/library/stdtypes.html#set-types-set-frozenset) in the Python library reference.
- [`__hash__`](https://docs.python.org/3/reference/datamodel.html#object.__hash__) in the Python data model: the rules for hashable objects.
- [collections: Counter and defaultdict](https://docs.python.org/3/library/collections.html).
- [Hashing](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-4-hashing/) in MIT 6.006, lecture 4.
:::
