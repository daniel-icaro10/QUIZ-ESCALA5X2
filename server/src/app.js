import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { gerarEscala } from './escala.js';
import { validarPayload } from './validacao.js';
import { criarRepositorioLeads } from './leads.js';
import { criarRotasAdmin, iguais } from './admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_PADRAO = path.resolve(__dirname, '../../client/dist');

export function criarApp({ db, env = process.env, dist = DIST_PADRAO }) {
  const leads = criarRepositorioLeads(db);
  const ADMIN_TOKEN = env.ADMIN_TOKEN || '';

  const app = express();
  app.set('trust proxy', 1); // atrás do Traefik: req.ip é o IP real do visitante
  app.disable('x-powered-by');
  app.use(express.json({ limit: '200kb' }));

  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  // Recebe as respostas do quiz, gera a escala e registra o lead.
  app.post('/api/escala', cors(), (req, res) => {
    const { erros, dados } = validarPayload(req.body);
    if (erros.length) return res.status(400).json({ erros });

    try {
      const escala = gerarEscala(dados.config);
      const lead = leads.salvarLead({ lead: dados.lead, empresa: dados.empresa, config: dados.config, resumo: escala.resumo });
      res.json({ id: lead.id, empresa: dados.empresa, lead: { nome: dados.lead.nome }, escala });
    } catch (err) {
      console.error(err);
      res.status(500).json({ erros: ['Não foi possível gerar a escala. Tente novamente.'] });
    }
  });
  app.options('/api/escala', cors());

  // Lista antiga de leads (compatibilidade): header x-admin-token.
  app.get('/api/leads', (req, res) => {
    if (!ADMIN_TOKEN || !iguais(req.get('x-admin-token') || '', ADMIN_TOKEN)) {
      return res.status(401).json({ erro: 'Não autorizado' });
    }
    res.json(leads.listarLeads());
  });

  // Área admin (sessão por cookie, sem CORS).
  app.use('/api/admin', criarRotasAdmin({ leads, env }));

  app.use('/api', (_req, res) => res.status(404).json({ erro: 'Rota não encontrada' }));

  // Em produção, serve o front-end compilado.
  if (existsSync(dist)) {
    app.use(express.static(dist, { index: false }));
    app.get(/^(?!\/api).*/, (req, res) => {
      if (/^\/admin(\/|$)/.test(req.path)) res.set('X-Robots-Tag', 'noindex, nofollow');
      res.sendFile(path.join(dist, 'index.html'));
    });
  }

  return app;
}
