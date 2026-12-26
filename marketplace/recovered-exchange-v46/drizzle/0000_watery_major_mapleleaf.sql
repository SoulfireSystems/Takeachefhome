CREATE TABLE `applications` (
	`id` text PRIMARY KEY NOT NULL,
	`shift_id` text NOT NULL,
	`worker` text NOT NULL,
	`role_id` text NOT NULL,
	`status` text NOT NULL,
	`confirmed` integer DEFAULT 0 NOT NULL,
	`data` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `application_worker_shift` ON `applications` (`shift_id`,`worker`);--> statement-breakpoint
CREATE TABLE `crew_assignments` (
	`application_id` text PRIMARY KEY NOT NULL,
	`shift_id` text NOT NULL,
	`worker` text NOT NULL,
	`role_id` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `operator_profiles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `records` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`owner` text NOT NULL,
	`target` text,
	`data` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `reports` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`target` text NOT NULL,
	`type` text NOT NULL,
	`details` text NOT NULL,
	`status` text NOT NULL,
	`response` text,
	`outcome` text,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `shift_roles` (
	`id` text PRIMARY KEY NOT NULL,
	`shift_id` text NOT NULL,
	`role` text NOT NULL,
	`count` integer NOT NULL,
	`rate` real NOT NULL
);
--> statement-breakpoint
CREATE TABLE `shift_tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`shift_id` text NOT NULL,
	`task` text NOT NULL,
	`priority` text NOT NULL,
	`assignment` text
);
--> statement-breakpoint
CREATE TABLE `shifts` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`status` text NOT NULL,
	`data` text NOT NULL,
	`created` text NOT NULL,
	`updated` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `status_history` (
	`id` text PRIMARY KEY NOT NULL,
	`target` text NOT NULL,
	`actor` text NOT NULL,
	`action` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `worker_profiles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL
);
