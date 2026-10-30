# ALTHUS by DATALIS (v1.1)

> **Sistema Integrado de Gestão e Inteligência para Comércio Varejista (MVP v1.1)**  
> Plataforma modular multi-tenant desenvolvida para alta confiabilidade operacional, cálculos financeiros de precisão com Decimal.js, aderência estrita à LGPD e proteção contra exclusão destrutiva.

---

## 📌 1. Visão Geral do Sistema

O **ALTHUS** é uma solução completa de gestão operacional e inteligência comercial voltada para o comércio varejista (vestuário, calçados, mercearias e minimercados). A plataforma combina facilidade de uso na frente de caixa com motores matemáticos avançados no retaguarda:

- **PDV Nativo Ágil**: Finalização de vendas em menos de 60 segundos com suporte a pagamentos múltiplos (Dinheiro, PIX, Débito, Crédito e Fiado/A Prazo) e operação em contingência offline com sincronização idempotente.
- **Precificação Inteligente por Markup Divisor (Preço por Dentro)**: Cálculo automatizado de preço sugerido, preço de equilíbrio e margem de contribuição considerando impostos, taxas de cartão, custos fixos e arredondamentos comerciais (,90 ou múltiplos de R$ 0,05).
- **Indicadores Gerenciais & DRE em Tempo Real**: Apuração de Faturamento Líquido, CMV com custo unitário congelado no momento da venda (RN-01), Lucro Bruto, Margem Bruta, Ponto de Equilíbrio Operacional e resultado após retirada do sócio.
- **Entrada de Estoque por XML de NF-e (Modelo 55)**: Importação de notas fiscais de fornecedores com motor anti-XXE, vinculação automática de produtos/variações, recálculo de custo de reposição e geração de contas a pagar.
- **Controle de Fiado & Contas a Receber**: Gestão de clientes com limites de crédito, histórico de títulos, baixa parcial/total de pagamentos e alertas automáticos de títulos vencidos.
- **Conformidade LGPD & Segurança**: Criptografia AES-256-GCM para documentos (CPF/CNPJ), Índice Cego HMAC-SHA256 para buscas exatas e anonimização de cadastros com 1 clique.
- **Salvaguarda Contra Exclusão Destrutiva**: Soft Delete universal em todas as tabelas e protocolo de 3 etapas consecutivas para remoções físicas críticas.

---

## 🛠️ 2. Mapeamento da Stack Tecnológica

O projeto é estruturado como um monorepo moderno baseado em npm workspaces:

```mermaid
graph TD
    subgraph Frontend ["packages/client (SPA)"]
        React["React 18.3.1"]
        Vite["Vite 5.2.11"]
        Tailwind["Tailwind CSS 3.4.3"]
        Lucide["Lucide React 0.378"]
    end

    subgraph Backend ["packages/server (API REST)"]
        Fastify["Fastify 4.26.2"]
        Zod["Zod 3.23.4 (Validação)"]
        JWT["@fastify/jwt 8.0"]
        CryptoEngine["AES-256-GCM & HMAC-SHA256"]
        Guard["DestructiveActionGuard (3 Etapas)"]
    end

    subgraph CoreEngine ["packages/shared (Módulos Matemáticos)"]
        Decimal["Decimal.js 10.4.3"]
        PricingEngine["Motor de Precificação Markup Divisor"]
        MetricsEngine["Motor de Indicadores & DRE"]
        AlertsEngine["Avaliador de Alertas por Regras"]
        FinancialUtils["Utilitários formatBRL (pt-BR)"]
    end

    subgraph Database ["Persistência (PostgreSQL / Supabase)"]
        RLS["Row-Level Security (RLS) Multi-Tenant"]
        Triggers["Triggers Anti-Hard-Delete & Append-Only Audit"]
        SoftDelete["Universal Soft Delete (is_deleted, deleted_at)"]
    end

    Frontend --> Backend
    Backend --> CoreEngine
    Frontend --> CoreEngine
    Backend --> Database
```

