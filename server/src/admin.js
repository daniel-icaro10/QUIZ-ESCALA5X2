import express from 'express';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { STATUS } from './leads.js';

const COOKIE = 'admin_sessao';
const COOKIE_PATH = '/api/admin';
const SESSAO_MS = 7 * 24 * 60 * 60 * 1000;
const JANELA_MS = 15 * 60 * 1000;
const MAX_TENTATIVAS = 5;

/** Compara dois textos em tempo constante (o hash iguala os tamanhos). */
export function iguais(a, b) {
  const ha = createHash('sha256').update(String(a)).digest();
  const hb = createHash('sha256').update(String(b)).digest();
  return timingSafeEqual(ha, hb);
}

/**
 * Credenciais do admin:
 * - ADMIN_USER + ADMIN_PASSWORD, se as duas estiverem definidas;
 * - senão, o ADMIN_TOKEN serve como senha (com qualquer usuário).
 * Sem nenhuma delas, o admin fica bloqueado.
 */
export function lerCredenciais(env = process.env) {
  const usuario = env.ADMIN_USER || '';
  const senha = env.ADMIN_PASSWORD || '';
  const token = env.ADMIN_TOKEN || '';
  const ativo = Boolean((usuario && senha) || token);
  // O segredo da sessão vem de SESSION_SECRET ou é derivado das credenciais:
  // trocar a senha encerra todas as sessões abertas.
  const segredo = env.SESSION_SECRET || createHash('sha256').update(`sessao:${usuario}:${senha}:${token}`).digest('hex');
  return { usuario, senha, token, ativo, segredo };
}

function credenciaisValidas(cred, usuario = '', senha = '') {
  if (cred.usuario && cred.senha) {
    // Avalia as duas comparações sempre, para não vazar qual campo errou.
    const okUsuario = iguais(usuario, cred.usuario);
    const okSenha = iguais(senha, cred.senha);
    return okUsuario && okSenha;
  }
  return Boolean(cred.token) && iguais(senha, cred.token);
}

const assinar = (segredo, texto) => createHmac('sha256', segredo).update(texto).digest('base64url');

export function criarSessao(segredo, agora = Date.now()) {
  const expira = String(agora + SESSAO_MS);
  return `${expira}.${assinar(segredo, expira)}`;
}

export function sessaoValida(segredo, valor, agora = Date.now()) {
  if (typeof valor !== 'string') return false;
  const [expira, assinatura, ...resto] = valor.split('.');
  if (!expira || !assinatura || resto.length) return false;
  if (!iguais(assinatura, assinar(segredo, expira))) return false;
  return Number(expira) > agora;
}

