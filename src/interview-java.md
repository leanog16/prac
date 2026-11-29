:::interview
id: equals-hashcode
kind: concept
q: Why must you override `hashCode` whenever you override `equals` in Java?
---
Hash-based collections (`HashMap`, `HashSet`) first use `hashCode` to pick a bucket, then `equals` to compare within it. The contract says **equal objects must have equal hash codes**. If you override `equals` (two `Money` objects with the same amount and currency are equal) but keep `Object.hashCode` (based on identity), two equal objects land in different buckets: `set.contains(new Money(5, "EUR"))` returns `false` even though an equal object is in the set, and duplicates creep in.

Base both on the same fields (`Objects.hash(amount, currency)`), or use a **record**, which generates both. And don't use mutable fields in them for objects stored in hash collections: if a field changes after insertion, the object sits in the wrong bucket and can't be found.
:::

:::interview
id: abstract-vs-interface
kind: concept
q: When would you use an abstract class rather than an interface?
---
An **interface** defines a capability that unrelated classes can share (`Comparable`, `Notifier`), and a class can implement many. Since Java 8 interfaces can have `default` methods, but they can't hold instance state.

An **abstract class** is a partial implementation for a family of closely related classes: it can have fields, constructors, protected helpers and a template method that subclasses fill in. A class can extend only one.

Rule of thumb: program to **interfaces** at boundaries (parameters, return types, dependencies) so implementations can be swapped and mocked; use an abstract class only when subclasses genuinely share state and behaviour, and even then consider **composition** (holding a helper object) instead, which avoids deep, brittle hierarchies.
:::

:::interview
id: composition-inheritance
kind: design
q: "Favour composition over inheritance." What does that mean, and when is inheritance still right?
---
Inheritance couples a subclass to its parent's **implementation**: changes to the parent can break subclasses (the fragile base class problem), you inherit every method whether it makes sense or not (a `Stack extends Vector` that allows inserting in the middle), and you can only have one parent.

**Composition** builds behaviour by holding other objects and delegating to them, usually through interfaces: a `TaskService` that *has* a `TaskRepository` and a `Notifier`. Behaviour can be swapped at runtime and tested in isolation, and classes stay small.

Inheritance is still right for a genuine **is-a** relationship where the subclass can be used anywhere the parent is expected without surprises (the **Liskov substitution principle**), especially for frameworks' designed extension points. If you need to override a method to throw `UnsupportedOperationException`, the hierarchy is wrong.
:::

:::interview
id: immutability
kind: concept
q: How do you make a class immutable in Java, and why would you?
---
- Make the class `final` (or the constructor private with factories) so subclasses can't add mutable state.
- Make all fields `private final`, set once in the constructor.
- Provide no setters; "modifying" methods return a **new** object (`withStatus(DONE)`).
- **Defensively copy** mutable inputs and outputs: store `List.copyOf(items)`, never the caller's list, and don't hand out internal arrays.

Or use a **record**, which gives final fields, a constructor, accessors, `equals`, `hashCode` and `toString` (still copy mutable components in its compact constructor).

Why: immutable objects are **thread-safe** without locks, can be shared and cached freely, are safe as map keys, and are easier to reason about, since their state can't change behind your back. `String`, `LocalDate` and `BigDecimal` are immutable for these reasons.
:::

:::interview
id: checked-unchecked
kind: concept
q: Checked versus unchecked exceptions: what's the difference and how do you decide which to throw?
---
**Checked** exceptions (subclasses of `Exception` but not `RuntimeException`, like `IOException`) must be caught or declared with `throws`; the compiler enforces it. **Unchecked** ones (`RuntimeException` and subclasses, like `IllegalArgumentException`, `NullPointerException`) needn't be.

Common modern guidance: use **unchecked** exceptions for programming errors and violated preconditions (`IllegalArgumentException`, `IllegalStateException`) and for most domain errors in application code, handled centrally (for example by a Spring `@ControllerAdvice`). Checked exceptions make sense when the caller can reasonably **recover** and must be forced to think about it, but they spread through every signature and don't compose with lambdas and streams, which is why many libraries avoid them.

Whatever you choose: never swallow exceptions silently, keep the cause when wrapping (`new ServiceException("...", e)`), and use try-with-resources for anything that must be closed.
:::

