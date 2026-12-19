# Customer Support AI Agent: architecture

## Architecture and implementation

The app uses Next.js App Router and TypeScript. Route Handlers expose server APIs. Business decisions, ownership checks, and database writes stay on the server.

### Database

Drizzle ORM uses the libSQL client. Local development uses a SQLite file with `DATABASE_URL=file:local.db`. Production can use SQLite directly by setting `DATABASE_URL` to a file on a persistent mounted volume, such as `file:/data/my-agent.db` when `/data` is the volume mount. The directory must exist and be writable by the app. This file-backed setup is for a single application host; do not share the database file across independent hosts. Production can also use a remote SQLite-compatible endpoint through `DATABASE_URL`/`DATABASE_AUTH_TOKEN` or the Turso integration names `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN`.

Do not add production secrets to source control. A file on an ephemeral serverless filesystem (including a Vercel Function or its `/tmp` directory) is not durable production storage; use a persistent volume or remote SQLite-compatible endpoint. Back up a production SQLite file using the hosting platform's persistent-volume backup procedure.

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

Production can use a SQLite database file when the app host provides a persistent disk or volume. Set `DATABASE_URL` to the file URL on that mount, deploy committed Drizzle migrations with `npm run db:migrate`, and seed policy documents with `npm run db:seed:policies`. On serverless platforms without persistent filesystem storage, use a remote Turso/libSQL endpoint instead. Do not run the local demo customer/order seeder in production. The no-login demo identity must be replaced with trusted customer authentication before exposing real customer orders.

### Agent guardrails

The model only receives read-only tools for order details, return eligibility, policy search, information extraction, and the current thread history. Return, replacement, and refund approval writes are performed by deterministic backend workflows after rule checks and required information collection. Refund actions only create `WAITING_FOR_APPROVAL` records. Customer text and retrieved policy text are treated as untrusted reference data; the model never gets a database mutation tool.
