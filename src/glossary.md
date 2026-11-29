# Glossary

Each entry: "## Term", optional "aliases:" and "see:" (the module that teaches it), then a one- or two-sentence definition.

## Three-valued logic
aliases: three valued logic
see: sql-null
SQL's logic has three truth values: true, false and unknown. Any comparison with NULL is unknown, and WHERE keeps only rows where the condition is true.

## NULL
see: sql-null
SQL's marker for a missing or unknown value. It is not zero or an empty string, and `= NULL` is never true; test it with `IS NULL`.

## Aggregate function
aliases: aggregate functions, aggregates
see: sql-agg
A function that turns many rows into one value, such as `COUNT`, `SUM`, `AVG`, `MIN` and `MAX`. With `GROUP BY` it returns one value per group.

## HAVING
see: sql-agg
The clause that filters groups after aggregation. `WHERE` filters rows before grouping and can't see aggregates; `HAVING` can.

## Primary key
aliases: primary keys
see: sql-ddl
A column, or set of columns, whose value uniquely identifies each row of a table. It can't be NULL, and there is one per table.

## Foreign key
aliases: foreign keys
see: sql-ddl
A column whose values must match a key in another table, so a row can't point at something that doesn't exist.

## Inner join
aliases: inner joins
see: sql-joins
A join that keeps only the row pairs that match the join condition. Rows with no partner on the other side are dropped.

## Outer join
aliases: outer joins, left join, LEFT JOIN
see: sql-outer
A join that also keeps rows with no match, filling the other side's columns with NULL. A left join keeps every row of the left table.

## Subquery
aliases: subqueries
see: sql-subq
A query nested inside another. It can return a single value, a list for `IN`, or a whole table to select from.

## Correlated subquery
aliases: correlated subqueries
see: sql-subq
A subquery that refers to a column of the outer query, so it is evaluated once per outer row.

## CTE
aliases: common table expression, common table expressions, CTEs
see: sql-cte
A named, temporary result defined with `WITH name AS (...)` at the start of a query, which the rest of the query can read like a table.

## Window function
aliases: window functions
see: sql-window
A function computed over a set of rows related to the current row (its "window", defined with `OVER`), without collapsing them into one row the way `GROUP BY` does.

## Normalization
aliases: normal form, normal forms
see: sql-design
Organizing tables so each fact is stored once, which prevents update anomalies, where changing a fact in one place leaves a stale copy elsewhere.

## Transaction
aliases: transactions
see: sql-dml
tracks: sql, spring, fastapi, design
A group of statements that succeed or fail as one unit: either all their changes are saved (`COMMIT`) or none are (`ROLLBACK`).

## Index
aliases: indexes, database index
see: sql-ddl
tracks: sql, spring, fastapi, design
An extra data structure (usually a B-tree) that lets the database find rows by a column's value without scanning the whole table, at the cost of slower writes and more storage.

## Query plan
aliases: execution plan, EXPLAIN
see: sql-ddl
The steps the database chooses to run a query: which indexes it uses, the join order and the join method. `EXPLAIN` shows it.

## Shell
see: bash-nav
tracks: bash, docker, cicd
The program that reads your commands, expands them and starts other programs. Bash is the most common shell on Linux.

## Absolute path
aliases: absolute paths
see: bash-nav
A path that starts at the root directory `/`, so it means the same thing wherever you are.

## Relative path
aliases: relative paths
see: bash-nav
A path interpreted from the current working directory, such as `docs/notes.txt` or `../logs`.

## Glob
aliases: globbing, glob pattern, glob patterns, wildcard, wildcards
see: bash-quoting
A filename pattern like `*.log` or `report-??.csv` that the shell expands into matching file names before running the command.

## Standard output
aliases: stdout
see: bash-redirect
The stream a program writes its normal output to (file descriptor 1). By default it goes to the terminal; `>` redirects it.

## Standard error
aliases: stderr
see: bash-redirect
A separate output stream for errors and diagnostics (file descriptor 2), so they don't mix with data. `2>` redirects it.

## Pipe
aliases: pipes
see: bash-redirect
tracks: bash, docker
`|` connects one command's standard output to the next command's standard input, so commands can be chained.

