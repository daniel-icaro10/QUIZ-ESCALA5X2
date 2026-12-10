import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARQUIVO = process.env.LEADS_FILE || path.resolve(__dirname, '../data/leads.json');

// Fila simples para evitar escritas concorrentes no mesmo arquivo.
let fila = Promise.resolve();

export async function listarLeads() {
  try {
    return JSON.parse(await readFile(ARQUIVO, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

export function salvarLead(dados) {
  const registro = { id: randomUUID(), criadoEm: new Date().toISOString(), ...dados };
  const tarefa = fila.then(async () => {
    const leads = await listarLeads();
    leads.push(registro);
    await mkdir(path.dirname(ARQUIVO), { recursive: true });
    await writeFile(ARQUIVO, JSON.stringify(leads, null, 2));
  });
  fila = tarefa.catch(() => {}); // uma falha não trava as próximas gravações
  return tarefa.then(() => registro);
}
