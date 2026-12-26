CREATE TABLE `linked_talent_passports` (
	`user_id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`summary` text NOT NULL,
	`created` text NOT NULL,
	`updated` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `linked_passport_owner` ON `linked_talent_passports` (`profile_id`);--> statement-breakpoint
CREATE TABLE `passport_link_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`state` text NOT NULL,
	`summary` text,
	`expires` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `passport_attempts_user` ON `passport_link_attempts` (`user_id`,`created`);--> statement-breakpoint
CREATE TABLE `passport_login_tickets` (
	`digest` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`profile_id` text NOT NULL,
	`expires` text NOT NULL,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `passport_tickets_expiry` ON `passport_login_tickets` (`expires`);