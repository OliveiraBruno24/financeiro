CREATE TABLE `orcamento_mensal` (
	`categoria_id` text NOT NULL,
	`mes` text NOT NULL,
	`limite_centavos` integer,
	PRIMARY KEY(`categoria_id`, `mes`),
	FOREIGN KEY (`categoria_id`) REFERENCES `categoria`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `categoria` ADD `ativa` integer DEFAULT true NOT NULL;--> statement-breakpoint
-- Limites que já existiam passam a valer a partir do primeiro mês com transação (ou do mês atual).
INSERT INTO `orcamento_mensal` (`categoria_id`, `mes`, `limite_centavos`)
SELECT `id`, COALESCE((SELECT substr(min(`data`), 1, 7) FROM `transacao`), strftime('%Y-%m', 'now', 'localtime')), `limite_centavos`
FROM `categoria` WHERE `limite_centavos` IS NOT NULL;--> statement-breakpoint
ALTER TABLE `categoria` DROP COLUMN `limite_centavos`;--> statement-breakpoint
ALTER TABLE `transacao` ADD `origem` text DEFAULT 'importacao' NOT NULL;