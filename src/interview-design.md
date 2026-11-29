:::interview
id: url-shortener
kind: design
q: Design a URL shortener handling 100 million new links a month and 10 billion redirects.
---
**Requirements**: create a short link for a long URL (optionally custom, with expiry); redirect fast; links never break. Non-functional: redirects must be low-latency and highly available; reads vastly outnumber writes.

**Estimates**: 100 M writes/month ≈ 40/s average; 10 B redirects/month ≈ 4,000/s average, perhaps 10,000/s at peak. Over 5 years, 6 B links × ~500 bytes ≈ 3 TB.

**IDs**: 7 characters of base62 give 62⁷ ≈ 3.5 × 10¹², plenty. Generate them from a distributed counter or pre-allocated id ranges per server (no collisions, no coordination per request) encoded in base62, or random ids with a uniqueness check. Avoid hashing the URL and truncating: it collides.

**Storage**: a key-value store keyed by short code (DynamoDB, Cassandra, or a sharded relational database); the access pattern is a single-key lookup.

**Redirect path**: CDN or edge → stateless service → cache (Redis) → database. Hot links are served from cache; with a high hit rate the database sees a fraction of the traffic. Return **301** (cacheable by browsers, fewer hits but less analytics) or **302** (every click reaches you).

**Extras**: click analytics written asynchronously to a queue and processed in batches; abuse prevention (rate limits, malware scanning); expiry with TTLs.
:::

:::interview
id: news-feed
kind: design
q: How would you build the home feed for a social app: fan-out on write or fan-out on read?
---
**Fan-out on write (push)**: when someone posts, append the post id to each follower's precomputed feed (a list in Redis or a wide-column store). Reading a feed is one fast lookup. But a celebrity with 50 million followers turns one post into 50 million writes, and feeds of inactive users are computed for nothing.

**Fan-out on read (pull)**: when a user opens the app, fetch recent posts from everyone they follow and merge them (a k-way merge by time, with ranking). Writes are cheap; reads are expensive and slow for users following thousands of accounts.

**Hybrid** (what large systems do): push for ordinary accounts, pull for celebrities at read time and merge the two; skip pushing to users who haven't been active recently. Store only post ids in feeds and hydrate post content from a cache. Ranking (rather than pure time order) adds a scoring step over a candidate set. Cap feed length, paginate with cursors, and accept eventual consistency: a post may take seconds to appear in all feeds.
:::

:::interview
id: rate-limiter
kind: design
q: Design a rate limiter for a public API that runs on many servers.
---
**Where**: at the API gateway or a middleware layer, keyed by API key or user (and by IP for unauthenticated traffic).

**Algorithms**:
- **Fixed window** counter per minute: simple, but allows double bursts at window edges.
- **Sliding window log**: exact (a deque of timestamps per client), but memory grows with the limit.
- **Sliding window counter**: blend the current and previous window counts; cheap and accurate enough.
- **Token bucket**: tokens refill at a steady rate up to a burst capacity; each request spends one. Allows controlled bursts; the most common choice.

**Distributed state**: keep counters in **Redis**, updated atomically (a Lua script or `INCR` with expiry) so all servers share one view. For extreme scale, allow small inaccuracy with local counters that sync periodically.

**Behaviour**: return **429 Too Many Requests** with `Retry-After` and rate-limit headers; decide whether to **fail open** (allow traffic if Redis is down, favouring availability) or **fail closed**; use different limits per plan; and monitor rejections so legitimate customers aren't throttled by accident.
:::

:::interview
id: cache-consistency
kind: concept
q: What can go wrong with a cache in front of a database, and how do you handle it?
---
- **Stale data**: the database changed but the cache didn't. Use cache-aside with **invalidation** on writes (delete the key after updating the database, not before), plus a **TTL** as a safety net so stale entries eventually expire.
- **Race conditions**: a reader can put an old value back into the cache right after a writer deleted it. Short TTLs, versioned keys, or delayed double deletes reduce the window; for strict cases, don't cache.
- **Cache stampede**: a hot key expires and thousands of requests hit the database at once. Use request coalescing (one request recomputes while others wait), TTLs with random jitter, or refresh-ahead.
- **Penetration**: lookups for keys that don't exist always miss. Cache negative results briefly, or use a Bloom filter.
- **Cold start and failure**: after a cache restart or outage, the database takes the full load. Make sure it can survive that, or warm the cache, and protect it with timeouts and circuit breakers.
- **Memory**: choose an eviction policy (LRU or LFU) and watch the hit rate.

Always ask what staleness the feature can tolerate: a product description can be minutes old; an account balance can't.
:::

:::interview
id: sharding
kind: design
q: Your single PostgreSQL database is running out of write capacity. Walk through the options, ending with sharding.
---
In order of cost and complexity:
1. **Optimize**: fix slow queries and missing indexes, batch writes, remove unnecessary writes, tune configuration and connection pooling (PgBouncer).
2. **Scale up** to a bigger machine with faster disks; it's simple and goes a long way.
3. **Move load off**: read replicas for reads, caches, and moving append-heavy data (events, logs) to stores built for it.
4. **Split by function**: separate databases per service or domain (users, billing, events).
5. **Shard**: split one dataset across several databases by a **shard key**. Choose a key that appears in most queries and spreads load evenly (tenant id, user id). Map keys to shards with hashing, consistent hashing, or a directory service, so shards can be added.

