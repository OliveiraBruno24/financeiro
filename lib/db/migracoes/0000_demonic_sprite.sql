CREATE TABLE `categoria` (
	`id` text PRIMARY KEY NOT NULL,
	`nome` text NOT NULL,
	`tipo` text NOT NULL,
	`cor` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `conta` (
	`id` text PRIMARY KEY NOT NULL,
	`nome` text NOT NULL,
	`instituicao` text NOT NULL,
	`tipo` text NOT NULL,
	`criada_em` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `importacao` (
	`id` text PRIMARY KEY NOT NULL,
	`conta_id` text NOT NULL,
	`nome_arquivo` text NOT NULL,
	`linhas_novas` integer NOT NULL,
	`linhas_duplicadas` integer NOT NULL,
	`importada_em` integer NOT NULL,
	FOREIGN KEY (`conta_id`) REFERENCES `conta`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `transacao` (
	`id` text PRIMARY KEY NOT NULL,
	`conta_id` text NOT NULL,
	`importacao_id` text NOT NULL,
	`identificador_externo` text NOT NULL,
	`data` text NOT NULL,
	`valor_centavos` integer NOT NULL,
	`descricao_original` text NOT NULL,
	`payload_bruto` text NOT NULL,
	`criada_em` integer NOT NULL,
	FOREIGN KEY (`conta_id`) REFERENCES `conta`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`importacao_id`) REFERENCES `importacao`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `transacao_override` (
	`transacao_id` text PRIMARY KEY NOT NULL,
	`categoria_id` text,
	`ignorada` integer DEFAULT false NOT NULL,
	`observacao` text,
	`editada_em` integer NOT NULL,
	FOREIGN KEY (`transacao_id`) REFERENCES `transacao`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`categoria_id`) REFERENCES `categoria`(`id`) ON UPDATE no action ON DELETE no action
);
