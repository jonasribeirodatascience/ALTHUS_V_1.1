-- ==============================================================================
-- ALTHUS by DATALIS — Script DDL do Banco de Dados PostgreSQL / Supabase (MVP v1.1)
-- Conformidade Estrita com as Regras Globais:
-- - Regra 1: Salvaguarda Contra Exclusão Destrutiva (Soft Delete Universal, Restrict e Triggers)
-- - Regra 2: Validação de Contexto e Versionamento (PostgreSQL 14+/Supabase, Pgcrypto, UUIDv4)
-- - Regra 3: Segurança e Restrição no Nível da Fonte (RLS Universal em 100% das Tabelas, Triggers Imutáveis e CHECKs)
-- ==============================================================================

-- Habilita extensões necessárias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- 1. TABELA DE EMPRESAS (Tenants)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS empresas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome_fantasia VARCHAR(255) NOT NULL,
    razao_social VARCHAR(255),
    documento_encrypted TEXT NOT NULL,          -- AES-256-GCM do CPF ou CNPJ
    documento_blind_index VARCHAR(64) NOT NULL UNIQUE, -- HMAC-SHA256 para busca exata e unicidade
    estado VARCHAR(2) NOT NULL,
    tipo_negocio VARCHAR(100) NOT NULL,
    regime_tributario VARCHAR(50),
    saldo_inicial_caixa DECIMAL(15, 2) NOT NULL DEFAULT 0.00 CHECK (saldo_inicial_caixa >= 0),
    dias_funcionamento_mes INT NOT NULL DEFAULT 26 CHECK (dias_funcionamento_mes BETWEEN 1 AND 31),
    limite_desconto_operador DECIMAL(5, 2) NOT NULL DEFAULT 10.00 CHECK (limite_desconto_operador >= 0),
    retirada_mensal_dono DECIMAL(15, 2) CHECK (retirada_mensal_dono IS NULL OR retirada_mensal_dono >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_empresas_blind_index ON empresas(documento_blind_index);
CREATE INDEX IF NOT EXISTS idx_empresas_active ON empresas(id) WHERE is_deleted = FALSE;

-- ------------------------------------------------------------------------------
-- 2. TABELA DE USUÁRIOS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    nome VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    senha_hash VARCHAR(255) NOT NULL,           -- bcrypt hash
    role VARCHAR(20) NOT NULL CHECK (role IN ('DONO', 'OPERADOR')),
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_usuarios_empresa ON usuarios(empresa_id);
CREATE INDEX IF NOT EXISTS idx_usuarios_email ON usuarios(email);
CREATE INDEX IF NOT EXISTS idx_usuarios_active ON usuarios(empresa_id) WHERE is_deleted = FALSE;

-- ------------------------------------------------------------------------------
-- 3. TABELA DE PRODUTOS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS produtos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    nome VARCHAR(255) NOT NULL,
    categoria VARCHAR(100) NOT NULL,
    codigo_barras VARCHAR(100),
    unidade VARCHAR(10) NOT NULL DEFAULT 'un' CHECK (unidade IN ('un', 'kg')),
    custo_unitario DECIMAL(15, 2) NOT NULL CHECK (custo_unitario >= 0),
    preco_venda DECIMAL(15, 2) NOT NULL CHECK (preco_venda >= 0),
    estoque_atual DECIMAL(15, 3) NOT NULL DEFAULT 0.000,
    estoque_minimo DECIMAL(15, 3) NOT NULL DEFAULT 0.000,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    possui_variacoes BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ,
    CONSTRAINT uq_empresa_produto_barcode UNIQUE(empresa_id, codigo_barras)
);

CREATE INDEX IF NOT EXISTS idx_produtos_empresa ON produtos(empresa_id);
CREATE INDEX IF NOT EXISTS idx_produtos_busca ON produtos(empresa_id, nome);
CREATE INDEX IF NOT EXISTS idx_produtos_active ON produtos(empresa_id) WHERE is_deleted = FALSE;

-- ------------------------------------------------------------------------------
-- 4. TABELA DE VARIAÇÕES DE PRODUTO (Tamanho e Cor - F-26)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS produto_variacoes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    produto_id UUID NOT NULL REFERENCES produtos(id) ON DELETE RESTRICT,
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    tamanho VARCHAR(50) NOT NULL,
    cor VARCHAR(50) NOT NULL,
    codigo_barras VARCHAR(100),
    custo_unitario_proprio DECIMAL(15, 2) CHECK (custo_unitario_proprio IS NULL OR custo_unitario_proprio >= 0),
    preco_venda_proprio DECIMAL(15, 2) CHECK (preco_venda_proprio IS NULL OR preco_venda_proprio >= 0),
    estoque_atual DECIMAL(15, 3) NOT NULL DEFAULT 0.000,
    estoque_minimo DECIMAL(15, 3) NOT NULL DEFAULT 0.000,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ,
    CONSTRAINT uq_empresa_variacao_barcode UNIQUE(empresa_id, codigo_barras)
);

CREATE INDEX IF NOT EXISTS idx_variacoes_produto ON produto_variacoes(produto_id);
CREATE INDEX IF NOT EXISTS idx_variacoes_empresa ON produto_variacoes(empresa_id);
CREATE INDEX IF NOT EXISTS idx_variacoes_active ON produto_variacoes(empresa_id) WHERE is_deleted = FALSE;

-- ------------------------------------------------------------------------------
-- 5. MOVIMENTAÇÕES DE ESTOQUE (Histórico Fiscal/Operacional Inviolável)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS movimentos_estoque (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    produto_id UUID NOT NULL REFERENCES produtos(id) ON DELETE RESTRICT,
    variacao_id UUID REFERENCES produto_variacoes(id) ON DELETE RESTRICT,
    tipo VARCHAR(50) NOT NULL CHECK (tipo IN ('ENTRADA_MANUAL', 'ENTRADA_XML', 'VENDA', 'DEVOLUCAO', 'AJUSTE_INVENTARIO', 'AJUSTE_MANUAL')),
    quantidade DECIMAL(15, 3) NOT NULL,
    custo_unitario DECIMAL(15, 2) CHECK (custo_unitario IS NULL OR custo_unitario >= 0),
    motivo TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mov_estoque_empresa ON movimentos_estoque(empresa_id);
CREATE INDEX IF NOT EXISTS idx_mov_estoque_produto ON movimentos_estoque(produto_id);

-- ------------------------------------------------------------------------------
-- 6. TABELA DE CLIENTES (F-11 / LGPD)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clientes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    nome VARCHAR(255) NOT NULL,
    documento_encrypted TEXT,
    documento_blind_index VARCHAR(64),
    telefone VARCHAR(30),
    email VARCHAR(255),
    endereco TEXT,
    observacoes TEXT,
    limite_credito DECIMAL(15, 2) CHECK (limite_credito IS NULL OR limite_credito >= 0),
    consentimento_lgpd_aceito BOOLEAN NOT NULL DEFAULT TRUE,
    consentimento_lgpd_data TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    consentimento_lgpd_finalidade VARCHAR(255) NOT NULL DEFAULT 'Venda, cobrança e emissão gerencial',
    consentimento_lgpd_usuario_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    anonimizado BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ,
    CONSTRAINT uq_empresa_cliente_blind_index UNIQUE(empresa_id, documento_blind_index)
);

