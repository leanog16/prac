:::interview
id: vm-vs-container
kind: concept
q: How is a container different from a virtual machine?
---
A **virtual machine** emulates hardware: each VM runs its own full operating system kernel on a hypervisor. A **container** is a normal process on the host, isolated using kernel features: **namespaces** (its own view of processes, network, mounts, hostname, users) and **cgroups** (limits on CPU, memory and I/O), with its own filesystem from an image.

Consequences: containers start in milliseconds and use far less memory, because there's no second kernel; but they share the host's kernel, so a Linux container needs a Linux kernel (Docker Desktop runs a small Linux VM on macOS and Windows), and the isolation boundary is thinner. VMs are a stronger security boundary, which is why cloud providers run customers' containers inside VMs or microVMs (Firecracker).
:::

:::interview
id: layer-cache
kind: debugging
q: Every small code change makes `docker build` reinstall all dependencies, taking 5 minutes. What's wrong and how do you fix it?
---
Almost certainly the Dockerfile copies the whole project **before** installing dependencies:

```dockerfile
COPY . .
RUN pip install -r requirements.txt
```

Any change to any file changes the `COPY . .` layer, which invalidates the cache for every instruction after it, including the install. Copy the dependency manifest first, install, then copy the rest:

```dockerfile
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
```

Now dependencies are reinstalled only when `requirements.txt` changes. Also add a `.dockerignore` (excluding `.git`, `node_modules`, virtualenvs, build output) so unrelated files don't bust the cache or bloat the context, and in CI use a cache backend (`--cache-from`, BuildKit cache mounts) because fresh runners start with an empty cache.
:::

:::interview
id: small-images
kind: design
q: How do you make a production image small and secure?
---
- **Multi-stage builds**: compile and install in a builder stage, copy only the artifacts (a jar, a virtualenv, a static binary) into a slim runtime stage.
- **A minimal base**: `-slim` variants, distroless, or alpine where its musl libc is fine. Fewer packages means fewer vulnerabilities to patch.
- **Pin versions**: a specific tag, or better a digest, so builds are reproducible.
- **Run as a non-root user** (`USER app`), with a read-only root filesystem where possible.
- **No secrets in layers**: anything `COPY`'d or set with `ENV` stays in the image history, even if a later layer deletes it. Use build secrets (`RUN --mount=type=secret`) and runtime secrets.
- **Clean up in the same `RUN`** that creates junk (`apt-get install … && rm -rf /var/lib/apt/lists/*`), since a later layer can't shrink an earlier one.
- **Scan** images in CI (Trivy, Grype, Docker Scout) and rebuild regularly to pick up base-image patches.
:::

