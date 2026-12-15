import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { abrirBanco } from '../src/db.js';
import { criarApp } from '../src/app.js';
import { criarSessao, sessaoValida } from '../src/admin.js';

const env = { ADMIN_USER: 'admin', ADMIN_PASSWORD: 'senha-de-teste', ADMIN_TOKEN: 'token-antigo' };
let servidor;
let base;

before(async () => {
  const db = abrirBanco({ arquivo: ':memory:', leadsJson: null });
  const app = criarApp({ db, env, dist: '/nao-existe' });
  await new Promise((ok) => (servidor = app.listen(0, '127.0.0.1', ok)));
  base = `http://127.0.0.1:${servidor.address().port}`;
});
after(() => servidor.close());

const quiz = {
  lead: { nome: 'Ana', email: 'ana@exemplo.com', whatsapp: '(11) 98765-4321' },
  empresa: { nome: 'Mercado Ana', segmento: 'Supermercado' },
  operacao: { diasAbertos: [0, 1, 2, 3, 4, 5], diasPico: [], abertura: '08:00', fechamento: '18:00' },
  equipe: { setores: [{ nome: 'Caixa', total: 10, em6x1: 10, minimoPorDia: 0, nomes: [] }] },
  preferencias: { jornadaSemanal: 40, estrategia: 'manter_cobertura', regraDomingo: true, semanas: 4 },
};

const pedir = (caminho, { cookie, corpo, metodo, headers = {} } = {}) =>
  fetch(base + caminho, {
    method: metodo || (corpo ? 'POST' : 'GET'),
    headers: { ...(corpo && { 'Content-Type': 'application/json' }), ...(cookie && { Cookie: cookie }), ...headers },
    body: corpo && JSON.stringify(corpo),
  });

async function entrar(ip) {
  const r = await pedir('/api/admin/login', { corpo: { usuario: 'admin', senha: 'senha-de-teste' }, headers: { 'X-Forwarded-For': ip } });
  assert.equal(r.status, 200);
  return r.headers.get('set-cookie').split(';')[0];
}

test('rotas do admin sem login respondem 401', async () => {
  for (const caminho of ['/api/admin/stats', '/api/admin/leads', '/api/admin/leads.csv', '/api/admin/leads/x']) {
    assert.equal((await pedir(caminho)).status, 401, caminho);
  }
  assert.equal((await pedir('/api/admin/leads/x', { metodo: 'PATCH', corpo: { status: 'perdido' } })).status, 401);
  assert.equal((await pedir('/api/admin/stats', { cookie: 'admin_sessao=123.falsa' })).status, 401);
});

test('login errado dá 401 e o 6º erro do mesmo IP é bloqueado', async () => {
  const ip = '203.0.113.9';
  for (let i = 0; i < 5; i++) {
    const r = await pedir('/api/admin/login', { corpo: { usuario: 'admin', senha: 'errada' }, headers: { 'X-Forwarded-For': ip } });
    assert.equal(r.status, 401);
  }
  const bloqueado = await pedir('/api/admin/login', { corpo: { usuario: 'admin', senha: 'senha-de-teste' }, headers: { 'X-Forwarded-For': ip } });
  assert.equal(bloqueado.status, 429);
  // Outro IP continua podendo entrar.
  await entrar('203.0.113.10');
});

test('o token antigo não serve de senha quando há usuário e senha', async () => {
  const r = await pedir('/api/admin/login', { corpo: { usuario: 'admin', senha: 'token-antigo' }, headers: { 'X-Forwarded-For': '203.0.113.11' } });
  assert.equal(r.status, 401);
});

