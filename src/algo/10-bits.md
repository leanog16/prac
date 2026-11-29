---
id: algo-bits
title: Bits and bitmasks
summary: Working with the binary digits of an integer: the bitwise operators, flags packed into one number, the tricks behind x & (x - 1) and x & -x, XOR for finding the odd one out, representing a small set as a bitmask, enumerating every subset, and bitmask dynamic programming for problems over up to about 20 items.
minutes: 45
requires: algo-backtracking, algo-dp
---
> [!project] Taskboard, step 10: who can staff this?
> Each Taskboard member has skills (`api`, `sql`, `ui`, …). Two questions come up constantly: "which members can do a task that needs these skills?" and "what's the cheapest team that, together, covers every skill a project needs?" Stored as sets of strings, these are slow to compare. Packed into one integer per member, a skill check is a single AND, and the cheapest-team search becomes a dynamic program over bitmasks. This step builds both.

## Numbers are rows of bits

Every integer is stored as binary digits: `13` is `1101`, which is 8 + 4 + 0 + 1. Python lets you write and print numbers that way:

```python run
x = 0b1101              # binary literal: 13
print(x, bin(x), int("1101", 2))
print(x.bit_length())   # how many binary digits: 4
print(x.bit_count())    # how many of them are 1: 3 (Python 3.10+)
print(f"{x:08b}")       # padded to 8 digits: 00001101
```

The **bitwise operators** work on all the bits of their operands at once:

| Operator | Name | Each result bit is 1 when… | `0b1100` and `0b1010` |
|---|---|---|---|
| `a & b` | AND | both are 1 | `0b1000` |
| `a \| b` | OR | either is 1 | `0b1110` |
| `a ^ b` | XOR | exactly one is 1 | `0b0110` |
| `~a` | NOT | (flips every bit) | `~5` is `-6` |
| `a << k` | shift left | (moves bits up: multiplies by 2ᵏ) | `5 << 2` is `20` |
| `a >> k` | shift right | (moves bits down: divides by 2ᵏ, rounding down) | `100 >> 3` is `12` |

> [!mistake] Precedence and `~`
> In Python, `&`, `^` and `|` bind **looser** than `+` and `<<` but **tighter** than `==`, so `1 << i & x` means `(1 << i) & x` but `2 + 1 << 3` is `(2 + 1) << 3`. Don't rely on memory: put **parentheses** around every mixed expression. Also, `~x` is `-x - 1` (Python integers behave as if they had infinitely many sign bits), so `~5` is `-6`. To flip only the low 8 bits, write `~x & 0xFF`.

## Flags in one integer

A set of yes/no settings fits in one integer: give each setting its own bit. Taskboard's permissions are a classic example (Unix file permissions and feature flags work the same way):

```python run
READ, WRITE, DELETE, ADMIN = 1, 2, 4, 8     # each is a different single bit: 0001, 0010, 0100, 1000

perms = 0
perms |= READ | WRITE          # set bits: grant
print(bin(perms))

print((perms & WRITE) != 0)    # test a bit: True
print((perms & DELETE) != 0)   # False

perms &= ~WRITE                # clear a bit: revoke (AND with everything except it)
print(bin(perms))

perms ^= ADMIN                 # toggle a bit: flips whether it's set
print(bin(perms))
```

The four moves, for bit number `i` (`1 << i` is the number with only bit `i` set):

| Goal | Code |
|---|---|
| set bit `i` | `x \| (1 << i)` |
| clear bit `i` | `x & ~(1 << i)` |
| toggle bit `i` | `x ^ (1 << i)` |
| read bit `i` | `(x >> i) & 1` |

> [!mistake] Revoking with XOR
> `x ^ flag` **toggles**: if the flag wasn't set, it sets it. To remove a permission, clear it with `x & ~flag`; revoking something a user never had must leave them unchanged.

## Two tricks worth knowing

**`x & (x - 1)` clears the lowest set bit.** Subtracting 1 flips the lowest 1 to 0 and every 0 below it to 1, so ANDing with the original wipes exactly that bit:

```
x       = 101000   (40)
x - 1   = 100111   (39)
x & (x - 1) = 100000   (32): the lowest 1 is gone
```

Two uses: counting the 1 bits (repeat until `x` is 0, counting the rounds), and testing for a power of two (`x > 0 and (x & (x - 1)) == 0`: only one bit was set).

