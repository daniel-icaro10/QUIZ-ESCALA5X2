// Cópia segura do banco com ele em uso (API de backup do SQLite).
// Uso: node server/src/backup.js [destino]
// Padrão: <pasta do banco>/backups/quiz-AAAA-MM-DD-HHMM.db
import Database from 'better-sqlite3';
import path from 'node:path';
import { existsSync, mkdirSync } from 'node:fs';
import { DB_PADRAO } from './db.js';

const origem = process.env.DB_FILE || DB_PADRAO;
if (!existsSync(origem)) {
  console.error(`Banco não encontrado: ${origem}`);
  process.exit(1);
}

const carimbo = new Date().toISOString().slice(0, 16).replace('T', '-').replace(':', '');
const destino = path.resolve(process.argv[2] || path.join(path.dirname(origem), 'backups', `quiz-${carimbo}.db`));
mkdirSync(path.dirname(destino), { recursive: true });

const db = new Database(origem, { readonly: true });
await db.backup(destino);
db.close();
console.log(`Backup salvo em ${destino}`);
