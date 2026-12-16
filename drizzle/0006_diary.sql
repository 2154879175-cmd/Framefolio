CREATE TABLE `diary` (
	`tmdb_id` integer PRIMARY KEY NOT NULL,
	`film` text NOT NULL,
	`shelf` text NOT NULL,
	`rating` real,
	`watched_on` text,
	`updated_at` text NOT NULL
);
