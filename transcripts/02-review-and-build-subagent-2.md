# 02-review-and-build-subagent-2

## User

Read these current Cloudflare docs pages and report the facts with the URL each came from:
1. https://developers.cloudflare.com/d1/platform/limits/ : max database size, max bound parameters per query, max SQL statement length, max query duration, queries per Worker invocation, max row size.
2. https://developers.cloudflare.com/d1/worker-api/d1-database/ : is batch() a transaction, does it roll back on failure, any limit stated on batch size or duration; is BEGIN/COMMIT allowed.
3. https://developers.cloudflare.com/d1/sql-api/foreign-keys/ : are foreign keys enforced by default; how to defer them.
4. https://developers.cloudflare.com/workers/platform/limits/ : CPU time, memory, request body size, free and paid.
5. https://developers.cloudflare.com/d1/sql-api/sql-statements/ : supports views, triggers, window functions, STRICT tables, JSON functions? Say "not stated" where the page does not say.
Keep it under 350 words.

### Tool call: WebFetch

```json
{
  "url": "https://developers.cloudflare.com/d1/platform/limits/",
  "prompt": "List the exact values for: max database size, max bound parameters per query, max SQL statement length, max query duration, queries per Worker invocation, max row size. Quote the exact wording briefly."
}
```

### Tool call: WebFetch

```json
{
  "url": "https://developers.cloudflare.com/d1/worker-api/d1-database/",
  "prompt": "What does it say about batch(): is it a transaction, does it roll back on failure, any limit on batch size or duration? Is BEGIN/COMMIT or BEGIN TRANSACTION allowed? Quote briefly. Say \"not stated\" where absent."
}
```

### Tool call: WebFetch

```json
{
  "url": "https://developers.cloudflare.com/d1/sql-api/foreign-keys/",
  "prompt": "Are foreign keys enforced by default in D1? How can they be deferred (exact pragma or statement)? Quote briefly."
}
```

### Tool call: WebFetch

```json
{
  "url": "https://developers.cloudflare.com/workers/platform/limits/",
  "prompt": "What are the CPU time, memory, and request body size limits for Free and Paid plans? Give exact values."
}
```

### Tool call: WebFetch

```json
{
  "url": "https://developers.cloudflare.com/d1/sql-api/sql-statements/",
  "prompt": "Does D1 support views, triggers, window functions, STRICT tables, and JSON functions? Quote the relevant wording briefly, or say \"not stated\"."
}
```

### Tool result