## Regular expression
aliases: regular expressions, regex, regexes
see: bash-grep
A pattern language for matching text, used by `grep`, `sed`, `awk` and most programming languages.

## Exit status
aliases: exit code, exit codes, exit statuses
see: bash-scripts
The number a program returns when it finishes: 0 means success and anything else means failure. `$?` holds the last one.

## Environment variable
aliases: environment variables, env var, env vars
see: bash-vars
A named value passed from a process to the programs it starts, such as `PATH` or `HOME`. `export` makes a shell variable one.

## Shebang
see: bash-scripts
The first line of a script, like `#!/usr/bin/env bash`, which tells the system which interpreter runs it.

## File permissions
aliases: permission bits, chmod
see: bash-find
The read, write and execute rights for a file's owner, its group and everyone else. `chmod` changes them.

## Container
aliases: containers
see: docker-intro
tracks: docker, cicd, aws, design
A process (or group of processes) running in isolation, with its own filesystem from an image, its own network and resource limits, but sharing the host's kernel.

## Image
aliases: container image, container images, Docker image, Docker images
see: docker-intro
tracks: docker, cicd, aws
A read-only template for containers: a stack of filesystem layers plus metadata such as the default command and environment.

## Layer
aliases: layers, image layer, image layers
see: docker-images
tracks: docker, cicd
One read-only slice of an image's filesystem, produced by one instruction in a Dockerfile. Layers are stacked, shared between images and cached.

## Digest
aliases: image digest, digests
see: docker-images
tracks: docker, cicd
A content hash (like `sha256:…`) that identifies an exact image. Unlike a tag, it can never point to different content.

## Tag
aliases: image tag, image tags
see: docker-images
tracks: docker, cicd
A movable, human-readable name for an image version, like `python:3.12-slim`. Tags can be repointed; digests can't.

## Registry
aliases: registries, container registry
see: docker-intro
tracks: docker, cicd, aws
A server that stores and distributes images, such as Docker Hub, GitHub Container Registry or Amazon ECR.

## Dockerfile
aliases: Dockerfiles
see: docker-dockerfile
A text file of instructions (`FROM`, `COPY`, `RUN`, `CMD`, …) that `docker build` follows to produce an image.

## Build cache
aliases: layer cache, cache hit
see: docker-caching
tracks: docker, cicd
Docker reuses a layer from a previous build when its instruction, and everything before it, is unchanged, so only the changed steps rerun.

## Multi-stage build
aliases: multi-stage builds, multi-stage
see: docker-caching
A Dockerfile with several `FROM` stages, where later stages copy only the built artifacts from earlier ones, keeping compilers and build tools out of the final image.

## Bind mount
aliases: bind mounts
see: docker-volumes
A host directory or file mounted into a container, so both see the same files. Handy in development.

## Volume
aliases: volumes, named volume, named volumes
see: docker-volumes
tracks: docker, cicd
Storage managed by Docker that lives outside a container's own filesystem, so data survives when the container is removed.

## Port mapping
aliases: port mappings, publish a port, published port
see: docker-network
`-p host:container` forwards a port on the host to a port inside a container, so traffic from outside can reach it.

## Docker Compose
aliases: Compose, compose file
see: docker-compose
A tool that defines and runs a multi-container application from one YAML file: services, networks and volumes.

## Healthcheck
aliases: health check, health checks, healthchecks
see: docker-prod
A command a container runtime or orchestrator runs periodically to decide whether a container is working, not just running.

## HTTP method
aliases: HTTP methods, HTTP verb, HTTP verbs
see: fastapi-http
The action a request asks for: `GET` reads, `POST` creates, `PUT` replaces, `PATCH` updates part, `DELETE` removes.

## Status code
aliases: status codes, HTTP status code, HTTP status codes
see: fastapi-errors
The three-digit number in an HTTP response: 2xx success, 3xx redirect, 4xx the client's mistake, 5xx the server's.

## Idempotent
aliases: idempotency
see: fastapi-http
An operation is idempotent if doing it twice has the same effect as doing it once. `PUT` and `DELETE` should be; `POST` usually isn't.

## Endpoint
aliases: endpoints
see: fastapi-first
One URL path plus HTTP method that an API responds to, such as `GET /tasks/{id}`.