test('fluxo completo: quiz → login → lista, detalhe, status, CSV, stats e logout', async () => {
  const r = await pedir('/api/escala', { corpo: quiz });
  assert.equal(r.status, 200);
  const { id } = await r.json();

  const login = await pedir('/api/admin/login', { corpo: { usuario: 'admin', senha: 'senha-de-teste' }, headers: { 'X-Forwarded-For': '203.0.113.20' } });
  const setCookie = login.headers.get('set-cookie');
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Strict/i);
  assert.match(setCookie, /Path=\/api\/admin/);
  const cookie = setCookie.split(';')[0];

  const lista = await (await pedir('/api/admin/leads?q=mercado', { cookie })).json();
  assert.equal(lista.total, 1);
  assert.equal(lista.itens[0].id, id);

  const detalhe = await (await pedir(`/api/admin/leads/${id}`, { cookie })).json();
  assert.equal(detalhe.config.setores[0].nome, 'Caixa');
  assert.ok(detalhe.resumo.quadro >= 10);

  const ruim = await pedir(`/api/admin/leads/${id}`, { cookie, metodo: 'PATCH', corpo: { status: 'inventado' } });
  assert.equal(ruim.status, 400);
  const patch = await pedir(`/api/admin/leads/${id}`, { cookie, metodo: 'PATCH', corpo: { status: 'em_contato', notas: 'Ligar sexta; "urgente"' } });
  assert.equal((await patch.json()).status, 'em_contato');

  const csv = await pedir('/api/admin/leads.csv?status=em_contato', { cookie });
  assert.match(csv.headers.get('content-type'), /text\/csv/);
  const bytes = Buffer.from(await csv.arrayBuffer());
  assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf]); // BOM UTF-8 para o Excel
  const texto = bytes.toString('utf8');
  assert.ok(texto.startsWith('﻿Data;Nome;E-mail'));
  assert.match(texto, /"Ligar sexta; ""urgente"""/);
  const vazio = await (await pedir('/api/admin/leads.csv?status=perdido', { cookie })).text();
  assert.equal(vazio.trim().split('\r\n').length, 1); // só o cabeçalho

  const stats = await (await pedir('/api/admin/stats', { cookie })).json();
  assert.equal(stats.total, 1);
  assert.equal(stats.hoje, 1);
  assert.equal(stats.porStatus.em_contato, 1);

  assert.equal((await pedir('/api/admin/leads/nao-existe', { cookie })).status, 404);

  const sair = await pedir('/api/admin/logout', { corpo: {}, cookie });
  assert.match(sair.headers.get('set-cookie'), /admin_sessao=;/);
});

test('GET /api/leads antigo continua funcionando com x-admin-token', async () => {
  assert.equal((await pedir('/api/leads')).status, 401);
  assert.equal((await pedir('/api/leads', { headers: { 'x-admin-token': 'errado' } })).status, 401);
  const r = await pedir('/api/leads', { headers: { 'x-admin-token': 'token-antigo' } });
  assert.equal(r.status, 200);
  assert.ok(Array.isArray(await r.json()));
});

test('sessão: assinatura adulterada ou expirada é recusada', () => {
  const s = criarSessao('segredo', 1000);
  assert.ok(sessaoValida('segredo', s, 2000));
  assert.ok(!sessaoValida('outro', s, 2000));
  assert.ok(!sessaoValida('segredo', s.replace(/^\d+/, '9999999999999'), 2000));
  assert.ok(!sessaoValida('segredo', s, 1000 + 8 * 24 * 60 * 60 * 1000));
});

test('sem ADMIN_USER/ADMIN_PASSWORD, o ADMIN_TOKEN serve como senha', async () => {
  const db = abrirBanco({ arquivo: ':memory:', leadsJson: null });
  const app = criarApp({ db, env: { ADMIN_TOKEN: 'so-token' }, dist: '/nao-existe' });
  const s = await new Promise((ok) => { const x = app.listen(0, '127.0.0.1', () => ok(x)); });
  try {
    const url = `http://127.0.0.1:${s.address().port}/api/admin/login`;
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usuario: 'qualquer', senha: 'so-token' }) });
    assert.equal(r.status, 200);
  } finally {
    s.close();
  }
});
