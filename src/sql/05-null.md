---
id: sql-null
title: NULL & three-valued logic
summary: Why NULL isn't a value, how TRUE/FALSE/UNKNOWN combine, and the classic traps with NOT IN, COUNT and DISTINCT.
minutes: 20
---
> [!project] Taskboard, step 5: the gaps
> Some tasks have no assignee, no due date or no estimate, and guests aren't on any team. Those NULLs silently drop out of naive queries. This lesson's project finds them and labels them.

## NULL means "unknown"

`NULL` is not zero, not an empty string, and not false. It's a marker meaning "no value here / unknown". Because the value is unknown, almost every operation involving NULL produces NULL:

```sql run
SELECT NULL + 1, NULL || 'x', NULL = NULL, NULL <> 1, 0 = '', '' IS NULL;
```

(SQLite displays `NULL = NULL` as NULL. Logically that's **UNKNOWN**.)

## Three-valued logic

SQL conditions have three outcomes: **TRUE**, **FALSE**, **UNKNOWN**. `WHERE`, `HAVING` and `ON` keep a row only if the condition is TRUE.

| AND | TRUE | FALSE | UNKNOWN |
|---|---|---|---|
| **TRUE** | TRUE | FALSE | UNKNOWN |
| **FALSE** | FALSE | FALSE | FALSE |
| **UNKNOWN** | UNKNOWN | FALSE | UNKNOWN |

| OR | TRUE | FALSE | UNKNOWN |
|---|---|---|---|
| **TRUE** | TRUE | TRUE | TRUE |
| **FALSE** | TRUE | FALSE | UNKNOWN |
| **UNKNOWN** | TRUE | UNKNOWN | UNKNOWN |

`NOT UNKNOWN` is still UNKNOWN. The intuition: if the unknown value could flip the answer, the answer is unknown; if it couldn't (FALSE AND anything, TRUE OR anything), the answer is known.

## Trap 1: a filter and its negation don't cover every row

```sql run
SELECT
  (SELECT COUNT(*) FROM students) AS total,
  (SELECT COUNT(*) FROM students WHERE gpa >= 3.0) AS at_least_3,
  (SELECT COUNT(*) FROM students WHERE NOT (gpa >= 3.0)) AS below_3;
```

The two groups don't add up to the total: students with a NULL GPA are in neither. If you want them, say so: `WHERE gpa < 3.0 OR gpa IS NULL`.

## Trap 2: NOT IN with a NULL in the list

`x NOT IN (1, 2, NULL)` expands to `x <> 1 AND x <> 2 AND x <> NULL`. The last part is UNKNOWN, so the whole thing can never be TRUE. **The query returns nothing.**

```sql run
SELECT COUNT(*) FROM employees WHERE emp_id NOT IN (1, 2, NULL);
```

This bites hardest with subqueries. "Employees who don't manage anyone" via `NOT IN (SELECT manager_id …)` returns *zero rows*, because the CEO's `manager_id` is NULL:

```sql run
SELECT first_name FROM employees
WHERE emp_id NOT IN (SELECT manager_id FROM employees);
```

Fix it by filtering NULLs out of the subquery, or (better) use `NOT EXISTS`, which doesn't have this problem:

```sql run
SELECT first_name FROM employees
WHERE emp_id NOT IN (SELECT manager_id FROM employees WHERE manager_id IS NOT NULL);
```

> [!exam] Must-know
> `NOT IN` + a subquery that can return NULL = empty result. This shows up on exams and in production bugs alike.

## Trap 3: aggregates skip NULLs

`COUNT(*)` counts rows. `COUNT(col)` counts **non-NULL** values in `col`. `SUM`, `AVG`, `MIN`, `MAX` all ignore NULLs.

```sql run
SELECT COUNT(*) AS rows_, COUNT(gpa) AS with_gpa, COUNT(major) AS with_major,
       AVG(gpa) AS avg_known, SUM(gpa) / COUNT(*) AS avg_treating_null_as_0
FROM students;
```

`AVG(gpa)` averages only the known GPAs. Whether that's "right" depends on what you mean; just know which one you're computing. `SUM` over zero non-NULL rows is NULL, not 0 (use `TOTAL()` in SQLite or `COALESCE(SUM(x), 0)`).

## Trap 4: DISTINCT, GROUP BY and UNION treat NULLs as equal

Even though `NULL = NULL` is unknown, grouping operations lump all NULLs together into one group:

```sql run
SELECT major, COUNT(*) FROM students GROUP BY major;
```

## Tools for working with NULL

| Tool | Use |
|---|---|
| `IS NULL`, `IS NOT NULL` | test for NULL |
| `COALESCE(a, b, …)` | first non-NULL value (defaults) |
| `NULLIF(a, b)` | NULL when a = b |
| `a IS b` / `a IS NOT b` | NULL-safe equality / inequality in SQLite (`IS NOT DISTINCT FROM` / `IS DISTINCT FROM` in standard SQL) |
| `NULLS FIRST/LAST` | control sort position |

```sql run
SELECT NULL IS NULL, 1 IS 1, NULL IS 1, 1 IS NOT NULL;
```

## Worked example: finding where NULLs hide

Before trusting any report, check which columns contain NULLs. One query per table answers it, because `COUNT(column)` skips NULLs while `COUNT(*)` counts rows:

```sql run
SELECT COUNT(*)            AS customers,
       COUNT(email)        AS with_email,
       COUNT(*) - COUNT(email) AS missing_email
FROM customers;
```

Now see how a "simple" filter goes wrong:

```sql run
SELECT COUNT(*) FROM customers WHERE email LIKE '%@example.com';
```

```sql run
SELECT COUNT(*) FROM customers WHERE NOT (email LIKE '%@example.com');
```

The two counts don't add up to the total. The customers with a NULL email are in **neither** result, because `NULL LIKE …` is *unknown*, and so is `NOT unknown`. When you need them, ask for them explicitly with `OR email IS NULL`.

> [!plain] In plain English
> NULL isn't zero and isn't an empty string. It means "we don't know". Any comparison with something unknown is itself unknown, and `WHERE` only keeps rows where the test is definitely true.

## Choosing a replacement value

`COALESCE(column, fallback)` replaces NULL for **display**. Pick fallbacks that can't be mistaken for real data: `'(no email)'` is clearly a placeholder; `''` or `0` might be real values.

> [!whynot] Why not just avoid NULL and use a placeholder like 0, '' or 1900-01-01?
> Placeholders look simpler, but they lie to every query that doesn't know about them: `AVG(salary)` counts the zeros, `MIN(hire_date)` returns 1900, and `''` and "unknown" become indistinguishable. NULL is the one value aggregates and constraints understand as "missing". The better habit is to decide, per column, whether missing is possible: if not, declare it `NOT NULL` (often with a `DEFAULT`); if yes, keep NULL and handle it explicitly with `IS NULL`, `COALESCE` and `NOT EXISTS`.

> [!deep] Where three-valued logic comes from
> E. F. Codd's relational model treats NULL as "value unknown", so comparisons with it must be unknown too: is an unknown salary greater than 50,000? Nobody knows. SQL's logic follows **Kleene's three-valued logic**: `TRUE AND UNKNOWN` is UNKNOWN, but `FALSE AND UNKNOWN` is FALSE (whatever the unknown is, the AND fails), and `TRUE OR UNKNOWN` is TRUE. `WHERE` and `HAVING` keep only TRUE; `CHECK` constraints reject only FALSE, so a CHECK passes on NULL. The inconsistencies people trip over (`GROUP BY` and `DISTINCT` treat NULLs as equal, while `=` doesn't) are long-standing parts of the standard, which is why SQL also offers the null-safe `IS NOT DISTINCT FROM` (`IS` in SQLite).