CREATE INDEX IF NOT EXISTS idx_clientes_empresa ON clientes(empresa_id);
CREATE INDEX IF NOT EXISTS idx_clientes_active ON clientes(empresa_id) WHERE is_deleted = FALSE;

-- ------------------------------------------------------------------------------
-- 7. TABELA DE DESPESAS (F-06 / Integridade Financeira: valor estritamente positivo)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS despesas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    descricao VARCHAR(255) NOT NULL,
    tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('FIXA', 'VARIAVEL')),
    categoria VARCHAR(50) NOT NULL,
    valor DECIMAL(15, 2) NOT NULL CHECK (valor > 0),
    data_competencia DATE NOT NULL,
    data_vencimento DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE', 'PAGA')),
    data_pagamento DATE,
    forma_pagamento VARCHAR(50),
    recorrente_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_despesas_empresa ON despesas(empresa_id);
CREATE INDEX IF NOT EXISTS idx_despesas_vencimento ON despesas(empresa_id, data_vencimento);
CREATE INDEX IF NOT EXISTS idx_despesas_active ON despesas(empresa_id) WHERE is_deleted = FALSE;

-- ------------------------------------------------------------------------------
-- 8. TABELA DE DESPESAS RECORRENTES (F-14)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS despesas_recorrentes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    descricao VARCHAR(255) NOT NULL,
    tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('FIXA', 'VARIAVEL')),
    categoria VARCHAR(50) NOT NULL,
    valor DECIMAL(15, 2) NOT NULL CHECK (valor > 0),
    dia_vencimento INT NOT NULL CHECK (dia_vencimento BETWEEN 1 AND 31),
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_despesas_rec_empresa ON despesas_recorrentes(empresa_id);

-- ------------------------------------------------------------------------------
-- 9. TABELA DE VENDAS (Transações Fiscais/Financeiras)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vendas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    cliente_id UUID REFERENCES clientes(id) ON DELETE SET NULL,
    origem VARCHAR(30) NOT NULL CHECK (origem IN ('IMPORTACAO', 'PDV_NATIVO')),
    status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMADA' CHECK (status IN ('CONFIRMADA', 'CANCELADA', 'DEVOLVIDA')),
    valor_bruto DECIMAL(15, 2) NOT NULL CHECK (valor_bruto >= 0),
    valor_desconto DECIMAL(15, 2) NOT NULL DEFAULT 0.00 CHECK (valor_desconto >= 0),
    valor_liquido DECIMAL(15, 2) NOT NULL CHECK (valor_liquido >= 0),
    forma_pagamento VARCHAR(30) NOT NULL,
    data_hora_venda TIMESTAMPTZ NOT NULL,
    motivo_cancelamento TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_vendas_empresa_data ON vendas(empresa_id, data_hora_venda);
CREATE INDEX IF NOT EXISTS idx_vendas_active ON vendas(empresa_id) WHERE is_deleted = FALSE;

-- ------------------------------------------------------------------------------
-- 10. ITENS DA VENDA
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS itens_venda (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    venda_id UUID NOT NULL REFERENCES vendas(id) ON DELETE RESTRICT,
    produto_id UUID NOT NULL REFERENCES produtos(id) ON DELETE RESTRICT,
    variacao_id UUID REFERENCES produto_variacoes(id) ON DELETE RESTRICT,
    produto_nome VARCHAR(255) NOT NULL DEFAULT '',
    tamanho VARCHAR(50),
    cor VARCHAR(50),
    quantidade DECIMAL(15, 3) NOT NULL CHECK (quantidade > 0),
    preco_unitario DECIMAL(15, 2) NOT NULL CHECK (preco_unitario >= 0),
    custo_unitario_momento DECIMAL(15, 2) NOT NULL DEFAULT 0.00 CHECK (custo_unitario_momento >= 0), -- RN-01: custo congelado no momento da venda
    valor_desconto DECIMAL(15, 2) NOT NULL DEFAULT 0.00 CHECK (valor_desconto >= 0),
    valor_total DECIMAL(15, 2) NOT NULL CHECK (valor_total >= 0)
);

CREATE INDEX IF NOT EXISTS idx_itens_venda ON itens_venda(venda_id);
CREATE INDEX IF NOT EXISTS idx_itens_venda_produto ON itens_venda(produto_id);

-- Garante migração idempotente das colunas caso a tabela itens_venda já existisse
ALTER TABLE itens_venda ADD COLUMN IF NOT EXISTS produto_nome VARCHAR(255) NOT NULL DEFAULT '';
ALTER TABLE itens_venda ADD COLUMN IF NOT EXISTS tamanho VARCHAR(50);
ALTER TABLE itens_venda ADD COLUMN IF NOT EXISTS cor VARCHAR(50);

