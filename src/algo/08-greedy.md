---
id: algo-greedy
title: Greedy algorithms
summary: Making the locally best choice and never reconsidering, and how to tell when that's safe. The exchange argument, interval scheduling by earliest finish, merging intervals, sweep lines with a heap for room allocation, earliest-deadline-first ordering, Huffman coding, and the problems where greedy fails.
minutes: 45
requires: algo-sorting, ds-heaps, algo-dp
---
> [!project] Taskboard, step 8: booking meeting rooms
> Taskboard's calendar integration books the team's meetings into rooms. Given a day's meetings, how few rooms are needed, and which room should each meeting get? This step writes `book_rooms` with a **greedy** sweep through the meetings in start order, using a heap to find a free room in O(log n).

## Take the best-looking option, never look back

A **greedy** algorithm builds a solution one step at a time, and at each step makes the choice that looks best **right now**, without ever undoing it. No backtracking, no table of subproblems: usually a sort followed by one pass. That makes greedy algorithms fast (often O(n log n)) and short.

The catch is that "best right now" is often wrong overall. The last lesson's coin example showed it: blocks of 15, 30 and 50 minutes, target 60. Greedy grabs 50 and is stuck at 10; the answer is 30 + 30. And for whole tasks in a knapsack, "best value per hour first" can miss the best combination.

So the real skill with greedy algorithms is knowing **when** they're correct, and being able to argue it.

## Interval scheduling

One meeting room, many requested meetings `(start, end)`. Fit in as many as possible, with no overlaps. Candidate greedy rules:

- **shortest meeting first**? A short meeting can straddle two long ones that would both fit otherwise.
- **earliest start first**? One meeting from 9:00 to 17:00 blocks everything.
- **fewest conflicts first**? Plausible, but there are counterexamples, and it's slower.
- **earliest end first**: always correct.

```python run
def most_meetings(meetings):
    chosen, free_at = [], float("-inf")
    for start, end in sorted(meetings, key=lambda m: m[1]):     # earliest end first
        if start >= free_at:                                     # doesn't overlap the last chosen
            chosen.append((start, end))
            free_at = end
    return chosen

print(most_meetings([(9, 17), (9, 10), (10, 12), (11, 13), (12, 14), (14, 15)]))
```

Here meetings are half-open: one ending at 10 and another starting at 10 don't overlap. O(n log n) for the sort, then one pass.

## Why it's right: the exchange argument

The standard way to prove a greedy choice is safe is an **exchange argument**: take **any** optimal solution, and show you can swap its first choice for the greedy choice without making it worse.

For interval scheduling: let g be the meeting that ends earliest. Take any optimal schedule; let its first meeting be o. Since g ends no later than o, replacing o with g can't create an overlap with anything later in the schedule, and the count is unchanged. So some optimal schedule starts with g. Now remove g and everything overlapping it, and the same argument applies to what's left. By induction, greedy's whole schedule is optimal.

If you can't find an exchange argument, be suspicious: look for a small counterexample before trusting a greedy rule.

## Merging intervals

Busy times from several calendars: merge overlapping ones into a clean list. Sort by start; walk through, extending the current block while the next interval starts before it ends.

```python run
def merge(intervals):
    out = []
    for start, end in sorted(intervals):
        if out and start <= out[-1][1]:            # overlaps (or touches) the last block
            out[-1][1] = max(out[-1][1], end)
        else:
            out.append([start, end])
    return out

print(merge([(9, 11), (13, 14), (10, 12), (16, 18), (14, 15)]))
```

`max` matters: an interval can sit entirely inside the current block, as `(13, 14)` and `(14, 15)` show when the block touches.

## Sweep lines: how many rooms?

How many rooms do a day's meetings need? It's the largest number of meetings happening **at the same moment**. Picture a vertical line sweeping across the timeline; at each start the count goes up, at each end it goes down.

