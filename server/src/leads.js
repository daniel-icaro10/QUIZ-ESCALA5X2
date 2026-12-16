import { paraLinha } from './db.js';

export const STATUS = ['novo', 'em_contato', 'convertido', 'perdido'];

// Os leads são do Brasil: "hoje" e os filtros por data usam o horário de Brasília (UTC-3, sem horário de verão).
const FUSO = '-03:00';
const DIA_MS = 24 * 60 * 60 * 1000;
const inicioDoDia = (ymd) => new Date(`${ymd}T00:00:00${FUSO}`);
const hojeEmBrasilia = () => new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
const dataValida = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(inicioDoDia(s));

const json = (texto) => {
  try {
    return JSON.parse(texto);
  } catch {
    return {};
  }
};

/** Linha do banco → lead para a lista do admin (com o tamanho da equipe, sem as respostas completas). */
function deLinha(l) {
  const { atual = null, quadro = null, contratacoes = null } = json(l.resumo);
  return {
    equipe: { atual, quadro, contratacoes },
    id: l.id,
    criadoEm: l.criado_em,
    nome: l.nome,
    email: l.email,
    whatsapp: l.whatsapp,
    empresa: l.empresa,
    segmento: l.segmento,
    status: l.status,
    notas: l.notas,
  };
}

const deLinhaCompleta = (l) => ({ ...deLinha(l), config: json(l.config), resumo: json(l.resumo) });

