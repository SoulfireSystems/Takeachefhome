CREATE TABLE `platform_quote_checkouts` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`tier` text NOT NULL,
	`cents` integer NOT NULL,
	`mode` text NOT NULL,
	`data` text NOT NULL,
	`candidate_ids` text NOT NULL,
	`connection_version` text NOT NULL,
	`state` text NOT NULL,
	`order_id` text,
	`link_id` text,
	`checkout_url` text,
	`payment_id` text,
	`review_reason` text,
	`created` text NOT NULL,
	`updated` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `platform_quote_order` ON `platform_quote_checkouts` (`order_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `platform_quote_payment` ON `platform_quote_checkouts` (`payment_id`);--> statement-breakpoint
CREATE INDEX `platform_quote_owner` ON `platform_quote_checkouts` (`owner`,`created`);--> statement-breakpoint
CREATE INDEX `platform_quote_state` ON `platform_quote_checkouts` (`state`,`updated`);