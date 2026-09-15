CREATE TABLE `fatura` (
	`id` text PRIMARY KEY NOT NULL,
	`conta_id` text NOT NULL,
	`vencimento` text NOT NULL,
	`criada_em` integer NOT NULL,
	FOREIGN KEY (`conta_id`) REFERENCES `conta`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `fatura_conta_vencimento` ON `fatura` (`conta_id`,`vencimento`);--> statement-breakpoint
ALTER TABLE `transacao` ADD `fatura_id` text REFERENCES fatura(id);