**`x & -x` isolates the lowest set bit.** In two's complement, `-x` is `~x + 1`, which flips everything above the lowest 1 and keeps that 1 and the zeros below it, so ANDing gives just that bit. It's the same trick the Fenwick tree in the Data Structures track uses to find the length of a block:

```python run
for x in [40, 12, 7, 96]:
    print(f"{x:>3} = {x:08b}   x & (x-1) = {x & (x - 1):>3}   x & -x = {x & -x:>2}")
```

## XOR: pairs cancel

XOR has three properties worth memorizing:

- `a ^ a == 0`: anything XOR itself disappears.
- `a ^ 0 == a`: zero changes nothing.
- the order and grouping don't matter (it is commutative and associative).

So XOR-ing a whole list in which every value appears **twice** except one cancels every pair and leaves the odd one out, in O(n) time and O(1) memory, with no set or dict:

```python run
def lone_id(ids):
    result = 0
    for x in ids:
        result ^= x
    return result

print(lone_id([7, 3, 9, 3, 7]))      # 7 ^ 3 ^ 9 ^ 3 ^ 7 = 9
```

The same idea finds a missing number: XOR the numbers `0` to `n` with the numbers you were given. Every number that is present appears twice and cancels, so only the missing one remains.

## A set as a bitmask

If the items are numbered `0` to `n - 1`, a **set of items** is an integer whose bit `i` says whether item `i` is in. Set operations become single operations on integers:

| Set idea | Bitmask code |
|---|---|
| empty set | `0` |
| all `n` items | `(1 << n) - 1` |
| add / remove item `i` | `s \| (1 << i)` / `s & ~(1 << i)` |
| is `i` in `s`? | `(s >> i) & 1` |
| union / intersection | `a \| b` / `a & b` |
| difference `a` minus `b` | `a & ~b` |
| is `a` a subset of `b`? | `(a & b) == a` |
| how many items? | `s.bit_count()` |

That is what makes Taskboard's skill check cheap: with `api` = bit 0, `sql` = bit 1 and `ui` = bit 2, a member with `{api, sql}` is `0b011`, and a task needing `{api, ui}` is `0b101`. The member can do the task when `(needs & member) == needs`.

Because a mask is just a number, there are exactly `2ⁿ` of them, `0` to `2ⁿ - 1`, and **counting through them visits every subset once**:

```python run
hours = [3, 5, 2]                           # three tasks

for mask in range(1 << len(hours)):         # 0 .. 7: all 2**3 subsets
    chosen = [i for i in range(len(hours)) if (mask >> i) & 1]
    print(f"{mask:03b} -> tasks {chosen}, {sum(hours[i] for i in chosen)} hours")
```

To visit every **non-empty submask** of a mask `m` (the subsets of a subset), loop `sub = m; while sub: …; sub = (sub - 1) & m`.

```python run
m = 0b1011
sub = m
while sub:
    print(f"{sub:04b}")
    sub = (sub - 1) & m
```

## Bitmask dynamic programming

When a problem is about **which items have been used so far**, with about 20 items or fewer, make the set of used items the DP **state**. There are `2ⁿ` states instead of the `n!` orderings backtracking would try. For `n = 20`: about a million states, against 2 × 10¹⁸ orderings.

**Assignment problem.** `cost[p][t]` is how many hours person `p` needs for task `t`. Give each person one task and each task to one person so the **total** hours are as small as possible.

- State: `best[mask]` = the lowest cost to hand out the tasks in `mask` to the first `mask.bit_count()` people.
- Transition: the next person, `p = mask.bit_count()`, takes any task `t` not in `mask`: `best[mask | 1 << t] = best[mask] + cost[p][t]`, keeping the minimum.
- Base case: `best[0] = 0`. Answer: `best[(1 << n) - 1]`.

```python run
from itertools import permutations

def cheapest_assignment(cost):
    n = len(cost)
    INF = float("inf")
    best = [INF] * (1 << n)
    best[0] = 0
    for mask in range(1 << n):                   # masks in increasing order: every subset of a mask comes first
        if best[mask] == INF:
            continue
        person = mask.bit_count()                # this many people already have tasks
        if person == n:
            continue
        for task in range(n):
            if not (mask >> task) & 1:           # task still free
                new = mask | (1 << task)
                total = best[mask] + cost[person][task]
                if total < best[new]:
                    best[new] = total
    return best[(1 << n) - 1]

cost = [[9, 2, 7],
        [6, 4, 3],
        [5, 8, 1]]
print(cheapest_assignment(cost))
print(min(sum(cost[p][t] for p, t in enumerate(order)) for order in permutations(range(3))))   # brute force agrees
```

