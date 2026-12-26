CREATE TABLE `submission_limits` (
	`key` text PRIMARY KEY NOT NULL,
	`hits` integer NOT NULL,
	`expires` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `submission_limits_expiry` ON `submission_limits` (`expires`);--> statement-breakpoint
CREATE TABLE `submission_safety_events` (
	`id` text PRIMARY KEY NOT NULL,
	`actor_digest` text NOT NULL,
	`lane` text NOT NULL,
	`action` text NOT NULL,
	`decision` text NOT NULL,
	`codes` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `submission_safety_created` ON `submission_safety_events` (`created`);