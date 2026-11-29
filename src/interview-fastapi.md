:::interview
id: put-patch-post
kind: concept
q: Explain the difference between `POST`, `PUT` and `PATCH`, and which of them are idempotent.
---
- `POST` **creates** a resource (or triggers an action) in a collection: `POST /tasks`. The server assigns the id. Not idempotent: sending it twice creates two tasks.
- `PUT` **replaces** the resource at a known URL with the full representation sent: `PUT /tasks/42`. Idempotent: sending the same body twice leaves the same state.
- `PATCH` **partially updates** a resource: only the fields sent change. It's idempotent if the patch sets values (`{"status": "done"}`), but not if it applies relative changes (`{"op": "increment"}`).

`GET`, `HEAD`, `PUT` and `DELETE` are idempotent by definition, which is why clients and proxies may retry them safely. To make `POST` safe to retry, accept an **idempotency key** header and store the result per key.
:::

:::interview
id: status-codes
kind: concept
q: Which status codes would you return for: invalid input, not logged in, logged in but not allowed, not found, conflict, and a crash?
---
- **422 Unprocessable Content** (FastAPI's default for validation errors) or **400 Bad Request** for malformed or invalid input.
- **401 Unauthorized**: not authenticated (missing or invalid credentials). Despite the name, it means "who are you?".
- **403 Forbidden**: authenticated, but not permitted.
- **404 Not Found**: no such resource. Some APIs also return 404 instead of 403 to avoid revealing that a resource exists.
- **409 Conflict**: the request conflicts with current state (a duplicate unique field, a stale version in optimistic locking).
- **500 Internal Server Error**: an unhandled bug. Log details server-side; never leak a stack trace to the client.

Also worth knowing: 201 Created (with a `Location` header) after `POST`, 204 No Content after `DELETE`, 429 Too Many Requests for rate limiting, and 503 Service Unavailable when overloaded or in maintenance.
:::

:::interview
id: sync-async
kind: concept
q: In FastAPI, when should a path operation be `async def` and when plain `def`?
---
FastAPI runs `async def` endpoints directly on the **event loop**, and plain `def` endpoints in a **thread pool**.

- Use `async def` when everything slow inside it is **awaited**: an async database driver, `httpx.AsyncClient`, `asyncio.sleep`. Thousands of requests can wait concurrently on one thread.
- Use `def` when you call **blocking** code: a synchronous database driver, `requests`, heavy file I/O. FastAPI runs it in a thread so the loop stays free.

The serious bug is the mix: calling a blocking function inside `async def` (for example `requests.get` or `time.sleep`) **blocks the whole event loop**, so every other request stalls. CPU-heavy work is a problem in both: move it to a worker process or a task queue.
:::

:::interview
id: di-testing
kind: design
q: How does FastAPI's dependency injection help with testing, and how would you test an endpoint that needs a database and the current user?
---
Endpoints declare what they need with `Depends(...)`: `session: Session = Depends(get_session)` and `user: User = Depends(current_user)`. FastAPI resolves them per request. Because the endpoint never builds these itself, tests can replace them:

```python
app.dependency_overrides[get_session] = lambda: test_session
app.dependency_overrides[current_user] = lambda: User(id=1, name="ana")
client = TestClient(app)
assert client.get("/tasks").status_code == 200
```

Use a separate test database (SQLite in memory, or a disposable PostgreSQL container), create the tables in a fixture, and roll back or recreate between tests so tests don't depend on each other. Clear `dependency_overrides` after each test. Test the unhappy paths too: missing auth (401), another user's resource (403 or 404), invalid input (422).
:::

:::interview
id: pagination
kind: design
q: How would you paginate `GET /tasks` for a table with millions of rows?
---
**Offset pagination** (`?limit=50&offset=100000`) is simple and allows jumping to page N, but the database still reads and discards all the skipped rows, so deep pages get slow, and rows inserted or deleted between requests shift items between pages (duplicates or gaps).

**Cursor (keyset) pagination** returns an opaque `next_cursor` encoding the last item's sort key, and the next request asks for items after it: `WHERE (created_at, id) < (:ts, :id) ORDER BY created_at DESC, id DESC LIMIT 50`. With an index on the sort key, every page costs the same, and concurrent inserts don't cause duplicates. The trade-off: no jumping to an arbitrary page. Include a unique tiebreaker (the id) in the sort key, cap `limit`, and return the cursor in the body (or a `Link` header).
:::

:::interview
id: auth-jwt-session
kind: design
q: JWTs or server-side sessions for a web app's login: what are the trade-offs?
---
**Server-side sessions**: the server stores session data and gives the browser a random session id in an `HttpOnly`, `Secure`, `SameSite` cookie. Logout and revocation are instant (delete the session), and the cookie carries nothing sensitive. The cost is a lookup per request in a shared store (database or Redis).

**JWTs**: a signed token holding claims (user id, expiry). Any service with the key can verify it without a lookup, which suits distributed services and third-party APIs. But you **can't revoke** a JWT before it expires without adding a denylist (which brings back the lookup), tokens grow with claims, and storing them in `localStorage` exposes them to XSS.

For a typical first-party web app, sessions in secure cookies are simpler and safer. For APIs used by other services, use short-lived JWT access tokens plus refresh tokens. Either way: hash passwords with bcrypt or argon2, rate-limit login, and use HTTPS.
:::

:::interview
id: n-plus-one
kind: debugging
q: `GET /boards` returns 50 boards with their task counts and takes 2 seconds. The database is fast. What do you look for?
---
The classic cause is the **N+1 query problem**: one query fetches the 50 boards, then the code (often a lazy-loaded ORM relationship inside a loop or a response model) runs one more query per board for its tasks: 51 round trips, each paying network latency.

Find it by logging SQL (`echo=True` in SQLAlchemy/SQLModel) or using an APM tool, and counting queries per request. Fix it by fetching related data in bulk: a `JOIN` with `GROUP BY board_id` and `COUNT(*)` for counts, or eager loading (`selectinload`) to fetch all tasks for the 50 boards in one extra query. Add a test that asserts the number of queries so it doesn't regress.
:::

:::interview
id: validation-errors
kind: concept
q: What does Pydantic do when a request body doesn't match the model, and how would you customize the response?
---
Pydantic **parses and validates** the JSON against the model: it converts compatible values (the string `"5"` into an `int` in lax mode), checks types, constraints (`Field(gt=0, max_length=100)`) and custom validators, and collects **all** errors with their locations. FastAPI returns them as **422** with a list like `{"loc": ["body", "title"], "msg": "Field required", "type": "missing"}`.

To customize: add constraints and `field_validator`/`model_validator` methods for business rules; use `strict` mode or `StrictInt` where coercion is unwanted; and register an exception handler for `RequestValidationError` to reshape the response (for example to your API's standard error format), keeping the field locations so clients can show messages next to the right inputs.
:::

:::interview
id: background-work
kind: scenario
q: An endpoint sends a welcome email after signup, and signup takes 3 seconds because of it. How do you fix that?
---
Don't make the user wait for work they don't need the result of.

- **BackgroundTasks**: FastAPI runs the function after sending the response. Fine for small, best-effort jobs, but it runs in the same process: if the process restarts, the job is lost, and there are no retries.
- **A task queue** (Celery, RQ, Arq, or a cloud queue like SQS with a worker): the endpoint enqueues a job and returns immediately; workers process it with retries and visibility. This is the right choice for email, since it must survive restarts and email providers have outages.
- Make the job **idempotent** (record that the welcome email was sent), because queues deliver at least once.
- Consider the **outbox pattern** if the job must happen if and only if the signup committed: write the event in the same database transaction, and have a relay publish it.
:::

:::interview
id: settings-secrets
kind: concept
q: How should a FastAPI app manage configuration and secrets across development, testing and production?
---
Follow the twelve-factor approach: configuration comes from the **environment**, not from code. Use `pydantic-settings` to declare a `Settings` class with types and defaults; it reads environment variables (and optionally a `.env` file for local development), validates them at startup, and fails fast if something required is missing.

Secrets (database passwords, API keys) are never committed. In production they come from the platform: Docker or Kubernetes secrets, AWS Secrets Manager or SSM Parameter Store, injected as environment variables or files. Provide the settings through a dependency (`Depends(get_settings)` with `lru_cache`) so tests can override them, and keep a committed `.env.example` that documents every variable without real values.
:::
