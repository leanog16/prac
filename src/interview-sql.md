:::interview
id: where-having
kind: concept
q: What is the difference between `WHERE` and `HAVING`, and when does each run?
---
`WHERE` filters **rows** before grouping; `HAVING` filters **groups** after `GROUP BY` and aggregation. The logical order is `FROM` → `WHERE` → `GROUP BY` → `HAVING` → `SELECT` → `ORDER BY` → `LIMIT`.

So `WHERE` can't reference an aggregate (`WHERE COUNT(*) > 5` is an error: the counts don't exist yet), and `HAVING` is where conditions on aggregates go. A condition on a plain column can go in either, but belongs in `WHERE`: filtering rows before grouping means less work for the aggregation.

```sql
SELECT dept_id, AVG(salary)
FROM employees
WHERE hire_date >= '2020-01-01'   -- rows
GROUP BY dept_id
HAVING COUNT(*) >= 3;              -- groups
```
:::

:::interview
id: null-not-in
kind: debugging
q: "`SELECT * FROM customers WHERE id NOT IN (SELECT customer_id FROM orders)` returns no rows, but I know some customers have never ordered." What's going on?
---
At least one `orders.customer_id` is **NULL**. `x NOT IN (a, b, NULL)` means `x <> a AND x <> b AND x <> NULL`, and `x <> NULL` is **unknown**, so the whole condition is never true and every row is filtered out (three-valued logic).

Fixes:
- `NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id)`: unaffected by NULLs, and usually optimized as an anti-join.
- A `LEFT JOIN orders o ON o.customer_id = c.id WHERE o.customer_id IS NULL`.
- Or filter the subquery: `... NOT IN (SELECT customer_id FROM orders WHERE customer_id IS NOT NULL)`.

The general lesson: prefer `NOT EXISTS` over `NOT IN` whenever the subquery's column is nullable.
:::

:::interview
id: join-types
kind: concept
q: Explain inner, left, right, full outer and cross joins. When would you use a self join?
---
- **Inner**: only row pairs that satisfy the join condition.
- **Left (outer)**: every row of the left table; columns from the right are NULL where there's no match. Right join is the mirror image (usually rewritten as a left join for readability).
- **Full outer**: every row from both sides, NULL-filled where either has no match.
- **Cross**: every combination (the Cartesian product); useful to generate grids such as every date × every product.

A **self join** joins a table to itself under two aliases, for relationships inside one table: an employee and their manager (`employees e JOIN employees m ON e.manager_id = m.emp_id`), or pairs of rows to compare (consecutive events, duplicate detection).

A classic trap: putting a condition on the right table in `WHERE` after a left join (`WHERE o.status = 'paid'`) silently turns it back into an inner join, because unmatched rows have NULL there. Put such conditions in the `ON` clause.
:::

:::interview
id: second-highest
kind: coding
q: Given a table `employees(emp_id, dept_id, salary)`, write a query for the second-highest distinct salary, returning NULL if there isn't one. Then generalize to the N-th highest per department.
---
Second highest overall:

```sql
SELECT MAX(salary) AS second_highest
FROM employees
WHERE salary < (SELECT MAX(salary) FROM employees);
```

`MAX` over an empty set returns NULL, which handles the "no second salary" case. (`ORDER BY salary DESC LIMIT 1 OFFSET 1` returns **no row** rather than NULL, and needs `DISTINCT` to handle ties.)

N-th highest per department with a window function:

```sql
SELECT dept_id, salary
FROM (
  SELECT dept_id, salary,
         DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rnk
  FROM employees
) ranked
WHERE rnk = 3;
```

`DENSE_RANK` gives equal salaries the same rank without gaps, which matches "N-th highest **distinct** salary". `ROW_NUMBER` would pick an arbitrary one of the ties; `RANK` would leave gaps after ties.
:::

:::interview
id: index-choice
kind: scenario
q: A query `SELECT * FROM tasks WHERE board_id = ? AND status = 'open' ORDER BY created_at DESC LIMIT 20` is slow on a table with 50 million rows. How do you approach it?
---
1. **Measure**: run `EXPLAIN` (or `EXPLAIN ANALYZE`) to see whether it scans the table, which index it uses and where time goes.
2. **Index for the access pattern**: a composite index on `(board_id, status, created_at)`. Equality columns first, then the sort column, lets the database jump to the board's open tasks already in `created_at` order and stop after 20 rows, with no sort step.
3. **Consider covering**: if only a few columns are needed, select those instead of `*` and include them in the index (or `INCLUDE` them in PostgreSQL) so the query never touches the table.
4. **Check selectivity and stats**: if most rows are open, `status` adds little; `(board_id, created_at)` may be enough. Make sure statistics are up to date so the planner picks the index.
5. **Pagination**: for deep pages, switch from `OFFSET` to keyset pagination (`WHERE created_at < :last_seen ORDER BY created_at DESC LIMIT 20`), because `OFFSET 100000` still reads and discards 100,000 rows.

