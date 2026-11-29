:::interview
id: ioc-di
kind: concept
q: What is inversion of control in Spring, and why prefer constructor injection?
---
**Inversion of control** means your classes don't create their collaborators; the **Spring container** does. It scans for components (`@Service`, `@Repository`, `@Component`, `@Bean` methods), builds each bean once (singleton scope by default) and injects the beans each one needs. That decouples classes from concrete implementations and makes them easy to test with fakes.

Prefer **constructor injection**:
- dependencies can be `final`, so the object is fully built and immutable after construction;
- required dependencies are explicit, and a missing one fails at startup;
- tests can just call `new OrderService(fakeRepo, fakeClock)` without Spring;
- a constructor with too many parameters is a visible sign the class does too much.

Field injection (`@Autowired` on a field) hides dependencies and needs reflection or Spring to set them in tests.
:::

:::interview
id: transactional-pitfalls
kind: debugging
q: A method annotated with `@Transactional` doesn't roll back when an exception is thrown inside it. What are the usual reasons?
---
1. **Self-invocation**: the method is called from another method in the **same class** (`this.save()`). Spring's transactions are applied by a **proxy** around the bean; internal calls bypass the proxy, so no transaction starts. Move the method to another bean, or call through the proxy.
2. **Checked exceptions**: by default Spring rolls back only on **unchecked** exceptions (`RuntimeException`, `Error`). A checked exception commits unless you use `@Transactional(rollbackFor = Exception.class)`.
3. **The exception is caught** inside the method and not rethrown, so the proxy never sees it.
4. **Non-public methods**: proxies only intercept public methods (in classic Spring AOP).
5. **No transaction manager** for that datasource, or a database engine without transactions (MyISAM).

Testing it: an integration test that triggers the failure and asserts the row isn't there.
:::

:::interview
id: n-plus-one-jpa
kind: scenario
q: A Spring Data JPA endpoint listing orders with their customers fires hundreds of SQL queries. How do you fix it?
---
That's the **N+1 problem**: one query loads the orders, then each `order.getCustomer()` (a lazy association) triggers another query.

Fixes, depending on the case:
- A **fetch join** in a query: `@Query("select o from Order o join fetch o.customer")`.
- An **`@EntityGraph(attributePaths = "customer")`** on the repository method.
- **Batch fetching** (`hibernate.default_batch_fetch_size`), which loads lazy associations in groups with `IN (...)`.
- A **DTO projection** that selects only the needed columns in one query, which also avoids loading whole entities.

Watch out: fetch-joining a **collection** together with pagination makes Hibernate paginate in memory (with a warning). Then page the parent ids first, or use batch fetching. Turn on SQL logging (or a datasource proxy) in tests to catch query-count regressions.
:::

:::interview
id: entity-dto
kind: design
q: Why shouldn't you return JPA entities directly from REST controllers?
---
- **Coupling**: the API's JSON shape becomes tied to the database schema; renaming a column changes your public API.
- **Lazy loading**: serializing an entity can trigger lazy associations, causing N+1 queries, `LazyInitializationException` outside a transaction, or infinite recursion on bidirectional relationships.
- **Over-exposure**: fields like password hashes or internal flags leak unless carefully excluded.
- **Mass assignment**: binding request JSON straight onto an entity lets clients set fields they shouldn't (`role`, `ownerId`).

Use request and response **DTOs** (Java records work well), validate the request DTO with Bean Validation, and map explicitly (by hand or with MapStruct). It's a little more code, and it makes the API stable and safe to evolve.
:::

:::interview
id: validation-errors
kind: concept
q: How do you validate input and return consistent error responses in a Spring Boot REST API?
---
Annotate the request DTO with Bean Validation constraints (`@NotBlank`, `@Size`, `@Email`, `@Positive`, custom constraints) and the controller parameter with `@Valid`. Invalid input throws `MethodArgumentNotValidException`.

Handle errors centrally with a `@RestControllerAdvice` containing `@ExceptionHandler` methods that map exceptions to status codes and a consistent body: validation errors to 400 with per-field messages, a domain `NotFoundException` to 404, optimistic-lock and unique-constraint conflicts to 409, anything unexpected to 500 with a generic message and the details only in logs. Spring 6 supports RFC 7807 **Problem Details** (`ProblemDetail`) as a standard error format. Business rules that need the database (is this email taken?) belong in the service layer, not in annotations.
:::