## Common mistakes

> [!mistake] `AVG` and NULLs
> `AVG(gpa)` averages only the non-NULL values. That's usually right, but if NULL really means 0 in your business, write `AVG(COALESCE(gpa, 0))`, and say so in the report.

> [!mistake] `NOT IN` with a NULL in the list
> `x NOT IN (1, 2, NULL)` is never true. Prefer `NOT EXISTS` for "rows with no match".

:::quiz
q: `TRUE OR UNKNOWN` evaluates to…
+ TRUE
- FALSE
- UNKNOWN
- an error
why: Whatever the unknown value is, TRUE OR it is TRUE.
:::

:::quiz
q: `FALSE AND UNKNOWN` evaluates to…
- TRUE
+ FALSE
- UNKNOWN
- NULL
why: FALSE AND anything is FALSE.
:::

:::quiz
q: A table has 10 rows; 3 have NULL in column c. What is `COUNT(c)`?
- 10
+ 7
- 3
- NULL
why: COUNT(column) counts non-NULL values. COUNT(*) would be 10.
:::

:::quiz
q: `WHERE id NOT IN (SELECT ref FROM t)` returns no rows at all. The most likely cause is…
- t is empty
+ some `ref` value is NULL
- id is the primary key
- NOT IN isn't supported
why: One NULL in the list makes every NOT IN comparison UNKNOWN. If t were empty, NOT IN would return every row.
:::

