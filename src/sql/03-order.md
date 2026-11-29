---
id: sql-order
title: Sorting & limiting
summary: ORDER BY with multiple keys and directions, where NULLs land, LIMIT/OFFSET pagination, and top-N queries.
minutes: 20
---
> [!project] Taskboard, step 3: what's been waiting longest?
> Reports need a predictable order. In this lesson you'll list the oldest unfinished work and sort the open tasks the way the board shows them.

## ORDER BY

Rows come back in no guaranteed order unless you ask. `ORDER BY` sorts the result:

```sql run
SELECT name, price FROM products ORDER BY price;
```

`ASC` (ascending) is the default; add `DESC` for descending:

```sql run
SELECT name, price FROM products ORDER BY price DESC;
```

## Multiple sort keys

List several keys separated by commas. The second key only breaks ties in the first, the third breaks ties in the second, and so on. **Each key has its own direction.**

```sql run
SELECT dept_id, first_name, salary
FROM employees
ORDER BY dept_id ASC, salary DESC;
```

> [!warn] DESC applies to one column
> `ORDER BY a, b DESC` sorts `a` ascending and only `b` descending. People often expect the `DESC` to apply to both.

## Sorting by expressions, aliases and positions

You can sort by any expression, by a `SELECT` alias (since `ORDER BY` runs after `SELECT`), or by column position:

```sql run
SELECT name, price * stock AS stock_value
FROM products
ORDER BY stock_value DESC;
```

```sql run
SELECT first_name, last_name FROM employees ORDER BY LENGTH(last_name), last_name;
```

`ORDER BY 2` (sort by the second selected column) works too, but it's fragile: reorder the SELECT list and the sort silently changes.

## Where do NULLs go?