:::interview
id: profiles-config
kind: concept
q: How does Spring Boot decide which configuration value wins, and how do you handle per-environment settings?
---
Spring Boot reads properties from many sources in a defined **precedence order**. Roughly, from lowest to highest: defaults, `application.properties`/`.yml` inside the jar, profile-specific files (`application-prod.yml`), files outside the jar, **environment variables**, and command-line arguments. Higher sources override lower ones, so an environment variable `SPRING_DATASOURCE_URL` overrides the file.

Use **profiles** (`spring.profiles.active=prod`) for genuinely different setups, bind settings to typed `@ConfigurationProperties` classes validated at startup, and keep secrets out of the repository: inject them as environment variables or through a secrets manager. Avoid sprinkling `@Profile` through business code; configuration differences should mostly be values, not different behaviour.
:::

:::interview
id: security-filter-chain
kind: concept
q: How does Spring Security process a request, and where do authentication and authorization happen?
---
Spring Security is a chain of **servlet filters** in front of your controllers (the `SecurityFilterChain` you configure). For each request, an authentication filter (form login, HTTP Basic, bearer-token/JWT resource server, session) extracts credentials and asks the `AuthenticationManager` to verify them; the resulting `Authentication` is stored in the `SecurityContext` for that request. Then **authorization** checks it: URL rules in the filter chain (`requestMatchers("/admin/**").hasRole("ADMIN")`) and method-level rules (`@PreAuthorize("hasRole('ADMIN') or #id == principal.id")`).

Unauthenticated requests get 401 (via the `AuthenticationEntryPoint`); authenticated but forbidden ones get 403 (via the `AccessDeniedHandler`). Know the defaults to change for APIs: CSRF protection is needed for cookie-based sessions, but not for stateless bearer tokens; sessions should be `STATELESS` for token-based APIs.
:::

:::interview
id: testing-slices
kind: design
q: How would you structure tests for a Spring Boot service?
---
A pyramid, fastest first:
- **Unit tests** of services and domain logic with plain JUnit and fakes or Mockito: no Spring context, milliseconds each.
- **Slice tests**: `@WebMvcTest` loads only the web layer for one controller (with `MockMvc`, mocking the service) to check routing, validation, status codes and JSON; `@DataJpaTest` loads only JPA against a database to test repository queries.
- **Integration tests** with `@SpringBootTest` and a real database in a container (**Testcontainers**), for the critical paths end to end, including transactions and migrations.

Keep the context cache effective (avoid needless `@MockBean` variations, which force new contexts), use the same database engine as production rather than H2 when SQL differs, and test failure paths: validation errors, conflicts, unauthorized access.
:::

:::interview
id: optimistic-locking
kind: scenario
q: Two users edit the same task at the same time, and one user's changes silently disappear. How do you prevent that with JPA?
---
That's a **lost update**: both read version A, both save, and the second save overwrites the first.

Add **optimistic locking**: a `@Version` field (an integer or timestamp) on the entity. Hibernate includes it in updates, `UPDATE task SET ..., version = 6 WHERE id = 42 AND version = 5`, and if no row matches (someone else saved first), it throws `OptimisticLockException`. Return **409 Conflict** to the client, which can reload and reapply the change or show a merge screen. Expose the version to clients (as an ETag or a field) so it survives the round trip through the UI.

Pessimistic locking (`SELECT ... FOR UPDATE` via `@Lock(PESSIMISTIC_WRITE)`) instead blocks the second writer. It suits short, high-contention operations such as decrementing stock, but holding locks across user think-time is a bad idea.
:::

:::interview
id: startup-actuator
kind: scenario
q: A Spring Boot service in production is slow and occasionally runs out of memory. What tools and endpoints help you investigate?
---
- **Actuator**: `/actuator/health` (with liveness and readiness groups for orchestrators), `/actuator/metrics` and **Micrometer** exporting to Prometheus or CloudWatch: JVM heap, GC pauses, thread counts, HTTP latency percentiles, connection-pool usage (HikariCP active/pending connections are a classic bottleneck).
- **Logs and traces**: structured logs with request ids, and distributed tracing (Micrometer Tracing / OpenTelemetry) to see where time goes across services.
- **Memory**: set container-aware heap limits (`-XX:MaxRAMPercentage`), capture a heap dump on OOM (`-XX:+HeapDumpOnOutOfMemoryError`) and analyse it (Eclipse MAT) for leaks such as unbounded caches or huge result sets loaded into memory.
- **CPU and blocking**: thread dumps (`jcmd <pid> Thread.print`) show threads stuck waiting on the database pool or locks; async-profiler or JFR (Java Flight Recorder) shows hot code.

Secure Actuator: expose only what's needed, and not publicly.
:::
