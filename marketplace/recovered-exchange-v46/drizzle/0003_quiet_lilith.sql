CREATE TABLE `lead_accounts` (
	`lead_id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `site_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`settings` text NOT NULL,
	`created` text NOT NULL,
	`updated` text NOT NULL
);
