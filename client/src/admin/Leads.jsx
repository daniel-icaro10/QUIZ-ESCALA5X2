import { useEffect, useState } from 'react';
import { STATUS, formatarData, linkWhatsApp, listarLeads, urlCsv } from './api.js';
import { Avatar, Carregando, Icone, IconeWhatsApp, StatusPill, numero, tempoRelativo } from './ui.jsx';

export const FILTROS_INICIAIS = { q: '', status: '', de: '', ate: '', pagina: 1 };

// Datas no horário de Brasília (UTC-3), no formato dos inputs (AAAA-MM-DD).
const diaBrasilia = (diasAtras = 0) => new Date(Date.now() - 3 * 3600e3 - diasAtras * 86400e3).toISOString().slice(0, 10);
const PERIODOS = [
  { id: 'tudo', rotulo: 'Todo o período', de: () => '', ate: () => '' },
  { id: 'hoje', rotulo: 'Hoje', de: () => diaBrasilia(0), ate: () => diaBrasilia(0) },
  { id: '7', rotulo: '7 dias', de: () => diaBrasilia(6), ate: () => '' },
  { id: '30', rotulo: '30 dias', de: () => diaBrasilia(29), ate: () => '' },
];
const periodoAtual = ({ de, ate }) => PERIODOS.find((p) => p.de() === de && p.ate() === ate)?.id || 'personalizado';