```python run
def rooms_needed(meetings):
    events = []
    for s, e in meetings:
        events.append((s, 1))       # a meeting starts
        events.append((e, -1))      # a meeting ends
    events.sort()                   # at equal times, -1 sorts before +1: ends before starts
    now = best = 0
    for _, change in events:
        now += change
        best = max(best, now)
    return best

print(rooms_needed([(9, 10), (9, 12), (10, 11), (11, 13), (12, 13)]))
```

Processing ends before starts at the same time is the half-open rule again: a room freed at 10 can be reused by a meeting starting at 10.

To also say **which** room each meeting gets, sweep through meetings by start time and keep a **min-heap** of `(end time, room)` for rooms in use; if the earliest-ending room is free by this meeting's start, reuse it. That's the project.

> [!mistake] Off-by-one at the boundaries
> Whether a meeting ending at 10:00 conflicts with one starting at 10:00 is a **business rule**, and it changes every comparison: `>=` vs `>` in interval scheduling, `<=` vs `<` in merging, and the tie order in the sweep. Decide it once (half-open `[start, end)` is the usual convention), write it down, and test the touching case explicitly.

## Deadlines: earliest deadline first

Tasks have durations and deadlines; you do them one at a time, back to back. In what order should you do them to make the **worst lateness** (finish time minus deadline, or 0 if on time) as small as possible? Sort by deadline: **earliest deadline first** (EDF). Surprisingly, durations don't matter at all.

The exchange argument: if an order has two adjacent tasks out of deadline order, swapping them doesn't make the later-deadline task any later than the earlier one used to be, so the worst lateness can't increase. Repeat until sorted.

> [!whynot] Why not shortest task first?
> **Shortest processing time first** minimizes the **average** completion time (and so the average wait), which is why it's used for things like CPU scheduling of short jobs. But it ignores deadlines: a long task due in an hour can be pushed behind many short tasks due next week. Different objectives need different greedy rules, and each rule is optimal only for its own objective. Pick the rule after you've pinned down exactly what you're minimizing.

> [!deep] Huffman coding: greedy in your zip files
> To compress text, give frequent characters short bit codes and rare ones long codes, such that no code is a prefix of another (so the bit stream decodes unambiguously). David Huffman's 1952 algorithm is greedy: put every character in a min-heap keyed by frequency; repeatedly pop the two **rarest**, merge them into a node whose frequency is their sum, and push it back. The resulting tree gives an optimal prefix code (each left edge is a 0, each right edge a 1), provably by an exchange argument: the two rarest symbols can always be siblings at the deepest level of some optimal tree. Huffman codes are a stage inside DEFLATE (zip, gzip, PNG), JPEG and MP3. Other classic greedy algorithms include Dijkstra's shortest paths and Prim's and Kruskal's minimum spanning trees, in the next lesson.

:::quiz
q: For scheduling the most non-overlapping meetings in one room, which rule is always optimal?
- shortest meeting first
- earliest start first
+ earliest end first
- latest start first
why: Ending earliest leaves the most room for everything after, by the exchange argument.
:::

:::quiz
q: What does an exchange argument show?
+ that any optimal solution can be changed to agree with the greedy choice without getting worse
- that greedy is faster than DP
- that the input is sorted
- that two solutions have the same length
why: Then the greedy choice is part of some optimal solution, and induction finishes the proof.
:::

:::quiz
q: Meetings (9, 10), (9, 12), (10, 11), (11, 13), (12, 13), half-open. How many rooms are needed?
- 1
+ 2
- 3
- 5
why: At most two meetings overlap at any moment.
:::

:::quiz
q: To minimize the worst lateness when doing tasks one after another, sort by:
- shortest duration first
- longest duration first
+ earliest deadline first
- latest deadline first
why: Durations don't matter for this objective; out-of-order deadlines can always be swapped without harm.
:::

:::quiz
q: Which of these is a problem where a natural greedy rule fails?
- interval scheduling by earliest end
- merging overlapping intervals
+ fewest calendar blocks of 15, 30 and 50 minutes for 60 minutes, taking the biggest first
- counting rooms with a sweep line
why: 50 first leaves 10, which can't be filled; DP finds 30 + 30.
:::