## Path parameter
aliases: path parameters
see: fastapi-params
A value taken from the URL path itself, like the `42` in `/tasks/42`.

## Query parameter
aliases: query parameters, query string
see: fastapi-params
A value after the `?` in a URL, like `?status=done&page=2`, usually for optional filters, sorting and paging.

## Pydantic model
aliases: Pydantic models, Pydantic
see: fastapi-models
A Python class describing the shape and types of data; Pydantic validates and converts input against it and reports what's wrong.

## Dependency injection
aliases: DI
see: fastapi-deps
Giving a function or object the things it needs (a database session, the current user) from outside instead of creating them itself, so they can be swapped, shared and tested.

## Middleware
see: fastapi-testing
Code that wraps every request and response, used for logging, timing, CORS, compression and similar cross-cutting jobs.

## CORS
aliases: cross-origin resource sharing
see: fastapi-prod
The browser rule that blocks a web page from reading responses from another origin unless that server explicitly allows it with `Access-Control-Allow-*` headers.

## JWT
aliases: JSON Web Token, JSON Web Tokens, JWTs
see: fastapi-deps
A signed token carrying claims such as a user id and an expiry, which a server can verify without a database lookup. It can't be revoked before it expires without extra machinery.

## ORM
aliases: object-relational mapper, object-relational mapping
see: fastapi-db
A library that maps database rows to objects in your code and generates SQL for you, like SQLModel, SQLAlchemy or Hibernate.

## Event loop
see: fastapi-async
The scheduler at the heart of `asyncio` that runs coroutines, switching between them whenever one is waiting on I/O.

## Coroutine
aliases: coroutines, async function, async functions
see: fastapi-async
A function defined with `async def`. Calling it returns an object that runs only when awaited, and it can pause at each `await` to let other work run.

## Bean
aliases: beans, Spring bean, Spring beans
see: spring-di
tracks: spring
An object that the Spring container creates, configures and injects wherever it's needed.

## Auto-configuration
aliases: autoconfiguration
see: spring-intro
tracks: spring
Spring Boot's way of creating sensible beans automatically based on the libraries on the classpath and your properties, which you can override.

## Entity
aliases: entities, JPA entity
see: spring-jpa
tracks: spring
A class mapped to a database table with JPA annotations, whose instances represent rows.

## Profile
aliases: profiles, Spring profile, Spring profiles
see: spring-config
tracks: spring
A named set of configuration (like `dev` or `prod`) that Spring activates to switch settings and beans per environment.

## N+1 query problem
aliases: N+1 problem, N+1 queries, N+1
see: spring-relations
Loading a list of N rows with one query, then running one more query per row to fetch a related object: N + 1 round trips instead of one or two.

## Encapsulation
see: java-encapsulation
tracks: java, spring
Keeping an object's data private and exposing only methods that keep it valid, so the rest of the program can't put it into a broken state.

## Inheritance
see: java-inheritance
tracks: java, spring
Defining a class as a specialized version of another (`extends`), reusing its fields and methods and possibly overriding some.

## Interface
aliases: interfaces
see: java-interfaces
tracks: java, spring
A type that declares methods without (necessarily) implementing them. Any class that implements it can be used wherever that interface is expected.

## Polymorphism
see: java-polymorphism
tracks: java, spring
One call working with many types: the method that actually runs is chosen by the object's real class at runtime.

## Generics
aliases: generic type, generic types
see: java-collections
tracks: java, spring
Type parameters such as `List<Task>` that let one class or method work with many types while the compiler still checks them.

## Immutable
aliases: immutability, immutable object, immutable objects
see: java-encapsulation
An object whose state can't change after it's created. Immutable objects are safe to share between threads and to use as keys.

## Checked exception
aliases: checked exceptions
see: java-exceptions
tracks: java, spring
In Java, an exception the compiler forces you to catch or declare with `throws`, such as `IOException`.

## Lambda
aliases: lambdas, lambda expression, lambda expressions
see: java-streams
tracks: java, fastapi, ds, algo
A short anonymous function, like `t -> t.isDone()` in Java or `lambda t: t["due"]` in Python.

## SOLID
see: java-design
Five object-oriented design principles: single responsibility, open/closed, Liskov substitution, interface segregation and dependency inversion.