```
Fetched https://developers.cloudflare.com/workers/platform/limits/ from a non-preapproved source (HTTP 200 OK, text/markdown, 30826 characters).
<fetched-web-content>
---
agent:
  instructions: "Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown."
  endpoint: "https://developers.cloudflare.com/.well-known/search?q={query}"
  method: "GET"
  documentation: "https://developers.cloudflare.com/ai-search/how-to/search-for-agents/"
description: Cloudflare Workers plan and platform limits.
title: Limits
image: https://developers.cloudflare.com/workers/platform/limits/og.png?v=58be33e8c39614b7
---

[Skip to content](#main-content)

> Documentation Index  
> Fetch the complete documentation index at: https://developers.cloudflare.com/workers/llms.txt  
> Use this file to discover all available pages before exploring further.

# Limits

## Spending limits

To limit usage charges across your account, configure a [Workers spending limit](https://developers.cloudflare.com/workers/platform/spend-management/). A limit can reject new invocations once its threshold is reached. It is separate from the request, CPU time, and resource limits on this page.

## Account plan limits

| Feature | Workers Free | Workers Paid |
| --- | --- | --- |
| [Requests](#daily-requests) | 100,000/day | No limit |
| [CPU time](#cpu-time) | 10 ms | 5 min |
| [Memory](#memory) | 128 MB | 128 MB |
| [Subrequests](#subrequests) | 50/request | 10,000/request |
| [Simultaneous outgoing<br>connections/request](#simultaneous-open-connections) | 6 | 6 |
| [Environment variables](#environment-variables) | 64/Worker | 128/Worker |
| [Environment variable<br>size](#environment-variables) | 5 KB | 5 KB |
| [Worker size](#worker-size) | 64 MiB | 64 MiB |
| [Worker startup time](#worker-startup-time) | 1 second | 1 second |
| [Number of Workers](#number-of-workers) | 100 | 500<sup>[1](#user-content-fn-1)</sup> |
| [Version retention](#versions) | 30 days | 30 days |
| Number of [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)<br>per account | 5 | 1,000 |
| Number of [Static Asset](#static-assets) files per Worker version | 20,000 | 100,000 |
| Individual [Static Asset](#static-assets) file size | 25 MiB | 25 MiB |

For some Workers limits, the dashboard prompts you to upgrade from Workers Free to Workers Paid.

Request a limit increase

Open [Limits in the Cloudflare dashboard ↗](https://dash.cloudflare.com/?to=/:account/limits-usage). To find it from your account, go to **Settings** > **Limits** under **Manage account**.

Select **Request increase**, then choose the product and limit. If the product is listed but the limit is missing, select **Other** and describe the limit.

If Cloudflare can increase the limit, we will contact you with next steps.

---

## Request and response limits

| Limit | Value |
| --- | --- |
| URL size | 16 KB |
| Request header size | 128 KB (total) |
| Response header size | 128 KB (total) |
| Response body size | No enforced limit |

For incoming requests to a Worker on your domain, request body size limits depend on the domain's Cloudflare plan, not your Workers plan. Requests exceeding these limits return a [`413 Request entity too large`](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/4xx-client-error/error-413/#cloudflare-specific-information) error.

| Cloudflare Plan | Maximum request body size |
| --- | --- |
| Free | 100 MB |
| Pro | 100 MB |
| Business | 200 MB |
| Enterprise | Up to 5 GB (self-serve) |

Enterprise customers can adjust the maximum request body size up to 5 GB themselves from the zone's **Network** page (**Maximum Upload Size**). For limits above 5 GB, contact your account team or [Cloudflare Support](https://developers.cloudflare.com/support/contacting-cloudflare-support/).

Cloudflare limits each HTTP request body sent to an external service by a [Durable Object](https://developers.cloudflare.com/durable-objects/platform/limits/#outbound-http-request-body-size) or through a [Container outbound handler](https://developers.cloudflare.com/containers/platform/limits/#outbound-http-request-body-size) to **100 MiB by default**. Increasing **Maximum Upload Size** for your domain does not increase this limit. Refer to the product limits for upload guidance and how to request an increase.

Cloudflare does not enforce response body size limits. [CDN cache limits](https://developers.cloudflare.com/cache/concepts/default-cache-behavior/) apply: 512 MB for Free, Pro, and Business plans, and 5 GB for Enterprise. On Enterprise, requests that use [Origin Range Requests](https://developers.cloudflare.com/cache/how-to/cache-rules/settings/#origin-range-requests) have a default limit of 200 GB. To turn on Origin Range Requests for a `fetch()` request, set [`cf.originRangeRequests`](https://developers.cloudflare.com/workers/runtime-apis/request/#the-cf-property-requestinitcfproperties) to `"on"` or use a Cache Rule.

---

## CPU time

CPU time measures how long the CPU spends executing your Worker code. Waiting on network requests (such as `fetch()` calls, KV reads, or database queries) does **not** count toward CPU time.

| Limit | Workers Free | Workers Paid |
| --- | --- | --- |
| CPU time per HTTP request | 10 ms | 5 min (default: 30 seconds) |
| CPU time per Cron Trigger | 10 ms | 5 min (default: 30 seconds) for intervals under 1 hour <br> 15 min for intervals of 1 hour or more |

Most Workers consume very little CPU time. The average Worker uses approximately 2.2 ms per request. Heavier workloads that handle authentication, server-side rendering, or parse large payloads typically use 10-20 ms.

Each [isolate](https://developers.cloudflare.com/workers/reference/how-workers-works/#isolates) has some built-in flexibility to allow for cases where your Worker infrequently runs over the configured limit. If your Worker starts hitting the limit consistently, its execution will be terminated according to the limit configured.

Redeploy after a Workers Paid upgrade

Cloudflare sets the default CPU time limit on each [Worker version](https://developers.cloudflare.com/workers/versions-and-deployments/#versions) at upload time, based on your account plan at that moment. Versions deployed before you upgrade from Workers Free to Workers Paid do not automatically receive the Workers Paid default for their invocation type. Deploy a new version to apply the Workers Paid default. You do not need to change your code or configuration.

#### Error: exceeded CPU time limit

When a Worker exceeds its CPU time limit, Cloudflare returns [Error 1102](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1102/#error-1102-worker-exceeded-resource-limits) to the client with the message `Worker exceeded resource limits`. In the dashboard, this appears as `Exceeded CPU limit` in the **Errors by outcome** panel on the **Metrics** tab. In analytics and Logpush, the invocation outcome is `exceededCpu`.

To resolve a CPU time limit error:

1. **Redeploy after a Workers Paid upgrade** — If the serving [Worker version](https://developers.cloudflare.com/workers/versions-and-deployments/#versions) predates your upgrade, deploy a new version (for example, run [`npx wrangler deploy`](https://developers.cloudflare.com/workers/wrangler/commands/workers/#deploy)) and retest before investigating billing or optimizing code. You do not need to change your code or configuration.
2. **Increase the CPU time limit** — On Workers Paid, you can [raise the CPU time limit](#increasing-the-cpu-time-limit) for HTTP requests and Cron Triggers with intervals under one hour.
3. **Optimize your code** — Use [CPU profiling with DevTools](https://developers.cloudflare.com/workers/observability/dev-tools/cpu-usage/) to identify CPU-intensive sections of your code.
4. **Offload wor
... [23016 more characters cut]
```

### Tool result