export default function Leads({ filtros, setFiltros, stats, abrirLead, tratarErro }) {
  const [lista, setLista] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [busca, setBusca] = useState(filtros.q);
  const [personalizado, setPersonalizado] = useState(() => periodoAtual(filtros) === 'personalizado');

  useEffect(() => {
    let ativo = true;
    setErro('');
    setCarregando(true);
    listarLeads(filtros)
      .then((r) => ativo && setLista(r))
      .catch((err) => {
        try {
          tratarErro(err);
        } catch (e) {
          if (ativo) setErro(e.message);
        }
      })
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
  }, [filtros, tratarErro]);

  // A busca espera a pessoa parar de digitar.
  useEffect(() => {
    if (busca === filtros.q) return;
    const t = setTimeout(() => setFiltros((f) => ({ ...f, q: busca, pagina: 1 })), 350);
    return () => clearTimeout(t);
  }, [busca, filtros.q, setFiltros]);

  const filtrar = (campos) => setFiltros((f) => ({ ...f, ...campos, pagina: 1 }));
  const temFiltro = Boolean(filtros.q || filtros.status || filtros.de || filtros.ate);
  const limpar = () => {
    setBusca('');
    setPersonalizado(false);
    setFiltros(FILTROS_INICIAIS);
  };
  const { pagina, ...filtroCsv } = filtros;
  const periodo = personalizado ? 'personalizado' : periodoAtual(filtros);

  const abas = [{ id: '', rotulo: 'Todos', n: stats?.total }, ...Object.entries(STATUS).map(([id, rotulo]) => ({ id, rotulo, n: stats?.porStatus[id] }))];

  return (
    <>
      <header className="adm-cabecalho">
        <div>
          <p className="adm-sobretitulo">Leads do quiz</p>
          <h1>Leads</h1>
        </div>
        <div className="adm-cabecalho-acoes">
          <a className="adm-btn adm-btn-primario" href={urlCsv(filtroCsv)} download>
            <Icone nome="baixar" /> Exportar CSV{temFiltro ? ' (filtro atual)' : ''}
          </a>
        </div>
      </header>

      <div className="abas-status" role="tablist" aria-label="Filtrar por status">
        {abas.map((a) => (
          <button
            key={a.id || 'todos'}
            role="tab"
            aria-selected={filtros.status === a.id}
            className={filtros.status === a.id ? 'ativa' : ''}
            onClick={() => filtrar({ status: a.id })}
          >
            {a.id && <i className={`status-ponto ponto-${a.id}`} />}
            {a.rotulo}
            {a.n != null && <span className="abas-contador">{numero(a.n)}</span>}
          </button>
        ))}
      </div>

      <section className="adm-cartao sem-padding">
        <div className="barra-filtros">
          <label className="campo-busca">
            <Icone nome="busca" />
            <input
              type="search"
              placeholder="Buscar por nome, e-mail, WhatsApp ou empresa"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              aria-label="Buscar leads"
            />
            {busca && (
              <button type="button" onClick={() => setBusca('')} aria-label="Limpar busca">
                <Icone nome="fechar" tamanho={16} />
              </button>
            )}
          </label>

          <div className="segmentado" role="group" aria-label="Período">
            {PERIODOS.map((p) => (
              <button
                key={p.id}
                className={periodo === p.id ? 'ativo' : ''}
                aria-pressed={periodo === p.id}
                onClick={() => {
                  setPersonalizado(false);
                  filtrar({ de: p.de(), ate: p.ate() });
                }}
              >
                {p.rotulo}
              </button>
            ))}
            <button className={periodo === 'personalizado' ? 'ativo' : ''} aria-pressed={periodo === 'personalizado'} onClick={() => setPersonalizado(true)}>
              <Icone nome="calendario" tamanho={15} /> Datas
            </button>
          </div>
        </div>

        {periodo === 'personalizado' && (
          <div className="barra-datas">
            <label>
              De
              <input type="date" value={filtros.de} max={filtros.ate || undefined} onChange={(e) => filtrar({ de: e.target.value })} />
            </label>
            <label>
              Até
              <input type="date" value={filtros.ate} min={filtros.de || undefined} onChange={(e) => filtrar({ ate: e.target.value })} />
            </label>
          </div>
        )}

        <div className="barra-resumo">
          <span>
            {lista ? (
              <>
                <strong>{numero(lista.total)}</strong> lead{lista.total === 1 ? '' : 's'}
                {temFiltro ? ' encontrados' : ''}
              </>
            ) : (
              'Carregando…'
            )}
          </span>
          {temFiltro && (
            <button className="adm-link" onClick={limpar}>
              <Icone nome="fechar" tamanho={14} /> Limpar filtros
            </button>
          )}
        </div>

        {erro && (
          <p className="adm-erro" role="alert">
            {erro}
          </p>
        )}

        {!lista ? (
          <div className="pad">
            <Carregando linhas={5} />
          </div>
        ) : lista.itens.length === 0 ? (
          <div className="adm-vazio">
            <span className="adm-vazio-icone"><Icone nome="busca" tamanho={22} /></span>
            <strong>{temFiltro ? 'Nenhum lead encontrado' : 'Nenhum lead ainda'}</strong>
            <p>{temFiltro ? 'Tente outra busca ou outro período.' : 'Os leads aparecem aqui assim que alguém terminar o quiz.'}</p>
            {temFiltro && (
              <button className="adm-btn" onClick={limpar}>
                Limpar filtros
              </button>
            )}
          </div>
        ) : (
          <div className={`tabela-leads-envoltorio ${carregando ? 'carregando' : ''}`}>
            <table className="tabela-leads">
              <thead>
                <tr>
                  <th>Lead</th>
                  <th>Empresa</th>
                  <th>Equipe</th>
                  <th>Status</th>
                  <th>Chegou</th>
                  <th aria-label="Ações" />
                </tr>
              </thead>
              <tbody>
                {lista.itens.map((l) => {
                  const wa = linkWhatsApp(l.whatsapp);
                  return (
                    <tr key={l.id} onClick={() => abrirLead(l.id)}>
                      <td>
                        <button className="lead-celula" onClick={(e) => { e.stopPropagation(); abrirLead(l.id); }}>
                          <Avatar nome={l.nome} />
                          <span>
                            <strong>{l.nome}</strong>
                            <small>{l.email}</small>
                          </span>
                        </button>
                      </td>
                      <td>
                        <span className="celula-dupla">
                          <strong>{l.empresa}</strong>
                          <small>{l.segmento || '—'}</small>
                        </span>
                      </td>
                      <td>
                        {l.equipe?.atual != null ? (
                          <span className="equipe-celula" title={`Hoje ${l.equipe.atual} em 6x1 → ${l.equipe.quadro} em 5x2`}>
                            {l.equipe.atual} <Icone nome="seta" tamanho={13} /> {l.equipe.quadro}
                            {l.equipe.contratacoes > 0 && <small>+{l.equipe.contratacoes}</small>}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <StatusPill status={l.status} />
                      </td>
                      <td>
                        <span className="celula-dupla">
                          <span>{tempoRelativo(l.criadoEm)}</span>
                          <small>{formatarData(l.criadoEm)}</small>
                        </span>
                      </td>
                      <td className="celula-acoes">
                        {wa && (
                          <a
                            className="adm-btn-icone whatsapp"
                            href={wa}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            title={`WhatsApp: ${l.whatsapp}`}
                            aria-label={`Chamar ${l.nome} no WhatsApp`}
                          >
                            <IconeWhatsApp />
                          </a>
                        )}
                        <Icone nome="seta" className="seta-linha" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {lista && lista.total > 0 && (
          <div className="paginacao">
            <span>
              Mostrando {numero((lista.pagina - 1) * lista.porPagina + 1)}–{numero(Math.min(lista.pagina * lista.porPagina, lista.total))} de{' '}
              {numero(lista.total)}
            </span>
            {lista.paginas > 1 && (
              <div className="paginacao-botoes">
                <button disabled={lista.pagina <= 1} onClick={() => setFiltros((f) => ({ ...f, pagina: lista.pagina - 1 }))} aria-label="Página anterior">
                  <Icone nome="voltar" tamanho={16} />
                </button>
                {paginasVisiveis(lista.pagina, lista.paginas).map((p, i) =>
                  p === '…' ? (
                    <span key={`r${i}`} className="paginacao-reticencias">…</span>
                  ) : (
                    <button key={p} className={p === lista.pagina ? 'ativa' : ''} aria-current={p === lista.pagina ? 'page' : undefined} onClick={() => setFiltros((f) => ({ ...f, pagina: p }))}>
                      {p}
                    </button>
                  )
                )}
                <button disabled={lista.pagina >= lista.paginas} onClick={() => setFiltros((f) => ({ ...f, pagina: lista.pagina + 1 }))} aria-label="Próxima página">
                  <Icone nome="seta" tamanho={16} />
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </>
  );
}

/** 1 … 4 5 6 … 12 */
function paginasVisiveis(atual, total) {
  const set = new Set([1, total, atual - 1, atual, atual + 1].filter((p) => p >= 1 && p <= total));
  const ordenadas = [...set].sort((a, b) => a - b);
  const saida = [];
  ordenadas.forEach((p, i) => {
    if (i && p - ordenadas[i - 1] > 1) saida.push('…');
    saida.push(p);
  });
  return saida;
}