function lerCookie(req, nome) {
  for (const parte of (req.get('cookie') || '').split(';')) {
    const i = parte.indexOf('=');
    if (i > 0 && parte.slice(0, i).trim() === nome) {
      try {
        return decodeURIComponent(parte.slice(i + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

/** Limite de tentativas de login erradas por IP (em memória). */
function criarLimitador() {
  const falhas = new Map(); // ip → { n, inicio }
  const limpeza = setInterval(() => {
    const agora = Date.now();
    for (const [ip, f] of falhas) if (agora - f.inicio > JANELA_MS) falhas.delete(ip);
  }, JANELA_MS);
  limpeza.unref();

  return {
    bloqueado(ip) {
      const f = falhas.get(ip);
      if (!f) return 0;
      const resta = f.inicio + JANELA_MS - Date.now();
      if (resta <= 0) {
        falhas.delete(ip);
        return 0;
      }
      return f.n >= MAX_TENTATIVAS ? resta : 0;
    },
    falhou(ip) {
      const f = falhas.get(ip);
      if (!f || Date.now() - f.inicio > JANELA_MS) falhas.set(ip, { n: 1, inicio: Date.now() });
      else f.n++;
    },
    limpar(ip) {
      falhas.delete(ip);
    },
  };
}

const celulaCsv = (v) => {
  const s = String(v ?? '');
  return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const ROTULO_STATUS = { novo: 'Novo', em_contato: 'Em contato', convertido: 'Convertido', perdido: 'Perdido' };

export function leadsParaCsv(leads) {
  const cabecalho = [
    'Data', 'Nome', 'E-mail', 'WhatsApp', 'Empresa', 'Segmento', 'Status', 'Notas',
    'Equipe atual', 'Em 6x1', 'Quadro 5x2', 'Contratações', 'Setores', 'ID',
  ];
  const linhas = leads.map((l) => [
    new Date(l.criadoEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
    l.nome, l.email, l.whatsapp, l.empresa, l.segmento, ROTULO_STATUS[l.status] || l.status, l.notas,
    l.resumo?.atual, l.resumo?.em6x1, l.resumo?.quadro, l.resumo?.contratacoes,
    (l.config?.setores || []).map((s) => s.nome).join(', '),
    l.id,
  ]);
  return '﻿' + [cabecalho, ...linhas].map((l) => l.map(celulaCsv).join(';')).join('\r\n') + '\r\n';
}

export function criarRotasAdmin({ leads, env = process.env, producao = env.NODE_ENV === 'production' }) {
  const cred = lerCredenciais(env);
  const limitador = criarLimitador();
  const rotas = express.Router();

  rotas.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.set('X-Robots-Tag', 'noindex, nofollow');
    next();
  });

  rotas.post('/login', (req, res) => {
    const ip = req.ip;
    const resta = limitador.bloqueado(ip);
    if (resta) {
      res.set('Retry-After', String(Math.ceil(resta / 1000)));
      return res.status(429).json({ erro: `Muitas tentativas. Tente de novo em ${Math.ceil(resta / 60000)} min.` });
    }

    const { usuario, senha } = req.body || {};
    if (!cred.ativo || !credenciaisValidas(cred, usuario, senha)) {
      limitador.falhou(ip);
      return res.status(401).json({ erro: 'Usuário ou senha inválidos.' });
    }

    limitador.limpar(ip);
    res.cookie(COOKIE, criarSessao(cred.segredo), {
      httpOnly: true,
      secure: producao,
      sameSite: 'strict',
      maxAge: SESSAO_MS,
      path: COOKIE_PATH,
    });
    res.json({ ok: true });
  });

  rotas.post('/logout', (_req, res) => {
    res.clearCookie(COOKIE, { httpOnly: true, secure: producao, sameSite: 'strict', path: COOKIE_PATH });
    res.json({ ok: true });
  });

  // Daqui para baixo, só com sessão válida.
  rotas.use((req, res, next) => {
    if (cred.ativo && sessaoValida(cred.segredo, lerCookie(req, COOKIE))) return next();
    res.status(401).json({ erro: 'Não autorizado' });
  });

  rotas.get('/stats', (_req, res) => res.json(leads.estatisticas()));

  rotas.get('/leads', (req, res) => res.json(leads.buscarLeads(req.query)));

  rotas.get('/leads.csv', (req, res) => {
    const data = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', `attachment; filename="leads-${data}.csv"`);
    res.send(leadsParaCsv(leads.exportarLeads(req.query)));
  });

  rotas.get('/leads/:id', (req, res) => {
    const lead = leads.obterLead(req.params.id);
    if (!lead) return res.status(404).json({ erro: 'Lead não encontrado' });
    res.json(lead);
  });

  rotas.patch('/leads/:id', (req, res) => {
    const { status, notas } = req.body || {};
    const erros = [];
    if (status !== undefined && !STATUS.includes(status)) erros.push('Status inválido.');
    if (notas !== undefined && (typeof notas !== 'string' || notas.length > 5000)) {
      erros.push('As notas devem ser um texto de até 5000 caracteres.');
    }
    if (erros.length) return res.status(400).json({ erros });

    const lead = leads.atualizarLead(req.params.id, { status, notas });
    if (!lead) return res.status(404).json({ erro: 'Lead não encontrado' });
    res.json(lead);
  });

  return rotas;
}