The loop `for mask in range(1 << n)` works as a DP order because adding a bit always makes the number **larger**: every state is finished before anything it leads to is read. The cost is `2ⁿ × n`: about 20 million steps for `n = 20`, while 20 people and 20 tasks have 2.4 × 10¹⁸ possible assignments.

> [!whynot] Why not use a Python `set` for the state?
> A `set` of items isn't hashable (a `frozenset` is, but building one for every state is slow), and its operations cost time proportional to its size. A bitmask is one small integer: it indexes a plain list directly (`best[mask]`), unions and subset tests take one machine operation, and a million of them fit in a list. The trade-off: it only suits sets drawn from a small, fixed numbering of items (up to roughly 20 to 25 for DP; the table of `2ⁿ` entries is what runs out of room).

> [!deep] Why these tricks are everywhere
> Bits are the native language of hardware. Unix file permissions are three bits per user class (`chmod 755` is `111 101 101`). An IPv4 subnet mask like `/24` is 24 one-bits, and "is this address inside the subnet?" is `(addr & mask) == network`. A Bloom filter is a huge bit array indexed by several hashes. Chess engines keep each piece type as a 64-bit **bitboard**, one bit per square, so "squares attacked by all knights" is a handful of shifts and ORs. Python's integers have unlimited size, so a single `int` can serve as a bitset of millions of flags, though each operation then costs time proportional to its length. For truly large bitsets, libraries like NumPy and `bitarray` store raw bits compactly.

:::quiz
q: What is `0b1100 ^ 0b1010` in binary?
- `0b1000`
- `0b1110`
+ `0b0110`
- `0b1010`
why: XOR is 1 where exactly one of the bits is 1: the top bit is 1 and 1 (0), then 1 and 0 (1), then 0 and 1 (1), then 0 and 0 (0).
:::

:::quiz
q: Which expression is true exactly when bit `i` of `x` is set?
- `x & i`
- `x | (1 << i)`
+ `(x >> i) & 1`
- `x ^ (1 << i)`
why: Shifting right by `i` brings bit `i` to the bottom, and `& 1` keeps only that bit. `x & i` mixes up the bit's number with its value.
:::

:::quiz
q: What does `x & (x - 1)` do to a positive integer `x`?
- sets the lowest 0 bit
+ clears the lowest 1 bit
- clears every bit except the lowest 1
- halves x
why: Subtracting 1 turns the lowest 1 into 0 and the zeros below it into 1s, so the AND clears exactly that bit (`x & -x` is the one that keeps only the lowest 1).
:::

:::quiz
q: You list a million ids in which every id appears twice except one, and XOR them all together. Why is the result the id that appears once?
- XOR sorts the list first
+ equal values cancel (`a ^ a = 0`), zero changes nothing, and the order doesn't matter, so only the unpaired id is left
- XOR counts how many times each id appears
- it only works if the ids are powers of two
why: Each pair of equal ids XORs to 0, and XOR-ing 0 into the running result changes nothing.
:::

:::quiz
q: A bitmask DP over 20 items has how many states?
- 20
- 400
+ 2²⁰, about a million
- 20!, about 2.4 × 10¹⁸
why: Each item is in or out of the subset, so there are 2 choices per item and 2²⁰ = 1,048,576 subsets: small enough to keep in a list, unlike all the orderings.
:::

:::exercise
id: algo-bits-predict
level: 1
title: "Predict: clearing the lowest bit"
mode: answer
placeholder: a number
---
What does this print? (40 is `101000` in binary.)

```python
x = 40
print(x & (x - 1))
```
---answer
32
---solution
32
---explain
`x - 1` is 39, `100111`. ANDing with `101000` leaves `100000`, which is 32: the lowest set bit (8) was cleared.
:::

:::exercise
id: algo-bits-counts
level: 2
title: Count the ones, for every number
mode: python
limit: 2
---
Write `bit_counts(n)` that returns a list of length `n + 1` where entry `i` is the number of 1 bits in the binary form of `i` (so entry 0 is 0). Do it in O(n) in total: don't call `bin`, `bit_count` or loop over the bits of each number. Reuse earlier entries instead.

