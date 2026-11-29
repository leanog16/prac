:::interview
id: ci-vs-cd
kind: concept
q: What's the difference between continuous integration, continuous delivery and continuous deployment?
---
- **Continuous integration**: developers merge small changes into the main branch frequently (at least daily), and every change is automatically built and tested, so integration problems show up within minutes instead of at the end of a project.
- **Continuous delivery**: every change that passes the pipeline produces a **releasable** artifact, deployed automatically to staging; releasing to production is a business decision, often one click.
- **Continuous deployment**: every change that passes the pipeline goes to production automatically, with no manual gate.

Continuous deployment needs strong automated tests, monitoring, feature flags to separate deploying code from releasing features, and fast rollback. The point of all three is the same: small, frequent, low-risk changes instead of large, rare, risky ones.
:::

:::interview
id: build-once
kind: design
q: Why should you "build once, deploy many", and what does a pipeline that does it look like?
---
If each environment rebuilds from source, staging and production can end up running **different binaries**: a dependency resolved differently, a base image updated in between. You'd have tested something other than what you shipped.

Instead, build **one immutable artifact** per commit (a container image tagged with the commit SHA, or a versioned package), test it, and **promote that same artifact** through environments: dev → staging → production. Environment differences come from configuration and secrets injected at deploy time, never from the build. A typical pipeline: lint and unit tests → build image → integration tests against the image → push to registry → deploy to staging → smoke tests → approval (or automatic) → deploy the same digest to production.
:::

:::interview
id: flaky-tests
kind: scenario
q: The pipeline fails randomly about one run in ten, and passes on retry. The team has started clicking "re-run" by habit. What do you do?
---
Flaky tests destroy trust in CI: people stop believing red builds, and real failures get re-run away.

1. **Measure**: track failures per test across runs to find the flaky ones (most CI systems and test reporters can do this).
2. **Quarantine** a known-flaky test (skip it with a ticket, or run it in a non-blocking job) so the main pipeline is trustworthy again, but with an owner and a deadline.
3. **Fix the cause**. Common ones: dependence on timing (`sleep` instead of waiting for a condition), test order and shared state (a database not reset between tests), real network calls, time zones and the current date, randomness without a fixed seed, and parallel tests sharing ports or files.
4. **Prevent**: run tests in random order, isolate test data, use fake clocks, and treat a new flaky test as a bug.

Automatic retries can hide the problem; if you use them, record and report every retry.
:::

:::interview
id: secrets-in-ci
kind: concept
q: How should a CI pipeline get credentials to deploy to the cloud?
---
Avoid long-lived access keys stored as CI secrets if you can: they leak through logs, forks and compromised dependencies, and they're rarely rotated.

Prefer **OIDC federation**: the CI provider (GitHub Actions, GitLab) issues a short-lived signed token for each job describing the repository, branch and environment. The cloud provider (an AWS IAM role with a trust policy, GCP workload identity, Azure federated credentials) is configured to trust tokens only for specific repos and branches, and exchanges the token for temporary credentials that expire within an hour.

Also: give the role **least privilege** (deploy to this service, not admin), use protected environments with required reviewers for production, never echo secrets, avoid running untrusted pull-request code with access to secrets (`pull_request_target` is a classic trap), and pin third-party actions to a commit SHA.
:::

:::interview
id: deploy-strategies
kind: concept
q: Compare rolling, blue-green and canary deployments.
---
- **Rolling**: replace instances in batches, so old and new versions run side by side for a while. Cheap and the default in most orchestrators, but rollback means rolling again, and both versions must be compatible (APIs, database schema).
- **Blue-green**: run a full second environment with the new version, test it, then switch all traffic at once (load balancer or DNS). Instant switch and instant rollback (switch back), at the cost of double capacity during the release.
- **Canary**: send a small share of traffic (1%, then 10%, …) to the new version, compare error rates and latency with the old one, and promote or roll back automatically. Catches problems that only real traffic reveals, with a small blast radius, but needs good metrics and traffic-splitting.

All of them depend on **backward-compatible database changes**: expand the schema first (add columns, keep the old ones), deploy, migrate data, and only then contract (drop the old columns) in a later release.
:::