```
Fetched https://developers.cloudflare.com/d1/platform/limits/ from a non-preapproved source (HTTP 200 OK, text/markdown, 11457 characters).
<fetched-web-content>
---
agent:
  instructions: "Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown."
  endpoint: "https://developers.cloudflare.com/.well-known/search?q={query}"
  method: "GET"
  documentation: "https://developers.cloudflare.com/ai-search/how-to/search-for-agents/"
description: D1 account and database limits for storage, queries, row sizes, and SQL statements.
title: Limits
image: https://developers.cloudflare.com/d1/platform/limits/og.png?v=b288d91aa78af109
---

[Skip to content](#main-content)

> Documentation Index  
> Fetch the complete documentation index at: https://developers.cloudflare.com/d1/llms.txt  
> Use this file to discover all available pages before exploring further.

# Limits

| Feature | Limit |
| --- | --- |
| Databases per account | Workers Paid: 1,000,000. The first 100,000 databases are included. Each database above 100,000 costs [$0.10 per month](https://developers.cloudflare.com/d1/platform/pricing/#billing-metrics). Free: 10. |
| Maximum database size | 10 GB (Workers Paid) / 500 MB (Free) |
| Maximum storage per account | 1 TB (Workers Paid) <sup>[1](#user-content-fn-1)</sup> / 5 GB (Free) |
| [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) duration (point-in-time recovery) | 30 days (Workers Paid) / 7 days (Free) |
| Maximum Time Travel restore operations | 10 restores per 10 minutes (per database) |
| Queries per Worker invocation (read [subrequest limits](https://developers.cloudflare.com/workers/platform/limits/#subrequests)) | 10,000 by default, configurable up to 10 million (Workers Paid) / 1,000 (Free) |
| Maximum number of columns per table | 100 |
| Maximum number of columns in a query result | 100 |
| Maximum number of rows per table | Unlimited (excluding per-database storage limits) |
| Maximum string, `BLOB` or table row size | 2,000,000 bytes (2 MB) |
| Maximum SQL statement length | 100,000 bytes (100 KB) |
| Maximum bound parameters per query | 100 |
| Maximum `SELECT` terms in a compound statement (`UNION`, `UNION ALL`, `INTERSECT`, or `EXCEPT`) | 5 |
| Maximum arguments per SQL function | 127 |
| Maximum characters (bytes) in a `LIKE` or `GLOB` pattern | 50 bytes |
| Maximum bindings per Workers script | Approximately 5,000 <sup>[2](#user-content-fn-2)</sup> |
| Maximum SQL query duration | 30 seconds <sup>[3](#user-content-fn-3)</sup> |
| Maximum file import (`d1 execute`) size | 5 GB <sup>[4](#user-content-fn-4)</sup> |
| Maximum query result size | 50 MB <sup>[5](#user-content-fn-5)</sup> |

Batch limits

Limits for individual queries (listed above) apply to each individual statement contained within a batch statement. For example, the maximum SQL statement length of 100 KB applies to each statement inside a `db.batch()`.

The Queries per Worker invocation limit is an exception: a `db.batch()` call counts as a single query against it, not one query per statement. For example, a batch containing 2,000 statements executes in a single Worker invocation, while issuing 2,000 individual queries in one invocation on the Free plan fails with `Too many API requests by single Worker invocation`.

Cloudflare also offers other storage solutions such as [Workers KV](https://developers.cloudflare.com/kv/api/), [Durable Objects](https://developers.cloudflare.com/durable-objects/), and [R2](https://developers.cloudflare.com/r2/get-started/). Each product has different advantages and limits. Refer to [Choose a data or storage product](https://developers.cloudflare.com/workers/platform/storage-options/) to review which storage option is right for your use case.

Request a limit increase

Open [Limits in the Cloudflare dashboard ↗](https://dash.cloudflare.com/?to=/:account/limits-usage). To find it from your account, go to **Settings** > **Limits** under **Manage account**.

Select **Request increase**, then choose the product and limit. If the product is listed but the limit is missing, select **Other** and describe the limit.

If Cloudflare can increase the limit, we will contact you with next steps.

## Frequently Asked Questions

Frequently asked questions related to D1 limits:

### How much work can a D1 database do?

D1 is designed for horizontal scale out across multiple, smaller (10 GB) databases, such as per-user, per-tenant or per-entity databases. The Workers Paid plan includes 100,000 databases per account. You pay [$0.10 per D1 database per month](https://developers.cloudflare.com/d1/platform/pricing/#billing-metrics) above the included amount. Query and storage charges apply separately.

#### Storage

Each D1 database can store up to 10 GB of data.

Caution

Note that the 10 GB limit of a D1 database cannot be further increased.

#### Concurrency and throughput

Each individual D1 database is inherently single-threaded, and processes queries one at a time.

Your maximum throughput is directly related to the duration of your queries.

- If your average query takes 1 ms, you can run at most 1,000 queries per second.
- If your average query takes 100 ms, you can run at most 10 queries per second.

Note that there is a small overhead per request that is not included in the timings that D1 reports. As a result, a database receiving many small requests would reach its limit before `1 / query duration` requests per second.

To get more throughput from a single database, reduce the number of requests rather than only the duration of each query. For example, use [`batch()`](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch) to send multiple statements in a single request, so that the per-request overhead is paid once for the whole batch.

A database that receives too many concurrent requests will first attempt to queue them. If the queue becomes full, the database will return an ["overloaded" error](https://developers.cloudflare.com/d1/observability/debug-d1/#error-list).

Each individual D1 database is backed by a single [Durable Object](https://developers.cloudflare.com/durable-objects/concepts/what-are-durable-objects/). When using [D1 read replication ↗](https://developers.cloudflare.com/d1/best-practices/read-replication/#primary-database-instance-vs-read-replicas) each replica instance is a different Durable Object and the guidelines apply to each replica instance independently.

#### Query performance

Query performance is the most important factor for throughput. As a rough guideline:

- Read queries like `SELECT name FROM users WHERE id = ?` with an appropriate index on `id` will take less than a millisecond for SQL duration.
- Write queries like `INSERT` or `UPDATE` can take several milliseconds for SQL duration, and depend on the number of rows written. Writes need to be durably persisted across several locations - learn more on [how D1 persists data under the hood ↗](https://blog.cloudflare.com/d1-read-replication-beta/#under-the-hood-how-d1-read-replication-is-implemented).
- Data migrations like a large `UPDATE` or `DELETE` affecting millions of rows must be run in batches. A single query that attempts to modify hundreds of thousands of rows or hundreds of MBs of data at once will exceed execution limits. Break the work into smaller chunks (e.g., processing 1,000 rows at a time) to stay within platform limits.

To ensure your queries are fast and efficient, [use appropriate indexes in your SQL schema](https://developers.cloudflare.com/d1/best-practices/use-indexes/).

#### CPU and memory

Operations on a D1 database, including query execution and result serialization, run within the [Workers platform CPU and memory limits](https://developers.cloudflare.com/workers/platform/limits/#memory).

Exceeding these limits, or hitting other platform limits, will generate errors. Refer to t
... [3642 more characters cut]
```

### Tool result

