PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_human_approvals` (
	`id` text PRIMARY KEY NOT NULL,
	`support_request_id` text NOT NULL,
	`status` text DEFAULT 'WAITING_FOR_APPROVAL' NOT NULL,
	`request_data` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`support_request_id`) REFERENCES `support_requests`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "human_approvals_status_check" CHECK("__new_human_approvals"."status" = 'WAITING_FOR_APPROVAL')
);
--> statement-breakpoint
INSERT INTO `__new_human_approvals`("id", "support_request_id", "status", "request_data", "created_at") SELECT "id", "support_request_id", "status", "request_data", "created_at" FROM `human_approvals`;--> statement-breakpoint
DROP TABLE `human_approvals`;--> statement-breakpoint
ALTER TABLE `__new_human_approvals` RENAME TO `human_approvals`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `human_approvals_support_request_id_unique` ON `human_approvals` (`support_request_id`);--> statement-breakpoint
CREATE TABLE `__new_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`conversation_id` text NOT NULL,
	`role` text NOT NULL,
	`content` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "messages_role_check" CHECK("__new_messages"."role" in ('customer', 'assistant'))
);
--> statement-breakpoint
INSERT INTO `__new_messages`("id", "conversation_id", "role", "content", "created_at") SELECT "id", "conversation_id", "role", "content", "created_at" FROM `messages`;--> statement-breakpoint
DROP TABLE `messages`;--> statement-breakpoint
ALTER TABLE `__new_messages` RENAME TO `messages`;--> statement-breakpoint
CREATE INDEX `messages_conversation_created_idx` ON `messages` (`conversation_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `__new_support_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`idempotency_key` text NOT NULL,
	`conversation_id` text NOT NULL,
	`customer_id` text NOT NULL,
	`order_id` text NOT NULL,
	`product_id` text NOT NULL,
	`type` text NOT NULL,
	`status` text NOT NULL,
	`reason` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "support_requests_type_check" CHECK("__new_support_requests"."type" in ('RETURN', 'REPLACEMENT', 'REFUND')),
	CONSTRAINT "support_requests_status_check" CHECK("__new_support_requests"."status" in ('SUBMITTED', 'WAITING_FOR_APPROVAL'))
);
--> statement-breakpoint
INSERT INTO `__new_support_requests`("id", "idempotency_key", "conversation_id", "customer_id", "order_id", "product_id", "type", "status", "reason", "created_at", "updated_at") SELECT "id", "idempotency_key", "conversation_id", "customer_id", "order_id", "product_id", "type", "status", "reason", "created_at", "updated_at" FROM `support_requests`;--> statement-breakpoint
DROP TABLE `support_requests`;--> statement-breakpoint
ALTER TABLE `__new_support_requests` RENAME TO `support_requests`;--> statement-breakpoint
CREATE UNIQUE INDEX `support_requests_idempotency_key_unique` ON `support_requests` (`idempotency_key`);--> statement-breakpoint
CREATE INDEX `support_requests_customer_created_idx` ON `support_requests` (`customer_id`,`created_at`);