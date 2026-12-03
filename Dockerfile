# ==============================================================================
# ALTHUS by DATALIS — Dockerfile de Produção para @althus/server (Node 20 LTS)
# Build multi-stage a partir da raiz do monorepo
# ==============================================================================

FROM node:20-alpine AS builder
WORKDIR /app

# Copia manifestos do monorepo para aproveitar cache de camadas
COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/server/package.json ./packages/server/
COPY packages/client/package.json ./packages/client/

RUN npm ci

# Copia código-fonte de shared e server
COPY packages/shared ./packages/shared
COPY packages/server ./packages/server

# Compila @althus/shared primeiro e depois @althus/server
RUN npm run build --workspace=packages/shared \
 && npm run build --workspace=packages/server

# Remove devDependencies mantendo apenas runtime de produção
RUN npm prune --omit=dev

# ------------------------------------------------------------------------------
# Stage Final de Produção (imagem mínima, usuário não-root)
# ------------------------------------------------------------------------------
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV API_HOST=0.0.0.0
ENV PORT=3333

COPY --from=builder --chown=node:node /app/package.json ./
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/packages/shared/package.json ./packages/shared/
COPY --from=builder --chown=node:node /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder --chown=node:node /app/packages/server/package.json ./packages/server/
COPY --from=builder --chown=node:node /app/packages/server/dist ./packages/server/dist
COPY --from=builder --chown=node:node /app/packages/server/sql ./packages/server/sql

USER node
EXPOSE 3333

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3333/api/health/supabase || exit 1

CMD ["node", "packages/server/dist/server.js"]