:::interview
id: pipeline-speed
kind: scenario
q: The pipeline takes 40 minutes. Developers batch up changes to avoid waiting. How do you speed it up?
---
First, **measure** which steps take the time; then:
- **Cache dependencies** (package manager caches keyed on the lockfile) and **Docker layers** (BuildKit cache exported to the registry or the CI cache).
- **Parallelize**: run independent jobs at once (lint, unit tests, type checks), and shard the test suite across several runners.
- **Fail fast**: put the quickest, most-likely-to-fail checks first.
- **Only build what changed** in a monorepo (path filters, or a build tool that knows the dependency graph).
- **Fix slow tests**: replace sleeps, share expensive fixtures, move broad end-to-end tests to a later stage or nightly run, and keep the per-commit suite focused.
- **Bigger or warmer runners** where cost allows.

A practical target is under 10 minutes from push to a green or red result for the main checks; past that, people stop waiting and start batching, which is exactly what CI is meant to prevent.
:::

:::interview
id: migrations
kind: design
q: How do you run database migrations safely in an automated deployment?
---
- Keep migrations **versioned in the repo** (Alembic, Flyway, Liquibase) and run them as a **separate pipeline step** before the new code is rolled out, not on every app instance's startup (several instances racing to migrate is a classic failure).
- Make every migration **backward compatible** with the code currently running, because during a rolling deploy old and new versions share the database. Use **expand and contract**: add a nullable column → deploy code that writes both → backfill → deploy code that reads the new one → drop the old column in a later release.
- Avoid long locks on big tables: create indexes concurrently, add columns without rewriting the table, backfill in batches.
- Test migrations in CI against a copy of production-like data, and have a plan for rollback (usually a forward fix, since down-migrations rarely restore data).
:::

:::interview
id: trunk-based
kind: concept
q: What is trunk-based development, and how do you ship unfinished features with it?
---
In **trunk-based development**, everyone integrates small changes into the main branch ("trunk") at least daily, with short-lived branches (hours to a day or two) instead of long-lived feature branches. Merges stay small, conflicts stay rare, and CI tests the code that actually ships.

Unfinished work is merged **behind a feature flag**: the code is deployed but switched off, then enabled for internal users, then a percentage of users, then everyone. This separates **deploying** (a technical event) from **releasing** (a product decision). The costs are flag management (clean up old flags, or they become technical debt) and testing both paths while a flag exists.
:::

:::interview
id: supply-chain
kind: design
q: How do you protect a CI/CD pipeline against supply-chain attacks?
---
- **Pin dependencies** with lockfiles and hashes, and pin third-party CI actions to a full commit SHA, not a moving tag.
- **Scan** dependencies and images for known vulnerabilities (Dependabot, Renovate, Trivy) and update regularly.
- **Least privilege** for the pipeline: read-only tokens by default (`permissions:` in GitHub Actions), short-lived OIDC credentials for deploys, separate jobs for untrusted code from forks.
- **Protect the main branch**: required reviews and required status checks, no direct pushes, and protected deployment environments.
- **Sign and attest** artifacts (Sigstore cosign, SLSA provenance) so deployments can verify an image was built by your pipeline from a specific commit.
- **Audit** who can change workflows and secrets, and alert on changes.
:::

:::interview
id: rollback
kind: scenario
q: A deploy has just gone out and error rates jump. Walk through what you do.
---
1. **Stop the bleeding first**: roll back to the previous known-good version (redeploy the previous image digest, switch blue-green back, or turn off the feature flag). Rolling back is usually faster and safer than debugging forward in production.
2. **Communicate**: announce the incident in the team's channel, with who is leading and what's happening.
3. **Confirm recovery** with metrics, not hope: error rates, latency, and the specific failing endpoint.
4. **Investigate** with the bad version out of traffic: logs, traces, the diff between versions, and whether a database migration or configuration change went out with it (those can make rollback harder, which is why migrations must be backward compatible).
5. **Follow up** with a blameless post-incident review: why the tests and canary didn't catch it, and what check would have.

The ability to do step 1 in minutes is the main reason to invest in immutable artifacts and automated deploys.
:::