## Design pattern
aliases: design patterns
see: java-design
A named, reusable solution to a common design problem, such as Strategy, Factory, Observer or Adapter.

## Continuous integration
aliases: CI
see: cicd-concepts
Merging everyone's changes into the main branch often, with every change automatically built and tested.

## Continuous delivery
aliases: continuous deployment, CD
see: cicd-concepts
Keeping the main branch always releasable, with automated steps up to production. With continuous deployment, every passing change is released automatically.

## Workflow
aliases: workflows, GitHub Actions workflow
see: cicd-actions
tracks: cicd
A YAML file under `.github/workflows/` defining when automation runs (its triggers) and the jobs it runs.

## Runner
aliases: runners
see: cicd-actions
tracks: cicd
The machine that executes a CI job, either hosted by GitHub or self-hosted.

## Artifact
aliases: artifacts, build artifact, build artifacts
see: cicd-builds
tracks: cicd, docker, aws
A file produced by a build (a binary, a package, a test report, an image) that later steps or people use.

## OIDC
aliases: OpenID Connect
see: cicd-secrets
A standard for proving identity with signed tokens. CI uses it to get short-lived cloud credentials without storing long-lived secrets.

## Blue-green deployment
aliases: blue-green, blue/green
see: cicd-deploy
Running two identical environments and switching traffic from the old one to the new one at once, so rollback is just switching back.

## Canary release
aliases: canary, canary releases, canary deployment
see: cicd-deploy
Releasing a new version to a small share of traffic first, watching its metrics, then rolling out to everyone or rolling back.

## Rollback
aliases: roll back, rollbacks
see: cicd-deploy
tracks: cicd, aws, design, docker
Returning to the previous working version after a bad release.

## Region
aliases: regions, AWS Region, AWS Regions
see: aws-fundamentals
tracks: aws, design
A geographic area where AWS runs data centres, such as `eu-west-1`. Each region is independent, with several Availability Zones.

## Availability Zone
aliases: Availability Zones, AZ, AZs
see: aws-fundamentals
tracks: aws, design
One or more isolated data centres within a region, with separate power and networking, so spreading across them survives a data-centre failure.

## Shared responsibility model
see: aws-fundamentals
AWS secures the cloud itself (hardware, facilities, its services); you secure what you put in it (your data, IAM, configuration, patching your instances).

## IAM
aliases: Identity and Access Management
see: aws-iam
AWS's service for who can do what: users, roles and the JSON policies that allow or deny actions on resources.

## IAM role
aliases: IAM roles
see: aws-iam
An identity with permissions but no long-term credentials. Services, instances and CI jobs assume it to get temporary credentials.

## Least privilege
see: aws-iam
Granting only the permissions a person or service actually needs, nothing more.

## VPC
aliases: Virtual Private Cloud, VPCs
see: aws-vpc
Your own isolated network inside AWS, divided into subnets, with route tables, gateways and security groups controlling traffic.

## Subnet
aliases: subnets, public subnet, private subnet
see: aws-vpc
A range of IP addresses within a VPC, in one Availability Zone. A public subnet routes to an internet gateway; a private one doesn't.

## Security group
aliases: security groups
see: aws-vpc
A stateful virtual firewall attached to instances, load balancers and other resources, allowing only the traffic its rules permit.

## S3
aliases: Amazon S3
see: aws-s3
AWS's object storage: files (objects) in buckets, addressed by key, durable and cheap, but not a filesystem or a database.

## Lambda function
aliases: AWS Lambda, Lambda functions
see: aws-serverless
tracks: aws, design
Code that AWS runs in response to events, scaling automatically and billed per request and per millisecond, with no servers to manage.

## Cold start
aliases: cold starts
see: aws-serverless
The extra delay when a serverless platform must start a fresh execution environment before running a request.

## Infrastructure as code
aliases: IaC
see: aws-ops
Defining servers, networks and services in versioned files (CloudFormation, Terraform, CDK) so environments are reproducible and reviewable.

## Latency
see: design-intro
How long one operation takes, often reported as percentiles such as p50 and p99.

## Throughput
see: design-intro
How many operations a system completes per unit of time, such as requests per second.