`bit_counts(5)` is `[0, 1, 1, 2, 1, 2]`.
---starter
def bit_counts(n):
    pass
---test
bit_counts(5)
---test
bit_counts(0)
---test
bit_counts(16)
---test
# efficiency: n = 500,000
r = bit_counts(500_000)
(len(r), r[-1], sum(r))
---hint
`i >> 1` is `i` without its last bit, so its count is already known (it's smaller than `i`). What does the last bit of `i` add?
---solution
def bit_counts(n):
    counts = [0] * (n + 1)
    for i in range(1, n + 1):
        counts[i] = counts[i >> 1] + (i & 1)
    return counts
---explain
The number `i` is `i >> 1` plus one more bit at the end, `i & 1`. So its count is the count of `i >> 1` (already filled, because it's smaller) plus that last bit: O(1) per entry, which makes this a small dynamic program.
---mistake
bin\(|bit_count\(|format\(
The exercise asks you to reuse earlier entries instead of converting each number: `counts[i >> 1] + (i & 1)`.
:::

:::exercise
id: algo-bits-single
level: 2
title: The id that appears once
mode: python
limit: 2
---
Taskboard's import tool lists every task id twice (once from each of two exports), except one task that is in only one export. Write `lone_id(ids)` that returns the id that appears only once, using O(n) time and O(1) extra memory: no set, dict or `Counter`. Ids are non-negative integers, and exactly one id appears once.

`lone_id([7, 3, 9, 3, 7])` is `9`.
---starter
def lone_id(ids):
    pass
---test
lone_id([7, 3, 9, 3, 7])
---test
lone_id([42])
---test
lone_id([5, 5, 6, 6, 1_000_000_007])
---test
lone_id([0, 4, 4])
---test
# efficiency: 600,001 ids
ids = list(range(1, 300_001)) * 2 + [123_456_789]
lone_id(ids)
---hint
Which operation turns a value into 0 when you apply it to the same value twice?
---solution
def lone_id(ids):
    result = 0
    for x in ids:
        result ^= x
    return result
---explain
Every id that appears twice XORs itself away (`a ^ a == 0`), and 0 changes nothing, so what's left is the lone id. One pass, one variable.
---mistake
\bset\(|\bCounter\b|\{\s*\}|\bdict\(
A set or dict needs O(n) memory. XOR needs one variable.
:::

:::exercise
id: algo-bits-debug-revoke
level: 2
title: "Debug: revoking a permission you don't have"
mode: python
debug: true
---
`revoke(perms, flag)` should remove a permission, but when a user doesn't hold the permission, `revoke` **adds** it. Fix it so revoking something the user never had changes nothing.
---starter
READ, WRITE, DELETE, ADMIN = 1, 2, 4, 8


def grant(perms, flag):
    return perms | flag


def revoke(perms, flag):
    return perms ^ flag


def has(perms, flag):
    return (perms & flag) == flag
---test
revoke(READ | WRITE, ADMIN)
---test
revoke(READ | WRITE | DELETE, WRITE)
---test
revoke(READ, READ | WRITE)
---test
has(revoke(grant(0, ADMIN), ADMIN), ADMIN)
---hint
XOR flips a bit whether or not it was set. Which operation clears a bit and leaves a cleared bit alone?
---solution
READ, WRITE, DELETE, ADMIN = 1, 2, 4, 8


def grant(perms, flag):
    return perms | flag


def revoke(perms, flag):
    return perms & ~flag


def has(perms, flag):
    return (perms & flag) == flag
---explain
`perms ^ flag` toggles: a missing bit becomes set. `perms & ~flag` keeps every bit except the ones in `flag`, so it clears what's there and does nothing otherwise.
:::

:::exercise
id: algo-bits-affordable
level: 3
title: Which task sets fit the budget?
mode: python
limit: 3
---
`hours` lists the hours each of up to 16 candidate tasks needs. Write `count_fitting(hours, budget)` that returns how many **non-empty** sets of tasks have a total of at most `budget` hours. Different sets of positions count separately, even when two tasks have the same hours. Visit every subset by counting through the bitmasks `1` to `2ⁿ - 1`.

`count_fitting([3, 5, 2], 6)` is `4`: `{3}`, `{5}`, `{2}` and `{3, 2}` (`3 + 5`, `5 + 2` and all three together are over 6).
---starter
def count_fitting(hours, budget):
    pass
---test
count_fitting([3, 5, 2], 6)
---test
count_fitting([], 10)
---test
count_fitting([4, 4], 8)
---test
count_fitting([4, 4], 7)
---test
# efficiency: 16 tasks
count_fitting([(i * 7) % 11 + 1 for i in range(16)], 40)
---hint
Loop `for mask in range(1, 1 << len(hours))`. Bit `i` of `mask` says whether `hours[i]` is in the set.
---solution
def count_fitting(hours, budget):
    n = len(hours)
    count = 0
    for mask in range(1, 1 << n):
        total = 0
        for i in range(n):
            if (mask >> i) & 1:
                total += hours[i]
        if total <= budget:
            count += 1
    return count
---explain
Counting from 1 to `2ⁿ - 1` visits every non-empty subset exactly once. Each mask costs O(n) to add up, so the whole count is O(2ⁿ × n): fine for 16 tasks (about a million steps), and hopeless for 40.
:::

:::exercise
id: algo-bits-assign
level: 4
title: Hand out one task per person
mode: python
limit: 3
---
`cost[p][t]` is the hours person `p` needs for task `t`; the matrix is `n × n`. Give every person exactly one task, and every task to exactly one person, so that the **total hours** are as small as possible. Write `cheapest_assignment(cost)` that returns that smallest total (0 for an empty matrix). It must handle `n = 15`, so trying every permutation (`15!` of them) is out: use bitmask DP over the set of tasks already handed out.

`cheapest_assignment([[9, 2, 7], [6, 4, 3], [5, 8, 1]])` is `9`: person 0 takes task 1 (2), person 1 takes task 0 (6), person 2 takes task 2 (1).
---starter
def cheapest_assignment(cost):
    pass
---test
cheapest_assignment([[9, 2, 7], [6, 4, 3], [5, 8, 1]])
---test
cheapest_assignment([[4]])
---test
cheapest_assignment([])
---test
cheapest_assignment([[1, 1], [1, 1]])
---test
cheapest_assignment([[10, 1, 10, 10], [10, 10, 1, 10], [10, 10, 10, 1], [1, 10, 10, 10]])
---test
# efficiency: 15 people and 15 tasks
cheapest_assignment([[(p * 31 + t * 17 + p * t) % 23 + 1 for t in range(15)] for p in range(15)])
---hint
State: `best[mask]`, the cheapest way to give the tasks in `mask` to the first `mask.bit_count()` people. The next person is `mask.bit_count()`.
---hint
For every `mask` whose `best` is known, try each free task `t`: `best[mask | (1 << t)] = min(that, best[mask] + cost[person][t])`.
---solution
def cheapest_assignment(cost):
    n = len(cost)
    INF = float("inf")
    best = [INF] * (1 << n)
    best[0] = 0
    for mask in range(1 << n):
        if best[mask] == INF:
            continue
        person = mask.bit_count()
        if person == n:
            continue
        for task in range(n):
            if not (mask >> task) & 1:
                new = mask | (1 << task)
                total = best[mask] + cost[person][task]
                if total < best[new]:
                    best[new] = total
    return best[(1 << n) - 1]
---explain
There are `2ⁿ` states and each tries up to `n` tasks: O(2ⁿ × n), about 500,000 steps for `n = 15`, against 1.3 trillion permutations. The number of people already served is the number of bits in the mask, so the state doesn't need to store it separately.
---mistake
permutations
Trying every permutation is `n!`: for 15 tasks that's over a trillion assignments. Use the bitmask DP.
:::

:::exercise
id: proj-algo-10-staffing
level: 4
title: "Project 10: staffing a project"
mode: python
path: algo/staffing.py
file: staffing.py
limit: 3
---
Write three functions. Skills are strings; a member is a tuple `(name, skills, daily_cost)` where `skills` is a set of skill names.

- `skill_mask(skills, universe)` returns an integer in which bit `i` is set when `universe[i]` is in the set `skills`. `universe` is a list of skill names (skills in `skills` that aren't in `universe` are ignored).
- `eligible(members, required)` returns the **sorted list of names** of the members whose skills include **every** skill in the set `required`. If `required` is empty, every member is eligible. Use masks for the check.
- `cheapest_team(members, required)` returns the smallest possible total `daily_cost` of a group of members whose combined skills cover every skill in `required` (skills outside `required` don't matter), or `-1` if no group can, or `0` if `required` is empty. Each member can be used once. Use bitmask DP over the skills in `required`; at most 12 skills are required.
---starter
def skill_mask(skills, universe):
    pass


def eligible(members, required):
    pass


def cheapest_team(members, required):
    pass
---test
skill_mask({"b", "d", "zzz"}, ["a", "b", "c", "d"])
---test
members = [("ana", {"api", "sql"}, 5), ("ben", {"ui"}, 3), ("cy", {"api", "ui", "sql"}, 9), ("di", {"sql"}, 2)]
[eligible(members, {"api", "sql"}), eligible(members, {"ui"}), eligible(members, {"ops"}), eligible(members, set())]
---test
members = [("ana", {"api", "sql"}, 5), ("ben", {"ui"}, 3), ("cy", {"api", "ui", "sql"}, 9), ("di", {"sql"}, 2)]
[cheapest_team(members, {"api", "ui", "sql"}), cheapest_team(members, {"sql"}), cheapest_team(members, {"ops"}), cheapest_team(members, set())]
---test
members = [("a", {"x"}, 4), ("b", {"y"}, 4), ("c", {"x", "y"}, 7), ("d", {"x", "y"}, 9)]
cheapest_team(members, {"x", "y"})
---test
# efficiency: 40 members, 12 required skills
members = [(f"m{i}", {f"s{(i * j) % 12}" for j in range(1, 4)}, 1 + i % 7) for i in range(40)]
(cheapest_team(members, {f"s{i}" for i in range(12)}), len(eligible(members, {"s0", "s1"})))
---hint
Number the required skills: `universe = sorted(required)`. Then each member's useful skills are one mask, and the goal is the mask with every bit set.
---hint
`best[mask]` = the cheapest cost of a group covering at least the skills in `mask`. For each member with mask `m`, update `best[mask | m]` from `best[mask] + cost`, for every `mask`.
---solution
def skill_mask(skills, universe):
    mask = 0
    for i, skill in enumerate(universe):
        if skill in skills:
            mask |= 1 << i
    return mask


def eligible(members, required):
    universe = sorted(required)
    need = skill_mask(required, universe)
    return sorted(name for name, skills, _ in members
                  if (skill_mask(skills, universe) & need) == need)


def cheapest_team(members, required):
    universe = sorted(required)
    full = (1 << len(universe)) - 1
    INF = float("inf")
    best = [INF] * (full + 1)
    best[0] = 0
    for _, skills, cost in members:
        m = skill_mask(skills, universe)
        if m == 0:
            continue
        for mask in range(full + 1):
            if best[mask] != INF and best[mask] + cost < best[mask | m]:
                best[mask | m] = best[mask] + cost
    return best[full] if best[full] != INF else -1
---explain
Each member is a mask over the required skills. `eligible` is the subset test `(mine & need) == need`. For `cheapest_team`, `best[mask]` is the cheapest group covering at least `mask`; each member can improve `best[mask | m]` for every `mask`. That's O(members × 2ᵏ) for `k` required skills: 40 × 4,096 here, instead of trying every group of members (2⁴⁰). Members with no required skills are skipped, since they cost money and add nothing.
---mistake
combinations|permutations|powerset
Trying every group of members is 2ⁿ over the **members** (40 here). Do the DP over the **skills** (at most 12) instead.
:::

:::reading
- [Bitwise operations](https://docs.python.org/3/reference/expressions.html#binary-bitwise-operations) in the Python language reference, and [`int.bit_count`](https://docs.python.org/3/library/stdtypes.html#int.bit_count) with the other integer methods.
- [Bit Twiddling Hacks](https://graphics.stanford.edu/~seander/bithacks.html) by Sean Eron Anderson: the classic collection of tricks, with explanations.
- [Bitmask DP](https://cp-algorithms.com/algebra/all-submasks.html) on cp-algorithms: iterating over submasks and the 3ⁿ bound.
- [Hacker's Delight](https://en.wikipedia.org/wiki/Hacker%27s_Delight) by Henry S. Warren: the standard book on bit manipulation.
:::
