ALTER TABLE `categoria` DROP COLUMN `cor`;
--> statement-breakpoint
ALTER TABLE `categoria` ADD COLUMN `cor_slot` integer;
--> statement-breakpoint
ALTER TABLE `categoria` ADD COLUMN `limite_centavos` integer;
