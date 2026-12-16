import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { abrirBanco } from '../src/db.js';
import { criarRepositorioLeads } from '../src/leads.js';

const silencioso = { log() {}, error() {} };
const novoBanco = () => abrirBanco({ arquivo: ':memory:', leadsJson: null });

const exemplo = (nome, extra = {}) => ({
  lead: { nome, email: `${nome.toLowerCase()}@exemplo.com`, whatsapp: '(11) 98765-4321' },
  empresa: { nome: `Loja do ${nome}`, segmento: 'Supermercado', jornadaAtual: 44 },
  config: { diasAbertos: [0, 1, 2, 3, 4, 5], setores: [{ nome: 'Caixa', total: 10 }] },
  resumo: { atual: 10, em6x1: 10, quadro: 12, recomendado: 12, contratacoes: 2 },
  ...extra,
});

test('salva e lê um lead com respostas e resumo', () => {
  const repo = criarRepositorioLeads(novoBanco());
  const { id } = repo.salvarLead(exemplo('Ana'));
  const lead = repo.obterLead(id);

  assert.equal(lead.nome, 'Ana');
  assert.equal(lead.empresa, 'Loja do Ana');
  assert.equal(lead.segmento, 'Supermercado');
  assert.equal(lead.status, 'novo');
  assert.equal(lead.notas, '');
  assert.equal(lead.config.jornadaAtual, 44);
  assert.equal(lead.config.setores[0].nome, 'Caixa');
  assert.equal(lead.resumo.contratacoes, 2);
});

test('listarLeads mantém o formato antigo', () => {
  const repo = criarRepositorioLeads(novoBanco());
  repo.salvarLead(exemplo('Ana'));
  const [l] = repo.listarLeads();
  assert.deepEqual(l.lead, { nome: 'Ana', email: 'ana@exemplo.com', whatsapp: '(11) 98765-4321' });
  assert.equal(l.empresa.nome, 'Loja do Ana');
  assert.ok(l.criadoEm);
});

test('busca por nome, e-mail, empresa e dígitos do WhatsApp', () => {
  const repo = criarRepositorioLeads(novoBanco());
  repo.salvarLead(exemplo('Ana'));
  repo.salvarLead({ ...exemplo('Bruno'), lead: { nome: 'Bruno', email: 'b@x.com', whatsapp: '(21) 91111-2222' } });

  assert.equal(repo.buscarLeads({ q: 'bru' }).total, 1);
  assert.equal(repo.buscarLeads({ q: 'ana@exemplo' }).total, 1);
  assert.equal(repo.buscarLeads({ q: 'Loja do' }).total, 2);
  assert.equal(repo.buscarLeads({ q: '911112222' }).total, 1);
  assert.equal(repo.buscarLeads({ q: '100%' }).total, 0);
});

test('filtra por status e período, com paginação', () => {
  const repo = criarRepositorioLeads(novoBanco());
  repo.salvarLead({ ...exemplo('Antigo'), criadoEm: '2026-01-10T15:00:00.000Z' });
  // 23h30 de 31/01 em Brasília = 02h30 de 01/02 em UTC: conta como 31/01.
  repo.salvarLead({ ...exemplo('Virada'), criadoEm: '2026-02-01T02:30:00.000Z' });
  for (let i = 0; i < 25; i++) repo.salvarLead({ ...exemplo(`Lead${i}`), criadoEm: `2026-03-01T12:${String(i).padStart(2, '0')}:00.000Z` });

  const { id } = repo.buscarLeads({ q: 'Antigo' }).itens[0];
  repo.atualizarLead(id, { status: 'convertido', notas: 'Fechou o plano anual' });

  assert.equal(repo.buscarLeads({ status: 'convertido' }).total, 1);
  assert.equal(repo.buscarLeads({ status: 'novo' }).total, 26);
  assert.equal(repo.buscarLeads({ de: '2026-01-01', ate: '2026-01-31' }).total, 2);
  assert.equal(repo.buscarLeads({ de: '2026-02-01', ate: '2026-02-28' }).total, 0);
  assert.equal(repo.buscarLeads({ de: '2026-03-01' }).total, 25);

  const p1 = repo.buscarLeads({ porPagina: 10 });
  assert.equal(p1.total, 27);
  assert.equal(p1.paginas, 3);
  assert.equal(p1.itens.length, 10);
  assert.equal(p1.itens[0].nome, 'Lead24'); // mais novo primeiro
  assert.equal(repo.buscarLeads({ porPagina: 10, pagina: 3 }).itens.length, 7);
  assert.equal(repo.obterLead(id).notas, 'Fechou o plano anual');
});

