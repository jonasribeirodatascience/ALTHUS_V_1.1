---
description: Procedimento rigoroso de verificação pré-commit para garantia de conformidade com Regras Globais, Integridade Financeira e Segurança.
---

# Procedimento de Verificação Pré-Commit (Pre-Commit Workflow)

Este fluxo de trabalho deve ser executado obrigatoriamente antes de qualquer `git commit` no repositório **ALTHUS (v1.1)**.

---

## 1. Verificação de Conformidade com as Regras Globais

### 1.1. Regra 1: Salvaguarda Contra Exclusão Destrutiva
- [ ] Nenhum comando `DELETE FROM` direto ou exclusão física de arquivos é adicionado sem alternativa de **Soft Delete** (`deleted_at` / `is_deleted`).
- [ ] Chaves estrangeiras com histórico fiscal, vendas e movimentações contábeis usam `ON DELETE RESTRICT` (nunca `CASCADE` irrestrito).
- [ ] Triggers de proteção `fn_prevent_physical_delete()` estão ativos no script DDL.
- [ ] Operações críticas possuem o protocolo de 3 confirmações e justificativa auditável via `destructiveGuard`.

### 1.2. Regra 2: Validação de Contexto e Versionamento
- [ ] Dependências declaradas e imports estão 100% alinhados com o ecossistema do monorepo:
  - TypeScript 5.4.5 (`NodeNext` no server/shared, `bundler` no client).
  - Fastify 4.26.2 e Zod 3.23.4.
  - React 18.3.1 e Vite 5.2.11.
  - Decimal.js 10.4.3.
- [ ] Não há uso de APIs depreciadas ou imports sem extensão `.js` em módulos ESM NodeNext.

### 1.3. Regra 3: Segurança e Restrição no Nível da Fonte
- [ ] Políticas de Row-Level Security (RLS) habilitadas e configuradas para 100% das tabelas no PostgreSQL.
- [ ] A tabela `auditoria_logs` é protegida com trigger append-only (`fn_enforce_audit_immutability`).
- [ ] Endpoints da API validam estritamente o corpo das requisições via schemas Zod.
- [ ] O `empresa_id` é sempre injetado via token JWT autenticado da sessão, nunca aceito do payload do cliente.

---

## 2. Integridade Financeira e Privacidade de Dados

### 2.1. Regra de Integridade de Dados Financeiros
- [ ] Toda aritmética monetária usa `Decimal.js` (nunca floats nativos com drift binário).
- [ ] Todo valor monetário exibido na interface usa `formatBRL()` (locale `pt-BR`, ex: `R$ 1.250,00`).
- [ ] Nenhuma concatenação bruta `R$ ${val.toFixed(2)}` permanece no código.
- [ ] Entradas de receita rejeitam valores negativos; entradas de despesas rejeitam valores `<= 0`.

### 2.2. Regra de Segurança e Privacidade de Dados (LGPD)
- [ ] Nenhum `console.log` expõe senhas, CPFs/CNPJs, dados de cartões ou valores transacionais em produção.
- [ ] O logger do Fastify está configurado com `redact` automático para credenciais e dados sensíveis.
- [ ] Dados financeiros não são persistidos em `localStorage` sem criptografia.

---

## 3. Comandos de Validação e Staging

Execute a verificação de status e stage dos arquivos:

```bash
# 1. Verificar estado dos arquivos alterados:
git status

# 2. Conferir diff das modificações:
git diff --stat

# 3. Adicionar arquivos validados para o commit:
git add .
```