:::exercise
id: algo-gr-most
level: 2
title: The most meetings in one room
mode: python
limit: 2
---
Write `most_meetings(meetings)` that returns the **maximum number** of meetings `(start, end)` that fit in one room without overlapping. Meetings are half-open: one ending at 10 and one starting at 10 can both happen.
---starter
def most_meetings(meetings):
    pass
---test
most_meetings([(9, 17), (9, 10), (10, 12), (11, 13), (12, 14), (14, 15)])
---test
most_meetings([])
---test
most_meetings([(1, 5), (2, 3), (3, 4), (4, 6)])
---test
most_meetings([(1, 2), (1, 2), (1, 2)])
---test
# efficiency: 100,000 meetings
most_meetings([((i * 7919) % 50_000, (i * 7919) % 50_000 + (i % 50) + 1) for i in range(100_000)])
---hint
Sort by end time. Keep the end of the last meeting you took; take a meeting if it starts at or after that.
---solution
def most_meetings(meetings):
    count, free_at = 0, float("-inf")
    for start, end in sorted(meetings, key=lambda m: m[1]):
        if start >= free_at:
            count += 1
            free_at = end
    return count
---explain
Sorting dominates: O(n log n). Choosing the meeting that ends first always leaves at least as much of the day as any other choice, which is the exchange argument. In the third test, earliest-start would take (1, 5) and fit only 2; earliest-end takes (2, 3), (3, 4) and (4, 6).
---mistake
key\s*=\s*lambda\s+\w+\s*:\s*\w+\[\s*0\s*\]|sorted\(\s*meetings\s*\)
Sorting by start time lets one long early meeting block the day. Sort by **end** time.
:::

:::exercise
id: algo-gr-merge
level: 2
title: Merge the busy times
mode: python
limit: 2
---
Write `merge_busy(intervals)` that merges overlapping or touching intervals `(start, end)` and returns the merged list of `[start, end]` lists, sorted by start. `(9, 10)` and `(10, 11)` merge into `[9, 11]`.
---starter
def merge_busy(intervals):
    pass
---test
merge_busy([(9, 11), (13, 14), (10, 12), (16, 18), (14, 15)])
---test
merge_busy([(1, 10), (2, 3), (4, 5)])
---test
merge_busy([])
---test
merge_busy([(5, 6)])
---test
# efficiency: 100,000 intervals
r = merge_busy([((i * 7919) % 500_000, (i * 7919) % 500_000 + 3) for i in range(100_000)])
(len(r), r[:2])
---hint
Sort by start. If the next interval starts at or before the last merged block's end, extend that block's end with `max`; otherwise start a new block.
---solution
def merge_busy(intervals):
    out = []
    for start, end in sorted(intervals):
        if out and start <= out[-1][1]:
            out[-1][1] = max(out[-1][1], end)
        else:
            out.append([start, end])
    return out
---explain
After sorting by start, an interval can only overlap the most recent block, so one pass suffices: O(n log n). `max` handles intervals nested inside the current block, like `(2, 3)` inside `(1, 10)`.
---mistake
out\[\s*-1\s*\]\[\s*1\s*\]\s*=\s*end\b
Setting the block's end to the new interval's end can **shrink** it when the new interval is nested inside. Use `max`.
:::

:::exercise
id: algo-gr-rooms
level: 3
title: How many rooms?
mode: python
limit: 2
---
Write `rooms_needed(meetings)` that returns the fewest rooms needed to hold all the half-open meetings `(start, end)`. Use a sweep over start and end events.
---starter
def rooms_needed(meetings):
    pass