### Tecnologias e Versões Específicas:
- **Linguagem Principal**: TypeScript 5.4.5 (compilação estrita, módulos ESM NodeNext).
- **Frontend SPA**: React 18.3.1, Vite 5.2.11, Tailwind CSS 3.4.3, Lucide React 0.378.0.
- **Backend API**: Node.js v18+/v20+, Fastify 4.26.2, Zod 3.23.4, `@fastify/cors` 9.0.1, `@fastify/jwt` 8.0.0, `@fastify/multipart` 8.1.0, bcryptjs 2.4.3, csv-parse 5.5.5, xlsx 0.18.5.
- **Aritmética & Domínio**: Decimal.js 10.4.3 (precisão de 20 dígitos para eliminar erros de arredondamento IEEE 754).
- **Banco de Dados**: PostgreSQL 14+ / Supabase (UUID-OSSP, Pgcrypto, RLS habilitado em 100% das tabelas).

---

## 🏛️ 3. Arquitetura do Sistema e Padrões Adotados

A solução utiliza uma **Arquitetura em Camadas Monorepo Modular** combinada com princípios de **Clean Architecture** e **Source-Level Security**:

```mermaid
flowchart LR
    subgraph ClientLayer ["1. Camada de Apresentação (Client)"]
        UI["React SPA Components"]
        Modal["SafeguardModal (Regra 1)"]
        FmtClient["formatBRL / pt-BR"]
    end

    subgraph ServiceLayer ["2. Camada de API & Serviços (Server)"]
        Router["Fastify Routing & Pre-Handlers"]
        ZodValidator["Validação de Entrada Zod (Regra 3)"]
        AuthMiddleware["JWT Tenant Verification"]
        GuardService["DestructiveActionGuard"]
    end

    subgraph DomainLayer ["3. Camada Compartilhada de Domínio (Shared)"]
        PricingDomain["Markup Divisor Engine"]
        MetricsDomain["DRE / CMV / Ponto Equilíbrio"]
        AlertsDomain["Motor de Alertas A1-A10"]
        DecDomain["Aritmética com Decimal.js"]
    end

    subgraph PersistenceLayer ["4. Camada de Persistência (PostgreSQL)"]
        RLSPolicy["RLS Policies por Tenant"]
        SecurityTriggers["Triggers Anti-DELETE & Imutabilidade"]
        Tables["Tabelas com Soft Delete & Restrict FKs"]
    end

    UI --> Router
    Router --> ZodValidator
    ZodValidator --> AuthMiddleware
    AuthMiddleware --> GuardService
    GuardService --> PricingDomain
    GuardService --> MetricsDomain
    Router --> RLSPolicy
    RLSPolicy --> Tables
    Tables --> SecurityTriggers
```

### Padrões Arquiteturais Fundamentais:
1. **Source-Level Security (Regra 3)**:
   - A integridade dos dados e o isolamento multi-tenant são garantidos no banco de dados através de **Row-Level Security (RLS)** em todas as tabelas.
   - O backend nunca confia em parâmetros fornecidos pelo cliente; o `empresa_id` é obrigatoriamente derivado do token JWT autenticado.
   - Schemas Zod na borda da API barram requisições com dados inconsistentes ou malformados.
2. **Salvaguarda Contra Exclusão Destrutiva (Regra 1)**:
   - Todas as entidades utilizam **Soft Delete** (`deleted_at` e `is_deleted`).
   - Triggers `BEFORE DELETE` no PostgreSQL bloqueiam comandos físicos `DELETE` sem flag explícita de sessão.
   - Chaves estrangeiras com dados transacionais utilizam `ON DELETE RESTRICT` para impedir exclusões em cascata.
   - Módulo `destructiveGuard.ts` impõe um fluxo de verificação em 3 etapas para qualquer exclusão física solicitada por usuários DONO.
3. **Integridade de Dados Financeiros**:
   - Cálculos financeiros executados exclusivamente via `Decimal.js`.
   - Exibição de moeda no padrão oficial brasileiro `pt-BR` (`R$ 1.250,00`) através da função `formatBRL()`.
4. **Privacidade e LGPD**:
   - Fastify logger configurado com `redact` automático para mascarar senhas, dados de cartão e documentos em produção.
   - CPF/CNPJ armazenados encriptados via AES-256-GCM com chave de 32 bytes e indexados via HMAC-SHA256 (Blind Index).

---

## 🗄️ 4. Modelo de Entidade-Relacionamento (ERD)

