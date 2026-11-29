---
id: ds-tries
title: Tries
summary: Prefix trees for strings, insert and lookup in O(length of the word), end-of-word markers, prefix queries and counts, autocomplete with ranked suggestions, the memory trade-off, and compressed tries (radix trees) inside routers and databases.
minutes: 35
---
> [!project] Taskboard, step 9: title autocomplete
> Typing "dep" in the search box should suggest "deploy to staging", "deploy to prod" and "dependency audit", most used first, after every keystroke. Scanning every title on each keystroke is O(n × length). This step builds `Autocomplete` on a **trie**, where finding everything that starts with a prefix costs only the prefix's length plus the answers.

## A tree of characters

A **trie** (from re*trie*val, usually said "try"), or **prefix tree**, stores strings by their characters. Each edge is a character; each node is the prefix spelled by the path from the root to it. Words that share a beginning share the path for it.

```
words: to, tea, ten, in
           (root)
          /      \
         t        i
        / \        \
       o*  e        n*
          / \
         a*  n*          * = a word ends here
```

The `*` matters: "te" is a node (a prefix of "tea" and "ten") but not a word. Every node needs an **end-of-word marker** so you can tell the two apart.

## Building one with dicts

Each node is a dict from a character to the child node, plus a flag. A small class keeps it readable:

```python run
class TrieNode:
    def __init__(self):
        self.children = {}        # char -> TrieNode
        self.is_word = False

class Trie:
    def __init__(self):
        self.root = TrieNode()

    def insert(self, word):
        node = self.root
        for ch in word:
            node = node.children.setdefault(ch, TrieNode())
        node.is_word = True

    def _walk(self, s):
        node = self.root
        for ch in s:
            node = node.children.get(ch)
            if node is None:
                return None
        return node

    def contains(self, word):
        node = self._walk(word)
        return node is not None and node.is_word

    def has_prefix(self, prefix):
        return self._walk(prefix) is not None

t = Trie()
for w in ["to", "tea", "ten", "in"]:
    t.insert(w)
print(t.contains("tea"), t.contains("te"), t.has_prefix("te"), t.contains("tent"))
```

Insert, lookup and prefix checks each take **O(L)** for a word of length L, **independent of how many words are stored**. A hash set also looks a word up in O(L) (it has to hash all L characters), but it can't answer "which words start with `te`?" without checking every word.

> [!mistake] Forgetting the end-of-word marker
> Without `is_word`, `contains("te")` finds a node and says yes, because "te" is on the path to "tea". A word exists only if its last node is marked.

## Everything under a prefix

To list every word with a prefix, walk to the prefix's node (O(L)), then traverse the subtree below it, collecting words as you pass marked nodes. That costs O(L + size of the subtree): proportional to the answers, not to the dictionary.

```python run
class TrieNode:
    def __init__(self):
        self.children = {}
        self.is_word = False

def insert(root, word):
    node = root
    for ch in word:
        node = node.children.setdefault(ch, TrieNode())
    node.is_word = True

def starting_with(root, prefix):
    node = root
    for ch in prefix:
        node = node.children.get(ch)
        if node is None:
            return []
    out, stack = [], [(node, prefix)]
    while stack:
        n, word = stack.pop()
        if n.is_word:
            out.append(word)
        for ch, child in n.children.items():
            stack.append((child, word + ch))
    return sorted(out)

root = TrieNode()
for w in ["deploy", "deps", "design", "debug", "docs"]:
    insert(root, w)
print(starting_with(root, "de"))
print(starting_with(root, "dep"))
print(starting_with(root, "x"))
```

To answer "how many words start with this prefix?" in O(L), store a **count** in each node and increment it along the path on every insert.

## Ranked autocomplete

Real autocomplete returns the **top few** suggestions, not all of them. Two common designs:

- **Search on demand**: walk to the prefix node, collect the words below it with their scores, and pick the best k with a heap (`heapq.nsmallest`). Simple, but a short prefix like "d" has a huge subtree.
- **Precompute**: store the top k words **in every node** and update those lists on insert. Queries become O(L + k), at the cost of more memory and slower inserts. Search engines do a version of this.

> [!whynot] Why not a sorted list and binary search?
> Sort the words; all words with a prefix sit in one contiguous run, found with two binary searches (`bisect`) in O(L log n). That's simple, memory-tight and often the better choice for a fixed word list. A trie wins when words are added all the time (inserting into a sorted list is O(n)), when you want per-prefix data like counts or top-k at every node, or when you match character by character as a user types, extending the walk by one step per keystroke instead of searching again.

