import { useEffect, useState } from 'react';
import { STATUS, estatisticas, formatarData, linkWhatsApp, listarLeads, urlCsv } from './api.js';

export const FILTROS_INICIAIS = { q: '', status: '', de: '', ate: '', pagina: 1 };

export default function Painel({ filtros, setFiltros, onAbrir, tratarErro }) {
  const [stats, setStats] = useState(null);
  const [lista, setLista] = useState(null);
  const [erro, setErro] = useState('');
  const [busca, setBusca] = useState(filtros.q);

  useEffect(() => {
    estatisticas().then(setStats).catch(tratarErro);
  }, [tratarErro]);

  useEffect(() => {
    let ativo = true;
    setErro('');
    listarLeads(filtros)
      .then((r) => ativo && setLista(r))
      .catch((err) => {
        try {
          tratarErro(err);
        } catch (e) {
          if (ativo) setErro(e.message);
        }
      });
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

  const filtrar = (campo, valor) => setFiltros((f) => ({ ...f, [campo]: valor, pagina: 1 }));
  const temFiltro = filtros.q || filtros.status || filtros.de || filtros.ate;
  const { pagina, ...filtroCsv } = filtros;

  return (
    <main className="wrap admin">
      <div className="indicadores">
        <Indicador rotulo="Total de leads" valor={stats?.total} />
        <Indicador rotulo="Hoje" valor={stats?.hoje} />
        <Indicador rotulo="Últimos 7 dias" valor={stats?.ultimos7Dias} />
        <Indicador rotulo="Convertidos" valor={stats?.porStatus.convertido} />
      </div>
      {stats && (
        <div className="admin-status-resumo">
          {Object.entries(STATUS).map(([k, rotulo]) => (
            <button
              key={k}
              className={`chip ${filtros.status === k ? 'ativo' : ''}`}
              onClick={() => filtrar('status', filtros.status === k ? '' : k)}
            >
              {rotulo} · {stats.porStatus[k]}
            </button>
          ))}
        </div>
      )}

      <section className="card admin-lista">
        <div className="admin-filtros">
          <label className="field admin-busca">
            <span>Buscar</span>
            <input
              type="search"
              placeholder="Nome, e-mail, WhatsApp ou empresa"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Status</span>
            <select value={filtros.status} onChange={(e) => filtrar('status', e.target.value)}>
              <option value="">Todos</option>
              {Object.entries(STATUS).map(([k, rotulo]) => (
                <option key={k} value={k}>
                  {rotulo}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>De</span>
            <input type="date" value={filtros.de} max={filtros.ate || undefined} onChange={(e) => filtrar('de', e.target.value)} />
          </label>
          <label className="field">
            <span>Até</span>
            <input type="date" value={filtros.ate} min={filtros.de || undefined} onChange={(e) => filtrar('ate', e.target.value)} />
          </label>
        </div>
        <div className="admin-barra">
          <span className="dica">
            {lista ? `${lista.total} lead${lista.total === 1 ? '' : 's'}${temFiltro ? ' no filtro' : ''}` : 'Carregando…'}
          </span>
          <div className="admin-barra-acoes">
            {temFiltro && (
              <button
                className="btn-sec btn-pequeno"
                onClick={() => {
                  setBusca('');
                  setFiltros(FILTROS_INICIAIS);
                }}
              >
                Limpar filtros
              </button>
            )}
            <a className="btn-sec btn-pequeno" href={urlCsv(filtroCsv)} download>
              ⬇ Exportar CSV
            </a>
          </div>
        </div>

        {erro && (
          <ul className="erros" role="alert">
            <li>{erro}</li>
          </ul>
        )}

        {lista && lista.itens.length === 0 && (
          <p className="admin-vazio">{temFiltro ? 'Nenhum lead encontrado com esses filtros.' : 'Nenhum lead ainda.'}</p>
        )}

        {lista && lista.itens.length > 0 && (
          <div className="tabela-scroll">
            <table className="admin-tabela">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Nome</th>
                  <th>Empresa</th>
                  <th>Segmento</th>
                  <th>WhatsApp</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {lista.itens.map((l) => (
                  <tr key={l.id} onClick={() => onAbrir(l.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onAbrir(l.id)}>
                    <td data-rotulo="Data">{formatarData(l.criadoEm)}</td>
                    <td data-rotulo="Nome">
                      <strong>{l.nome}</strong>
                      <small>{l.email}</small>
                    </td>
                    <td data-rotulo="Empresa">{l.empresa}</td>
                    <td data-rotulo="Segmento">{l.segmento || '—'}</td>
                    <td data-rotulo="WhatsApp">
                      <a href={linkWhatsApp(l.whatsapp)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
                        {l.whatsapp}
                      </a>
                    </td>
                    <td data-rotulo="Status">
                      <span className={`status status-${l.status}`}>{STATUS[l.status]}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {lista && lista.paginas > 1 && (
          <div className="admin-paginacao">
            <button className="btn-sec btn-pequeno" disabled={lista.pagina <= 1} onClick={() => setFiltros((f) => ({ ...f, pagina: lista.pagina - 1 }))}>
              ← Anterior
            </button>
            <span>
              Página {lista.pagina} de {lista.paginas}
            </span>
            <button className="btn-sec btn-pequeno" disabled={lista.pagina >= lista.paginas} onClick={() => setFiltros((f) => ({ ...f, pagina: lista.pagina + 1 }))}>
              Próxima →
            </button>
          </div>
        )}
      </section>
    </main>
  );
}

function Indicador({ rotulo, valor }) {
  return (
    <div className="indicador">
      <small>{rotulo}</small>
      <strong>{valor ?? '…'}</strong>
    </div>
  );
}