:::interview
id: cmd-entrypoint
kind: concept
q: What's the difference between `CMD` and `ENTRYPOINT`, and between their shell and exec forms?
---
`ENTRYPOINT` is the executable the container runs; `CMD` provides default arguments (or the default command when there's no entrypoint). `docker run image args` replaces `CMD` but appends to `ENTRYPOINT`. A common pattern: `ENTRYPOINT ["python", "-m", "app"]` with `CMD ["--port", "8000"]`.

**Exec form** (`["uvicorn", "main:app"]`) runs the program directly as PID 1. **Shell form** (`uvicorn main:app`) runs it under `/bin/sh -c`, so the shell is PID 1 and usually doesn't forward `SIGTERM` to your app: `docker stop` then waits 10 seconds and kills it with `SIGKILL`, skipping graceful shutdown. Prefer exec form; if you need a shell script as an entrypoint, end it with `exec "$@"` so your app replaces the shell.
:::

:::interview
id: volumes-vs-bind
kind: concept
q: When do you use a named volume, a bind mount, or neither?
---
- **Named volume**: data the container produces and must keep, such as a database's data directory. Docker manages where it lives; it survives container removal and works the same on every host.
- **Bind mount**: a host path mapped into the container, mainly in **development** (live-editing source code) or to inject a config file. It depends on the host's directory layout and file permissions.
- **Neither**: the application's code and dependencies. They belong in the image, so the same image runs identically everywhere.

The container's own writable layer is for scratch data only: it disappears with the container and is slower than a volume.
:::

:::interview
id: networking
kind: scenario
q: Two containers in a Compose file can't talk to each other: the API gets "connection refused" on `localhost:5432`. Why?
---
Inside a container, `localhost` is **that container's own** network namespace, not the host's or the database's. The database is another container with its own address.

Compose puts the services on a shared network where each **service name** resolves via Docker's DNS, so the API should connect to `db:5432` (if the service is called `db`). Other things to check:
- the database listens on `0.0.0.0`, not just `127.0.0.1` inside its container;
- `ports:` is only needed for access **from the host**; containers talk over the network directly;
- the API may start before the database is ready: use `depends_on` with `condition: service_healthy` and a healthcheck, and still retry connections in the app.
:::

:::interview
id: pid1-signals
kind: debugging
q: `docker stop` always takes 10 seconds for your container and the app never logs its shutdown message. What's happening?
---
Docker sends `SIGTERM` to the container's **PID 1**, waits 10 seconds (the default timeout), then sends `SIGKILL`. If it always takes the full 10 seconds, PID 1 isn't handling `SIGTERM`:

- The image uses the **shell form** of `CMD`/`ENTRYPOINT`, so PID 1 is `sh`, which doesn't forward signals. Switch to exec form.
- An entrypoint script starts the app as a child without `exec`. End it with `exec "$@"`.
- The app itself ignores `SIGTERM`. Add a handler (most frameworks do this for you), or note that PID 1 gets no default signal handlers from the kernel.
- The app spawns child processes that become zombies. Run with `--init` (tini) to get a minimal init that reaps them and forwards signals.

Graceful shutdown matters in production: rolling deploys and autoscaling stop containers constantly, and killed processes drop in-flight requests.
:::

:::interview
id: tags-digests
kind: concept
q: Why is deploying `myapp:latest` risky, and what should you do instead?
---
`latest` is just a tag, and tags are **mutable**: they can be moved to a different image at any time. Deploying `latest` means you can't tell which code is running, two nodes may pull different images, and rolling back to "the previous latest" is impossible.

Instead, tag each build immutably, typically with the Git commit SHA (and a semantic version for releases), deploy that exact tag, or better, the image **digest** (`myapp@sha256:...`), which is a content hash and can never point at anything else. Keep `latest` only as a convenience for humans, if at all.
:::

:::interview
id: compose-prod
kind: design
q: Is Docker Compose suitable for production?
---
It depends on scale. Compose is excellent for development, CI test environments and **single-host** deployments: a small app on one VM with `restart: unless-stopped`, healthchecks, resource limits, log rotation and volumes is a perfectly reasonable production setup.

What it lacks is **multi-host orchestration**: scheduling containers across machines, replacing them when a host dies, rolling updates with automatic rollback, service discovery and load balancing across nodes, autoscaling and secret distribution. When you need those, use an orchestrator: Kubernetes, ECS, Nomad, or a platform such as Cloud Run. A common path is Compose in development and CI, with the same images deployed to ECS or Kubernetes.
:::

:::interview
id: debug-container
kind: scenario
q: A container exits immediately after `docker run`. How do you find out why?
---
1. `docker ps -a` shows the exit code. 0 means the main process simply finished (for example, a command that runs and returns, or a server started in the background). 137 means it was killed with `SIGKILL`, often by the **OOM killer** (`docker inspect` shows `OOMKilled: true`). 1 or similar means the app errored.
2. `docker logs <container>` shows what it printed before exiting.
3. `docker inspect` shows the command, entrypoint, environment, mounts and state.
4. Reproduce interactively: `docker run -it --entrypoint sh image` to look around the filesystem and run the command by hand.
5. Common causes: a missing environment variable or config file, a wrong working directory, a bind mount hiding files that were in the image, a server binding to `127.0.0.1` only, or a CPU-architecture mismatch (`exec format error` on an arm64 image run on amd64, or vice versa).
:::
