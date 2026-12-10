# Equipe em Dia — Quiz de escala 5x2

Quiz para leads: a pessoa responde perguntas sobre a empresa e a equipe (hoje em **6x1**) e recebe na hora uma **escala 5x2** pronta, com folgas distribuídas, domingos em rodízio e o cálculo de contratações.

- `server/` — API em Node.js + Express (gera a escala e grava os leads)
- `client/` — Front-end em React + Vite (o quiz e a tela de resultado)
- `render.yaml` — configuração de deploy no Render

## Como rodar

```bash
npm install        # instala tudo (workspaces)
npm run dev        # API em :3001 + quiz em http://localhost:5173
npm test           # testes do motor de escala
```

Produção:

```bash
npm run build      # compila o React em client/dist
npm start          # a API serve o quiz e a API na mesma porta (PORT, padrão 3001)
```

## Deploy no Render

O projeto sobe como **um único Web Service**: a API em Node serve também o quiz compilado.

1. Suba esta pasta para um repositório no GitHub ou GitLab.
2. No Render: **New → Blueprint**, escolha o repositório. O `render.yaml` já define tudo:
   - build: `npm ci --include=dev && npm run build`
   - start: `npm start`
   - health check: `/api/health`
   - `ADMIN_TOKEN` gerado automaticamente (veja em *Environment*)
3. Para ver os leads: `curl https://SEU-APP.onrender.com/api/leads -H "x-admin-token: SEU_TOKEN"`

> **Atenção:** o disco do Render é apagado a cada deploy ou reinício. Os leads salvos em `leads.json` se perdem. Antes de captar leads de verdade, use um Persistent Disk (plano pago, com `LEADS_FILE` apontando para ele), um banco de dados ou um webhook para o CRM.
>
> No plano free, o serviço "dorme" após 15 min sem acesso e o primeiro acesso depois disso demora uns 30–50 s.

## Variáveis de ambiente (server)

| Variável      | Padrão                   | Uso                                         |
|---------------|--------------------------|---------------------------------------------|
| `PORT`        | `3001`                   | Porta da API                                |
| `ADMIN_TOKEN` | *(vazio = bloqueado)*    | Libera `GET /api/leads` via header `x-admin-token` |
| `LEADS_FILE`  | `server/data/leads.json` | Onde os leads são salvos                    |

No front, `VITE_API_URL` aponta para a API se ela estiver em outro domínio.

## Perguntas do quiz

1. Contato (nome, e-mail, WhatsApp)
2. Empresa e segmento
3. Dias e horário de funcionamento
4. Dias de maior movimento (opcional)
5. Equipe por setor: total, quantos em 6x1, mínimo por dia, nomes (opcional)
6. Jornada (manter 44h ou 40h), estratégia (manter cobertura × manter quadro), regra do domingo e nº de semanas

## Como a escala é calculada (`server/src/escala.js`)

- **Dimensionamento:** quem está em 6x1 passa a trabalhar 5 dias. Para manter a mesma cobertura diária, a equipe precisa de cerca de 6/5 do tamanho atual (ex.: 10 em 6x1 → 12 em 5x2). Se você informar um mínimo por dia, ele também é considerado.
- **Folgas:** dias em que a empresa está fechada já contam como folga. Se ela abre os 7 dias, as folgas saem em dupla (de preferência em dias seguidos). Dias de pico recebem menos folgas.
- **Regras conferidas automaticamente:**
  - no máximo 5 dias de trabalho por semana;
  - nunca mais de 6 dias seguidos de trabalho, inclusive na virada de uma semana para a outra;
  - folga em pelo menos 1 domingo a cada 3 semanas (opcional; regra do comércio, Lei 10.101/2000).
- **Turnos:** a jornada diária é a jornada semanal dividida por 5 (44h → 8h48, 40h → 8h), mais o intervalo. Se a loja fica aberta mais tempo que um turno, a escala sugere um turno de abertura e outro de fechamento.

> A escala é uma sugestão automática. A convenção coletiva de cada categoria pode ter regras próprias. Confirme com o contador ou o departamento pessoal.