---test
rooms_needed([(9, 10), (9, 12), (10, 11), (11, 13), (12, 13)])
---test
rooms_needed([(1, 2), (2, 3), (3, 4)])
---test
rooms_needed([(1, 5), (1, 5), (1, 5)])
---test
rooms_needed([])
---test
# efficiency: 100,000 meetings
rooms_needed([((i * 7919) % 50_000, (i * 7919) % 50_000 + (i % 30) + 1) for i in range(100_000)])
---hint
Make events `(time, +1)` for starts and `(time, -1)` for ends, and sort them. At equal times `-1` sorts first, so a room freed at 10 is reused by a meeting starting at 10.
---hint
Walk the events keeping a running count; the answer is the largest count seen.
---solution
def rooms_needed(meetings):
    events = []
    for s, e in meetings:
        events.append((s, 1))
        events.append((e, -1))
    events.sort()
    now = best = 0
    for _, change in events:
        now += change
        if now > best:
            best = now
    return best
---explain
The number of rooms needed is the maximum number of meetings in progress at once, and the sweep computes that exactly: O(n log n) for the sort. In the second test, back-to-back meetings share one room because each end is processed before the next start at the same time.
---mistake
for\s+\w+\s+in\s+range\([^)]*\):[\s\S]*for\s+\w+\s*,\s*\w+\s+in\s+meetings
Counting overlaps at every time step (or for every pair) is far slower. Sort the start and end events once and sweep.
:::

:::exercise
id: algo-gr-lateness
level: 3
title: Least late
mode: python
---
Tasks are `(task_id, hours, deadline)`; you do them one after another starting at hour 0. A task's lateness is `max(0, finish - deadline)`. Write `schedule(tasks)` that returns `(order, worst)`: the task ids in an order that minimizes the **worst** lateness (earliest deadline first; ties by id), and that worst lateness.
---starter
def schedule(tasks):
    pass
---test
schedule([("a", 3, 6), ("b", 2, 8), ("c", 1, 9), ("d", 4, 9), ("e", 3, 14), ("f", 2, 15)])
---test
schedule([("x", 5, 2)])
---test
schedule([])
---test
schedule([("long", 10, 20), ("short", 1, 1)])
---hint
Sort by `(deadline, id)`. Walk through, adding each task's hours to the clock and tracking the largest `clock - deadline`.
---solution
def schedule(tasks):
    order, clock, worst = [], 0, 0
    for task_id, hours, deadline in sorted(tasks, key=lambda t: (t[2], t[0])):
        clock += hours
        worst = max(worst, clock - deadline)
        order.append(task_id)
    return order, worst