Mention the cost: every index slows writes and uses storage, so add the one the workload needs, not one per column.
:::

:::interview
id: window-vs-group
kind: concept
q: When would you use a window function instead of `GROUP BY`?
---
`GROUP BY` collapses each group into **one row**. A window function computes a value over a set of related rows but **keeps every row**. Use a window function when you need per-row detail alongside a group-level value:

- each employee's salary next to their department's average (`AVG(salary) OVER (PARTITION BY dept_id)`);
- ranking within a group (`ROW_NUMBER`, `RANK`, `DENSE_RANK`);
- running totals and moving averages (`SUM(amount) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)`);
- comparing with the previous or next row (`LAG`, `LEAD`) for gaps, deltas and streaks.

Window functions run after `WHERE`, `GROUP BY` and `HAVING`, so to filter on a window result you wrap the query in a subquery or CTE.
:::

:::interview
id: normalization
kind: design
q: What problems does normalization solve, and when would you deliberately denormalize?
---
Normalization stores each fact **once**, which prevents **anomalies**: an update anomaly (a customer's address stored on every order, changed on some rows but not others), an insert anomaly (can't record a product until it's been ordered) and a delete anomaly (deleting the last order loses the customer). In practice, third normal form means every non-key column depends on the key, the whole key, and nothing but the key.

You denormalize deliberately when **reads** dominate and joins are the bottleneck: storing a `comment_count` on posts, copying the customer's name onto an invoice (which should also preserve the name *as it was* when invoiced), building reporting tables or materialized views. The cost is that you now own keeping the copies in sync (triggers, application code, or rebuild jobs), so do it for measured hot paths, keep the normalized source of truth, and document which copy wins.
:::

:::interview
id: transactions-isolation
kind: concept
q: What does ACID mean, and what problems do isolation levels protect against?
---
**Atomicity** (all of a transaction or none), **Consistency** (constraints hold before and after), **Isolation** (concurrent transactions don't see each other's partial work, to a chosen degree) and **Durability** (committed data survives a crash).

Isolation levels trade safety for concurrency:
- **Read uncommitted** allows **dirty reads** (seeing another transaction's uncommitted changes).
- **Read committed** (PostgreSQL's default) prevents dirty reads but allows **non-repeatable reads**: reading the same row twice may give different values.
- **Repeatable read** (MySQL InnoDB's default) keeps rows you read stable; depending on the engine, **phantoms** (new rows matching your WHERE) may still appear.
- **Serializable** behaves as if transactions ran one at a time, at the cost of blocking or aborting conflicting ones.

A typical bug at weaker levels is a **lost update**: two requests read a balance, both add to it, both write, and one addition disappears. Fix with an atomic `UPDATE ... SET balance = balance + :x`, `SELECT ... FOR UPDATE`, or optimistic locking with a version column.
:::

:::interview
id: dedupe
kind: coding
q: A table `signups(id, email, created_at)` has duplicate rows for the same email. Delete the duplicates, keeping the earliest signup for each email.
---
With a window function to rank rows per email:

```sql
DELETE FROM signups
WHERE id IN (
  SELECT id FROM (
    SELECT id,
           ROW_NUMBER() OVER (PARTITION BY email ORDER BY created_at, id) AS rn
    FROM signups
  ) ranked
  WHERE rn > 1
);
```

`ORDER BY created_at, id` makes the choice deterministic when two rows share a timestamp. Before running it in production: run the inner `SELECT` first to see what will be deleted, do it inside a transaction, consider whether emails should be compared case-insensitively (`LOWER(email)`), and then add a `UNIQUE` constraint (on `LOWER(email)` if needed) so duplicates can't come back.
:::

:::interview
id: recursive-cte
kind: scenario
q: Employees have a `manager_id`. How do you list everyone in a given manager's reporting chain, at every level?
---
A **recursive CTE**: an anchor query selects the starting rows, and a recursive part joins back to the CTE to add the next level until no new rows appear.

```sql
WITH RECURSIVE chain AS (
  SELECT emp_id, first_name, manager_id, 1 AS depth
  FROM employees
  WHERE manager_id = :boss_id
  UNION ALL
  SELECT e.emp_id, e.first_name, e.manager_id, c.depth + 1
  FROM employees e
  JOIN chain c ON e.manager_id = c.emp_id
)
SELECT * FROM chain ORDER BY depth, emp_id;
```

If the data could contain a cycle (a bad edit making someone their own indirect manager), guard against infinite recursion: cap the depth (`WHERE c.depth < 50`), or track the path and stop when an id repeats. For very large, frequently queried hierarchies, alternatives are a closure table or materialized paths.
:::