The costs of sharding: cross-shard queries and joins become application work (scatter-gather), transactions across shards need sagas or two-phase commit, hot keys (one huge tenant) can still overload a shard, and **resharding** must be planned. That's why it's the last step, and why managed distributed SQL (CockroachDB, Spanner, Aurora Limitless, Citus) is often worth evaluating first.
:::

:::interview
id: idempotent-payments
kind: scenario
q: A client's payment request times out. It retries, and the customer is charged twice. How do you design the payment API so this can't happen?
---
A timeout doesn't tell the client whether the server **processed** the request, so retries are necessary, and the API must make them safe.

- The client generates an **idempotency key** (a UUID) per logical payment and sends it with every attempt.
- The server stores the key with the request's outcome, in the same transaction as the payment record, enforced by a **unique constraint**. A repeated key returns the stored result instead of charging again; a concurrent duplicate waits or gets a conflict.
- Keys expire after a sensible period (24 hours or more).
- Calls to the payment provider also carry an idempotency key (Stripe and others support this), so the server's own retries are safe.
- Use a state machine for the payment (`pending` → `succeeded`/`failed`) and reconcile against the provider's records to fix anything left in `pending`.

Retries should use exponential backoff with jitter. The same pattern applies to any non-idempotent operation that can be retried: order placement, sending messages, provisioning resources.
:::

:::interview
id: availability-math
kind: concept
q: A request passes through a load balancer (99.99%), an app tier (99.9%) and a database (99.95%), all required. What's the availability, and how do you improve it?
---
For components in **series**, multiply: 0.9999 × 0.999 × 0.9995 ≈ 0.9984, about **99.84%**, or roughly 70 minutes of downtime a month. The chain is weaker than its weakest link.

For **redundant** components in parallel, the system fails only if all fail: two independent app servers at 99.9% give 1 − (0.001)² = 99.9999%, in theory. In practice failures are correlated (same bad deploy, same AZ, same dependency), so real gains are smaller.

To improve: add redundancy across failure domains (multiple instances across AZs, a Multi-AZ database), remove hard dependencies from the critical path (cache and degrade gracefully when a non-essential service is down, do work asynchronously), and reduce **time to recover**: fast detection, automated failover and quick rollbacks often buy more availability than extra replicas.
:::

:::interview
id: event-driven
kind: design
q: When would you choose asynchronous messaging (queues, events) between services over synchronous HTTP calls?
---
Use **synchronous** calls when the caller needs the answer right now to respond (fetching a price to show), and the dependency is fast and reliable.

Use **asynchronous** messaging when:
- the work doesn't need to finish before responding (emails, thumbnails, analytics);
- you need to **absorb spikes** (the queue buffers, consumers process at their own rate);
- several services react to the same event (**pub/sub** fan-out: "order placed" goes to billing, shipping and email);
- you want **temporal decoupling**: the producer keeps working while a consumer is down.

The costs: **eventual consistency** (the UI must handle "processing"), at-least-once delivery (consumers must be idempotent), harder debugging (correlation ids and tracing), message ordering only within a partition or group, dead-letter queues to monitor, and schema evolution for events. A long chain of synchronous calls is fragile (availability multiplies); a web of events is hard to follow. Most systems use both, deliberately.
:::

:::interview
id: chat-system
kind: design
q: Sketch the design of a chat system with one-to-one and group messages, online presence and message history.
---
- **Connections**: clients hold **WebSocket** connections to a fleet of gateway servers; a session store records which gateway each online user is connected to. Presence is derived from connections plus heartbeats, with a short TTL.
- **Sending**: a message goes to the chat service, which assigns a per-conversation **sequence number** (for ordering), stores it, then delivers it to each recipient's gateway (via pub/sub such as Redis or Kafka), which pushes it down the socket. Offline recipients get a push notification.
- **Storage**: messages partitioned by conversation id and ordered by sequence (Cassandra, DynamoDB or a sharded relational database), which makes "latest 50 messages in this chat" one partition read. History paginates backwards by sequence.
- **Delivery guarantees**: clients acknowledge received messages; on reconnect they ask for everything after their last seen sequence number, so nothing is lost and duplicates are dropped by id.
- **Groups**: fan out to members at send time (fine for small groups); for very large groups, fan out lazily, or have clients pull.
- **Scale and extras**: gateways scale horizontally; media goes to object storage with links in messages; end-to-end encryption changes what the server can index or search.
:::

:::interview
id: tradeoffs-answer
kind: concept
q: An interviewer asks "SQL or NoSQL for this?" How do you answer well?
---
Don't pick a side by reflex; reason from the **requirements**:
- **Access patterns**: ad hoc queries, joins and reporting favour relational databases; a few known key-based patterns at very high scale fit key-value or wide-column stores.
- **Consistency**: multi-row transactions and constraints (money, inventory) favour relational; eventual consistency may be fine for feeds or metrics.
- **Scale**: one well-tuned relational database handles far more than most products need; NoSQL stores make horizontal scaling of simple access patterns easier.
- **Data shape**: highly connected data might suit a graph database; time series a time-series store; documents with varying fields a document store (though PostgreSQL's JSONB covers many cases).
- **Team and operations**: what the team knows and can run reliably matters.

A strong answer names the choice, the reason, and what you'd give up: "PostgreSQL, because orders need transactions and the finance team needs reporting; if the event stream outgrows it, we'd move events to a log-based store and keep orders relational."
:::