test('estatísticas: total, hoje, 7 dias e por status', () => {
  const repo = criarRepositorioLeads(novoBanco());
  repo.salvarLead(exemplo('Hoje'));
  repo.salvarLead({ ...exemplo('Velho'), criadoEm: '2020-01-01T12:00:00.000Z' });
  const s = repo.estatisticas();
  assert.equal(s.total, 2);
  assert.equal(s.hoje, 1);
  assert.equal(s.ultimos7Dias, 1);
  assert.deepEqual(s.porStatus, { novo: 2, em_contato: 0, convertido: 0, perdido: 0 });
  assert.equal(s.porDia.length, 30);
  assert.equal(s.porDia.at(-1).n, 1); // o lead de hoje cai no último dia
  assert.equal(s.porDia.reduce((t, d) => t + d.n, 0), 1);
  assert.equal(s.semanaAnterior, 0);
  assert.equal(s.taxaConversao, 0);
});

test('estatísticas: semana anterior e conversão', () => {
  const repo = criarRepositorioLeads(novoBanco());
  const diasAtras = (d) => new Date(Date.now() - d * 24 * 60 * 60 * 1000).toISOString();
  repo.salvarLead({ ...exemplo('A'), criadoEm: diasAtras(9) });
  repo.salvarLead({ ...exemplo('B'), criadoEm: diasAtras(10) });
  const { id } = repo.salvarLead({ ...exemplo('C'), criadoEm: diasAtras(1) });
  repo.atualizarLead(id, { status: 'convertido' });
  const s = repo.estatisticas();
  assert.equal(s.ultimos7Dias, 1);
  assert.equal(s.semanaAnterior, 2);
  assert.equal(s.taxaConversao, 1 / 3);
  assert.equal(s.taxaConversaoDecididos, 1);
});

test('migração: importa o leads.json antigo uma vez e renomeia o arquivo', () => {
  const pasta = mkdtempSync(path.join(tmpdir(), 'quiz-'));
  try {
    const json = path.join(pasta, 'leads.json');
    const antigos = [
      { id: 'a1', criadoEm: '2026-12-10T13:33:10.324Z', ...exemplo('Daniel') },
      { id: 'a2', criadoEm: '2026-12-11T10:00:00.000Z', ...exemplo('Maria') },
    ];
    writeFileSync(json, JSON.stringify(antigos));
    const arquivo = path.join(pasta, 'quiz.db');

    const db = abrirBanco({ arquivo, leadsJson: json, log: silencioso });
    const repo = criarRepositorioLeads(db);
    assert.equal(repo.estatisticas().total, 2);
    assert.equal(repo.obterLead('a1').criadoEm, '2026-12-10T13:33:10.324Z');
    assert.equal(repo.obterLead('a1').resumo.quadro, 12);
    assert.ok(!existsSync(json));
    assert.deepEqual(JSON.parse(readFileSync(`${json}.importado`, 'utf8')), antigos);
    db.close();

    // Um leads.json que reaparece não é importado de novo com a tabela já cheia.
    writeFileSync(json, JSON.stringify([{ id: 'a3', ...exemplo('Outro') }]));
    const db2 = abrirBanco({ arquivo, leadsJson: json, log: silencioso });
    assert.equal(criarRepositorioLeads(db2).estatisticas().total, 2);
    assert.ok(existsSync(json));
    db2.close();
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

test('migração: JSON inválido não é renomeado nem quebra a inicialização', () => {
  const pasta = mkdtempSync(path.join(tmpdir(), 'quiz-'));
  try {
    const json = path.join(pasta, 'leads.json');
    writeFileSync(json, '{ quebrado');
    const db = abrirBanco({ arquivo: path.join(pasta, 'quiz.db'), leadsJson: json, log: silencioso });
    assert.equal(criarRepositorioLeads(db).estatisticas().total, 0);
    assert.ok(existsSync(json));
    db.close();
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});
