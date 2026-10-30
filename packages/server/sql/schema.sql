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
    quantidade DECIMAL(15, 3) NOT NULL CHECK (quantidade > 0),
    preco_unitario DECIMAL(15, 2) NOT NULL CHECK (preco_unitario >= 0),
    custo_unitario_momento DECIMAL(15, 2) NOT NULL DEFAULT 0.00 CHECK (custo_unitario_momento >= 0), -- RN-01: custo congelado no momento da venda
    valor_desconto DECIMAL(15, 2) NOT NULL DEFAULT 0.00 CHECK (valor_desconto >= 0),
    valor_total DECIMAL(15, 2) NOT NULL CHECK (valor_total >= 0)
);

CREATE INDEX IF NOT EXISTS idx_itens_venda ON itens_venda(venda_id);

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
-- 13. ROW-LEVEL SECURITY (RLS) PARA ISOLAMENTO MULTI-TENANT (100% DAS TABELAS)
-- ------------------------------------------------------------------------------
ALTER TABLE empresas ENABLE ROW LEVEL SECURITY;
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE produtos ENABLE ROW LEVEL SECURITY;
ALTER TABLE produto_variacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE movimentos_estoque ENABLE ROW LEVEL SECURITY;
ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE despesas ENABLE ROW LEVEL SECURITY;
ALTER TABLE despesas_recorrentes ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendas ENABLE ROW LEVEL SECURITY;
ALTER TABLE itens_venda ENABLE ROW LEVEL SECURITY;
ALTER TABLE auditoria_logs ENABLE ROW LEVEL SECURITY;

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
-- 14. ROW-LEVEL SECURITY (RLS) PARA ISOLAMENTO MULTI-TENANT (100% DAS TABELAS)
-- ------------------------------------------------------------------------------
ALTER TABLE empresas ENABLE ROW LEVEL SECURITY;
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE produtos ENABLE ROW LEVEL SECURITY;
ALTER TABLE produto_variacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE movimentos_estoque ENABLE ROW LEVEL SECURITY;
ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE despesas ENABLE ROW LEVEL SECURITY;
ALTER TABLE despesas_recorrentes ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendas ENABLE ROW LEVEL SECURITY;
ALTER TABLE itens_venda ENABLE ROW LEVEL SECURITY;
ALTER TABLE auditoria_logs ENABLE ROW LEVEL SECURITY;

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

DROP POLICY IF EXISTS tenant_isolation_auditoria ON auditoria_logs;
CREATE POLICY tenant_isolation_auditoria ON auditoria_logs
    FOR ALL
    USING (empresa_id = (SELECT get_current_empresa_id()));

