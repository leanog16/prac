:::interview
id: ha-web-app
kind: design
q: Design a highly available deployment on AWS for a containerized web API with a PostgreSQL database.
---
- **Network**: a VPC spanning at least **two Availability Zones**, with public subnets (for the load balancer and NAT gateways) and private subnets (for the app and database) in each AZ.
- **Entry**: Route 53 → an **Application Load Balancer** across both AZs, with HTTPS from ACM certificates, health checks on a `/health` endpoint, and optionally CloudFront and WAF in front.
- **Compute**: **ECS on Fargate** (or EKS) running the image from ECR, with tasks spread across AZs, a minimum of two, and target-tracking auto scaling on CPU or request count. Tasks get permissions from a task IAM role, not keys.
- **Database**: **RDS PostgreSQL Multi-AZ** (a synchronous standby in another AZ with automatic failover), automated backups and point-in-time recovery, encryption at rest, and read replicas if reads need scaling. Credentials come from Secrets Manager.
- **Security**: security groups allowing ALB → app → database only; nothing in private subnets reachable from the internet.
- **Operations**: CloudWatch logs, metrics and alarms, and everything defined as code (CloudFormation, CDK or Terraform).

The single-AZ pieces to watch are NAT gateways (one per AZ for resilience) and anything you run on a single instance.
:::

:::interview
id: iam-roles-users
kind: concept
q: What's the difference between an IAM user, a role and a policy, and why do roles matter?
---
- A **policy** is a JSON document of `Allow`/`Deny` statements on actions and resources. It grants nothing until it's attached to an identity (or to a resource, for resource policies such as S3 bucket policies).
- An **IAM user** is a long-term identity with its own credentials: a console password or access keys. Keys that never expire are a leak waiting to happen.
- A **role** is an identity without long-term credentials. Something trusted (an EC2 instance, an ECS task, a Lambda function, a user from another account, a CI job via OIDC) **assumes** it and receives **temporary** credentials from STS that expire automatically.

Best practice: humans sign in through IAM Identity Center (SSO) and assume roles; workloads use roles; CI uses OIDC federation; nobody uses the root user day to day; and policies grant **least privilege**, scoped to specific actions and resources, with conditions where useful.
:::

:::interview
id: s3-public-leak
kind: scenario
q: You discover that an S3 bucket containing customer exports was publicly readable. What do you do now, and what do you change so it can't happen again?
---
Now:
1. **Block access immediately**: enable S3 Block Public Access on the bucket (and account), and remove any public bucket policy or ACL.
2. **Assess exposure**: check S3 server access logs or CloudTrail data events for who downloaded what and when; this determines whether it's a reportable data breach.
3. **Escalate** to security and legal, following your incident process.

Prevention:
- **Block Public Access at the account level** (and via an organization SCP), with exceptions only for buckets that must be public, preferably served through CloudFront with origin access control instead.
- Default encryption, and no ACLs (Object Ownership: bucket owner enforced).
- Detection: AWS Config rules, Security Hub or IAM Access Analyzer findings for public buckets, alerting to a channel.
- Short-lived **presigned URLs** when users need to download exports, instead of public objects.
:::

:::interview
id: vpc-design
kind: concept
q: Explain public and private subnets, NAT gateways and security groups versus network ACLs.
---
A subnet is **public** if its route table sends `0.0.0.0/0` to an **internet gateway**, so resources with public IPs there are reachable from the internet. A **private** subnet has no such route. To let private resources make **outbound** calls (to download packages, call APIs) without being reachable inbound, route their internet traffic through a **NAT gateway** in a public subnet. VPC endpoints let them reach AWS services such as S3 and DynamoDB privately, without NAT.

**Security groups** are stateful firewalls attached to resources (ENIs): allow rules only, and return traffic is automatically allowed. You can reference other security groups ("allow 5432 from the app's SG"), which is how tiers are usually separated. **Network ACLs** are stateless, attached to subnets, evaluated in rule order, with explicit allow and deny; they're a coarse second layer, mostly left at defaults.
:::

:::interview
id: lambda-vs-ecs
kind: design
q: When would you choose Lambda over containers on ECS, and vice versa?
---
**Lambda** fits event-driven and spiky workloads: reacting to S3 uploads, SQS messages, schedules, or APIs with uneven traffic. You pay per request and millisecond, it scales to zero and up quickly, and there are no servers or clusters. Limits: a maximum run time of 15 minutes, cold starts (mitigated by provisioned concurrency or SnapStart), payload and package size limits, and less control over the runtime. Lots of concurrent executions can also overwhelm a relational database with connections (use RDS Proxy).

**ECS/Fargate** fits long-running services, steady traffic, WebSockets, background workers that run for hours, existing containerized apps, and workloads needing specific runtimes or more memory. You pay for running tasks even when idle, but at steady load it's often cheaper than Lambda.