:::quiz
q: Which correctly finds rows where x differs from y, counting NULL vs non-NULL as different?
- `WHERE x <> y`
+ `WHERE x IS NOT y`
- `WHERE NOT x = y`
- `WHERE x != y OR x = NULL`
why: `<>` is UNKNOWN when either side is NULL. SQLite's IS NOT (standard: IS DISTINCT FROM) is NULL-safe.
:::

:::exercise
id: nul-no-gpa
level: 1
title: GPA not on file
---
Return `first_name` and `last_name` of students whose GPA is unknown.
---solution
SELECT first_name, last_name FROM students WHERE gpa IS NULL;
:::

:::exercise
id: nul-count-variants
level: 1
title: Three ways to count
---
In one row, return: `total` = number of employees, `with_email` = how many have an email, `with_city` = how many have a city.
---solution
SELECT COUNT(*) AS total, COUNT(email) AS with_email, COUNT(city) AS with_city FROM employees;
:::

:::exercise
id: nul-below-or-null
level: 2
title: Needs advising
---
Advisors want every student who does **not** have a GPA of at least 3.0. That includes students with **no GPA**. Return `first_name` and `gpa`.
---hint
`NOT (gpa >= 3.0)` silently skips NULLs.
---solution
SELECT first_name, gpa FROM students WHERE gpa < 3.0 OR gpa IS NULL;
:::

:::exercise
id: nul-in-progress
level: 2
title: Courses still in progress
---
Enrollments without a grade are in progress. Return `student_id`, `course_id` and `term` for every enrollment with no `grade`.
---solution
SELECT student_id, course_id, term FROM enrollments WHERE grade IS NULL;
:::

:::exercise
id: nul-coalesce-label
level: 2
title: Undeclared majors
---
Return each student's `first_name` and `major`, showing `Undeclared` when the major is missing.
---solution
SELECT first_name, COALESCE(major, 'Undeclared') AS major FROM students;
:::

:::exercise
id: nul-not-managers
level: 3
title: Individual contributors
---
List the `first_name` of every employee who manages **nobody**. Use `NOT IN` with a subquery, and make it work despite the NULL `manager_id`.
---hint
Remove NULLs from the subquery's output.
---solution
SELECT first_name FROM employees
WHERE emp_id NOT IN (SELECT manager_id FROM employees WHERE manager_id IS NOT NULL);
:::