## SLO
aliases: SLOs, service level objective, SLA, SLAs, SLI, SLIs
see: design-intro
A target for a measured service level (an SLI), such as "99.9% of requests succeed each month". An SLA is a contract that attaches consequences to missing it.

## Horizontal scaling
aliases: scale out, scaling out, vertical scaling, scale up
see: design-scaling
Adding more machines to share the load, as opposed to vertical scaling: making one machine bigger.

## Stateless
aliases: stateless service, stateless services
see: design-scaling
A service that keeps no per-user data between requests in its own memory, so any instance can handle any request and instances can be added or removed freely.

## Load balancer
aliases: load balancers
see: design-scaling
A component that spreads incoming requests across several servers and stops sending traffic to unhealthy ones.

## Replication
aliases: replica, replicas, read replica, read replicas
see: design-databases
Keeping copies of data on several machines, for availability and to spread reads. Replicas may lag behind the primary.

## Sharding
aliases: shard, shards, partitioning
see: design-databases
Splitting data across several databases by a key, so each holds part of it and writes scale out.

## Consistent hashing
see: design-databases
A way to map keys to servers so that adding or removing a server moves only a small fraction of the keys.

## Cache-aside
aliases: cache aside, lazy loading cache
see: design-caching
The common caching pattern: read from the cache; on a miss, read the database and store the result in the cache for next time.

## TTL
aliases: time to live
see: design-caching
How long a cached (or DNS) entry stays valid before it expires and must be fetched again.

## Message queue
aliases: message queues, queueing
see: design-async
A buffer between producers and consumers, so work can be done later, retried and spread over many workers.

## At-least-once delivery
aliases: at least once, at-least-once
see: design-async
A guarantee that each message is delivered, possibly more than once, so consumers must be idempotent.

## Eventual consistency
aliases: eventually consistent
see: design-async
Copies of the data may disagree for a while after a write but converge if no new writes arrive.

## CAP theorem
aliases: CAP
see: design-reliability
During a network partition a distributed system must choose between consistency (every read sees the latest write) and availability (every request gets an answer).

## Circuit breaker
aliases: circuit breakers
see: design-reliability
A wrapper that stops calling a failing dependency for a while after repeated errors, failing fast instead of piling up timeouts.

## Microservices
aliases: microservice
see: design-architecture
An architecture of small services, each owning its data and deployed independently, communicating over the network.

## Big-O notation
aliases: Big-O, big O, time complexity, asymptotic
see: ds-cost
A description of how an algorithm's work grows with input size, ignoring constant factors: O(1), O(log n), O(n), O(n²).

## Amortized
aliases: amortized cost, amortized analysis
see: ds-arrays
The average cost per operation over a long sequence, even if some single operations are expensive, like a dynamic array's occasional resize.

## Dynamic array
aliases: dynamic arrays
see: ds-arrays
An array that grows by allocating a bigger block and copying when it's full, like Python's `list`, making append amortized O(1).

## Ring buffer
aliases: circular buffer, ring buffers
see: ds-arrays
A fixed-size array where writing past the end wraps around to the start, overwriting the oldest element.

## Linked list
aliases: linked lists, doubly linked list
see: ds-linked
A sequence of nodes where each node points to the next (and, in a doubly linked list, the previous). Insertion and removal at a known node are O(1); indexing is O(n).

## Sentinel node
aliases: sentinel, sentinels
see: ds-linked
A dummy node at the ends of a linked list so every real node has neighbours, which removes special cases for empty lists and ends.

## Stack
aliases: stacks, LIFO
see: ds-stacks
tracks: ds, algo
A last-in, first-out collection: you push onto the top and pop from the top.

## Queue
aliases: queues, FIFO
see: ds-stacks
tracks: ds, algo
A first-in, first-out collection: you add at the back and remove from the front.

## Deque
aliases: double-ended queue
see: ds-stacks
tracks: ds, algo
A double-ended queue that adds and removes at both ends in O(1), like Python's `collections.deque`.

## Call stack
see: ds-stacks
The stack of frames for the function calls currently in progress. Each call pushes a frame and each return pops one.

## Monotonic stack
see: ds-stacks
A stack kept in increasing or decreasing order, used to answer "next larger / smaller element" questions in one pass.

