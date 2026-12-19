# Customer Support AI Agent: architecture

## Architecture and implementation

The app uses Next.js App Router and TypeScript. Route Handlers expose server APIs. Business decisions, ownership checks, and database writes stay on the server.

### Database

Drizzle ORM uses the libSQL client. Local development uses a SQLite file with `DATABASE_URL=file:local.db`. Vercel production with no database URL uses a temporary SQLite database at `file:/tmp/my-agent.db`; on first use, the app applies migrations and seeds the demo customer and policy data. Vercel instances do not share `/tmp`, and the filesystem can be cleared when an instance is recycled, so conversations and other writes may be missing between requests. This mode is for temporary demos only. For persistent Vercel data, configure a shared libSQL database with `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` (or `DATABASE_URL` and `DATABASE_AUTH_TOKEN`). A configured `file:` URL is still rejected on Vercel production.

For a single application host with a persistent disk or volume, `DATABASE_URL` can point to a file on that mount, such as `file:/data/my-agent.db` when `/data` is the volume mount. The directory must exist and be writable by the app. Do not share a SQLite file across independent hosts. A remote SQLite-compatible endpoint is also supported through `DATABASE_URL`/`DATABASE_AUTH_TOKEN` or the Turso integration names `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN`.

Do not add production secrets to source control. A file on an ephemeral serverless filesystem is suitable only for temporary assignment/demo data. Back up a persistent SQLite file using the hosting platform's volume-backup procedure.

### Agent boundaries

The model classifies, extracts, retrieves, and proposes. A deterministic server-side state machine and business-rule functions authorize actions. Return eligibility and personalized-product restrictions are checked from trusted order data; refund requests only create pending approval records and never issue a refund.

### Request pipeline

1. Validate the request with Zod and scope it to the seeded demo customer.
2. Load the order, product, and product-specific conversation context.
3. Classify intent, retrieve policy passages, and extract missing information.
4. Apply deterministic rules and transition the persisted agent state.
5. Execute only the allowed backend tool, transactionally and idempotently.
6. Persist messages and timestamped workflow events, then stream the response.

Each customer/product/order combination has an isolated conversation thread. Workflow UI events will be read from persisted backend events rather than generated client-side.

### Planned modules

- `src/server/db.ts`: SQLite/libSQL connection shared by Route Handlers.
- `src/server/agent/`: agent pipeline, context, decision rules, and state machine.
- `src/server/agent/tools/`: narrowly scoped order, policy, return, and refund tools.
- `src/app/api/`: validated Route Handlers.
- `src/lib/`: shared domain types and input schemas.

The SQLite schema covers customers, products, orders, order items, policies, conversations, messages, persisted agent state, support requests, pending human approvals, and agent events. Business rules are checked in server-side TypeScript and protected by database uniqueness constraints where duplicate actions matter.

### Local setup

Use PowerShell from the `my-agent` folder:

```powershell
Copy-Item .env.example .env.local
npm run db:setup
npm run dev
```

The portal has no sign-in flow and uses the seeded demo customer's fixed server-side identity. Each order, conversation, support request, and workflow event query remains scoped to that customer. This mode is for a single-customer demo; a real storefront must add trusted customer authentication before serving multiple customers.

### Semantic policy retrieval

Policy text and citations are authoritative in SQLite. When Hugging Face and Qdrant credentials are configured, `POST /api/internal/policies/index` embeds enabled policy documents and indexes them in Qdrant. Retrieval uses semantic nearest-neighbor search; if those optional services are unavailable, a local lexical search over SQLite policy text remains active. Qdrant free clusters are suitable for a prototype and have inactivity limitations; production availability requires an appropriately managed cluster.

### Production deployment

For persistent Vercel deployments, configure a shared libSQL database and run `npm run db:migrate` against it. For a new, dedicated demo database, also run `npm run db:seed` and `npm run db:seed:policies` to populate the sample customer, orders, and policies. Do not seed sample data into a database containing real customer or order records. Do not expose the no-login demo identity as a real multi-customer storefront.

### Agent guardrails

The model only receives read-only tools for order details, return eligibility, policy search, information extraction, and the current thread history. Return, replacement, and refund approval writes are performed by deterministic backend workflows after rule checks and required information collection. Refund actions only create `WAITING_FOR_APPROVAL` records. Customer text and retrieved policy text are treated as untrusted reference data; the model never gets a database mutation tool.
