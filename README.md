# Equipe em Dia — Quiz de escala 5x2

Quiz para leads: a pessoa responde perguntas sobre a empresa e a equipe (hoje em **6x1**) e recebe na hora uma **escala 5x2** pronta, com folgas distribuídas, domingos em rodízio e o cálculo de contratações.

- `server/` — API em Node.js + Express (gera a escala, grava os leads no SQLite e serve a área admin)
- `client/` — Front-end em React + Vite (o quiz, a tela de resultado e o painel `/admin`)
- `Dockerfile` — imagem de produção (node:22-alpine, porta 3001)

## Como rodar

```bash
npm install        # instala tudo (workspaces)
npm run dev        # API em :3001 + quiz em http://localhost:5173
npm test           # testes do motor de escala, do banco e do admin
```

Se o `npm ci`/`npm install` falhar tentando compilar o `better-sqlite3` (erro de `node-gyp` ou Python), rode com `--ignore-scripts`: o pacote já traz o binário pronto para Windows, macOS e Linux (x64/arm64). O Dockerfile faz isso.

Para entrar no `/admin` em desenvolvimento, defina as credenciais antes do `npm run dev` (veja as variáveis abaixo), por exemplo `ADMIN_USER=admin ADMIN_PASSWORD=teste npm run dev`.

Produção sem Docker:

```bash
npm run build      # compila o React em client/dist
npm start          # a API serve o quiz e a API na mesma porta (PORT, padrão 3001)
```

## Deploy na VPS (Docker + Traefik)

O projeto roda num único container: a API em Node serve também o quiz compilado e o painel admin. O Traefik fica na frente, com HTTPS, e repassa para a porta 3001 do container.

- **Deploy:** na VPS, `sh /opt/quiz-escala/deploy.sh` (faz `git pull` na `main`, `docker build` e `docker run`).
- **Volume persistente:** montado em `/data` dentro do container. O banco fica em `/data/quiz.db`.
- **Variáveis:** ficam no `.env` do servidor (lido pelo `docker run`). Para o admin, defina `ADMIN_USER` e `ADMIN_PASSWORD` ali. Nunca coloque senhas no repositório.
- **Health check:** `GET /api/health`.

### Banco de dados (SQLite)

- Os leads ficam em `/data/quiz.db` (variável `DB_FILE`). Junto dele, o SQLite mantém `quiz.db-wal` e `quiz.db-shm`: não apague esses arquivos com o container rodando.
- As tabelas são criadas na inicialização; pode subir o container quantas vezes quiser.
- **Migração do JSON antigo:** na primeira subida, se a tabela estiver vazia e existir `/data/leads.json`, todos os leads são importados e o arquivo é renomeado para `/data/leads.json.importado`. Nada é apagado.

### Backup do banco

Não copie o `quiz.db` com `cp` com o container rodando: a cópia pode sair incompleta. Use o script de backup, que faz uma cópia consistente mesmo com a API no ar:

```bash
# grava em /data/backups/quiz-AAAA-MM-DD-HHMM.db (dentro do volume)
docker exec <container> node server/src/backup.js

# ou escolhendo o destino
docker exec <container> node server/src/backup.js /data/backups/quiz-antes-da-mudanca.db
```

Depois, copie os arquivos de `/data/backups` para fora da VPS (outro servidor, storage, seu computador). Para agendar, coloque o comando no `crontab` da VPS, por exemplo todo dia às 3h:

```cron
0 3 * * * docker exec <container> node server/src/backup.js
```

Para restaurar: pare o container, substitua `/data/quiz.db` pelo backup, apague `quiz.db-wal` e `quiz.db-shm` e suba o container de novo.

## Área admin (`/admin`)

- Acesse `https://SEU-DOMINIO/admin`. Não há link para ela na página pública, e ela não é indexada pelos buscadores.
- Entre com `ADMIN_USER` e `ADMIN_PASSWORD`. Se essas duas não estiverem definidas, a senha é o `ADMIN_TOKEN` (com qualquer usuário).
- A sessão dura 7 dias (cookie `httpOnly`, `secure` em produção, `sameSite=strict`). Trocar a senha encerra todas as sessões abertas.
- Depois de 5 tentativas de login erradas, o IP fica bloqueado por 15 minutos.
- No painel: números do dia e da semana, lista de leads com busca, filtros por status e período, paginação e exportação para CSV (abre direto no Excel). Em cada lead: contato, botão para abrir no WhatsApp, respostas do quiz, resumo da escala, status e notas.

A lista completa em JSON continua disponível no endereço antigo:

```bash
curl https://SEU-DOMINIO/api/leads -H "x-admin-token: SEU_TOKEN"
```

## Variáveis de ambiente (server)

| Variável         | Padrão                   | Uso                                         |
|------------------|--------------------------|---------------------------------------------|
| `PORT`           | `3001`                   | Porta da API                                |
| `DB_FILE`        | `server/data/quiz.db`    | Arquivo do banco SQLite (no Docker: `/data/quiz.db`) |
| `ADMIN_USER`     | *(vazio)*                | Usuário do `/admin`                         |
| `ADMIN_PASSWORD` | *(vazio)*                | Senha do `/admin`                           |
| `ADMIN_TOKEN`    | *(vazio = bloqueado)*    | Libera `GET /api/leads` via header `x-admin-token`; vira a senha do `/admin` se não houver `ADMIN_USER`/`ADMIN_PASSWORD` |
| `SESSION_SECRET` | *(derivado das credenciais)* | Opcional: chave que assina o cookie da sessão |
| `LEADS_FILE`     | `server/data/leads.json` | Só para a migração: o `leads.json` antigo a importar (no Docker: `/data/leads.json`) |

No front, `VITE_API_URL` aponta a API do quiz se ela estiver em outro domínio. O `/admin` sempre usa o mesmo domínio da página.

## Perguntas do quiz

1. Contato (nome, e-mail, WhatsApp)
2. Empresa e segmento
3. Dias e horário de funcionamento
4. Dias de maior movimento (opcional)
5. Equipe por setor: total, quantos em 6x1, mínimo por dia, nomes (opcional)
6. Jornada (40h semanais), estratégia (manter cobertura × manter quadro), regra do domingo e nº de semanas

## Como a escala é calculada (`server/src/escala.js`)

- **Dimensionamento:** quem está em 6x1 passa a trabalhar 5 dias. Para manter a mesma cobertura diária, a equipe precisa de cerca de 6/5 do tamanho atual (ex.: 10 em 6x1 → 12 em 5x2). Se você informar um mínimo por dia, ele também é considerado.
- **Folgas:** dias em que a empresa está fechada já contam como folga. Se ela abre os 7 dias, as folgas saem em dupla (de preferência em dias seguidos). Dias de pico recebem menos folgas.
- **Regras conferidas automaticamente:**
  - no máximo 5 dias de trabalho por semana;
  - nunca mais de 6 dias seguidos de trabalho, inclusive na virada de uma semana para a outra;
  - folga em pelo menos 1 domingo a cada 3 semanas (opcional; regra do comércio, Lei 10.101/2000).
- **Turnos:** a jornada diária é a jornada semanal dividida por 5 (44h → 8h48, 40h → 8h), mais o intervalo. Se a loja fica aberta mais tempo que um turno, a escala sugere um turno de abertura e outro de fechamento.

> A escala é uma sugestão automática. A convenção coletiva de cada categoria pode ter regras próprias. Confirme com o contador ou o departamento pessoal.