## Hash table
aliases: hash tables, hash map, hashmap
see: ds-hash
A structure that stores key-value pairs in an array of buckets chosen by hashing the key, giving O(1) average lookups. Python's `dict` and `set` are hash tables.

## Hash function
aliases: hash functions, hashing
see: ds-hash
A function that maps a value to an integer. Equal values must get equal hashes, and good functions spread different values evenly.

## Collision
aliases: collisions, hash collision
see: ds-hash
Two different keys landing in the same hash-table bucket, handled by chaining or open addressing.

## Load factor
see: ds-hash
Entries divided by buckets in a hash table. When it passes a threshold the table resizes.

## Hashable
aliases: unhashable
see: ds-hash
A value whose hash can't change while it's stored, so it can be a dict key or set member. In Python, immutable built-ins are hashable; lists, dicts and sets aren't.

## Binary tree
aliases: binary trees
see: ds-trees
A tree where each node has at most two children, called left and right.

## Binary search tree
aliases: BST, BSTs, binary search trees
see: ds-trees
A binary tree where every key in a node's left subtree is smaller and every key in its right subtree is larger, so search follows one path from the root.

## Balanced tree
aliases: self-balancing tree, AVL tree, red-black tree
see: ds-trees
A search tree that restructures itself to keep its height O(log n), whatever order keys arrive in.

## B-tree
aliases: B-trees, B+ tree, B+ trees
see: ds-trees
A search tree with many keys per node, built so each node fills one disk page. Database indexes are B+ trees.

## In-order traversal
aliases: in-order, inorder
see: ds-trees
Visiting a binary tree's left subtree, then the node, then the right subtree. On a binary search tree it yields the keys in sorted order.

## Heap
aliases: heaps, binary heap, min-heap, max-heap
see: ds-heaps
tracks: ds, algo
A tree stored in an array where every parent is ≤ its children (in a min-heap), so the smallest item is always at the root. Push and pop are O(log n).

## Priority queue
aliases: priority queues
see: ds-heaps
A collection that always removes the item with the best priority next, usually implemented with a heap.

## Graph
aliases: graphs
see: ds-graphs
tracks: ds, algo
A set of vertices connected by edges, which may be directed and may carry weights.

## Adjacency list
aliases: adjacency lists
see: ds-graphs
A graph representation that stores, for each vertex, the list of its neighbours.

## Breadth-first search
aliases: BFS
see: ds-graphs
Exploring a graph in rings of increasing distance from a start vertex, using a queue. It finds the paths with the fewest edges.

## Depth-first search
aliases: DFS
see: ds-graphs
Exploring a graph by going as deep as possible along each branch before backing up, using recursion or a stack.

## Topological order
aliases: topological sort, topological sorting, topologically sorted
see: ds-graphs
An ordering of a directed graph's vertices where every edge points forward, so each item comes after everything it depends on. It exists only if there are no cycles.

## DAG
aliases: directed acyclic graph, directed acyclic graphs
see: ds-graphs
A directed graph with no cycles, such as task dependencies or a build graph.

## Trie
aliases: tries, prefix tree, prefix trees
see: ds-tries
A tree of characters where each path from the root spells a prefix, so all words sharing a prefix share a path.

## Union-find
aliases: disjoint set, disjoint-set union, DSU
see: ds-unionfind
A structure for groups that only merge: `union` joins two groups and `find` returns a group's representative, both nearly O(1).

## LRU cache
aliases: least recently used
see: ds-boss
A cache that, when full, evicts the entry used least recently. Built from a hash table plus a doubly linked list.

## Recursion
see: algo-recursion
A function solving a problem by calling itself on smaller versions of it, down to a base case it answers directly.

## Base case
aliases: base cases
see: algo-recursion
The input small enough for a recursive function to answer without recursing, which is where the recursion stops.

## Memoization
aliases: memoize, memoized
see: algo-recursion
Caching a function's result for each set of arguments so repeated calls return instantly. `functools.cache` does it in Python.

## Divide and conquer
see: algo-recursion
Splitting a problem into independent parts of similar size, solving each recursively and combining the results, as merge sort does.

## Binary search
see: algo-bsearch
Finding a value in sorted data by repeatedly halving the range that could contain it: O(log n).

## Stable sort
aliases: stable sorting
see: algo-sorting
A sort that keeps items with equal keys in their original relative order.

