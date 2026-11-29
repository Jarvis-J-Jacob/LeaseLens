ALTER TABLE `placeFlags` ADD `ipHash` varchar(64);--> statement-breakpoint
ALTER TABLE `places` ADD `ipHash` varchar(64);--> statement-breakpoint
ALTER TABLE `ratings` ADD `ipHash` varchar(64);--> statement-breakpoint
CREATE INDEX `idx_ratings_ip` ON `ratings` (`ipHash`);