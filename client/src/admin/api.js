// A área admin usa cookie de sessão (sameSite=strict): sempre no mesmo domínio da API.
export class NaoAutorizado extends Error {}

async function pedir(caminho, { metodo = 'GET', corpo } = {}) {
  const resp = await fetch(`/api/admin${caminho}`, {
    method: metodo,
    credentials: 'same-origin',
    headers: corpo ? { 'Content-Type': 'application/json' } : undefined,
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const dados = await resp.json().catch(() => ({}));
  if (resp.status === 401 && caminho !== '/login') throw new NaoAutorizado();
  if (!resp.ok) throw new Error(dados.erro || dados.erros?.join(' ') || 'Algo deu errado. Tente de novo.');
  return dados;
}

export const consulta = (filtros) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(filtros)) if (v !== '' && v != null) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const entrar = (usuario, senha) => pedir('/login', { metodo: 'POST', corpo: { usuario, senha } });
export const sair = () => pedir('/logout', { metodo: 'POST' });
export const estatisticas = () => pedir('/stats');
export const listarLeads = (filtros) => pedir(`/leads${consulta(filtros)}`);
export const obterLead = (id) => pedir(`/leads/${encodeURIComponent(id)}`);
export const atualizarLead = (id, campos) => pedir(`/leads/${encodeURIComponent(id)}`, { metodo: 'PATCH', corpo: campos });
export const urlCsv = (filtros) => `/api/admin/leads.csv${consulta(filtros)}`;

export const STATUS = {
  novo: 'Novo',
  em_contato: 'Em contato',
  convertido: 'Convertido',
  perdido: 'Perdido',
};

export const formatarData = (iso) =>
  new Date(iso).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

/** Link do WhatsApp: só dígitos, com DDI 55 quando faltar. */
export function linkWhatsApp(numero) {
  let d = String(numero || '').replace(/\D/g, '');
  if (!d) return null;
  if (!(d.startsWith('55') && d.length >= 12)) d = `55${d}`;
  return `https://wa.me/${d}`;
}