---explain
Earliest deadline first is optimal for worst lateness by the exchange argument: two adjacent tasks out of deadline order can be swapped without increasing the worst lateness. Starting `worst` at 0 makes "on time" count as 0 lateness. Durations don't affect the order, only the result.
---mistake
key\s*=\s*lambda\s+\w+\s*:\s*\(?\s*\w+\[\s*1\s*\]
Sorting by duration (shortest first) minimizes average completion time, not worst lateness. Sort by deadline.
:::

:::exercise
id: algo-gr-debug-start
level: 2
title: "Debug: the all-day meeting wins"
mode: python
debug: true
---
`plan_room(meetings)` should return the largest set of non-overlapping half-open meetings, as a list in the order they happen. It sorts the wrong way and lets one long meeting crowd out the rest. Fix it.
---starter
def plan_room(meetings):
    chosen, free_at = [], float("-inf")
    for start, end in sorted(meetings):
        if start >= free_at:
            chosen.append((start, end))
            free_at = end
    return chosen
---test
plan_room([(8, 18), (9, 10), (10, 11), (11, 12)])
---test
plan_room([(1, 3), (2, 4), (3, 5)])
---test
plan_room([])
---hint
`sorted(meetings)` sorts by start time. Which order does the exchange argument justify?
---solution
def plan_room(meetings):
    chosen, free_at = [], float("-inf")
    for start, end in sorted(meetings, key=lambda m: (m[1], m[0])):
        if start >= free_at:
            chosen.append((start, end))
            free_at = end
    return chosen
---explain
Earliest start takes (8, 18) first and nothing else fits. Earliest **end** first takes (9, 10), (10, 11), (11, 12). Because chosen meetings never overlap, picking them by end time also lists them in time order.
:::

:::exercise
id: algo-gr-predict
level: 1
title: "Predict: merged busy times"
mode: answer
placeholder: a list of intervals
---
What does merging `[(1, 3), (2, 6), (8, 10), (15, 18), (17, 20)]` give, treating touching or overlapping intervals as one?
---answer
[[1, 6], [8, 10], [15, 20]]
---answer
[(1, 6), (8, 10), (15, 20)]
---answer
(1, 6), (8, 10), (15, 20)
---answer
[1, 6], [8, 10], [15, 20]
---solution
[[1, 6], [8, 10], [15, 20]]
---explain
(1, 3) and (2, 6) overlap: [1, 6]. (8, 10) stands alone. (15, 18) and (17, 20) overlap: [15, 20].
:::

:::exercise
id: proj-algo-08-rooms
level: 4
title: "Project 8: booking meeting rooms"
mode: python
path: algo/rooms.py
file: rooms.py
limit: 3
---
Write `book_rooms(meetings)` where `meetings` is a list of `(meeting_id, start, end)`, half-open. Assign each meeting a room number starting from 0, using as few rooms as possible:

- Process meetings by start time (ties by meeting id).
- If any room is free at the meeting's start, give it the free room with the **lowest number**. Otherwise open a new room numbered `rooms_so_far`.

Return `(rooms_used, assignment)` where `assignment` is a dict from meeting id to room number.
---starter
import heapq


def book_rooms(meetings):
    pass
---test
book_rooms([("standup", 9, 10), ("design", 9, 12), ("1:1", 10, 11), ("retro", 11, 13), ("demo", 12, 13)])
---test
book_rooms([("a", 1, 2), ("b", 2, 3)])
---test
book_rooms([])
---test
book_rooms([("x", 1, 10), ("y", 2, 3), ("z", 4, 5)])
---test
# efficiency: 50,000 meetings
m = [(f"m{i}", (i * 7919) % 25_000, (i * 7919) % 25_000 + (i % 40) + 1) for i in range(50_000)]
used, a = book_rooms(m)
(used, a["m0"], a["m49999"])
---hint
Two heaps: `busy` holds `(end, room)` for rooms in use; `free` holds room numbers that are free.
---hint
For each meeting in start order: pop every `busy` entry whose end ≤ start and push its room onto `free`. Then take `heappop(free)` if `free` isn't empty; otherwise the new room is `rooms_used`, and increase `rooms_used`. Push `(end, room)` onto `busy`.
---solution
import heapq


def book_rooms(meetings):
    busy, free = [], []
    rooms_used, assignment = 0, {}
    for mid, start, end in sorted(meetings, key=lambda m: (m[1], m[0])):
        while busy and busy[0][0] <= start:
            _, room = heapq.heappop(busy)
            heapq.heappush(free, room)
        if free:
            room = heapq.heappop(free)
        else:
            room = rooms_used
            rooms_used += 1
        assignment[mid] = room
        heapq.heappush(busy, (end, room))
    return rooms_used, assignment
---explain
Sorting is O(n log n), and each meeting is pushed and popped on each heap at most once: O(n log n) overall. A new room is opened only when every existing room is busy at this meeting's start, so the count equals the maximum overlap, which no assignment can beat. The `free` heap makes "lowest-numbered free room" an O(log n) choice instead of a scan.
---mistake
for\s+\w+\s+in\s+range\(\s*rooms_used\s*\)
Scanning every room for a free one is O(rooms) per meeting. Keep busy rooms in a heap by end time and free rooms in a heap by number.
:::

:::reading
- [Greedy algorithms](https://ocw.mit.edu/courses/6-046j-design-and-analysis-of-algorithms-spring-2015/resources/lecture-1-course-overview-interval-scheduling/) in MIT 6.046J, lecture 1: interval scheduling and the exchange argument.
- *Algorithm Design* (Kleinberg and Tardos), chapter 4: greedy algorithms, with interval scheduling, minimizing lateness and Huffman codes.
- [Huffman coding](https://en.wikipedia.org/wiki/Huffman_coding) on Wikipedia.
:::