Abaixo está o diagrama formal do banco de dados PostgreSQL estruturado no arquivo [`packages/server/sql/schema.sql`](file:///c:/DATALIS_SOLUCOES/ALTHUS_V_1.1/packages/server/sql/schema.sql):

```mermaid
erDiagram
    EMPRESAS ||--o{ USUARIOS : "possui (RESTRICT)"
    EMPRESAS ||--o{ PRODUTOS : "possui (RESTRICT)"
    EMPRESAS ||--o{ CLIENTES : "possui (RESTRICT)"
    EMPRESAS ||--o{ DESPESAS : "possui (RESTRICT)"
    EMPRESAS ||--o{ DESPESAS_RECORRENTES : "possui (RESTRICT)"
    EMPRESAS ||--o{ VENDAS : "possui (RESTRICT)"
    EMPRESAS ||--o{ MOVIMENTOS_ESTOQUE : "possui (RESTRICT)"
    EMPRESAS ||--o{ AUDITORIA_LOGS : "audita (RESTRICT)"

    PRODUTOS ||--o{ PRODUTO_VARIACOES : "possui variacoes"
    PRODUTOS ||--o{ ITENS_VENDA : "compoe"
    PRODUTOS ||--o{ MOVIMENTOS_ESTOQUE : "movimenta"

    PRODUTO_VARIACOES ||--o{ ITENS_VENDA : "compoe variacao"
    PRODUTO_VARIACOES ||--o{ MOVIMENTOS_ESTOQUE : "movimenta variacao"

    VENDAS ||--|{ ITENS_VENDA : "contem itens (RESTRICT)"
    CLIENTES ||--o{ VENDAS : "realiza compras"
    USUARIOS ||--o{ VENDAS : "opera venda"
    USUARIOS ||--o{ MOVIMENTOS_ESTOQUE : "registra movimentacao"
    USUARIOS ||--o{ AUDITORIA_LOGS : "gera log"

    EMPRESAS {
        UUID id PK
        VARCHAR nome_fantasia
        VARCHAR razao_social
        TEXT documento_encrypted
        VARCHAR documento_blind_index UK
        VARCHAR estado
        VARCHAR tipo_negocio
        DECIMAL saldo_inicial_caixa
        INT dias_funcionamento_mes
        DECIMAL limite_desconto_operador
        DECIMAL retirada_mensal_dono
        BOOLEAN is_deleted
        TIMESTAMPTZ deleted_at
    }

    USUARIOS {
        UUID id PK
        UUID empresa_id FK
        VARCHAR nome
        VARCHAR email UK
        VARCHAR senha_hash
        VARCHAR role
        BOOLEAN ativo
        BOOLEAN is_deleted
        TIMESTAMPTZ deleted_at
    }

    PRODUTOS {
        UUID id PK
        UUID empresa_id FK
        VARCHAR nome
        VARCHAR categoria
        VARCHAR codigo_barras
        VARCHAR unidade
        DECIMAL custo_unitario
        DECIMAL preco_venda
        DECIMAL estoque_atual
        DECIMAL estoque_minimo
        BOOLEAN ativo
        BOOLEAN possui_variacoes
        BOOLEAN is_deleted
        TIMESTAMPTZ deleted_at
    }

    PRODUTO_VARIACOES {
        UUID id PK
        UUID produto_id FK
        UUID empresa_id FK
        VARCHAR tamanho
        VARCHAR cor
        VARCHAR codigo_barras
        DECIMAL custo_unitario_proprio
        DECIMAL preco_venda_proprio
        DECIMAL estoque_atual
        DECIMAL estoque_minimo
        BOOLEAN ativo
        BOOLEAN is_deleted
        TIMESTAMPTZ deleted_at
    }

    MOVIMENTOS_ESTOQUE {
        UUID id PK
        UUID empresa_id FK
        UUID usuario_id FK
        UUID produto_id FK
        UUID variacao_id FK
        VARCHAR tipo
        DECIMAL quantidade
        DECIMAL custo_unitario
        TEXT motivo
        TIMESTAMPTZ created_at
    }

    CLIENTES {
        UUID id PK
        UUID empresa_id FK
        VARCHAR nome
        TEXT documento_encrypted
        VARCHAR documento_blind_index
        VARCHAR telefone
        VARCHAR email
        DECIMAL limite_credito
        BOOLEAN consentimento_lgpd_aceito
        BOOLEAN anonimizado
        BOOLEAN is_deleted
        TIMESTAMPTZ deleted_at
    }

    DESPESAS {
        UUID id PK
        UUID empresa_id FK
        VARCHAR descricao
        VARCHAR tipo
        VARCHAR categoria
        DECIMAL valor
        DATE data_competencia
        DATE data_vencimento
        VARCHAR status
        DATE data_pagamento
        VARCHAR forma_pagamento
        BOOLEAN is_deleted
        TIMESTAMPTZ deleted_at
    }

    VENDAS {
        UUID id PK
        UUID empresa_id FK
        UUID usuario_id FK
        UUID cliente_id FK
        VARCHAR origem
        VARCHAR status
        DECIMAL valor_bruto
        DECIMAL valor_desconto
        DECIMAL valor_liquido
        VARCHAR forma_pagamento
        TIMESTAMPTZ data_hora_venda
        BOOLEAN is_deleted
        TIMESTAMPTZ deleted_at
    }

    ITENS_VENDA {
        UUID id PK
        UUID venda_id FK
        UUID produto_id FK
        UUID variacao_id FK
        DECIMAL quantidade
        DECIMAL preco_unitario
        DECIMAL custo_unitario_momento
        DECIMAL valor_desconto
        DECIMAL valor_total
    }

    AUDITORIA_LOGS {
        UUID id PK
        UUID empresa_id FK
        UUID usuario_id FK
        VARCHAR acao
        VARCHAR tabela_afetada
        UUID registro_id
        JSONB estado_anterior
        JSONB estado_novo
        TEXT detalhes
        TIMESTAMPTZ created_at
    }
```

---

## 🔄 5. Fluxos de Dados Principais

### 5.1. Fluxo de Venda no PDV com Baixa e Custo Congelado
```mermaid
sequenceDiagram
    autonumber
    actor Operador as Operador do PDV
    participant Client as Frontend (React SPA)
    participant API as Backend (Fastify API)
    participant Engine as Shared Engine (Decimal.js)
    participant DB as Banco de Dados (PostgreSQL)

    Operador->>Client: Adiciona itens ao carrinho e seleciona forma de pagamento
    Client->>Client: Valida regras e calcula totalFinalPdv via formatBRL
    Operador->>Client: Clica em "Confirmar Venda (< 60s)"
    Client->>API: POST /api/pdv/vender (Bearer JWT + Payload)
    API->>API: Valida schema de entrada via Zod (Source Security)
    API->>Engine: Calcula subtotais e congela custoUnitarioMomento (RN-01)
    API->>DB: Inicia Transação SQL com RLS (empresa_id)
    DB->>DB: Insere registro em VENDAS e ITENS_VENDA
    DB->>DB: Atualiza estoque_atual em PRODUTOS e grava MOVIMENTOS_ESTOQUE
    DB->>DB: Grava log imutável em AUDITORIA_LOGS
    DB-->>API: Transação confirmada (COMMIT)
    API-->>Client: 201 Created (VendaDTO confirmada)
    Client->>Operador: Exibe Comprovante Gerencial de Venda formatado
```

### 5.2. Fluxo da Salvaguarda Contra Exclusão Destrutiva (Regra 1)
```mermaid
sequenceDiagram
    autonumber
    actor Dono as Usuário DONO
    participant Client as Frontend (SafeguardModal)
    participant API as Backend API (destructiveGuard)
    participant DB as PostgreSQL (Triggers Anti-Delete)

    Dono->>Client: Solicita inativação/exclusão de Produto ou Despesa
    Client->>Client: Abre SafeguardModal recomendando Soft Delete
    alt Opção Recomendada: Soft Delete (Inativação)
        Dono->>Client: Confirma inativação segura
        Client->>API: DELETE /api/produtos/:id (Soft Delete)
        API->>DB: UPDATE produtos SET ativo = FALSE, deleted_at = NOW(), is_deleted = TRUE
        DB-->>API: 200 OK (Histórico e vendas preservadas)
        API-->>Client: Sucesso: Item arquivado sem perda de dados
    else Opção Crítica: Exclusão Física (Hard Delete - 3 Etapas)
        Dono->>Client: Solicita remoção definitiva
        Client->>API: POST /api/security/destructive-action/challenge
        API-->>Client: Etapa 1/3: Demonstra impacto e vínculos afetados
        Dono->>Client: Confirma ciência do impacto (Etapa 1 aprovada)
        Client->>API: POST /api/security/destructive-action/verify (Etapa 2)
        API-->>Client: Etapa 2/3: Exige digitação da frase literal e justificativa
        Dono->>Client: Digita frase e justificativa para auditoria
        Client->>API: POST /api/security/destructive-action/verify (Etapa 3 + Senha Dono)
        API->>API: Valida senha administrativa do Dono com bcrypt
        API->>DB: Executa HARD DELETE autorizado com flag de sessão
        DB-->>API: Removido fisicamente com log em AUDITORIA_LOGS
        API-->>Client: Confirmação da destruição física concluída
    end
```

---

## 📂 6. Estrutura Real de Pastas do Monorepo

```text
ALTHUS_V_1.1/
├── .agents/                               # Diretrizes e fluxos de governança do agente
│   ├── rules/                             # Regras de integridade financeira e privacidade
│   │   ├── integridade-e-validacao-de-dados-financeiros.md
│   │   └── seguranca-e-privacidade-de-dados-do-usuario.md
│   └── workflows/                         # Workflows de automação e validação
│       └── pre-commit.md                  # Procedimento oficial de pré-commit
├── packages/
│   ├── client/                            # Frontend SPA em React 18 e Vite
│   │   ├── src/
│   │   │   ├── components/                # Componentes reutilizáveis
│   │   │   │   └── SafeguardModal.tsx     # Modal de salvaguarda destrutiva (Regra 1)
│   │   │   ├── App.tsx                    # Aplicação principal (Dashboard, PDV, Relatórios)
│   │   │   ├── main.tsx                   # Ponto de entrada do React
│   │   │   └── index.css                  # Estilos globais Tailwind
│   │   ├── index.html                     # Template HTML do SPA
│   │   ├── package.json                   # Dependências do pacote @althus/client
│   │   ├── tailwind.config.js             # Configuração do Tailwind CSS
│   │   ├── tsconfig.json                  # Configuração do TypeScript
│   │   └── vite.config.ts                 # Configuração do bundler Vite
│   ├── server/                            # Backend RESTful em Fastify e Node.js
│   │   ├── sql/
│   │   │   └── schema.sql                 # Script DDL PostgreSQL (RLS, Triggers, Soft Delete)
│   │   ├── src/
│   │   │   ├── modules/                   # Módulos de negócio específicos
│   │   │   │   ├── import/parser.ts       # Parser de planilhas CSV/Excel
│   │   │   │   └── nfe/parser.ts          # Parser anti-XXE de XML de NF-e
│   │   │   ├── security/                  # Módulos de criptografia e proteção
│   │   │   │   ├── crypto.ts              # AES-256-GCM, Blind Index e bcrypt
│   │   │   │   └── destructiveGuard.ts    # Máquina de estados de 3 confirmações
│   │   │   └── server.ts                  # Servidor Fastify, rotas e validações Zod
│   │   ├── package.json                   # Dependências do pacote @althus/server
│   │   └── tsconfig.json                  # Configuração TypeScript NodeNext
│   └── shared/                            # Biblioteca de Domínio e Contratos
│       ├── src/
│       │   ├── engine/                    # Motores matemáticos
│       │   │   ├── alerts.ts              # Avaliador de alertas de regras A1-A10
│       │   │   ├── metrics.ts             # Cálculo de indicadores DRE, CMV e Margens
│       │   │   └── pricing.ts             # Calculadora de precificação por Markup Divisor
│       │   ├── types/                     # Definições de tipos e DTOs
│       │   │   ├── index.ts               # DTOs mestres, tipos de salvaguarda e soft delete
│       │   │   └── ondas2e3.ts            # DTOs de PDV, Devoluções, XML e Fiado
│       │   ├── utils/                     # Utilitários de documento e moeda
│       │   │   ├── document.ts            # Validador de CPF/CNPJ com dígitos verificadores
│       │   │   └── financial.ts           # formatBRL, parseBRL e validações de receita/despesa
│       │   ├── tests/                     # Suíte de testes automatizados
│       │   │   └── suite.ts               # Testes de conferência matemática e formatação
│       │   └── index.ts                   # Ponto de exportação do @althus/shared
│       ├── package.json                   # Dependências do pacote @althus/shared
│       └── tsconfig.json                  # Configuração TypeScript NodeNext
├── .editorconfig                          # Padronização de formatação de código
├── .env.example                           # Exemplo com variáveis de ambiente do sistema
├── .gitattributes                         # Tratamento de line-endings LF/CRLF
├── .gitignore                             # Proteção de credenciais, dist e node_modules
├── package.json                           # Configuração do monorepo e scripts npm
├── README.md                              # Documentação técnica e arquitetural completa
└── standalone_preview.html                # Demonstração autônoma completa para navegador
```

---

## 🚀 7. Guia de Execução e Configuração

### Pré-requisitos
- **Node.js**: v18.0.0+ ou v20.0.0+ (LTS recomendado).
- **npm**: v9.0.0+ ou superior.
- **PostgreSQL**: v14+ (local ou instância Supabase).

### 1. Clonar o repositório
```bash
git clone https://github.com/jonasribeirodatascience/ALTHUS_V_1.1.git
cd ALTHUS_V_1.1
```

### 2. Configurar Variáveis de Ambiente
Copie o template e preencha as chaves:
```bash
cp .env.example .env
```
Variáveis essenciais:
- `PORT`: Porta do servidor Fastify (padrão `3333`).
- `DATABASE_URL`: Connection string do PostgreSQL com SSL ativado.
- `JWT_SECRET`: Chave secreta com mínimo de 32 caracteres.
- `ENCRYPTION_KEY`: Chave AES-256 de 32 bytes em formato hexadecimal (64 caracteres hex).
- `BLIND_INDEX_PEPPER`: Salto secreto fixo para geração de HMAC-SHA256 de CPF/CNPJ.

### 3. Inicializar o Banco de Dados
Execute o script DDL no PostgreSQL ou no SQL Editor do Supabase:
```bash
psql -U postgres -d althus_db -f packages/server/sql/schema.sql
```

### 4. Instalar Dependências
Na raiz do monorepo:
```bash
npm install
```

### 5. Executar em Modo Desenvolvimento
```bash
# Executa simultaneamente o servidor backend e o cliente frontend:
npm run dev

# Ou execute individualmente em terminais separados:
npm run dev:server
npm run dev:client
```

- **Frontend**: Acesse `http://localhost:5173`
- **Backend API**: Disponível em `http://localhost:3333`
- **Prévia Standalone**: Abra diretamente [`standalone_preview.html`](file:///c:/DATALIS_SOLUCOES/ALTHUS_V_1.1/standalone_preview.html) no navegador para testar toda a interface de forma 100% autônoma e sem necessidade de compilação.

---

## 🧪 8. Testes Automatizados e Qualidade

O projeto conta com suíte de testes unitários para os motores matemáticos, regras financeiras e validação documental:

```bash
# Executa todos os testes do monorepo:
npm run test
```

A suíte em [`packages/shared/src/tests/suite.ts`](file:///c:/DATALIS_SOLUCOES/ALTHUS_V_1.1/packages/shared/src/tests/suite.ts) valida:
- **CA-01 a CA-04**: Fórmulas de Markup Divisor (Preço Sugerido Bruto, Preço de Equilíbrio, Preço de Contribuição, Desconto Máximo e Arredondamento Comercial).
- **Validação Financeira**: Rejeição de custo <= 0, soma percentual >= 100%, rejeição de receitas negativas e despesas <= 0.
- **Formatação pt-BR**: Formatação de moeda `formatBRL()` com separadores de milhar e centavos oficiais brasileiros (`R$ 1.250,00`).
- **Aritmética de Precisão**: Cálculo de fluxo de caixa com `Decimal.js` eliminando imprecisões binárias de ponto flutuante.
- **LGPD & Dígitos Verificadores**: Algoritmos matemáticos de validação de CPF e CNPJ.

---

## 📄 Licença

Propriedade de **DATALIS SOLUÇÕES**. Todos os direitos reservados.
Proibida a reprodução ou redistribuição sem autorização prévia.
