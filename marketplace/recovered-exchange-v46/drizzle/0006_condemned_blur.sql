CREATE TABLE `agent_heartbeats` (
	`id` text PRIMARY KEY NOT NULL,
	`checked` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `intake_reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`lead_id` text NOT NULL,
	`expected_updated` text NOT NULL,
	`applied_updated` text NOT NULL,
	`decision` text NOT NULL,
	`reason` text NOT NULL,
	`policy` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `intake_review_version` ON `intake_reviews` (`lead_id`,`expected_updated`);--> statement-breakpoint
CREATE INDEX `intake_review_current` ON `intake_reviews` (`lead_id`,`applied_updated`);