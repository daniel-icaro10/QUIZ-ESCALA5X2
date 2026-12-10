import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { gerarEscala } from './escala.js';
import { validarPayload } from './validacao.js';
import { salvarLead, listarLeads } from './leads.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3001;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';

const app = express();
app.use(cors());
app.use(express.json({ limit: '200kb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true }));

// Recebe as respostas do quiz, gera a escala e registra o lead.
app.post('/api/escala', async (req, res) => {
  const { erros, dados } = validarPayload(req.body);
  if (erros.length) return res.status(400).json({ erros });

  try {
    const escala = gerarEscala(dados.config);
    const lead = await salvarLead({ lead: dados.lead, empresa: dados.empresa, config: dados.config, resumo: escala.resumo });
    res.json({ id: lead.id, empresa: dados.empresa, lead: { nome: dados.lead.nome }, escala });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erros: ['Não foi possível gerar a escala. Tente novamente.'] });
  }
});

// Lista de leads capturados (protegida por token: defina ADMIN_TOKEN).
app.get('/api/leads', async (req, res) => {
  if (!ADMIN_TOKEN || req.get('x-admin-token') !== ADMIN_TOKEN) {
    return res.status(401).json({ erro: 'Não autorizado' });
  }
  res.json(await listarLeads());
});

// Em produção, serve o front-end compilado.
const dist = path.resolve(__dirname, '../../client/dist');
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(PORT, () => console.log(`API rodando em http://localhost:${PORT}`));