/** Monta o WHERE a partir dos filtros (q, status, de, ate). */
function montarFiltro({ q, status, de, ate } = {}) {
  const partes = [];
  const params = {};

  const busca = typeof q === 'string' ? q.trim().slice(0, 100) : '';
  if (busca) {
    params.q = `%${busca.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
    const condicoes = ['nome', 'email', 'whatsapp', 'empresa'].map((c) => `${c} LIKE @q ESCAPE '\\'`);
    const digitos = busca.replace(/\D/g, '');
    if (digitos.length >= 3) {
      params.digitos = `%${digitos}%`;
      condicoes.push(
        `REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(whatsapp, '(', ''), ')', ''), ' ', ''), '-', ''), '+', '') LIKE @digitos`
      );
    }
    partes.push(`(${condicoes.join(' OR ')})`);
  }
  if (STATUS.includes(status)) {
    partes.push('status = @status');
    params.status = status;
  }
  if (dataValida(de)) {
    partes.push('criado_em >= @de');
    params.de = inicioDoDia(de).toISOString();
  }
  if (dataValida(ate)) {
    partes.push('criado_em < @ate');
    params.ate = new Date(inicioDoDia(ate).getTime() + DIA_MS).toISOString();
  }
  return { where: partes.length ? `WHERE ${partes.join(' AND ')}` : '', params };
}

export function criarRepositorioLeads(db) {
  const inserir = db.prepare(`
    INSERT INTO leads (id, criado_em, nome, email, whatsapp, empresa, segmento, config, resumo)
    VALUES (@id, @criado_em, @nome, @email, @whatsapp, @empresa, @segmento, @config, @resumo)
  `);
  const porId = db.prepare('SELECT * FROM leads WHERE id = ?');

  return {
    /** Grava o lead que veio do quiz. Mesmo formato de antes: { lead, empresa, config, resumo }. */
    salvarLead(dados) {
      const linha = paraLinha(dados);
      inserir.run(linha);
      return { id: linha.id, criadoEm: linha.criado_em };
    },

    /** Formato antigo (GET /api/leads): lista completa, do mais antigo ao mais novo. */
    listarLeads() {
      return db
        .prepare('SELECT * FROM leads ORDER BY criado_em ASC')
        .all()
        .map((l) => ({
          id: l.id,
          criadoEm: l.criado_em,
          lead: { nome: l.nome, email: l.email, whatsapp: l.whatsapp },
          empresa: { nome: l.empresa, segmento: l.segmento },
          status: l.status,
          notas: l.notas,
          config: json(l.config),
          resumo: json(l.resumo),
        }));
    },

    /** Lista paginada com busca e filtros, do mais novo ao mais antigo. */
    buscarLeads(filtros = {}) {
      const porPagina = Math.min(Math.max(parseInt(filtros.porPagina, 10) || 20, 1), 100);
      const { where, params } = montarFiltro(filtros);
      const { total } = db.prepare(`SELECT COUNT(*) AS total FROM leads ${where}`).get(params);
      const paginas = Math.max(Math.ceil(total / porPagina), 1);
      const pagina = Math.min(Math.max(parseInt(filtros.pagina, 10) || 1, 1), paginas);
      const itens = db
        .prepare(`SELECT * FROM leads ${where} ORDER BY criado_em DESC LIMIT @limite OFFSET @offset`)
        .all({ ...params, limite: porPagina, offset: (pagina - 1) * porPagina })
        .map(deLinha);
      return { itens, total, pagina, porPagina, paginas };
    },

    /** Todos os leads do filtro, com respostas e resumo (para o CSV). */
    exportarLeads(filtros = {}) {
      const { where, params } = montarFiltro(filtros);
      return db.prepare(`SELECT * FROM leads ${where} ORDER BY criado_em DESC`).all(params).map(deLinhaCompleta);
    },

    obterLead(id) {
      const linha = porId.get(id);
      return linha ? deLinhaCompleta(linha) : null;
    },

    /** Altera status e/ou notas. Devolve o lead atualizado, ou null se não existir. */
    atualizarLead(id, { status, notas }) {
      const campos = [];
      const params = { id };
      if (status !== undefined) {
        campos.push('status = @status');
        params.status = status;
      }
      if (notas !== undefined) {
        campos.push('notas = @notas');
        params.notas = notas;
      }
      if (campos.length) db.prepare(`UPDATE leads SET ${campos.join(', ')} WHERE id = @id`).run(params);
      return this.obterLead(id);
    },

    estatisticas() {
      const hoje = inicioDoDia(hojeEmBrasilia());
      const contar = db.prepare('SELECT COUNT(*) AS n FROM leads WHERE criado_em >= ?');
      const porStatus = Object.fromEntries(STATUS.map((s) => [s, 0]));
      for (const { status, n } of db.prepare('SELECT status, COUNT(*) AS n FROM leads GROUP BY status').all()) {
        porStatus[status] = n;
      }
      const seteDias = new Date(hoje.getTime() - 6 * DIA_MS);
      const quatorzeDias = new Date(hoje.getTime() - 13 * DIA_MS);
      const ultimos7Dias = contar.get(seteDias.toISOString()).n;

      // Leads por dia nos últimos 30 dias (dia no horário de Brasília), com os dias sem lead em zero.
      const inicio30 = new Date(hoje.getTime() - 29 * DIA_MS);
      const contagem = Object.fromEntries(
        db
          .prepare(
            `SELECT substr(datetime(criado_em, '-3 hours'), 1, 10) AS dia, COUNT(*) AS n
             FROM leads WHERE criado_em >= ? GROUP BY dia`
          )
          .all(inicio30.toISOString())
          .map((r) => [r.dia, r.n])
      );
      const porDia = Array.from({ length: 30 }, (_, i) => {
        // inicio30 é meia-noite de Brasília (03:00 UTC); voltando 3h cai na data certa em UTC.
        const ymd = new Date(inicio30.getTime() + i * DIA_MS - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
        return { dia: ymd, n: contagem[ymd] || 0 };
      });

      const total = db.prepare('SELECT COUNT(*) AS n FROM leads').get().n;
      const decididos = porStatus.convertido + porStatus.perdido;
      return {
        total,
        hoje: contar.get(hoje.toISOString()).n,
        ultimos7Dias,
        semanaAnterior: contar.get(quatorzeDias.toISOString()).n - ultimos7Dias,
        taxaConversao: total ? porStatus.convertido / total : 0,
        taxaConversaoDecididos: decididos ? porStatus.convertido / decididos : 0,
        porStatus,
        porDia,
      };
    },
  };
}
