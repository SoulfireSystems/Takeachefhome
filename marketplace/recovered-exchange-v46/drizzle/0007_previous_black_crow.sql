CREATE TABLE `service_connections` (
	`provider` text PRIMARY KEY NOT NULL,
	`sealed` text NOT NULL,
	`version` text NOT NULL,
	`status` text NOT NULL,
	`checked` text,
	`summary` text NOT NULL,
	`updated` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `square_connection_events` (
	`id` text PRIMARY KEY NOT NULL,
	`connection_version` text NOT NULL,
	`payment_id` text NOT NULL,
	`order_id` text NOT NULL,
	`state` text NOT NULL,
	`cents` integer NOT NULL,
	`currency` text NOT NULL,
	`received` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `square_events_received` ON `square_connection_events` (`received`);