-- ------------------------------------------------------------------------------
-- 10.1. FECHAMENTOS DE CAIXA (F-13 / Onda 2)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS fechamentos_caixa (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    usuario_nome VARCHAR(255) NOT NULL,
    data_fechamento DATE NOT NULL,
    fundo_troco_informado DECIMAL(15, 2) NOT NULL DEFAULT 0.00 CHECK (fundo_troco_informado >= 0),
    total_vendas_dinheiro DECIMAL(15, 2) NOT NULL DEFAULT 0.00 CHECK (total_vendas_dinheiro >= 0),
    total_vendas_pix DECIMAL(15, 2) NOT NULL DEFAULT 0.00 CHECK (total_vendas_pix >= 0),
    total_vendas_debito DECIMAL(15, 2) NOT NULL DEFAULT 0.00 CHECK (total_vendas_debito >= 0),
    total_vendas_credito DECIMAL(15, 2) NOT NULL DEFAULT 0.00 CHECK (total_vendas_credito >= 0),
    total_vendas_prazo DECIMAL(15, 2) NOT NULL DEFAULT 0.00 CHECK (total_vendas_prazo >= 0),
    total_saidas_dinheiro DECIMAL(15, 2) NOT NULL DEFAULT 0.00 CHECK (total_saidas_dinheiro >= 0),
    total_cancelamentos DECIMAL(15, 2) NOT NULL DEFAULT 0.00 CHECK (total_cancelamentos >= 0),
    total_descontos DECIMAL(15, 2) NOT NULL DEFAULT 0.00 CHECK (total_descontos >= 0),
    numero_vendas INT NOT NULL DEFAULT 0 CHECK (numero_vendas >= 0),
    dinheiro_esperado DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    dinheiro_contado DECIMAL(15, 2) NOT NULL DEFAULT 0.00 CHECK (dinheiro_contado >= 0),
    diferenca_quebra DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    observacoes TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'FECHADO' CHECK (status IN ('ABERTO', 'FECHADO')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_fechamentos_empresa_data ON fechamentos_caixa(empresa_id, data_fechamento);

-- ------------------------------------------------------------------------------
-- 10.2. DEVOLUÇÕES E TROCAS (F-28 / Onda 2)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS devolucoes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    venda_id_original UUID NOT NULL REFERENCES vendas(id) ON DELETE RESTRICT,
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    motivo TEXT NOT NULL,
    valor_total_estornado DECIMAL(15, 2) NOT NULL CHECK (valor_total_estornado > 0),
    forma_estorno VARCHAR(30) NOT NULL,
    data_hora TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_devolucoes_empresa ON devolucoes(empresa_id);
CREATE INDEX IF NOT EXISTS idx_devolucoes_venda ON devolucoes(venda_id_original);

CREATE TABLE IF NOT EXISTS itens_devolucao (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    devolucao_id UUID NOT NULL REFERENCES devolucoes(id) ON DELETE RESTRICT,
    item_venda_id UUID REFERENCES itens_venda(id) ON DELETE RESTRICT,
    produto_id UUID NOT NULL REFERENCES produtos(id) ON DELETE RESTRICT,
    variacao_id UUID REFERENCES produto_variacoes(id) ON DELETE RESTRICT,
    produto_nome VARCHAR(255) NOT NULL,
    tamanho VARCHAR(50),
    cor VARCHAR(50),
    quantidade_devolvida DECIMAL(15, 3) NOT NULL CHECK (quantidade_devolvida > 0),
    preco_unitario DECIMAL(15, 2) NOT NULL CHECK (preco_unitario >= 0),
    custo_unitario_estorno DECIMAL(15, 2) NOT NULL DEFAULT 0.00 CHECK (custo_unitario_estorno >= 0),
    valor_total_devolvido DECIMAL(15, 2) NOT NULL CHECK (valor_total_devolvido > 0)
);

CREATE INDEX IF NOT EXISTS idx_itens_devolucao ON itens_devolucao(devolucao_id);

-- ------------------------------------------------------------------------------
-- 10.3. TÍTULOS A RECEBER / FIADO (F-18 / Onda 3)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS titulos_receber (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    venda_id UUID NOT NULL REFERENCES vendas(id) ON DELETE RESTRICT,
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    cliente_id UUID REFERENCES clientes(id) ON DELETE SET NULL,
    cliente_nome VARCHAR(255) NOT NULL,
    cliente_telefone VARCHAR(30),
    valor_total DECIMAL(15, 2) NOT NULL CHECK (valor_total > 0),
    saldo_restante DECIMAL(15, 2) NOT NULL CHECK (saldo_restante >= 0),
    data_venda DATE NOT NULL,
    data_vencimento DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ABERTO' CHECK (status IN ('ABERTO', 'PAGO_PARCIAL', 'PAGO_TOTAL', 'CANCELADO')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_titulos_empresa_status ON titulos_receber(empresa_id, status);
CREATE INDEX IF NOT EXISTS idx_titulos_venda ON titulos_receber(venda_id);

CREATE TABLE IF NOT EXISTS recebimentos_fiado (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    titulo_id UUID NOT NULL REFERENCES titulos_receber(id) ON DELETE RESTRICT,
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    valor DECIMAL(15, 2) NOT NULL CHECK (valor > 0),
    forma_pagamento VARCHAR(30) NOT NULL,
    data_recebimento TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recebimentos_titulo ON recebimentos_fiado(titulo_id);

-- ------------------------------------------------------------------------------
-- 10.4. CHAVES DE NF-E IMPORTADAS (F-16 / Onda 3 - Idempotência Fiscal)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS nfe_importadas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    chave_acesso VARCHAR(44) NOT NULL,
    numero_nfe VARCHAR(20) NOT NULL,
    razao_social_emitente VARCHAR(255) NOT NULL,
    valor_total_nota DECIMAL(15, 2) NOT NULL CHECK (valor_total_nota >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_empresa_nfe_chave UNIQUE(empresa_id, chave_acesso)
);

CREATE INDEX IF NOT EXISTS idx_nfe_empresa_chave ON nfe_importadas(empresa_id, chave_acesso);

-- ------------------------------------------------------------------------------
-- 11. TABELA DE AUDITORIA E LOGS (F-10 / Append-Only Imutável)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS auditoria_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    usuario_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    acao VARCHAR(100) NOT NULL,
    tabela_afetada VARCHAR(100) NOT NULL,
    registro_id UUID,
    estado_anterior JSONB,
    estado_novo JSONB,
    detalhes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auditoria_empresa ON auditoria_logs(empresa_id, created_at);

-- ------------------------------------------------------------------------------
-- 12. TRIGGERS DE SEGURANÇA E SALVAGUARDA CONTRA EXCLUSÃO DESTRUTIVA (Regra 1 e Regra 3)
-- ------------------------------------------------------------------------------

-- Função para barrar hard deletes físicos acidentais no banco de dados
CREATE OR REPLACE FUNCTION fn_prevent_physical_delete()
RETURNS TRIGGER AS $$
BEGIN
    -- Permite deleção física apenas se a flag de bypass de emergência foi habilitada
    -- na sessão atual (após fluxo de confirmação em 3 etapas consecutivas).
    IF current_setting('app.allow_destructive_hard_delete', true) IS DISTINCT FROM 'true' THEN
        RAISE EXCEPTION 'Exclusão física proibida pela política de salvaguarda (Regra 1). Utilize Soft Delete (deleted_at). Tabela afetada: %', TG_TABLE_NAME;
    END IF;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

-- Triggers de bloqueio de Hard Delete nas tabelas de negócio
DROP TRIGGER IF EXISTS tg_prevent_delete_produtos ON produtos;
CREATE TRIGGER tg_prevent_delete_produtos
    BEFORE DELETE ON produtos
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

DROP TRIGGER IF EXISTS tg_prevent_delete_variacoes ON produto_variacoes;
CREATE TRIGGER tg_prevent_delete_variacoes
    BEFORE DELETE ON produto_variacoes
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

DROP TRIGGER IF EXISTS tg_prevent_delete_clientes ON clientes;
CREATE TRIGGER tg_prevent_delete_clientes
    BEFORE DELETE ON clientes
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

DROP TRIGGER IF EXISTS tg_prevent_delete_despesas ON despesas;
CREATE TRIGGER tg_prevent_delete_despesas
    BEFORE DELETE ON despesas
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

DROP TRIGGER IF EXISTS tg_prevent_delete_vendas ON vendas;
CREATE TRIGGER tg_prevent_delete_vendas
    BEFORE DELETE ON vendas
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

DROP TRIGGER IF EXISTS tg_prevent_delete_mov_estoque ON movimentos_estoque;
CREATE TRIGGER tg_prevent_delete_mov_estoque
    BEFORE DELETE ON movimentos_estoque
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

DROP TRIGGER IF EXISTS tg_prevent_delete_fechamentos ON fechamentos_caixa;
CREATE TRIGGER tg_prevent_delete_fechamentos
    BEFORE DELETE ON fechamentos_caixa
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

DROP TRIGGER IF EXISTS tg_prevent_delete_devolucoes ON devolucoes;
CREATE TRIGGER tg_prevent_delete_devolucoes
    BEFORE DELETE ON devolucoes
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

DROP TRIGGER IF EXISTS tg_prevent_delete_titulos ON titulos_receber;
CREATE TRIGGER tg_prevent_delete_titulos
    BEFORE DELETE ON titulos_receber
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

DROP TRIGGER IF EXISTS tg_prevent_delete_recebimentos ON recebimentos_fiado;
CREATE TRIGGER tg_prevent_delete_recebimentos
    BEFORE DELETE ON recebimentos_fiado
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

DROP TRIGGER IF EXISTS tg_prevent_delete_nfe ON nfe_importadas;
CREATE TRIGGER tg_prevent_delete_nfe
    BEFORE DELETE ON nfe_importadas
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

-- Função para garantir Append-Only na tabela de auditoria (Inviolabilidade)
CREATE OR REPLACE FUNCTION fn_enforce_audit_immutability()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'A tabela auditoria_logs é estritamente append-only. Modificações ou exclusões são proibidas (Regra 3 / Fonte Segura).';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tg_audit_immutable_update ON auditoria_logs;
CREATE TRIGGER tg_audit_immutable_update
    BEFORE UPDATE ON auditoria_logs
    FOR EACH ROW EXECUTE FUNCTION fn_enforce_audit_immutability();

DROP TRIGGER IF EXISTS tg_audit_immutable_delete ON auditoria_logs;
CREATE TRIGGER tg_audit_immutable_delete
    BEFORE DELETE ON auditoria_logs
    FOR EACH ROW EXECUTE FUNCTION fn_enforce_audit_immutability();

-- ------------------------------------------------------------------------------
-- 13. FUNÇÃO HELPER DE TENANT IDENTIFICATION (Supabase JWT + Session Pooler)
-- Conformidade com skill supabase-postgres-best-practices (security- category):
-- Uso de STABLE e subquery para garantir que o query planner faça InitPlan (1 execução por query)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION get_current_empresa_id()
RETURNS UUID STABLE AS $$
BEGIN
    RETURN COALESCE(
        NULLIF(current_setting('request.jwt.claims', true)::jsonb->>'empresa_id', '')::uuid,
        NULLIF(current_setting('request.jwt.claim.empresa_id', true), '')::uuid,
        NULLIF(current_setting('app.current_empresa_id', true), '')::uuid
    );
EXCEPTION WHEN OTHERS THEN
    RETURN NULLIF(current_setting('app.current_empresa_id', true), '')::uuid;
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------------------------
-- 14. ROW-LEVEL SECURITY (RLS) E FORCE RLS PARA ISOLAMENTO MULTI-TENANT (100% DAS TABELAS)
-- ------------------------------------------------------------------------------
ALTER TABLE empresas ENABLE ROW LEVEL SECURITY;
ALTER TABLE empresas FORCE ROW LEVEL SECURITY;

ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE usuarios FORCE ROW LEVEL SECURITY;

ALTER TABLE produtos ENABLE ROW LEVEL SECURITY;
ALTER TABLE produtos FORCE ROW LEVEL SECURITY;

ALTER TABLE produto_variacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE produto_variacoes FORCE ROW LEVEL SECURITY;

ALTER TABLE movimentos_estoque ENABLE ROW LEVEL SECURITY;
ALTER TABLE movimentos_estoque FORCE ROW LEVEL SECURITY;

ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE clientes FORCE ROW LEVEL SECURITY;

ALTER TABLE despesas ENABLE ROW LEVEL SECURITY;
ALTER TABLE despesas FORCE ROW LEVEL SECURITY;

ALTER TABLE despesas_recorrentes ENABLE ROW LEVEL SECURITY;
ALTER TABLE despesas_recorrentes FORCE ROW LEVEL SECURITY;

ALTER TABLE vendas ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendas FORCE ROW LEVEL SECURITY;

ALTER TABLE itens_venda ENABLE ROW LEVEL SECURITY;
ALTER TABLE itens_venda FORCE ROW LEVEL SECURITY;

ALTER TABLE fechamentos_caixa ENABLE ROW LEVEL SECURITY;
ALTER TABLE fechamentos_caixa FORCE ROW LEVEL SECURITY;

ALTER TABLE devolucoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE devolucoes FORCE ROW LEVEL SECURITY;

ALTER TABLE itens_devolucao ENABLE ROW LEVEL SECURITY;
ALTER TABLE itens_devolucao FORCE ROW LEVEL SECURITY;

ALTER TABLE titulos_receber ENABLE ROW LEVEL SECURITY;
ALTER TABLE titulos_receber FORCE ROW LEVEL SECURITY;

ALTER TABLE recebimentos_fiado ENABLE ROW LEVEL SECURITY;
ALTER TABLE recebimentos_fiado FORCE ROW LEVEL SECURITY;

ALTER TABLE nfe_importadas ENABLE ROW LEVEL SECURITY;
ALTER TABLE nfe_importadas FORCE ROW LEVEL SECURITY;

ALTER TABLE auditoria_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE auditoria_logs FORCE ROW LEVEL SECURITY;

-- Políticas com (SELECT get_current_empresa_id()) para execução única (InitPlan)
DROP POLICY IF EXISTS tenant_isolation_empresas ON empresas;
CREATE POLICY tenant_isolation_empresas ON empresas
    FOR ALL
    USING (id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_usuarios ON usuarios;
CREATE POLICY tenant_isolation_usuarios ON usuarios
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_produtos ON produtos;
CREATE POLICY tenant_isolation_produtos ON produtos
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_variacoes ON produto_variacoes;
CREATE POLICY tenant_isolation_variacoes ON produto_variacoes
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_mov_estoque ON movimentos_estoque;
CREATE POLICY tenant_isolation_mov_estoque ON movimentos_estoque
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_clientes ON clientes;
CREATE POLICY tenant_isolation_clientes ON clientes
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_despesas ON despesas;
CREATE POLICY tenant_isolation_despesas ON despesas
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_despesas_rec ON despesas_recorrentes;
CREATE POLICY tenant_isolation_despesas_rec ON despesas_recorrentes
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_vendas ON vendas;
CREATE POLICY tenant_isolation_vendas ON vendas
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_itens_venda ON itens_venda;
CREATE POLICY tenant_isolation_itens_venda ON itens_venda
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM vendas v
            WHERE v.id = itens_venda.venda_id
            AND v.empresa_id = (SELECT get_current_empresa_id())
        )
    );

DROP POLICY IF EXISTS tenant_isolation_fechamentos ON fechamentos_caixa;
CREATE POLICY tenant_isolation_fechamentos ON fechamentos_caixa
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_devolucoes ON devolucoes;
CREATE POLICY tenant_isolation_devolucoes ON devolucoes
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_itens_devolucao ON itens_devolucao;
CREATE POLICY tenant_isolation_itens_devolucao ON itens_devolucao
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM devolucoes d
            WHERE d.id = itens_devolucao.devolucao_id
            AND d.empresa_id = (SELECT get_current_empresa_id())
        )
    );

DROP POLICY IF EXISTS tenant_isolation_titulos_receber ON titulos_receber;
CREATE POLICY tenant_isolation_titulos_receber ON titulos_receber
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_recebimentos_fiado ON recebimentos_fiado;
CREATE POLICY tenant_isolation_recebimentos_fiado ON recebimentos_fiado
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_nfe_importadas ON nfe_importadas;
CREATE POLICY tenant_isolation_nfe_importadas ON nfe_importadas
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_auditoria ON auditoria_logs;
CREATE POLICY tenant_isolation_auditoria ON auditoria_logs
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

-- ==============================================================================
-- 15. EVOLUÇÃO DO SCHEMA — PLANO DE IMPLEMENTAÇÃO 2 (V-01 a V-18 / B-01 a B-16)
-- Conformidade Estrita:
-- - Regra 1: Soft Delete Universal e Triggers fn_prevent_physical_delete()
-- - Regra 2: PostgreSQL 14+ / Supabase idempotente
-- - Regra 3: RLS (ENABLE + FORCE) em 100% das novas tabelas + Controle de Concorrência Otimista (version)
-- ==============================================================================

-- 15.1. Evolução da Tabela empresas (V-02, V-03, V-06, V-10, V-13, V-14, V-16, V-18)
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS codigo_acesso VARCHAR(20) UNIQUE;
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS onboarding_concluido BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS onboarding_etapa INT NOT NULL DEFAULT 1 CHECK (onboarding_etapa BETWEEN 1 AND 5);
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS aliquota_imposto_lucro DECIMAL(5, 2) NOT NULL DEFAULT 0.00 CHECK (aliquota_imposto_lucro >= 0 AND aliquota_imposto_lucro <= 100);
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS depreciacao_mensal DECIMAL(15, 2) CHECK (depreciacao_mensal IS NULL OR depreciacao_mensal >= 0);
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS juros_mensais DECIMAL(15, 2) CHECK (juros_mensais IS NULL OR juros_mensais >= 0);
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS feature_flags JSONB NOT NULL DEFAULT '{"metas_plano_acao": false}'::jsonb;
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS plano_assinatura VARCHAR(30) NOT NULL DEFAULT 'PROFISSIONAL' CHECK (plano_assinatura IN ('ESSENCIAL', 'PROFISSIONAL', 'ENTERPRISE'));
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS status_assinatura VARCHAR(20) NOT NULL DEFAULT 'ATIVA';
ALTER TABLE empresas DROP CONSTRAINT IF EXISTS empresas_status_assinatura_check;
ALTER TABLE empresas ADD CONSTRAINT empresas_status_assinatura_check CHECK (status_assinatura IN ('TRIAL', 'TRIAL_EXPIRADO', 'ATIVA', 'ATRASADA', 'INADIMPLENTE', 'SUSPENSA', 'CANCELADA'));
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS version INT NOT NULL DEFAULT 1;

-- 15.2. Evolução da Tabela usuarios (V-01, V-02, V-03, V-16)
ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_role_check;
ALTER TABLE usuarios ADD CONSTRAINT usuarios_role_check CHECK (role IN ('DONO', 'OPERADOR', 'FOUNDER'));
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS username VARCHAR(100);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS email_confirmado BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS senha_temporaria BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS ultimo_acesso TIMESTAMPTZ;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS tentativas_falhas_login INT NOT NULL DEFAULT 0 CHECK (tentativas_falhas_login >= 0);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS bloqueado_ate TIMESTAMPTZ;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS preferencias_ui JSONB NOT NULL DEFAULT '{"sidebarCollapsed": false}'::jsonb;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS mfa_secret_encrypted TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS uq_usuarios_empresa_username ON usuarios(empresa_id, LOWER(username)) WHERE username IS NOT NULL AND is_deleted = FALSE;

-- 15.3. Controle de Concorrência Otimista (V-06) e Sequencial de Comprovante (V-05)
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS version INT NOT NULL DEFAULT 1;
ALTER TABLE despesas ADD COLUMN IF NOT EXISTS version INT NOT NULL DEFAULT 1;
ALTER TABLE produtos ADD COLUMN IF NOT EXISTS version INT NOT NULL DEFAULT 1;
ALTER TABLE vendas ADD COLUMN IF NOT EXISTS numero_sequencial SERIAL;

-- 15.4. Histórico de Acesso dos Operadores (V-03 / Append-Only)
CREATE TABLE IF NOT EXISTS acessos_operador_historico (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    evento VARCHAR(50) NOT NULL CHECK (evento IN ('LOGIN_SUCESSO', 'LOGIN_FALHA', 'BLOQUEIO_TEMPORARIO', 'LOGOUT', 'SENHA_REDEFINIDA')),
    ip_hash VARCHAR(64),
    user_agent VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_acessos_op_empresa ON acessos_operador_historico(empresa_id, usuario_id, created_at DESC);

-- 15.5. Tabela de Compras de Mercadoria com CRUD Completo (V-06 / B-08)
CREATE TABLE IF NOT EXISTS compras (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    fornecedor_nome VARCHAR(255) NOT NULL,
    numero_nota VARCHAR(50),
    chave_nfe VARCHAR(44),
    data_compra DATE NOT NULL,
    valor_total DECIMAL(15, 2) NOT NULL CHECK (valor_total > 0),
    forma_pagamento VARCHAR(50) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMADA' CHECK (status IN ('CONFIRMADA', 'CANCELADA')),
    observacoes TEXT,
    version INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_compras_empresa ON compras(empresa_id) WHERE is_deleted = FALSE;

-- 15.6. Tabelas de Assinaturas e Faturas de Cobrança (V-18 / V-16 / B-15)
CREATE TABLE IF NOT EXISTS assinaturas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL UNIQUE REFERENCES empresas(id) ON DELETE RESTRICT,
    plano VARCHAR(30) NOT NULL DEFAULT 'PROFISSIONAL' CHECK (plano IN ('ESSENCIAL', 'PROFISSIONAL', 'ENTERPRISE')),
    status VARCHAR(20) NOT NULL DEFAULT 'ATIVA' CHECK (status IN ('ATIVA', 'ATRASADA', 'SUSPENSA', 'CANCELADA')),
    valor_mensal DECIMAL(15, 2) NOT NULL CHECK (valor_mensal >= 0),
    metodo_pagamento VARCHAR(30) NOT NULL DEFAULT 'PIX',
    proximo_vencimento DATE,
    stripe_customer_id VARCHAR(120),
    stripe_subscription_id VARCHAR(120),
    stripe_price_id VARCHAR(120),
    version INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_assinaturas_empresa ON assinaturas(empresa_id) WHERE is_deleted = FALSE;
CREATE UNIQUE INDEX IF NOT EXISTS uq_assinaturas_stripe_sub ON assinaturas(stripe_subscription_id) WHERE stripe_subscription_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS faturas_assinatura (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    competencia VARCHAR(7) NOT NULL,
    valor DECIMAL(15, 2) NOT NULL CHECK (valor >= 0),
    vencimento DATE NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('PAGA', 'PENDENTE', 'VENCIDA', 'CANCELADA')),
    data_pagamento TIMESTAMPTZ,
    metodo_pagamento VARCHAR(30) NOT NULL DEFAULT 'PIX',
    stripe_invoice_id VARCHAR(120),
    fatura_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ
);
ALTER TABLE faturas_assinatura ADD COLUMN IF NOT EXISTS stripe_invoice_id VARCHAR(120);
ALTER TABLE faturas_assinatura ADD COLUMN IF NOT EXISTS fatura_url TEXT;
CREATE INDEX IF NOT EXISTS idx_faturas_empresa ON faturas_assinatura(empresa_id) WHERE is_deleted = FALSE;
CREATE UNIQUE INDEX IF NOT EXISTS uq_faturas_stripe_invoice ON faturas_assinatura(stripe_invoice_id) WHERE stripe_invoice_id IS NOT NULL;

-- 15.7. Tabelas da Academy / Conteúdos Educativos (V-17 / B-16)
CREATE TABLE IF NOT EXISTS academy_trilhas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    slug VARCHAR(100) NOT NULL UNIQUE,
    titulo VARCHAR(255) NOT NULL,
    descricao_curta VARCHAR(300) NOT NULL,
    ordem INT NOT NULL DEFAULT 1,
    publicada BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS academy_conteudos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    trilha_id UUID NOT NULL REFERENCES academy_trilhas(id) ON DELETE RESTRICT,
    slug VARCHAR(120) NOT NULL UNIQUE,
    titulo VARCHAR(255) NOT NULL,
    resumo VARCHAR(300) NOT NULL,
    corpo_markdown TEXT NOT NULL,
    video_url TEXT,
    indicador_relacionado VARCHAR(80),
    tempo_leitura_min INT NOT NULL DEFAULT 3 CHECK (tempo_leitura_min > 0),
    publicado BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS academy_progresso_usuario (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    conteudo_id UUID NOT NULL REFERENCES academy_conteudos(id) ON DELETE RESTRICT,
    concluido_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_progresso_usuario_conteudo UNIQUE(usuario_id, conteudo_id)
);
CREATE INDEX IF NOT EXISTS idx_academy_progresso_emp ON academy_progresso_usuario(empresa_id, usuario_id);

-- 15.8. Tabela de Parâmetros SaaS do Founder (V-16 / B-14)
CREATE TABLE IF NOT EXISTS founder_metricas_marketing (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    competencia VARCHAR(7) NOT NULL UNIQUE, -- YYYY-MM
    investimento_marketing DECIMAL(15, 2) CHECK (investimento_marketing IS NULL OR investimento_marketing >= 0),
    novos_clientes_pagantes INT NOT NULL DEFAULT 0 CHECK (novos_clientes_pagantes >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15.9. Triggers de Salvaguarda Contra Exclusão Física e Imutabilidade nas Novas Tabelas (Regra 1 e Regra 3)
DROP TRIGGER IF EXISTS tg_prevent_delete_usuarios ON usuarios;
CREATE TRIGGER tg_prevent_delete_usuarios
    BEFORE DELETE ON usuarios
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

DROP TRIGGER IF EXISTS tg_prevent_delete_compras ON compras;
CREATE TRIGGER tg_prevent_delete_compras
    BEFORE DELETE ON compras
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

DROP TRIGGER IF EXISTS tg_prevent_delete_assinaturas ON assinaturas;
CREATE TRIGGER tg_prevent_delete_assinaturas
    BEFORE DELETE ON assinaturas
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

DROP TRIGGER IF EXISTS tg_prevent_delete_faturas ON faturas_assinatura;
CREATE TRIGGER tg_prevent_delete_faturas
    BEFORE DELETE ON faturas_assinatura
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

DROP TRIGGER IF EXISTS tg_prevent_delete_academy_trilhas ON academy_trilhas;
CREATE TRIGGER tg_prevent_delete_academy_trilhas
    BEFORE DELETE ON academy_trilhas
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

DROP TRIGGER IF EXISTS tg_prevent_delete_academy_conteudos ON academy_conteudos;
CREATE TRIGGER tg_prevent_delete_academy_conteudos
    BEFORE DELETE ON academy_conteudos
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

DROP TRIGGER IF EXISTS tg_acessos_op_immutable_update ON acessos_operador_historico;
CREATE TRIGGER tg_acessos_op_immutable_update
    BEFORE UPDATE ON acessos_operador_historico
    FOR EACH ROW EXECUTE FUNCTION fn_enforce_audit_immutability();

DROP TRIGGER IF EXISTS tg_acessos_op_immutable_delete ON acessos_operador_historico;
CREATE TRIGGER tg_acessos_op_immutable_delete
    BEFORE DELETE ON acessos_operador_historico
    FOR EACH ROW EXECUTE FUNCTION fn_enforce_audit_immutability();

-- 15.10. Row-Level Security (ENABLE + FORCE RLS) em 100% das Novas Tabelas (Regra 3)
ALTER TABLE acessos_operador_historico ENABLE ROW LEVEL SECURITY;
ALTER TABLE acessos_operador_historico FORCE ROW LEVEL SECURITY;

ALTER TABLE compras ENABLE ROW LEVEL SECURITY;
ALTER TABLE compras FORCE ROW LEVEL SECURITY;

ALTER TABLE assinaturas ENABLE ROW LEVEL SECURITY;
ALTER TABLE assinaturas FORCE ROW LEVEL SECURITY;

ALTER TABLE faturas_assinatura ENABLE ROW LEVEL SECURITY;
ALTER TABLE faturas_assinatura FORCE ROW LEVEL SECURITY;

ALTER TABLE academy_trilhas ENABLE ROW LEVEL SECURITY;
ALTER TABLE academy_trilhas FORCE ROW LEVEL SECURITY;

ALTER TABLE academy_conteudos ENABLE ROW LEVEL SECURITY;
ALTER TABLE academy_conteudos FORCE ROW LEVEL SECURITY;

ALTER TABLE academy_progresso_usuario ENABLE ROW LEVEL SECURITY;
ALTER TABLE academy_progresso_usuario FORCE ROW LEVEL SECURITY;

ALTER TABLE founder_metricas_marketing ENABLE ROW LEVEL SECURITY;
ALTER TABLE founder_metricas_marketing FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_acessos_op ON acessos_operador_historico;
CREATE POLICY tenant_isolation_acessos_op ON acessos_operador_historico
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_compras ON compras;
CREATE POLICY tenant_isolation_compras ON compras
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_assinaturas ON assinaturas;
CREATE POLICY tenant_isolation_assinaturas ON assinaturas
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_faturas ON faturas_assinatura;
CREATE POLICY tenant_isolation_faturas ON faturas_assinatura
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS public_read_academy_trilhas ON academy_trilhas;
CREATE POLICY public_read_academy_trilhas ON academy_trilhas
    FOR SELECT
    USING (publicada = TRUE AND is_deleted = FALSE);

DROP POLICY IF EXISTS public_read_academy_conteudos ON academy_conteudos;
CREATE POLICY public_read_academy_conteudos ON academy_conteudos
    FOR SELECT
    USING (publicado = TRUE AND is_deleted = FALSE);

DROP POLICY IF EXISTS tenant_isolation_academy_progresso ON academy_progresso_usuario;
CREATE POLICY tenant_isolation_academy_progresso ON academy_progresso_usuario
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS founder_only_marketing ON founder_metricas_marketing;
CREATE POLICY founder_only_marketing ON founder_metricas_marketing
    FOR ALL
    USING (current_setting('request.jwt.claim.role', true) = 'FOUNDER');

-- 15.11. Tabela da Central de Ajuda / FAQ Desacoplado (MVP v1.1) — Regra 1 e Regra 3
CREATE TABLE IF NOT EXISTS central_ajuda_faq (
    id VARCHAR(80) PRIMARY KEY,
    categoria_id VARCHAR(60) NOT NULL,
    pergunta VARCHAR(300) NOT NULL,
    resposta_formatada TEXT NOT NULL,
    palavras_chave TEXT[] NOT NULL DEFAULT '{}',
    status_publicacao VARCHAR(20) NOT NULL DEFAULT 'PUBLICADO'
        CHECK (status_publicacao IN ('PUBLICADO', 'RASCUNHO', 'ARQUIVADO')),
    ordem INT NOT NULL DEFAULT 1,
    aba_relacionada VARCHAR(60),
    rotulo_acao_relacionada VARCHAR(120),
    acao_apenas_gestor BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_central_ajuda_faq_cat
    ON central_ajuda_faq(categoria_id, ordem)
    WHERE status_publicacao = 'PUBLICADO' AND is_deleted = FALSE;

DROP TRIGGER IF EXISTS tg_prevent_delete_central_ajuda_faq ON central_ajuda_faq;
CREATE TRIGGER tg_prevent_delete_central_ajuda_faq
    BEFORE DELETE ON central_ajuda_faq
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

ALTER TABLE central_ajuda_faq ENABLE ROW LEVEL SECURITY;
ALTER TABLE central_ajuda_faq FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS public_read_central_ajuda_faq ON central_ajuda_faq;
CREATE POLICY public_read_central_ajuda_faq ON central_ajuda_faq
    FOR SELECT
    USING (status_publicacao = 'PUBLICADO' AND is_deleted = FALSE);

-- ==============================================================================
-- 16. EVOLUÇÃO DE PRODUÇÃO — TRIAL 30 DIAS, PLANO ANUAL, ANTI-ABUSO E RLS REAL
-- Conformidade Estrita:
-- - Regra 1: Soft Delete universal e triggers fn_prevent_physical_delete()
-- - Regra 3: RLS (ENABLE + FORCE) com WITH CHECK + role NOBYPASSRLS em runtime
-- ==============================================================================

-- 16.1. Ampliação de status para TRIAL e TRIAL_EXPIRADO em empresas e assinaturas
ALTER TABLE empresas DROP CONSTRAINT IF EXISTS empresas_status_assinatura_check;
ALTER TABLE empresas ADD CONSTRAINT empresas_status_assinatura_check
    CHECK (status_assinatura IN ('TRIAL', 'TRIAL_EXPIRADO', 'ATIVA', 'ATRASADA', 'INADIMPLENTE', 'SUSPENSA', 'CANCELADA'));

ALTER TABLE assinaturas DROP CONSTRAINT IF EXISTS assinaturas_status_check;
ALTER TABLE assinaturas ADD CONSTRAINT assinaturas_status_check
    CHECK (status IN ('TRIAL', 'TRIAL_EXPIRADO', 'ATIVA', 'ATRASADA', 'INADIMPLENTE', 'SUSPENSA', 'CANCELADA'));

-- 16.2. Periodicidade (MENSAL / ANUAL) e controle completo de Trial de 30 dias em assinaturas
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS periodicidade VARCHAR(10) NOT NULL DEFAULT 'MENSAL';
ALTER TABLE assinaturas DROP CONSTRAINT IF EXISTS assinaturas_periodicidade_check;
ALTER TABLE assinaturas ADD CONSTRAINT assinaturas_periodicidade_check
    CHECK (periodicidade IN ('MENSAL', 'ANUAL'));

ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS valor_cobranca DECIMAL(15, 2) CHECK (valor_cobranca IS NULL OR valor_cobranca >= 0);
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS trial_inicio TIMESTAMPTZ;
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS trial_fim TIMESTAMPTZ;
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS trial_utilizado BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS grace_period_fim TIMESTAMPTZ;
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE assinaturas ADD COLUMN IF NOT EXISTS ultimo_aviso_trial_enviado INT;

CREATE INDEX IF NOT EXISTS idx_assinaturas_trial_fim
    ON assinaturas(status, trial_fim)
    WHERE is_deleted = FALSE AND status = 'TRIAL';

-- 16.3. Tabela Anti-Abuso de Trial por CPF/CNPJ (Blind Index único)
CREATE TABLE IF NOT EXISTS trial_claims (
    documento_blind_index VARCHAR(64) PRIMARY KEY,
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS tg_prevent_delete_trial_claims ON trial_claims;
CREATE TRIGGER tg_prevent_delete_trial_claims
    BEFORE DELETE ON trial_claims
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

ALTER TABLE trial_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE trial_claims FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_trial_claims ON trial_claims;
CREATE POLICY tenant_isolation_trial_claims ON trial_claims
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

-- 16.4. Tabela de Idempotência de Webhooks Stripe (evita reprocessamento duplicado)
CREATE TABLE IF NOT EXISTS webhook_eventos_processados (
    stripe_event_id VARCHAR(120) PRIMARY KEY,
    tipo_evento VARCHAR(100) NOT NULL,
    empresa_id UUID REFERENCES empresas(id) ON DELETE RESTRICT,
    processado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS tg_prevent_delete_webhook_eventos ON webhook_eventos_processados;
CREATE TRIGGER tg_prevent_delete_webhook_eventos
    BEFORE DELETE ON webhook_eventos_processados
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

ALTER TABLE webhook_eventos_processados ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_eventos_processados FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_webhook_eventos ON webhook_eventos_processados;
CREATE POLICY tenant_isolation_webhook_eventos ON webhook_eventos_processados
    FOR ALL
    USING (empresa_id IS NULL OR empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id IS NULL OR empresa_id = (SELECT get_current_empresa_id()));

-- 16.5. Tabela de Tokens de Autenticação (Verificação de E-mail e Recuperação de Senha)
CREATE TABLE IF NOT EXISTS tokens_autenticacao (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    tipo VARCHAR(30) NOT NULL CHECK (tipo IN ('VERIFICACAO_EMAIL', 'RESET_SENHA')),
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expira_em TIMESTAMPTZ NOT NULL,
    usado_em TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tokens_auth_usuario ON tokens_autenticacao(usuario_id, tipo);

DROP TRIGGER IF EXISTS tg_prevent_delete_tokens_auth ON tokens_autenticacao;
CREATE TRIGGER tg_prevent_delete_tokens_auth
    BEFORE DELETE ON tokens_autenticacao
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

ALTER TABLE tokens_autenticacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE tokens_autenticacao FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_tokens_auth ON tokens_autenticacao;
CREATE POLICY tenant_isolation_tokens_auth ON tokens_autenticacao
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

-- 16.6. Reforço explícito de WITH CHECK nas políticas RLS existentes (Regra 3)
DROP POLICY IF EXISTS tenant_isolation_empresas ON empresas;
CREATE POLICY tenant_isolation_empresas ON empresas
    FOR ALL
    USING (id = (SELECT get_current_empresa_id()))
    WITH CHECK (id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_usuarios ON usuarios;
CREATE POLICY tenant_isolation_usuarios ON usuarios
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_produtos ON produtos;
CREATE POLICY tenant_isolation_produtos ON produtos
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_variacoes ON produto_variacoes;
CREATE POLICY tenant_isolation_variacoes ON produto_variacoes
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_mov_estoque ON movimentos_estoque;
CREATE POLICY tenant_isolation_mov_estoque ON movimentos_estoque
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_clientes ON clientes;
CREATE POLICY tenant_isolation_clientes ON clientes
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_despesas ON despesas;
CREATE POLICY tenant_isolation_despesas ON despesas
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_despesas_rec ON despesas_recorrentes;
CREATE POLICY tenant_isolation_despesas_rec ON despesas_recorrentes
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_vendas ON vendas;
CREATE POLICY tenant_isolation_vendas ON vendas
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_itens_venda ON itens_venda;
CREATE POLICY tenant_isolation_itens_venda ON itens_venda
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM vendas v
            WHERE v.id = itens_venda.venda_id
            AND v.empresa_id = (SELECT get_current_empresa_id())
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM vendas v
            WHERE v.id = itens_venda.venda_id
            AND v.empresa_id = (SELECT get_current_empresa_id())
        )
    );

DROP POLICY IF EXISTS tenant_isolation_fechamentos ON fechamentos_caixa;
CREATE POLICY tenant_isolation_fechamentos ON fechamentos_caixa
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_devolucoes ON devolucoes;
CREATE POLICY tenant_isolation_devolucoes ON devolucoes
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_itens_devolucao ON itens_devolucao;
CREATE POLICY tenant_isolation_itens_devolucao ON itens_devolucao
    FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM devolucoes d
            WHERE d.id = itens_devolucao.devolucao_id
            AND d.empresa_id = (SELECT get_current_empresa_id())
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM devolucoes d
            WHERE d.id = itens_devolucao.devolucao_id
            AND d.empresa_id = (SELECT get_current_empresa_id())
        )
    );

DROP POLICY IF EXISTS tenant_isolation_titulos_receber ON titulos_receber;
CREATE POLICY tenant_isolation_titulos_receber ON titulos_receber
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_recebimentos_fiado ON recebimentos_fiado;
CREATE POLICY tenant_isolation_recebimentos_fiado ON recebimentos_fiado
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_nfe_importadas ON nfe_importadas;
CREATE POLICY tenant_isolation_nfe_importadas ON nfe_importadas
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_auditoria ON auditoria_logs;
CREATE POLICY tenant_isolation_auditoria ON auditoria_logs
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_acessos_op ON acessos_operador_historico;
CREATE POLICY tenant_isolation_acessos_op ON acessos_operador_historico
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_compras ON compras;
CREATE POLICY tenant_isolation_compras ON compras
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_assinaturas ON assinaturas;
CREATE POLICY tenant_isolation_assinaturas ON assinaturas
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_faturas ON faturas_assinatura;
CREATE POLICY tenant_isolation_faturas ON faturas_assinatura
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

DROP POLICY IF EXISTS tenant_isolation_academy_progresso ON academy_progresso_usuario;
CREATE POLICY tenant_isolation_academy_progresso ON academy_progresso_usuario
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

-- 16.6.1. Cadastro de Fornecedores Multi-Tenant (RLS + Soft Delete + Criptografia de Documento)
CREATE TABLE IF NOT EXISTS fornecedores (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE RESTRICT,
    nome VARCHAR(180) NOT NULL,
    razao_social VARCHAR(200),
    documento_encrypted TEXT,
    documento_blind_index VARCHAR(64),
    categoria VARCHAR(80) NOT NULL DEFAULT 'Geral',
    contato_nome VARCHAR(120),
    telefone VARCHAR(40),
    email VARCHAR(160),
    endereco TEXT,
    prazo_entrega_dias INT CHECK (prazo_entrega_dias IS NULL OR prazo_entrega_dias >= 0),
    condicao_pagamento VARCHAR(80),
    observacoes TEXT,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    version INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_fornecedores_empresa ON fornecedores(empresa_id) WHERE is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS idx_fornecedores_doc_blind ON fornecedores(empresa_id, documento_blind_index) WHERE documento_blind_index IS NOT NULL AND is_deleted = FALSE;

DROP TRIGGER IF EXISTS tg_prevent_delete_fornecedores ON fornecedores;
CREATE TRIGGER tg_prevent_delete_fornecedores
    BEFORE DELETE ON fornecedores
    FOR EACH ROW EXECUTE FUNCTION fn_prevent_physical_delete();

ALTER TABLE fornecedores ENABLE ROW LEVEL SECURITY;
ALTER TABLE fornecedores FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_fornecedores ON fornecedores;
CREATE POLICY tenant_isolation_fornecedores ON fornecedores
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()))
    WITH CHECK (empresa_id = (SELECT get_current_empresa_id()));

-- 16.7. Privilégios mínimos para role NOBYPASSRLS (althus_app / authenticated no Supabase)
-- Intencionalmente SEM privilégio DELETE para reforçar a Regra 1 na camada de permissões do DB
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'althus_app') THEN
        BEGIN
            CREATE ROLE althus_app NOLOGIN NOBYPASSRLS;
        EXCEPTION WHEN insufficient_privilege THEN
            NULL;
        END;
    END IF;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'althus_app') THEN
        EXECUTE 'GRANT USAGE ON SCHEMA public TO althus_app';
        EXECUTE 'GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO althus_app';
        EXECUTE 'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO althus_app';
        BEGIN
            EXECUTE format('GRANT althus_app TO %I', current_user);
        EXCEPTION WHEN OTHERS THEN
            NULL;
        END;
    END IF;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        EXECUTE 'GRANT USAGE ON SCHEMA public TO authenticated';
        EXECUTE 'GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO authenticated';
        EXECUTE 'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated';
    END IF;
END $$;




