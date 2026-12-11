CREATE TABLE produtos (
    codigo TEXT NOT NULL PRIMARY KEY COLLATE NOCASE,
    nome TEXT NOT NULL CHECK (length(trim(nome)) BETWEEN 1 AND 100),
    categoria TEXT NOT NULL CHECK (length(trim(categoria)) BETWEEN 1 AND 50),
    tamanho TEXT NOT NULL CHECK (length(trim(tamanho)) BETWEEN 1 AND 20),
    cor TEXT NOT NULL CHECK (length(trim(cor)) BETWEEN 1 AND 50),
    ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
    saldo INTEGER NOT NULL DEFAULT 0 CHECK (typeof(saldo)='integer' AND saldo BETWEEN 0 AND 9007199254740991),
    CHECK (length(codigo) BETWEEN 1 AND 32 AND codigo=upper(codigo) COLLATE BINARY AND codigo NOT GLOB '*[^A-Z0-9_-]*')
);
--> statement-breakpoint
CREATE TABLE movimentos (
    id INTEGER PRIMARY KEY,
    produto_codigo TEXT NOT NULL REFERENCES produtos(codigo),
    tipo TEXT NOT NULL CHECK (tipo IN ('entrada','saida','venda')),
    quantidade INTEGER NOT NULL CHECK (typeof(quantidade)='integer' AND quantidade BETWEEN 1 AND 9007199254740991),
    inicial INTEGER NOT NULL DEFAULT 0 CHECK (inicial IN (0,1) AND (inicial=0 OR tipo='entrada')),
    instante TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
--> statement-breakpoint
CREATE INDEX movimentos_produto_ordem ON movimentos(produto_codigo, instante DESC, id DESC);
--> statement-breakpoint
CREATE INDEX movimentos_ordem ON movimentos(instante DESC, id DESC);
--> statement-breakpoint
CREATE TRIGGER movimentos_validar BEFORE INSERT ON movimentos BEGIN
    SELECT CASE
      WHEN NOT EXISTS (SELECT 1 FROM produtos WHERE codigo=NEW.produto_codigo) THEN RAISE(ABORT,'PRODUTO_AUSENTE')
      WHEN (SELECT ativo FROM produtos WHERE codigo=NEW.produto_codigo)=0 THEN RAISE(ABORT,'PRODUTO_INATIVO')
      WHEN NEW.tipo IN ('saida','venda') AND NEW.quantidade>(SELECT saldo FROM produtos WHERE codigo=NEW.produto_codigo) THEN RAISE(ABORT,'SALDO_INSUFICIENTE')
      WHEN NEW.tipo='entrada' AND NEW.quantidade>9007199254740991-(SELECT saldo FROM produtos WHERE codigo=NEW.produto_codigo) THEN RAISE(ABORT,'LIMITE_SALDO')
    END;
END;
--> statement-breakpoint
CREATE TRIGGER movimentos_somar AFTER INSERT ON movimentos BEGIN
    UPDATE produtos SET saldo=saldo + CASE WHEN NEW.tipo='entrada' THEN NEW.quantidade ELSE -NEW.quantidade END WHERE codigo=NEW.produto_codigo;
END;
--> statement-breakpoint
CREATE TRIGGER movimentos_sem_edicao BEFORE UPDATE ON movimentos BEGIN
    SELECT RAISE(ABORT,'HISTORICO_IMUTAVEL');
END;
--> statement-breakpoint
CREATE TRIGGER movimentos_sem_exclusao BEFORE DELETE ON movimentos BEGIN
    SELECT RAISE(ABORT,'HISTORICO_IMUTAVEL');
END;
--> statement-breakpoint
CREATE TRIGGER produtos_exclusao_logica BEFORE DELETE ON produtos BEGIN
    SELECT RAISE(ABORT,'USE_INATIVACAO');
END;