````
Fetched https://developers.cloudflare.com/d1/sql-api/foreign-keys/ from a non-preapproved source (HTTP 200 OK, text/markdown, 9267 characters).
<fetched-web-content>
---
agent:
  instructions: "Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown."
  endpoint: "https://developers.cloudflare.com/.well-known/search?q={query}"
  method: "GET"
  documentation: "https://developers.cloudflare.com/ai-search/how-to/search-for-agents/"
description: Enforce relational integrity across D1 tables by defining and deferring foreign key constraints.
title: Define foreign keys
image: https://developers.cloudflare.com/d1/sql-api/foreign-keys/og.png?v=5be40dbf13d7aade
---

[Skip to content](#main-content)

> Documentation Index  
> Fetch the complete documentation index at: https://developers.cloudflare.com/d1/llms.txt  
> Use this file to discover all available pages before exploring further.

# Define foreign keys

D1 supports defining and enforcing foreign key constraints across tables in a database.

Foreign key constraints allow you to enforce relationships across tables. For example, you can use foreign keys to create a strict binding between a `user_id` in a `users` table and the `user_id` in an `orders` table, so that no order can be created against a user that does not exist.

Foreign key constraints can also prevent you from deleting rows that reference rows in other tables. For example, deleting rows from the `users` table when rows in the `orders` table refer to them.

By default, D1 enforces that foreign key constraints are valid within all queries and migrations. This is identical to the behaviour you would observe when setting `PRAGMA foreign_keys = on` in SQLite for every transaction.

## Defer foreign key constraints

When running a [query](https://developers.cloudflare.com/d1/worker-api/), [migration](https://developers.cloudflare.com/d1/reference/migrations/) or [importing data](https://developers.cloudflare.com/d1/best-practices/import-export-data/) against a D1 database, there may be situations in which you need to disable foreign key validation during table creation or changes to your schema.

D1's foreign key enforcement is equivalent to SQLite's `PRAGMA foreign_keys = on` directive. Because D1 runs every query inside an implicit transaction, user queries cannot change this during a query or migration.

Instead, D1 allows you to call `PRAGMA defer_foreign_keys = on` or `off`, which allows you to violate foreign key constraints temporarily (until the end of the current transaction).

Calling `PRAGMA defer_foreign_keys = on` does not disable foreign key enforcement outside of the current transaction. If you have not resolved outstanding foreign key violations at the end of your transaction, it will fail with a `FOREIGN KEY constraint failed` error.

Deferring checks does not disable `ON DELETE CASCADE`. Dropping a parent table can still delete child rows. Test table rebuilds on a copy of your data and check child row counts.

To defer foreign key enforcement, set `PRAGMA defer_foreign_keys = on` at the start of your transaction, or ahead of changes that would violate constraints:

```sql
-- Defer foreign key enforcement in this transaction.
PRAGMA defer_foreign_keys = on

-- Run your CREATE TABLE or ALTER TABLE / COLUMN statements
ALTER TABLE users ...

-- Outstanding foreign key violations are checked when the transaction ends.
```

Do not set `PRAGMA defer_foreign_keys = off` to check that you have resolved outstanding foreign key violations. As in SQLite, setting it to `off` discards any outstanding violations instead of reporting them, so the transaction commits even if rows still violate a constraint. To find violations before the transaction ends, run [`PRAGMA foreign_key_check`](https://developers.cloudflare.com/d1/sql-api/sql-statements/#pragma-foreign_key_check).

## Define a foreign key relationship

A foreign key relationship can be defined when creating a table via `CREATE TABLE` or when adding a column to an existing table via an `ALTER TABLE` statement.

To illustrate this with an example based on an e-commerce website with two tables:

- A `users` table that defines common properties about a user account, including a unique `user_id` identifier.
- An `orders` table that maps an order back to a `user_id` in the user table.

This mapping is defined as `FOREIGN KEY`, which ensures that:

- You cannot delete a row from the `users` table that would violate the foreign key constraint. This means that you cannot end up with orders that do not have a valid user to map back to.
- `orders` are always defined against a valid `user_id`, mitigating the risk of creating orders that refer to invalid (or non-existent) users.

```sql
CREATE TABLE users (
    user_id INTEGER PRIMARY KEY,
    email_address TEXT,
    name TEXT,
    metadata TEXT
)

CREATE TABLE orders (
    order_id INTEGER PRIMARY KEY,
    status INTEGER,
    item_desc TEXT,
    shipped_date INTEGER,
    user_who_ordered INTEGER,
    FOREIGN KEY(user_who_ordered) REFERENCES users(user_id)
)
```

You can define multiple foreign key relationships per-table, and foreign key definitions can reference multiple tables within your overall database schema.

## Foreign key actions

You can define *actions* as part of your foreign key definitions to either limit or propagate changes to a parent row (`REFERENCES table(column)`). Defining *actions* makes using foreign key constraints in your application easier to reason about, and help either clean up related data or prevent data from being islanded.

There are five actions you can set when defining the `ON UPDATE` and/or `ON DELETE` clauses as part of a foreign key relationship. You can also define different actions for `ON UPDATE` and `ON DELETE` depending on your requirements.

- `CASCADE` - Updating or deleting a parent key deletes all child keys (rows) associated to it.
- `RESTRICT` - A parent key cannot be updated or deleted when *any* child key refers to it. Unlike the default foreign key enforcement, relationships with `RESTRICT` applied return errors immediately, and not at the end of the transaction.
- `SET DEFAULT` - Set the child column(s) referred to by the foreign key definition to the `DEFAULT` value defined in the schema. If no `DEFAULT` is set on the child columns, you cannot use this action.
- `SET NULL` - Set the child column(s) referred to by the foreign key definition to SQL `NULL`.
- `NO ACTION` - Take no action.

CASCADE usage

Although `CASCADE` can be the desired behavior in some cases, deleting child rows across tables can have undesirable effects and/or result in unintended side effects for your users.

In the following example, deleting a user from the `users` table will delete all related rows in the `scores` table as you have defined `ON DELETE CASCADE`. Delete all related rows in the `scores` table if you do not want to retain the scores for any users you have deleted entirely. This might mean that *other* users can no longer look up or refer to scores that were still valid.

```sql
CREATE TABLE users (
    user_id INTEGER PRIMARY KEY,
    email_address TEXT,
)

CREATE TABLE scores (
    score_id INTEGER PRIMARY KEY,
    game TEXT,
    score INTEGER,
    player_id INTEGER,
    FOREIGN KEY(player_id) REFERENCES users(user_id) ON DELETE CASCADE
)
```

## Next Steps

- Read the SQLite [`FOREIGN KEY` ↗](https://www.sqlite.org/foreignkeys.html) documentation.
- Learn how to [use the D1 Workers Binding API](https://developers.cloudflare.com/d1/worker-api/) from within a Worker.
- Understand how [database migrations work](https://developers.cloudflare.com/d1/reference/migrations/) with D1.

Was this helpful?

YesNo

## On this page

[![](https://developers.cloudflare.com/_astro/logo.te5VL_aD.svg)Docs](https://developers.cloudflare.com/)

```json
{"@context":"https://schema.org","@type":"TechArticle",
... [1456 more characters cut]
````

### Tool result

````
Fetched https://developers.cloudflare.com/d1/worker-api/d1-database/ from a non-preapproved source (HTTP 200 OK, text/markdown, 17637 characters).
<fetched-web-content>
---
agent:
  instructions: "Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown."
  endpoint: "https://developers.cloudflare.com/.well-known/search?q={query}"
  method: "GET"
  documentation: "https://developers.cloudflare.com/ai-search/how-to/search-for-agents/"
description: Use the D1Database binding to prepare statements, execute queries, batch operations, and dump a D1 database from a Worker.
title: D1 Database
image: https://developers.cloudflare.com/d1/worker-api/d1-database/og.png?v=7da9be65777a1f22
---

[Skip to content](#main-content)

> Documentation Index  
> Fetch the complete documentation index at: https://developers.cloudflare.com/d1/llms.txt  
> Use this file to discover all available pages before exploring further.

# D1 Database

To interact with your D1 database from your Worker, you need to access it through the environment bindings provided to the Worker (`env`).

```js
async fetch(request, env) {
	// D1 database is 'env.DB', where "DB" is the binding name from your Worker configuration.
}
```

```py
from workers import WorkerEntrypoint

class Default(WorkerEntrypoint):
    async def fetch(self, request):
        # D1 database is 'self.env.DB', where "DB" is the binding name from the Wrangler configuration file.
        pass
```

A D1 binding has the type `D1Database`, and supports a number of methods, as listed below.

Timeouts and cancellation

The D1 binding does not accept a per-query timeout or `AbortSignal`. For guidance on retrying writes, refer to [Timeouts, aborts, and idempotent writes](https://developers.cloudflare.com/d1/best-practices/retry-queries/#timeouts-aborts-and-idempotent-writes).

## Methods

### `prepare()`

Creates a prepared statement without executing it. D1 rejects [SQL transaction control statements](https://developers.cloudflare.com/d1/sql-api/sql-statements/#transactions) when you execute the statement, not when you call `prepare()`.

```js
const someVariable = `Bs Beverages`;
const stmt = env.DB.prepare("SELECT * FROM Customers WHERE CompanyName = ?").bind(someVariable);
```

```py
some_variable = "Bs Beverages"
stmt = self.env.DB.prepare("SELECT * FROM Customers WHERE CompanyName = ?").bind(some_variable)
```

#### Parameters

- `query`: `String` Required
  - The SQL query you wish to execute on the database.

#### Return values

- `D1PreparedStatement`: `Object`
  - An object which only contains methods. Refer to [Prepared statement methods](https://developers.cloudflare.com/d1/worker-api/prepared-statements/).

#### Guidance

You can use the `bind` method to dynamically bind a value into the query statement, as shown below.

- Example of a static statement without using `bind`:

  ```js
  const stmt = db
  	.prepare("SELECT * FROM Customers WHERE CompanyName = 'Alfreds Futterkiste' AND CustomerId = 1")
  ```

  ```py
  stmt = db.prepare("SELECT * FROM Customers WHERE CompanyName = 'Alfreds Futterkiste' AND CustomerId = 1")
  ```

- Example of an ordered statement using `bind`:

  ```js
  const stmt = db
  	.prepare("SELECT * FROM Customers WHERE CompanyName = ? AND CustomerId = ?")
  	.bind("Alfreds Futterkiste", 1);
  ```

  ```py
  stmt = db.prepare("SELECT * FROM Customers WHERE CompanyName = ? AND CustomerId = ?").bind("Alfreds Futterkiste", 1)
  ```

Refer to the [`bind` method documentation](https://developers.cloudflare.com/d1/worker-api/prepared-statements/#bind) for more information.

### `batch()`

Sends multiple SQL statements in one call to D1, reducing network round trips. D1 runs the statements in order in one [SQLite transaction ↗](https://www.sqlite.org/lang_transaction.html) and commits them together. If a statement fails or D1 cannot commit the transaction, none of the changes in the batch take effect.

D1 manages the transaction for you. Do not include [SQL transaction control statements](https://developers.cloudflare.com/d1/sql-api/sql-statements/#transactions) in a batch.

To send batch statements, provide `D1Database::batch` a list of prepared statements and get the results in the same order.

```js
const companyName1 = `Bs Beverages`;
const companyName2 = `Around the Horn`;
const stmt = env.DB.prepare(`SELECT * FROM Customers WHERE CompanyName = ?`);
const batchResult = await env.DB.batch([
	stmt.bind(companyName1),
	stmt.bind(companyName2)
]);
```

```py
company_name1 = "Bs Beverages"
company_name2 = "Around the Horn"
stmt = self.env.DB.prepare("SELECT * FROM Customers WHERE CompanyName = ?")
batch_result = await self.env.DB.batch([
    stmt.bind(company_name1),
    stmt.bind(company_name2),
])
```

#### Parameters

- `statements`: `Array`
  - An array of [`D1PreparedStatement`](#prepare)s.

#### Return values

- `results`: `Array`
  - An array of `D1Result` objects containing the results of the [`D1Database::prepare`](#prepare) statements. Each object is in the array position corresponding to the array position of the initial [`D1Database::prepare`](#prepare) statement within the `statements`.
  - Refer to [`D1Result`](https://developers.cloudflare.com/d1/worker-api/return-object/#d1result) for more information about this object.

<details>

<summary>

Example of return values

</summary>

```js
const companyName1 = `Bs Beverages`;
const companyName2 = `Around the Horn`;
const stmt = await env.DB.batch([
	env.DB.prepare(`SELECT * FROM Customers WHERE CompanyName = ?`).bind(companyName1),
	env.DB.prepare(`SELECT * FROM Customers WHERE CompanyName = ?`).bind(companyName2)
]);
return Response.json(stmt)
```

```py
from workers import Response

company_name1 = "Bs Beverages"
company_name2 = "Around the Horn"
stmt = await self.env.DB.batch([
    self.env.DB.prepare("SELECT * FROM Customers WHERE CompanyName = ?").bind(company_name1),
    self.env.DB.prepare("SELECT * FROM Customers WHERE CompanyName = ?").bind(company_name2),
])
return Response.json(stmt)
```

```json
[
  {
    "success": true,
    "meta": {
      "served_by": "miniflare.db",
      "duration": 0,
      "changes": 0,
      "last_row_id": 0,
      "changed_db": false,
      "size_after": 8192,
      "rows_read": 4,
      "rows_written": 0
    },
    "results": [
      {
        "CustomerId": 11,
        "CompanyName": "Bs Beverages",
        "ContactName": "Victoria Ashworth"
      },
      {
        "CustomerId": 13,
        "CompanyName": "Bs Beverages",
        "ContactName": "Random Name"
      }
    ]
  },
  {
    "success": true,
    "meta": {
      "served_by": "miniflare.db",
      "duration": 0,
      "changes": 0,
      "last_row_id": 0,
      "changed_db": false,
      "size_after": 8192,
      "rows_read": 4,
      "rows_written": 0
    },
    "results": [
      {
        "CustomerId": 4,
        "CompanyName": "Around the Horn",
        "ContactName": "Thomas Hardy"
      }
    ]
  }
]
```

```js
console.log(stmt[1].results);
```

```py
print(stmt[1].results.to_py())
```

```json
[
  {
    "CustomerId": 4,
    "CompanyName": "Around the Horn",
    "ContactName": "Thomas Hardy"
  }
]
```

</details>

#### Guidance

- You can construct batches reusing the same prepared statement:

  ```js
  const companyName1 = `Bs Beverages`;
  const companyName2 = `Around the Horn`;
  const stmt = env.DB.prepare(`SELECT * FROM Customers WHERE CompanyName = ?`);
  const batchResult = await env.DB.batch([
  	stmt.bind(companyName1),
  	stmt.bind(companyName2)
  ]);
  return Response.json(batchResult);
  ```

  ```py
  from workers import Response

  company_name1 = "Bs Beverages"
  company_name2 = "Around the Horn"
  stmt = self.env.DB.prepare("SELECT * FROM Customers WHERE CompanyName = ?")
  batch_result = await self.env.DB.batch([
      stmt.bind(company_name1),
      stmt.bind(company_name2),
  ])
  return Response.json(batc
... [9829 more characters cut]
````

### Tool result

````
Fetched https://developers.cloudflare.com/d1/sql-api/sql-statements/ from a non-preapproved source (HTTP 200 OK, text/markdown, 31954 characters).
<fetched-web-content>
---
agent:
  instructions: "Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown."
  endpoint: "https://developers.cloudflare.com/.well-known/search?q={query}"
  method: "GET"
  documentation: "https://developers.cloudflare.com/ai-search/how-to/search-for-agents/"
description: Supported SQL statements, PRAGMA commands, and SQLite extensions available in D1.
title: SQL statements
image: https://developers.cloudflare.com/d1/sql-api/sql-statements/og.png?v=2d5067165663075d
---

[Skip to content](#main-content)

> Documentation Index  
> Fetch the complete documentation index at: https://developers.cloudflare.com/d1/llms.txt  
> Use this file to discover all available pages before exploring further.

# SQL statements

D1 is compatible with most SQLite's SQL convention since it leverages SQLite's query engine. D1 supports a number of database-level statements that allow you to list tables, indexes, and inspect the schema for a given table or index.

You can execute any of these statements via the D1 console in the Cloudflare dashboard, [D1 CLI commands](https://developers.cloudflare.com/d1/cli-commands/) (`cf d1 query` or `wrangler d1 execute`), or with the [D1 Workers Binding API](https://developers.cloudflare.com/d1/worker-api/d1-database/).

## Transactions

D1 manages transactions for you. It rejects SQL transaction control statements such as `BEGIN`, `COMMIT`, `END`, `ROLLBACK`, `SAVEPOINT`, `RELEASE`, and `ROLLBACK TO` when you execute them through a Worker binding or the D1 REST API. Calling `prepare()` alone does not execute or reject the statement.

To commit multiple statements together, pass prepared statements to [`env.DB.batch([...])`](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch). D1 runs the statements in order and commits them in one SQLite transaction.

For conditional state transitions (such as debiting a balance or claiming a job), use a single guarded `UPDATE ... WHERE ... RETURNING ...` statement instead of separate read and write queries. For an example, refer to [Conditional atomic updates](https://developers.cloudflare.com/d1/best-practices/query-d1/#conditional-atomic-updates).

## Supported SQLite extensions

D1 supports a subset of SQLite extensions for added functionality, including:

- [FTS5 module ↗](https://www.sqlite.org/fts5.html) for full-text search (including `fts5vocab`).
- [JSON extension ↗](https://www.sqlite.org/json1.html) for JSON functions and operators.
- [Math functions ↗](https://sqlite.org/lang_mathfunc.html).

Refer to the [source code ↗](https://github.com/cloudflare/workerd/blob/4c42a4a9d3390c88e9bd977091c9d3395a6cd665/src/workerd/util/sqlite.c%2B%2B#L269) for the full list of supported functions.

## Compatible PRAGMA statements

D1 supports some [SQLite PRAGMA ↗](https://www.sqlite.org/pragma.html) statements. The PRAGMA statement is an SQL extension for SQLite. PRAGMA commands can be used to:

- Modify the behavior of certain SQLite operations.
- Query the SQLite library for internal data about schemas or tables (but note that PRAGMA statements cannot query the contents of a table).
- Control [environmental variables](https://developers.cloudflare.com/workers/configuration/environment-variables/).

The PRAGMA statement examples on this page use the following SQL.

```sql
PRAGMA foreign_keys=off;
DROP TABLE IF EXISTS "Employee";
DROP TABLE IF EXISTS "Category";
DROP TABLE IF EXISTS "Customer";
DROP TABLE IF EXISTS "Shipper";
DROP TABLE IF EXISTS "Supplier";
DROP TABLE IF EXISTS "Order";
DROP TABLE IF EXISTS "Product";
DROP TABLE IF EXISTS "OrderDetail";
DROP TABLE IF EXISTS "CustomerCustomerDemo";
DROP TABLE IF EXISTS "CustomerDemographic";
DROP TABLE IF EXISTS "Region";
DROP TABLE IF EXISTS "Territory";
DROP TABLE IF EXISTS "EmployeeTerritory";
DROP VIEW IF EXISTS [ProductDetails_V];
CREATE TABLE IF NOT EXISTS "Employee" ( "Id" INTEGER PRIMARY KEY, "LastName" VARCHAR(8000) NULL, "FirstName" VARCHAR(8000) NULL, "Title" VARCHAR(8000) NULL, "TitleOfCourtesy" VARCHAR(8000) NULL, "BirthDate" VARCHAR(8000) NULL, "HireDate" VARCHAR(8000) NULL, "Address" VARCHAR(8000) NULL, "City" VARCHAR(8000) NULL, "Region" VARCHAR(8000) NULL, "PostalCode" VARCHAR(8000) NULL, "Country" VARCHAR(8000) NULL, "HomePhone" VARCHAR(8000) NULL, "Extension" VARCHAR(8000) NULL, "Photo" BLOB NULL, "Notes" VARCHAR(8000) NULL, "ReportsTo" INTEGER NULL, "PhotoPath" VARCHAR(8000) NULL);
CREATE TABLE IF NOT EXISTS "Category" ( "Id" INTEGER PRIMARY KEY, "CategoryName" VARCHAR(8000) NULL, "Description" VARCHAR(8000) NULL);
CREATE TABLE IF NOT EXISTS "Customer" ( "Id" VARCHAR(8000) PRIMARY KEY, "CompanyName" VARCHAR(8000) NULL, "ContactName" VARCHAR(8000) NULL, "ContactTitle" VARCHAR(8000) NULL, "Address" VARCHAR(8000) NULL, "City" VARCHAR(8000) NULL, "Region" VARCHAR(8000) NULL, "PostalCode" VARCHAR(8000) NULL, "Country" VARCHAR(8000) NULL, "Phone" VARCHAR(8000) NULL, "Fax" VARCHAR(8000) NULL);
CREATE TABLE IF NOT EXISTS "Shipper" ( "Id" INTEGER PRIMARY KEY, "CompanyName" VARCHAR(8000) NULL, "Phone" VARCHAR(8000) NULL);
CREATE TABLE IF NOT EXISTS "Supplier" ( "Id" INTEGER PRIMARY KEY, "CompanyName" VARCHAR(8000) NULL, "ContactName" VARCHAR(8000) NULL, "ContactTitle" VARCHAR(8000) NULL, "Address" VARCHAR(8000) NULL, "City" VARCHAR(8000) NULL, "Region" VARCHAR(8000) NULL, "PostalCode" VARCHAR(8000) NULL, "Country" VARCHAR(8000) NULL, "Phone" VARCHAR(8000) NULL, "Fax" VARCHAR(8000) NULL, "HomePage" VARCHAR(8000) NULL);
CREATE TABLE IF NOT EXISTS "Order" ( "Id" INTEGER PRIMARY KEY, "CustomerId" VARCHAR(8000) NULL, "EmployeeId" INTEGER NOT NULL, "OrderDate" VARCHAR(8000) NULL, "RequiredDate" VARCHAR(8000) NULL, "ShippedDate" VARCHAR(8000) NULL, "ShipVia" INTEGER NULL, "Freight" DECIMAL NOT NULL, "ShipName" VARCHAR(8000) NULL, "ShipAddress" VARCHAR(8000) NULL, "ShipCity" VARCHAR(8000) NULL, "ShipRegion" VARCHAR(8000) NULL, "ShipPostalCode" VARCHAR(8000) NULL, "ShipCountry" VARCHAR(8000) NULL);
CREATE TABLE IF NOT EXISTS "Product" ( "Id" INTEGER PRIMARY KEY, "ProductName" VARCHAR(8000) NULL, "SupplierId" INTEGER NOT NULL, "CategoryId" INTEGER NOT NULL, "QuantityPerUnit" VARCHAR(8000) NULL, "UnitPrice" DECIMAL NOT NULL, "UnitsInStock" INTEGER NOT NULL, "UnitsOnOrder" INTEGER NOT NULL, "ReorderLevel" INTEGER NOT NULL, "Discontinued" INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS "OrderDetail" ( "Id" VARCHAR(8000) PRIMARY KEY, "OrderId" INTEGER NOT NULL, "ProductId" INTEGER NOT NULL, "UnitPrice" DECIMAL NOT NULL, "Quantity" INTEGER NOT NULL, "Discount" DOUBLE NOT NULL);
CREATE TABLE IF NOT EXISTS "CustomerCustomerDemo" ( "Id" VARCHAR(8000) PRIMARY KEY, "CustomerTypeId" VARCHAR(8000) NULL);
CREATE TABLE IF NOT EXISTS "CustomerDemographic" ( "Id" VARCHAR(8000) PRIMARY KEY, "CustomerDesc" VARCHAR(8000) NULL);
CREATE TABLE IF NOT EXISTS "Region" ( "Id" INTEGER PRIMARY KEY, "RegionDescription" VARCHAR(8000) NULL);
CREATE TABLE IF NOT EXISTS "Territory" ( "Id" VARCHAR(8000) PRIMARY KEY, "TerritoryDescription" VARCHAR(8000) NULL, "RegionId" INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS "EmployeeTerritory" ( "Id" VARCHAR(8000) PRIMARY KEY, "EmployeeId" INTEGER NOT NULL, "TerritoryId" VARCHAR(8000) NULL);
CREATE VIEW [ProductDetails_V] as select p.*, c.CategoryName, c.Description as [CategoryDescription], s.CompanyName as [SupplierName], s.Region as [SupplierRegion] from [Product] p join [Category] c on p.CategoryId = c.id join [Supplier] s on s.id = p.SupplierId;
```

Caution

D1 PRAGMA statements only apply to the current transaction.

### `PRAGMA table_list`

Lists the tables and views in the database. This includes the system tables maintained by D1.

#### Return values

One row per each table. Each row contains:

1. `Schema`: the schema in which th
... [24125 more characters cut]
````

### Tool call: SubagentHandback

```json
{
  "message": "Facts from the five pages (all HTTP 200). Pages marked \"non-preapproved\" are quoted only briefly.\n\n1. D1 limits, https://developers.cloudflare.com/d1/platform/limits/\n- Max database size: 10 GB (Workers Paid) / 500 MB (Free).\n- Bound parameters per query: 100.\n- SQL statement length: 100,000 bytes (100 KB).\n- Max query duration: 30 seconds. Footnote: Cloudflare API requests must resolve in 30 seconds, so this also applies to the whole batch call.\n- Queries per Worker invocation: 10,000 by default, configurable up to 10 million (Paid) / 1,000 (Free). A batch() call counts as one query.\n- Max row size: \"Maximum string, BLOB or table row size\" is 2,000,000 bytes (2 MB).\n\n2. batch(), https://developers.cloudflare.com/d1/worker-api/d1-database/\n- Yes, it is a transaction. D1 runs the statements in order \"in one SQLite transaction and commits them together.\"\n- Rollback: \"If a statement fails or D1 cannot commit the transaction, none of the changes in the batch take effect.\"\n- Batch size or duration limit: not stated beyond the per-statement limits and the 30-second cap noted above.\n- BEGIN/COMMIT: not allowed. D1 rejects BEGIN, COMMIT, END, ROLLBACK, SAVEPOINT, RELEASE and ROLLBACK TO through a binding or the REST API. See also https://developers.cloudflare.com/d1/sql-api/sql-statements/#transactions\n\n3. Foreign keys, https://developers.cloudflare.com/d1/sql-api/foreign-keys/\n- Enforced by default: \"D1 enforces that foreign key constraints are valid within all queries and migrations.\"\n- Deferral: run `PRAGMA defer_foreign_keys = on`. Violations are checked at transaction end and fail with \"FOREIGN KEY constraint failed\". Setting it off discards violations, so use `PRAGMA foreign_key_check` to find them first.\n\n4. Workers limits, https://developers.cloudflare.com/workers/platform/limits/\n- CPU time per HTTP request: Free 10 ms; Paid 5 min maximum, default 30 seconds.\n- Memory: 128 MB per isolate on both plans.\n- Request body size: not a Workers plan setting. It depends on the domain's Cloudflare plan: Free 100 MB, Pro 100 MB, Business 200 MB, Enterprise up to 5 GB.\n\n5. SQL statements, https://developers.cloudflare.com/d1/sql-api/sql-statements/\n- Views: not stated as a feature list item, but the page has a CREATE VIEW example and PRAGMA table_list lists views.\n- Triggers: not stated.\n- Window functions: not stated.\n- STRICT tables: not stated as supported. The PRAGMA table_list output has a `strict` column.\n- JSON functions: yes. \"JSON extension for JSON functions and operators\" is listed under supported SQLite extensions."
}
```

### Tool result

```
{"success":true,"message":"Report delivered to your caller."}
```