:::interview
id: hashmap-internals
kind: concept
q: How does `HashMap` work internally, and what is its time complexity?
---
A `HashMap` is an array of **buckets**. `put(k, v)` computes `k.hashCode()`, mixes the bits, and uses the result to pick a bucket; entries that collide are chained in a linked list in that bucket, which Java 8+ converts to a **balanced tree** once it holds more than 8 entries (so even many collisions cost O(log n), not O(n)). `get` finds the bucket the same way and compares keys with `equals`.

When the number of entries exceeds **capacity × load factor** (default 0.75), it **resizes**: doubles the array and redistributes the entries. So `get` and `put` are O(1) on average, and `put` is amortized O(1).

It isn't thread-safe: use `ConcurrentHashMap` for concurrent access. Iteration order is unspecified (use `LinkedHashMap` for insertion order, `TreeMap` for sorted keys at O(log n)).
:::

:::interview
id: streams-pitfalls
kind: debugging
q: What problems do people run into with Java streams?
---
- **Side effects** in `map`/`filter` (modifying external state) make code order-dependent and break with parallel streams; collect results with `collect` instead.
- **Reusing a stream**: a stream can only be consumed once; a second terminal operation throws `IllegalStateException`.
- **`Collectors.toMap` with duplicate keys** throws `IllegalStateException` unless you pass a merge function.
- **Laziness surprises**: intermediate operations don't run until a terminal operation does, so a `peek` for debugging may never print.
- **`parallelStream()` by default**: it uses the common fork-join pool, often makes small workloads slower, and blocking I/O inside it starves other parallel work.
- **`Optional` misuse**: calling `get()` without checking, or using `Optional` as a field or parameter type instead of a return type.
- Readability: a long chain of streams is not automatically clearer than a loop; use whichever reads better.
:::

:::interview
id: solid-example
kind: design
q: Pick two SOLID principles and show how violating them causes real problems.
---
**Single responsibility**: a `TaskService` that validates tasks, saves them, formats emails and sends notifications changes for four different reasons. A change to the email template means retesting persistence, and the class becomes impossible to test without a mail server. Split it into collaborators with one job each.

**Dependency inversion**: if `TaskService` does `new SmtpMailer()` inside, it depends on a concrete class: you can't swap in Slack notifications, and unit tests send real email. Depend on an interface (`Notifier`) passed into the constructor, and choose the implementation at the edge of the application (configuration, or Spring).

(Others: **open/closed**: add a new notification channel by adding a class, not editing a `switch`; **Liskov**: a subclass must honour the parent's contract; **interface segregation**: don't force clients to depend on methods they don't use.) The principles are heuristics for keeping change cheap, not rules to apply mechanically.
:::

:::interview
id: generics-erasure
kind: concept
q: What is type erasure in Java generics, and what can't you do because of it?
---
Generics are checked at **compile time** and then **erased**: at runtime, `List<String>` and `List<Integer>` are both just `List`, and type parameters become `Object` (or their bound) with casts inserted by the compiler. This kept compatibility with pre-generics code.

Consequences:
- You can't write `new T()` or `new T[10]`, or check `x instanceof List<String>`.
- You can't overload methods that differ only by type argument (`f(List<String>)` and `f(List<Integer>)` erase to the same signature).
- Primitive type arguments aren't allowed (`List<int>`), hence boxing to `Integer`.
- Raw types and unchecked casts can let the wrong type in, failing later with a `ClassCastException` far from the cause.

Workarounds include passing a `Class<T>` token, and wildcards (`? extends T` for reading, `? super T` for writing: "PECS") for flexible APIs.
:::

:::interview
id: model-library
kind: design
q: Model a library system where members borrow books, with limits and late fees. Which classes and responsibilities would you choose?
---
Start from nouns, verbs and rules:
- `Book` (title, ISBN) and `Copy` (a physical copy with an id and a status), because a library has several copies of one book.
- `Member` with a membership type that determines limits (`MembershipPolicy`: max loans, loan length, fee per day). Policies vary, so make that an interface or enum with behaviour.
- `Loan` (copy, member, borrowed date, due date, returned date), which knows whether it's overdue and computes its own fee given a `Clock` and the policy.
- `Library` (or a `LendingService`) coordinates: `checkout(member, copy)` enforces the rules (copy available, member under their limit, no unpaid fees) and creates a `Loan`; `return(copy)` closes the loan and records a fee.

Rules live where the data is: `Loan.feeOn(date)`, `Copy.isAvailable()`. Inject a `Clock` so overdue logic is testable. Walk a scenario ("Ada borrows two copies, returns one late") through the design to check that every responsibility has an owner.
:::
