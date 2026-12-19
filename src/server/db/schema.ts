import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const orderStatuses = [
  "Ordered",
  "Delayed",
  "Delivered",
  "Returned",
  "Refunded",
] as const;

export type OrderStatus = (typeof orderStatuses)[number];

export const customers = sqliteTable("customers", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  createdAt: text("created_at").notNull(),
});

export const products = sqliteTable("products", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  priceCents: integer("price_cents").notNull(),
  isPersonalized: integer("is_personalized", { mode: "boolean" })
    .notNull()
    .default(false),
  imageTone: text("image_tone").notNull().default("lavender"),
  description: text("description").notNull().default("A thoughtfully made everyday essential."),
});

export const orders = sqliteTable(
  "orders",
  {
    id: text("id").primaryKey(),
    customerId: text("customer_id")
      .notNull()
      .references(() => customers.id),
    orderedAt: text("ordered_at").notNull(),
    deliveredAt: text("delivered_at"),
    status: text("status").$type<OrderStatus>().notNull(),
    trackingStatus: text("tracking_status").notNull(),
  },
  (table) => [
    check(
      "orders_status_check",
      sql`${table.status} in ('Ordered', 'Delayed', 'Delivered', 'Returned', 'Refunded')`,
    ),
  ],
);

export const orderItems = sqliteTable(
  "order_items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id),
    productId: text("product_id")
      .notNull()
      .references(() => products.id),
    quantity: integer("quantity").notNull().default(1),
    unitPriceCents: integer("unit_price_cents").notNull(),
  },
  (table) => [uniqueIndex("order_items_order_product_unique").on(table.orderId, table.productId)],
);

export const policyDocuments = sqliteTable("policy_documents", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  source: text("source").notNull(),
  version: text("version").notNull(),
  content: text("content").notNull(),
  effectiveAt: text("effective_at").notNull(),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull(),
});

export const conversations = sqliteTable(
  "conversations",
  {
    id: text("id").primaryKey(),
    customerId: text("customer_id").notNull().references(() => customers.id),
    orderId: text("order_id").notNull().references(() => orders.id),
    productId: text("product_id").notNull().references(() => products.id),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("conversations_customer_order_product_unique").on(
      table.customerId,
      table.orderId,
      table.productId,
    ),
    index("conversations_customer_updated_idx").on(table.customerId, table.updatedAt),
  ],
);

export const messages = sqliteTable(
  "messages",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id").notNull().references(() => conversations.id),
    role: text("role").$type<"customer" | "assistant">().notNull(),
    content: text("content").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("messages_conversation_created_idx").on(table.conversationId, table.createdAt),
    check("messages_role_check", sql`${table.role} in ('customer', 'assistant')`),
  ],
);

export const agentStates = sqliteTable("agent_states", {
  conversationId: text("conversation_id").primaryKey().references(() => conversations.id),
  stateJson: text("state_json").notNull(),
  summary: text("summary").notNull().default(""),
  version: integer("version").notNull().default(1),
  updatedAt: text("updated_at").notNull(),
});

export const supportRequests = sqliteTable(
  "support_requests",
  {
    id: text("id").primaryKey(),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    conversationId: text("conversation_id").notNull().references(() => conversations.id),
    customerId: text("customer_id").notNull().references(() => customers.id),
    orderId: text("order_id").notNull().references(() => orders.id),
    productId: text("product_id").notNull().references(() => products.id),
    type: text("type").$type<"RETURN" | "REPLACEMENT" | "REFUND">().notNull(),
    status: text("status").notNull(),
    reason: text("reason").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("support_requests_customer_created_idx").on(table.customerId, table.createdAt),
    check("support_requests_type_check", sql`${table.type} in ('RETURN', 'REPLACEMENT', 'REFUND')`),
    check("support_requests_status_check", sql`${table.status} in ('SUBMITTED', 'WAITING_FOR_APPROVAL')`),
  ],
);

export const humanApprovals = sqliteTable(
  "human_approvals",
  {
    id: text("id").primaryKey(),
    supportRequestId: text("support_request_id").notNull().unique().references(() => supportRequests.id),
    status: text("status").notNull().default("WAITING_FOR_APPROVAL"),
    requestData: text("request_data").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [check("human_approvals_status_check", sql`${table.status} = 'WAITING_FOR_APPROVAL'`)],
);

export const agentEvents = sqliteTable(
  "agent_events",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id").notNull().references(() => conversations.id),
    step: text("step").notNull(),
    status: text("status").notNull(),
    metadataJson: text("metadata_json").notNull().default("{}"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("agent_events_conversation_created_idx").on(table.conversationId, table.createdAt)],
);

export const rateLimits = sqliteTable("rate_limits", {
  bucketKey: text("bucket_key").primaryKey(),
  windowStartedAt: integer("window_started_at").notNull(),
  hits: integer("hits").notNull(),
});