## The memory trade-off

Tries are fast but hungry: one node per character, and in Python each node is an object with its own dict, a hundred bytes or more. A million English words have about 2–3 million trie nodes. Two classic remedies:

- **Arrays instead of dicts** when the alphabet is small and fixed (26 letters): faster, but 26 slots per node, mostly empty.
- **Compression**: collapse chains of single-child nodes into one edge labelled with a whole string.

> [!deep] Radix trees in routers, kernels and databases
> A **radix tree** (or compressed trie, Patricia trie) merges every node that has only one child into its parent, so edges carry strings like `"ploy"` instead of single characters. That cuts the node count to at most twice the number of words. Radix trees are everywhere you route by prefix: web frameworks match URL paths with them (Go's `httprouter`, many Node routers), IP routers find the **longest matching prefix** of a destination address in a routing table this way, the Linux kernel uses one to map file offsets to cached pages, and Redis Streams store their entries in one. Same idea as this lesson, tuned for memory.

:::quiz
q: Looking up a word of length L in a trie holding n words costs:
+ O(L)
- O(log n)
- O(n)
- O(n × L)
why: You follow one edge per character, whatever n is.
:::

:::quiz
q: A trie holds "tea" and "ten". Why must `contains("te")` return False?
- "te" has no node
+ the "te" node exists but isn't marked as the end of a word
- tries can't store two-letter words
- "te" was inserted with a different case
why: Every prefix of a stored word has a node; only marked nodes are words.
:::

:::quiz
q: Which question can a trie answer quickly that a hash set can't?
- is this exact word stored?
- how many words are stored?
+ which stored words start with "dep"?
- what is the longest word?
why: All words with a prefix are in the subtree below the prefix's node.
:::

:::quiz
q: What does a radix tree (compressed trie) change?
- it sorts the children of each node
+ it merges chains of single-child nodes into one edge labelled with a string
- it stores only the first letter of each word
- it replaces the trie with a hash table
why: Fewer nodes, same prefix lookups.
:::

:::exercise
id: ds-trie-basic
level: 2
title: A trie of labels
mode: python
---
Complete the `Trie` class: `insert(word)`, `contains(word)` (is this exact word stored?) and `has_prefix(prefix)` (does any stored word start with it?). Every string has a prefix `""`, so `has_prefix("")` is `True` as soon as the trie exists.
---starter
class TrieNode:
    def __init__(self):
        self.children = {}
        self.is_word = False


class Trie:
    def __init__(self):
        self.root = TrieNode()

    def insert(self, word):
        pass

    def contains(self, word):
        pass

    def has_prefix(self, prefix):
        pass
---test
t = Trie()
for w in ["bug", "backend", "backlog"]:
    t.insert(w)
[t.contains("bug"), t.contains("back"), t.has_prefix("back"), t.has_prefix("front")]
---test
t = Trie()
t.insert("")
[t.contains(""), t.has_prefix(""), t.contains("a")]
---test
t = Trie()
t.insert("ux"); t.insert("ux")
[t.contains("ux"), t.contains("u"), t.has_prefix("uxx")]
---hint
`insert`: start at the root; for each character, `node = node.children.setdefault(ch, TrieNode())`. Mark the last node.
---hint
Write a helper that walks a string and returns the node it ends at, or `None` if a character is missing. Both queries use it.
---solution
class TrieNode:
    def __init__(self):
        self.children = {}
        self.is_word = False


class Trie:
    def __init__(self):
        self.root = TrieNode()

    def insert(self, word):
        node = self.root
        for ch in word:
            node = node.children.setdefault(ch, TrieNode())
        node.is_word = True

    def _walk(self, s):
        node = self.root
        for ch in s:
            node = node.children.get(ch)
            if node is None:
                return None
        return node

    def contains(self, word):
        node = self._walk(word)
        return node is not None and node.is_word

    def has_prefix(self, prefix):
        return self._walk(prefix) is not None
---explain
All three operations walk one path of length L: O(L). The empty string ends at the root, so inserting `""` marks the root itself as a word.
:::

:::exercise
id: ds-trie-count
level: 2
title: How many titles start with this?
mode: python
limit: 2
---
Write a class `PrefixCounter` with `add(title)` and `count(prefix)`, which returns how many titles added so far start with `prefix` (adding the same title twice counts twice). `count` must be O(length of the prefix), however many titles there are.
---starter
class PrefixCounter:
    def __init__(self):
        pass

    def add(self, title):
        pass

    def count(self, prefix):
        pass
---test
c = PrefixCounter()
for t in ["fix login", "fix signup", "feature flags", "fix login"]:
    c.add(t)
[c.count("fix"), c.count("f"), c.count("fix login"), c.count("x"), c.count("")]
---test
PrefixCounter().count("a")
---test
# efficiency: 10,000 titles, then 20,000 prefix counts
c = PrefixCounter()
for i in range(10_000):
    c.add(f"t{i % 100}/{i}")
sum(c.count(f"t{k % 150}/") for k in range(20_000))
---hint
Each node stores how many added titles pass **through** it. Increment the count on every node along the path (including the root) when adding.
---hint
`count(prefix)` walks to the prefix's node and returns its count, or 0 if the walk falls off the trie.
---solution
class _Node:
    __slots__ = ("children", "count")

    def __init__(self):
        self.children = {}
        self.count = 0


class PrefixCounter:
    def __init__(self):
        self.root = _Node()

    def add(self, title):
        node = self.root
        node.count += 1
        for ch in title:
            node = node.children.setdefault(ch, _Node())
            node.count += 1

    def count(self, prefix):
        node = self.root
        for ch in prefix:
            node = node.children.get(ch)
            if node is None:
                return 0
        return node.count
---explain
`add` and `count` both cost O(L). Counting at every node means the answer is precomputed: there's no need to visit the subtree. `__slots__` is optional; it makes each node smaller, which matters when there are millions.
---mistake
startswith\(
Checking every stored title with `startswith` is O(n) per query. Keep counts in the trie's nodes.
:::

:::exercise
id: ds-trie-lcp
level: 2
title: The shared start
mode: python
---
Write `shared_prefix(titles)` that returns the longest string every title starts with (`""` if none, or if the list is empty). Insert them into a trie and walk down from the root while there's exactly one child and no title ends there.
---starter
def shared_prefix(titles):
    pass
---test
shared_prefix(["deploy staging", "deploy prod", "deploy preview"])
---test
shared_prefix(["api", "app", "apple"])
---test
shared_prefix(["same", "same"])
---test
shared_prefix(["abc", "ab"])
---test
shared_prefix([])
---test
shared_prefix(["x", "y"])
---hint
Build the trie with nested dicts, using a special key such as `"$"` to mark the end of a title.
---hint
From the root, keep going while the node has exactly one key and it isn't `"$"`. Each step adds that key's character to the answer.
---solution
def shared_prefix(titles):
    if not titles:
        return ""
    root = {}
    for t in titles:
        node = root
        for ch in t:
            node = node.setdefault(ch, {})
        node["$"] = True
    out, node = [], root
    while len(node) == 1:
        ch = next(iter(node))
        if ch == "$":
            break
        out.append(ch)
        node = node[ch]
    return "".join(out)
---explain
Building is O(total characters). The walk stops at the first branch (titles diverge) or the first end marker (a title stops, like `"ab"` in the fourth test), so it's at most the length of the shortest title. The `"$"` key only works as a marker because no character in the titles is a two-character key; a separate flag is safer in general.
:::

:::exercise
id: ds-trie-debug-prefix
level: 2
title: "Debug: half a word counts as a word"
mode: python
debug: true
---
The board's label checker says `"back"` is a known label when only `"backend"` and `"backlog"` were added. Fix `Labels` so `known(word)` is `True` only for labels that were actually added.
---starter
class Labels:
    def __init__(self):
        self.root = {}

    def add(self, word):
        node = self.root
        for ch in word:
            node = node.setdefault(ch, {})

    def known(self, word):
        node = self.root
        for ch in word:
            if ch not in node:
                return False
            node = node[ch]
        return True
---test
l = Labels()
l.add("backend"); l.add("backlog")
[l.known("backend"), l.known("back"), l.known("backlogs")]
---test
l = Labels()
l.add("ux")
[l.known("ux"), l.known("u"), l.known("")]
---hint
The walk for "back" succeeds because "back" is on the path to "backend". What marks where an added label **ends**?
---solution
class Labels:
    def __init__(self):
        self.root = {}

    def add(self, word):
        node = self.root
        for ch in word:
            node = node.setdefault(ch, {})
        node[None] = True

    def known(self, word):
        node = self.root
        for ch in word:
            if ch not in node:
                return False
            node = node[ch]
        return None in node
---explain
Every prefix of an added label has a node, so reaching a node proves nothing by itself. Marking the last node of each added label (here with the key `None`, which can never be a character) and checking for that mark fixes it.
:::

:::exercise
id: ds-trie-predict
level: 1
title: "Predict: count the nodes"
mode: answer
placeholder: a number
---
You insert `"tea"`, `"ten"`, `"to"` and `"tea"` again into an empty trie with one node per character. How many nodes does it have, **not counting the root**?
---answer
5
---answer
five
---solution
5
---explain
t, then under it e and o, then under e: a and n. That's t, e, o, a, n = 5. The second `"tea"` walks existing nodes and adds none.
:::

:::exercise
id: proj-ds-09-autocomplete
level: 3
title: "Project 9: title autocomplete"
mode: python
path: dsa/autocomplete.py
file: autocomplete.py
limit: 3
---
Write a class `Autocomplete`:

- `use(title)` records that a task title was used (created or searched for). Titles can be used many times.
- `suggest(prefix, k=3)` returns up to `k` titles starting with `prefix`, the **most used first**; ties go to the alphabetically smaller title. An empty prefix matches every title.

Use a trie: `suggest` must only look at titles under the prefix's node.
---starter
import heapq


class Autocomplete:
    def __init__(self):
        pass

    def use(self, title):
        pass

    def suggest(self, prefix, k=3):
        pass
---test
a = Autocomplete()
for t in ["deploy to prod", "deploy to staging", "deploy to staging", "dependency audit", "docs"]:
    a.use(t)
[a.suggest("dep"), a.suggest("deploy", 1), a.suggest("x")]
---test
a = Autocomplete()
for t in ["b", "a", "c", "a"]:
    a.use(t)
a.suggest("", 2)
---test
a = Autocomplete()
a.use("fix"); a.use("fix bug"); a.use("fix bug")
a.suggest("fix", 5)
---test
# efficiency: 10,000 titles, 1,000 suggestions on narrow prefixes
a = Autocomplete()
for i in range(10_000):
    a.use(f"t{i:04d}")
r = [a.suggest(f"t{k:03d}") for k in range(1_000)]
(r[0], r[-1])
---hint
Each trie node is a dict of children plus `uses`, the number of times a title ending at that node was used (0 if no title ends there).
---hint
`suggest`: walk to the prefix's node, then traverse its subtree with a stack, collecting `(-uses, title)` for every node with `uses > 0`.
---hint
`heapq.nsmallest(k, pairs)` returns the k best: most uses first (because of the minus), then alphabetical.
---solution
import heapq


class _Node:
    def __init__(self):
        self.children = {}
        self.uses = 0


class Autocomplete:
    def __init__(self):
        self.root = _Node()

    def use(self, title):
        node = self.root
        for ch in title:
            node = node.children.setdefault(ch, _Node())
        node.uses += 1

    def suggest(self, prefix, k=3):
        node = self.root
        for ch in prefix:
            node = node.children.get(ch)
            if node is None:
                return []
        found, stack = [], [(node, prefix)]
        while stack:
            n, word = stack.pop()
            if n.uses:
                found.append((-n.uses, word))
            for ch, child in n.children.items():
                stack.append((child, word + ch))
        return [w for _, w in heapq.nsmallest(k, found)]
---explain
Walking to the prefix is O(L). The traversal touches only the subtree under the prefix, and `nsmallest` picks the best k from the m titles found in O(m log k). On a broad prefix like `""` that's every title, which is why large systems precompute the top k at every node instead.
---mistake
for\s+\w+\s+in\s+self\.\w+\s*:[\s\S]*startswith|startswith
Comparing the prefix against every title is a full scan per keystroke. Walk the trie to the prefix's node and collect only below it.
:::

:::reading
- [Tries](https://ocw.mit.edu/courses/6-851-advanced-data-structures-spring-2012/resources/session-16-strings/) in MIT 6.851 Advanced Data Structures, session 16: strings.
- [bisect](https://docs.python.org/3/library/bisect.html): prefix ranges on a sorted list, the simpler alternative.
- [Radix tree](https://en.wikipedia.org/wiki/Radix_tree) on Wikipedia, with its uses in routing tables and kernels.
:::
