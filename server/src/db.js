import Database from 'better-sqlite3';
import { existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DB_PADRAO = path.resolve(__dirname, '../data/quiz.db');
export const LEADS_JSON_PADRAO = path.resolve(__dirname, '../data/leads.json');

// Migração idempotente: pode rodar a cada inicialização.
const ESQUEMA = `
  CREATE TABLE IF NOT EXISTS leads (
    id        TEXT PRIMARY KEY,
    criado_em TEXT NOT NULL,
    nome      TEXT NOT NULL DEFAULT '',
    email     TEXT NOT NULL DEFAULT '',
    whatsapp  TEXT NOT NULL DEFAULT '',
    empresa   TEXT NOT NULL DEFAULT '',
    segmento  TEXT NOT NULL DEFAULT '',
    status    TEXT NOT NULL DEFAULT 'novo'
              CHECK (status IN ('novo', 'em_contato', 'convertido', 'perdido')),
    notas     TEXT NOT NULL DEFAULT '',
    config    TEXT NOT NULL DEFAULT '{}',
    resumo    TEXT NOT NULL DEFAULT '{}'
  );
  CREATE INDEX IF NOT EXISTS idx_leads_criado_em ON leads (criado_em);
  CREATE INDEX IF NOT EXISTS idx_leads_status ON leads (status);
`;

/**
 * Abre (ou cria) o banco, aplica o esquema e importa o leads.json antigo, se houver.
 * `arquivo` pode ser ':memory:' nos testes.
 */
export function abrirBanco({ arquivo = DB_PADRAO, leadsJson = LEADS_JSON_PADRAO, log = console } = {}) {
  if (arquivo !== ':memory:') mkdirSync(path.dirname(arquivo), { recursive: true });
  const db = new Database(arquivo);
  db.pragma('journal_mode = WAL');
  db.pragma('busy_timeout = 5000');
  db.exec(ESQUEMA);
  if (leadsJson) importarLeadsJson(db, leadsJson, log);
  return db;
}

/**
 * Importa os leads do arquivo JSON antigo se a tabela estiver vazia.
 * Depois renomeia o arquivo para *.importado (nada é apagado).
 */
export function importarLeadsJson(db, arquivo, log = console) {
  if (!existsSync(arquivo)) return 0;
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM leads').get();
  if (n > 0) return 0;

  let antigos;
  try {
    antigos = JSON.parse(readFileSync(arquivo, 'utf8'));
    if (!Array.isArray(antigos)) throw new Error('o arquivo não contém uma lista');
  } catch (err) {
    log.error(`[db] Não foi possível importar ${arquivo}: ${err.message}. O arquivo foi mantido como está.`);
    return 0;
  }

  const inserir = db.prepare(`
    INSERT OR IGNORE INTO leads (id, criado_em, nome, email, whatsapp, empresa, segmento, config, resumo)
    VALUES (@id, @criado_em, @nome, @email, @whatsapp, @empresa, @segmento, @config, @resumo)
  `);
  const importar = db.transaction((lista) => {
    for (const l of lista) inserir.run(paraLinha(l));
  });
  importar(antigos);

  let destino = `${arquivo}.importado`;
  if (existsSync(destino)) destino = `${arquivo}.importado-${Date.now()}`;
  renameSync(arquivo, destino);
  log.log(`[db] ${antigos.length} lead(s) importado(s) de ${arquivo}; arquivo renomeado para ${path.basename(destino)}.`);
  return antigos.length;
}

/** Converte um lead no formato do quiz ({ lead, empresa, config, resumo }) numa linha da tabela. */
export function paraLinha({ id, criadoEm, lead = {}, empresa = {}, config = {}, resumo = {} }) {
  const { nome: nomeEmpresa = '', segmento = '', ...restoEmpresa } = empresa;
  return {
    id: id || randomUUID(),
    criado_em: criadoEm || new Date().toISOString(),
    nome: lead.nome || '',
    email: lead.email || '',
    whatsapp: lead.whatsapp || '',
    empresa: nomeEmpresa,
    segmento,
    // Campos extras da empresa (ex.: jornadaAtual) ficam junto com as respostas do quiz.
    config: JSON.stringify({ ...restoEmpresa, ...config }),
    resumo: JSON.stringify(resumo ?? {}),
  };
}