:::exercise
id: nul-avg-two-ways
level: 3
title: Two averages
---
Return two columns: `avg_known` = average GPA over students who have one, and `avg_zero` = average GPA if missing GPAs counted as 0. Round both to 3 decimals.
---hint
`AVG(COALESCE(gpa, 0))` treats NULL as 0.
---solution
SELECT ROUND(AVG(gpa), 3) AS avg_known, ROUND(AVG(COALESCE(gpa, 0)), 3) AS avg_zero FROM students;
:::

:::exercise
id: nul-safe-compare
level: 3
title: Contact info mismatch
---
Find employees whose `city` is **not** `'Raleigh'`, treating a missing city as "not Raleigh". Return `first_name` and `city`.
---hint
`city <> 'Raleigh'` drops NULL cities. Try `IS NOT`, or an OR.
---solution
SELECT first_name, city FROM employees WHERE city IS NOT 'Raleigh';
:::

:::exercise
id: nul-truth
level: 4
title: Truth table in SQL
---
Without any table, return one row with these columns, letting SQLite compute each value (don't type the answers): `a` = `NULL AND 0`, `b` = `NULL OR 1`, `c` = `NULL AND 1`, `d` = `NOT NULL`, `e` = `NULL IS NULL`.
---explain
`NULL AND 0` is 0 (false), `NULL OR 1` is 1 (true), `NULL AND 1` is NULL (unknown), `NOT NULL` is NULL, and `NULL IS NULL` is 1.
---solution
SELECT NULL AND 0 AS a, NULL OR 1 AS b, NULL AND 1 AS c, NOT NULL AS d, NULL IS NULL AS e;
:::

:::exercise
id: proj-sql-05-mailing
level: 2
title: "Project 5: nobody owns these"
path: db/reports/05-unassigned.sql
---
List the `task_id`, `title` and `status` of tasks that have **no assignee** and are not `done`.
---solution
SELECT task_id, title, status FROM tasks WHERE assignee_id IS NULL AND status <> 'done';
:::

:::exercise
id: proj-sql-05-follow-up
level: 2
title: "Project 5b: the team directory"
path: db/reports/05-directory.sql
---
Return every member's `name`, `role`, and `team`, showing the text `Guests` when the team is missing.
---solution
SELECT name, role, COALESCE(team, 'Guests') AS team FROM members;
:::

:::exercise
id: nul-debug-not-in
level: 3
title: "Debug: nobody manages nobody?"
debug: true
---
This query should list the employees who **manage nobody** (no one has them as `manager_id`), with `emp_id` and `first_name`, ordered by `emp_id`. It returns no rows at all. Fix it so it works however the data changes.
---starter
SELECT emp_id, first_name
FROM employees
WHERE emp_id NOT IN (SELECT manager_id FROM employees)
ORDER BY emp_id;
---hint
The CEO has no manager. What is in the subquery's list for the CEO's row, and what does `x NOT IN (…, NULL)` evaluate to?
---hint
Rewrite with `NOT EXISTS`, which only asks whether a matching row exists, or filter the NULLs out of the subquery.
---solution
SELECT e.emp_id, e.first_name
FROM employees e
WHERE NOT EXISTS (SELECT 1 FROM employees r WHERE r.manager_id = e.emp_id)
ORDER BY e.emp_id;
---explain
`manager_id` is NULL for at least one employee, so the subquery's list contains a NULL. `emp_id NOT IN (…, NULL)` means `emp_id <> … AND emp_id <> NULL`, and the comparison with NULL is unknown, so the condition is never true. `NOT EXISTS` is unaffected by NULLs; `NOT IN (SELECT manager_id FROM employees WHERE manager_id IS NOT NULL)` also works, but only until someone forgets the filter.
:::

:::reading
- [NULL handling in SQLite versus other database engines](https://www.sqlite.org/nulls.html).
- [Comparison predicates, including IS DISTINCT FROM](https://www.postgresql.org/docs/current/functions-comparison.html) in the PostgreSQL manual.
- [Null (SQL)](https://en.wikipedia.org/wiki/Null_(SQL)) on Wikipedia: the history and the controversies.
:::