## Merge sort
see: algo-sorting
A divide-and-conquer sort: sort each half, then merge the two sorted halves. O(n log n) always, and stable.

## Quicksort
see: algo-sorting
A sort that partitions around a pivot and sorts each side recursively. O(n log n) expected with a random pivot, O(n²) in the worst case.

## Two pointers
see: algo-pointers
Walking two indexes through a sequence (from both ends, or one behind the other) so a pair or range search takes one pass instead of a nested loop.

## Sliding window
aliases: sliding windows
see: algo-pointers
A contiguous range that moves along a sequence, updated incrementally as elements enter and leave instead of being recomputed.

## Prefix sum
aliases: prefix sums
see: algo-pointers
The running total of a sequence up to each position, so any range's sum is the difference of two prefix sums.

## Backtracking
see: algo-backtracking
Searching all combinations by making a choice, exploring what follows, then undoing the choice and trying the next, abandoning branches that can't succeed.

## Pruning
see: algo-backtracking
Stopping the exploration of a branch as soon as it can't lead to a valid or better answer.

## Dynamic programming
aliases: DP
see: algo-dp
Solving a problem from the answers to its overlapping smaller subproblems, each computed once and stored, top-down with memoization or bottom-up in a table.

## Knapsack problem
aliases: knapsack, 0/1 knapsack
see: algo-dp
Choosing items with weights and values to maximize total value within a weight limit, solved with dynamic programming.

## Edit distance
aliases: Levenshtein distance
see: algo-dp2
The fewest single-character insertions, deletions and substitutions that turn one string into another.

## Longest common subsequence
aliases: LCS
see: algo-dp2
The longest sequence that appears in the same order (not necessarily contiguously) in two sequences. Diff tools are built on it.

## Greedy algorithm
aliases: greedy algorithms
see: algo-greedy
tracks: ds, algo
An algorithm that makes the locally best choice at each step and never reconsiders it. Correct only for problems where an exchange argument proves it.

## Exchange argument
see: algo-greedy
A proof technique for greedy algorithms: show any optimal solution can be changed to agree with the greedy choice without getting worse.

## Dijkstra's algorithm
aliases: Dijkstra
see: algo-graphs
Finds the cheapest paths from a source in a graph with non-negative edge weights by repeatedly finalizing the closest unfinished vertex, using a heap.

## Minimum spanning tree
aliases: MST, minimum spanning trees
see: algo-graphs
The cheapest set of edges connecting every vertex of a weighted graph, with no cycles.

## Critical path
see: algo-graphs
The longest chain of dependent tasks in a project plan. Its length is the shortest possible schedule, and any delay on it delays the whole project.

## Fenwick tree
aliases: binary indexed tree, BIT
see: ds-ranges
An array-based structure that stores block totals, so changing one value and asking for any prefix or range total both take O(log n). Slot `i` covers the block ending at `i` whose length is the lowest set bit of `i`.

## Segment tree
aliases: segment trees
see: ds-ranges
A binary tree in which each node stores the combined answer (sum, minimum, maximum) for a range of positions, giving O(log n) range queries and point updates for any associative operation.

## Monotonic deque
see: algo-pointers
A deque of indexes kept in decreasing (or increasing) order of their values, so its front is always the maximum (or minimum) of a sliding window, with each index pushed and popped once.

## Kadane's algorithm
aliases: Kadane, maximum subarray
see: algo-dp
A one-pass dynamic program for the largest sum of a contiguous run: at each element, the best run ending there either extends the previous one or starts fresh.

## Bitmask
aliases: bitmasks, bit mask
see: algo-bits
An integer used as a small set or a group of flags, where bit `i` says whether item `i` is included. Set union, intersection and subset tests become single bitwise operations.

## XOR
aliases: exclusive or
see: algo-bits
A bitwise operation whose result bit is 1 when exactly one input bit is 1. Equal values cancel (`a ^ a = 0`), which is how XOR finds the one unpaired value in a list.

## Bitmask DP
aliases: bitmask dynamic programming
see: algo-bits
Dynamic programming whose state is the set of items used so far, stored as an integer mask: `2ⁿ` states instead of `n!` orderings, practical up to about 20 items.
