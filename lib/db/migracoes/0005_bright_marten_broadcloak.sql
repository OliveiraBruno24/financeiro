CREATE TABLE `transacao_recorrencia` (
	`transacao_id` text NOT NULL,
	`mes` text NOT NULL,
	PRIMARY KEY(`transacao_id`, `mes`),
	FOREIGN KEY (`transacao_id`) REFERENCES `transacao`(`id`) ON UPDATE no action ON DELETE no action
);
