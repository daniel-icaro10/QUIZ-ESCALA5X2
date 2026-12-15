# Etapa 1: compila o quiz (React + Vite)
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
# --ignore-scripts: o better-sqlite3 (dependência do server) tentaria compilar com node-gyp,
# e essa etapa nem precisa dele. Vite/esbuild/rollup funcionam sem scripts de instalação.
RUN npm ci --include=dev --ignore-scripts
COPY . .
RUN npm run build

# Etapa 2: imagem final só com a API e o quiz compilado
FROM node:22-alpine
WORKDIR /app
# DB_FILE: banco SQLite no volume persistente.
# LEADS_FILE: só para importar o leads.json antigo na primeira subida (depois ele vira leads.json.importado).
ENV NODE_ENV=production \
    PORT=3001 \
    DB_FILE=/data/quiz.db \
    LEADS_FILE=/data/leads.json
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
# O better-sqlite3 já traz o binário pronto para Alpine (prebuilds/linuxmusl-x64 e -arm64).
# --ignore-scripts evita o "node-gyp rebuild" automático do npm, que exigiria python3/make/g++.
# A última linha confere, ainda no build, que o binário carrega no Alpine.
RUN npm ci --omit=dev -w server --ignore-scripts && npm cache clean --force \
 && node -e "new (require('better-sqlite3'))(':memory:').prepare('select 1').get()"
COPY server/src server/src
COPY --from=build /app/client/dist client/dist
RUN mkdir -p /data
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:3001/api/health || exit 1
CMD ["node", "server/src/index.js"]