Many systems use both: an API on ECS, with Lambda for asynchronous glue.
:::

:::interview
id: dynamodb-modeling
kind: design
q: How is designing a DynamoDB table different from designing a relational schema?
---
In a relational database you normalize first and write any query later with joins. In DynamoDB you design **from the access patterns**: list every query the app needs, then choose a **partition key** (and optional sort key) so each query is a single `Query` on one partition, or a `GetItem`. There are no joins, and `Scan` reads the whole table, so it's for rare batch jobs only.

Practical points:
- Choose a high-cardinality partition key that spreads traffic evenly, to avoid **hot partitions**.
- Use the **sort key** for ranges and ordering (`USER#42` / `ORDER#2025-03-14#…`).
- Add **global secondary indexes** for other access patterns (they're eventually consistent).
- **Denormalize** and sometimes store several entity types in one table (single-table design), so related items come back in one query.
- Use conditional writes for uniqueness and optimistic locking, and TTL for expiring items.

DynamoDB shines at predictable key-value access at any scale; if you need ad hoc queries and joins, a relational database is the better fit.
:::

:::interview
id: cost-spike
kind: scenario
q: The AWS bill jumped 60% this month. How do you find out why and bring it down?
---
1. **Cost Explorer**: group by service, then by usage type, region and tags, to find what grew. Common surprises: **NAT gateway data processing** (traffic to S3 or ECR going through NAT instead of VPC endpoints), **data transfer** out to the internet or across AZs, forgotten resources (idle instances, unattached EBS volumes, old snapshots, a test RDS cluster), CloudWatch Logs ingestion from verbose logging, and Lambda or autoscaling runaway after a bug.
2. **Fix** the specific cause: add gateway endpoints for S3/DynamoDB, delete or schedule off non-production resources, set log retention, right-size instances (Compute Optimizer).
3. **Commit** for steady workloads: Savings Plans or reserved instances; use Spot for interruptible work.
4. **Prevent**: tagging policies so costs are attributable, **AWS Budgets** with alerts, cost anomaly detection, and cost visible to the teams who cause it.
:::

:::interview
id: multi-az-region
kind: concept
q: What failures does Multi-AZ protect against, and when would you need multi-region?
---
**Multi-AZ** protects against the failure of a data centre or AZ: power, networking, a localized disaster. AZs in a region are far enough apart to fail independently but close enough (low milliseconds) for **synchronous** replication, so RDS Multi-AZ can fail over without losing committed data, and a load balancer can route around a failed AZ. It should be the default for anything production.

**Multi-region** protects against a whole region being unavailable (rare, but it happens, often through a regional control-plane problem), and also helps with latency for global users and data residency. It's much harder and more expensive: replication across regions is **asynchronous** (some data loss is possible on failover), you need global routing (Route 53 failover or latency routing, Global Accelerator), and the application must cope with consistency across regions. Choose it based on explicit RTO/RPO targets, not by default.
:::

:::interview
id: shared-responsibility
kind: concept
q: In the shared responsibility model, who is responsible for patching on EC2, on RDS, and on Lambda?
---
The line moves with how managed the service is:
- **EC2**: AWS secures the hardware and hypervisor; **you** patch the guest operating system, runtimes and your application, and configure security groups and IAM.
- **RDS**: AWS patches the database engine and OS (in maintenance windows you choose); you manage database users, network access, encryption settings, backups' retention and your schema.
- **Lambda**: AWS manages the OS and runtime patching (for supported runtimes); you're responsible for your code, its dependencies (vulnerable libraries are still your problem) and the function's IAM permissions.

In every case, **your data, identity and access configuration** are yours: most cloud breaches are misconfigurations (public buckets, over-broad IAM, leaked keys), not AWS failures.
:::

:::interview
id: queue-decoupling
kind: design
q: Orders are processed synchronously and the system falls over during sales spikes. How would you redesign it with AWS services?
---
Decouple accepting an order from processing it:
- The API validates the order, writes it with status `pending`, publishes a message to **SQS** (or an event to **SNS/EventBridge** for fan-out to several consumers), and returns `202 Accepted` quickly.
- **Workers** (ECS services or Lambda functions) consume the queue at a rate the downstream systems can handle, and auto-scale on queue depth.
- SQS gives **at-least-once** delivery, so processing must be **idempotent** (use the order id to ignore duplicates). Configure a visibility timeout longer than processing time and a **dead-letter queue** for messages that keep failing, with an alarm on it.
- Use a FIFO queue only if per-order ordering matters (with a message group id per order), accepting lower throughput.
- Clients learn the outcome by polling the order status, a webhook, or a push notification.

The queue absorbs the spike: orders are never dropped, and the database sees steady load instead of the peak.
:::
