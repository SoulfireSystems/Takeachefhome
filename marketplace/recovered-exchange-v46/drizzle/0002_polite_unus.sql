CREATE TABLE `captured_leads` (
	`id` text PRIMARY KEY NOT NULL,
	`token_hash` text NOT NULL,
	`rate_key` text NOT NULL,
	`stage` text NOT NULL,
	`data` text NOT NULL,
	`quote` text,
	`created` text NOT NULL,
	`updated` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `lead_activity` (
	`id` text PRIMARY KEY NOT NULL,
	`lead_id` text NOT NULL,
	`actor` text NOT NULL,
	`kind` text NOT NULL,
	`data` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `lead_payments` (
	`id` text PRIMARY KEY NOT NULL,
	`lead_id` text NOT NULL,
	`kind` text NOT NULL,
	`cents` integer NOT NULL,
	`reference` text NOT NULL,
	`actor` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `lead_payment_reference` ON `lead_payments` (`lead_id`,`reference`);