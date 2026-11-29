CREATE TABLE `placeFlags` (
	`id` int AUTO_INCREMENT NOT NULL,
	`placeId` int NOT NULL,
	`reason` varchar(200),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `placeFlags_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `places` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(80) NOT NULL,
	`type` enum('PG','co-living','property manager') NOT NULL,
	`area` varchar(80) NOT NULL,
	`isSample` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `places_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ratings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`placeId` int NOT NULL,
	`reportId` varchar(40) NOT NULL,
	`browserId` varchar(64) NOT NULL,
	`stars` int NOT NULL,
	`depositReturned` enum('full','part','none') NOT NULL,
	`newDamageCount` int NOT NULL DEFAULT 0,
	`alreadyThereCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ratings_id` PRIMARY KEY(`id`),
	CONSTRAINT `ratings_reportId_unique` UNIQUE(`reportId`)
);
--> statement-breakpoint
CREATE INDEX `idx_ratings_place` ON `ratings` (`placeId`);--> statement-breakpoint
CREATE INDEX `idx_ratings_browser` ON `ratings` (`browserId`);