In SQLite and MySQL, NULLs sort **first** in ascending order (they're treated as smaller than any value). PostgreSQL and Oracle put them **last**. Be explicit with `NULLS FIRST` / `NULLS LAST` (supported by SQLite 3.30+ and PostgreSQL):

```sql run
SELECT first_name, gpa FROM students ORDER BY gpa DESC NULLS LAST;
```

## Text sorting

Text sorts by character code by default, so uppercase letters come before lowercase (`'Z' < 'a'`). For case-insensitive ordering: `ORDER BY name COLLATE NOCASE` (SQLite) or `ORDER BY LOWER(name)`.

## LIMIT and OFFSET

`LIMIT n` keeps the first `n` rows *after sorting*; `OFFSET k` skips `k` rows first. Together they implement pagination: page `p` (starting at 1) with page size `s` is `LIMIT s OFFSET (p - 1) * s`.

```sql run
-- the three most expensive products
SELECT name, price FROM products ORDER BY price DESC LIMIT 3;
```

```sql run
-- "page 2" of products by name, 5 per page
SELECT name FROM products ORDER BY name LIMIT 5 OFFSET 5;
```

> [!exam] Ties at the cutoff
> "Top 3 salaries" with `LIMIT 3` gives exactly 3 rows even if the 3rd and 4th tie. If ties should all be included, you need a window function (`RANK()`), covered later. Also: `LIMIT` without `ORDER BY` gives you *some* rows, not the "first" ones.

Other databases spell it differently: `SELECT TOP 3` (SQL Server), `FETCH FIRST 3 ROWS ONLY` (standard SQL, PostgreSQL, Oracle 12c+).

## Worked example: a sort that's fully determined

Sorting by price alone looks fine until two products share a price. Then the database may return them in **any** order, and the order can change from run to run. That makes reports flicker and tests flaky.

```sql run
SELECT name, category, price FROM products ORDER BY category;
```

Several products share each category, so the order *within* a category is arbitrary. Add a **tie-breaker**:

```sql run
SELECT name, category, price FROM products ORDER BY category, price DESC, name;
```

Read it as: "by category A→Z; inside a category, most expensive first; if prices tie, alphabetical by name". The last key should be something unique (a name or an id), so no two rows ever tie completely.

> [!plain] In plain English
> `ORDER BY` runs near the very end, after filtering, so it can use aliases from `SELECT`. `LIMIT` then keeps the first N rows of that sorted result. LIMIT without ORDER BY means "any N rows".

## Pagination, the right way

`LIMIT 10 OFFSET 20` gives "page 3" of 10 rows. It's simple, but the database still reads and throws away the first 20 rows, so deep pages get slow on big tables. Production APIs often use **keyset pagination** instead: remember the last value you showed and ask for rows after it:

```sql run
SELECT product_id, name FROM products WHERE product_id > 5 ORDER BY product_id LIMIT 5;
```

> [!whynot] Why not paginate with `LIMIT 20 OFFSET 100000`?
> `OFFSET` doesn't skip rows for free: the database still finds and sorts the first 100,020 rows, then throws away 100,000 of them, so every page is slower than the last. Rows inserted or deleted between requests also shift everything, so users see duplicates or miss items. **Keyset pagination** remembers the last row's sort key and asks for the next ones after it: `WHERE (created_at, id) < (?, ?) ORDER BY created_at DESC, id DESC LIMIT 20`. With an index on those columns, page 5,000 costs the same as page 1. The trade-off is that you can't jump straight to page 300.

> [!deep] How ORDER BY … LIMIT can avoid sorting at all
> Sorting a large result is expensive: O(n log n), possibly spilling to disk. But an index is already a sorted structure. If there's an index on the `ORDER BY` columns (after any equality filters), the database can **walk the index in order** and stop as soon as it has `LIMIT` rows: no sort step. When it can't, a smart engine still avoids a full sort for `ORDER BY … LIMIT k` by keeping only the best k rows in a heap as it scans, the "top-N" optimization. In SQLite, `EXPLAIN QUERY PLAN` shows `USE TEMP B-TREE FOR ORDER BY` when it has to sort; its absence means an index supplied the order.

## Common mistakes

> [!mistake] `DESC` applies to one column only
> `ORDER BY price, stock DESC` sorts price **ascending** and stock descending. Write `DESC` after every key that should be descending.

> [!mistake] LIMIT without a total order
> "Top 3 most expensive" with ties at third place returns an arbitrary winner. Decide the tie-breaker deliberately.

:::quiz
q: `ORDER BY dept_id, salary DESC` sorts…
- both columns descending
+ dept_id ascending, then salary descending within each dept
- salary descending, then dept_id ascending
- by dept_id only; salary is ignored
why: Each sort key has its own direction; ASC is the default.
:::

:::quiz
q: In SQLite, where do NULLs appear in `ORDER BY gpa ASC`?
+ First
- Last
- They're excluded
- Random positions
why: SQLite treats NULL as smaller than any value. Use NULLS LAST to change that.
:::

:::quiz
q: Which query returns rows 21–30 of a sorted list?
- `LIMIT 20 OFFSET 10`
+ `LIMIT 10 OFFSET 20`
- `LIMIT 30 OFFSET 20`
- `OFFSET 20 LIMIT 30`
why: Skip 20 rows (OFFSET 20), then take 10 (LIMIT 10).
:::

:::quiz
q: Why can you use a SELECT alias in ORDER BY but not (portably) in WHERE?
- ORDER BY is processed before SELECT
+ ORDER BY is processed after SELECT computes the aliases; WHERE runs before
- Aliases only work for numeric columns
- It's a SQLite-only quirk
why: Logical order: FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY, LIMIT.
:::

:::exercise
id: ord-price-asc
level: 1
title: Cheapest first
ordered: true
---
List product `name` and `price`, cheapest first. (For equal prices, order doesn't matter.)
---solution
SELECT name, price FROM products ORDER BY price;
:::

:::exercise
id: ord-newest-hires
level: 1
title: Newest hires
ordered: true
---
Show `first_name`, `last_name`, `hire_date` for all employees, most recently hired first.
---solution
SELECT first_name, last_name, hire_date FROM employees ORDER BY hire_date DESC;
:::

:::exercise
id: ord-top3-gpa
level: 2
title: Top three GPAs
ordered: true
---
Return `first_name`, `last_name` and `gpa` of the three students with the highest GPA, highest first.
---hint
NULLs sort first in ascending order in SQLite. In descending order, where do they go?
---solution
SELECT first_name, last_name, gpa FROM students ORDER BY gpa DESC LIMIT 3;
:::

:::exercise
id: ord-multi
level: 2
title: Department roster
ordered: true
---
List `dept_id`, `last_name`, `first_name` for employees **that have a department**, sorted by `dept_id` ascending, then by `last_name` alphabetically.
---solution
SELECT dept_id, last_name, first_name FROM employees WHERE dept_id IS NOT NULL ORDER BY dept_id, last_name;
:::

:::exercise
id: ord-mixed-dir
level: 2
title: Seniors first, best GPAs first
ordered: true
---
Show `first_name`, `year`, `gpa` for all students with a known GPA, ordered by `year` **descending** and then `gpa` **descending**, breaking any remaining ties by `first_name` alphabetically.
---solution
SELECT first_name, year, gpa FROM students WHERE gpa IS NOT NULL ORDER BY year DESC, gpa DESC, first_name;
:::

:::exercise
id: ord-page3
level: 3
title: Page three
ordered: true
---
Customers are shown 4 per page, sorted by `name`. Return the `customer_id` and `name` of everyone on **page 3**.
---hint
Page p with size s: `LIMIT s OFFSET (p - 1) * s`.
---solution
SELECT customer_id, name FROM customers ORDER BY name LIMIT 4 OFFSET 8;
:::

:::exercise
id: ord-expr
level: 3
title: Biggest stockpiles by value
ordered: true
---
Show each product's `name` and `stock_value` (price × stock), largest value first. Only include the top 5.
---solution
SELECT name, price * stock AS stock_value FROM products ORDER BY stock_value DESC LIMIT 5;
:::

:::exercise
id: ord-nulls-last
level: 3
title: GPA leaderboard, missing at the bottom
ordered: true
---
List every student's `first_name` and `gpa` from lowest GPA to highest, but students **without** a GPA must appear at the **end**. Break ties by `first_name`.
---hint
`NULLS LAST`, or sort first by `gpa IS NULL` (0 before 1).
---solution
SELECT first_name, gpa FROM students ORDER BY gpa ASC NULLS LAST, first_name;
:::

:::exercise
id: ord-second-highest
level: 4
title: Runner-up salary
---
Return the **second-highest distinct salary** in the company as a single value. (If two people tied for first, the runner-up is the next lower amount.)
---hint
`SELECT DISTINCT salary … ORDER BY … LIMIT 1 OFFSET 1`
---solution
SELECT DISTINCT salary FROM employees ORDER BY salary DESC LIMIT 1 OFFSET 1;
:::

:::exercise
id: proj-sql-03-premium
level: 2
title: "Project 3: the oldest open tasks"
ordered: true
path: db/reports/03-oldest-open.sql
---
Show the `title`, `created_on` and `status` of the **5 oldest** tasks that are not `done`, oldest first. Break ties alphabetically by title.
---solution
SELECT title, created_on, status FROM tasks WHERE status <> 'done' ORDER BY created_on, title LIMIT 5;
:::

:::exercise
id: proj-sql-03-catalog-order
level: 2
title: "Project 3b: the board view"
ordered: true
path: db/reports/03-board-view.sql
---
List every task that is not `done` as `board_id`, `priority`, `title`, sorted by board (lowest id first), then priority (1 first), then title.
---solution
SELECT board_id, priority, title FROM tasks WHERE status <> 'done' ORDER BY board_id, priority, title;
:::

:::reading
- [ORDER BY](https://www.sqlite.org/lang_select.html#orderby) and [LIMIT](https://www.sqlite.org/lang_select.html#limitoffset) in the SQLite SELECT documentation.
- [Sorting rows](https://www.postgresql.org/docs/current/queries-order.html) and [LIMIT and OFFSET](https://www.postgresql.org/docs/current/queries-limit.html) in the PostgreSQL manual.
- [We need tool support for keyset pagination](https://use-the-index-luke.com/no-offset), Markus Winand on why OFFSET pagination hurts.
:::
