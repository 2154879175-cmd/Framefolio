ALTER TABLE `movies` ADD `editorial_json` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `movies` ADD `draft_json` text;--> statement-breakpoint
ALTER TABLE `movies` ADD `history_json` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `movies` ADD `revision` integer DEFAULT 0 NOT NULL;