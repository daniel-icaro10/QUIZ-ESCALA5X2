import { useCallback, useEffect, useState } from 'react';
import { NaoAutorizado, estatisticas, sair } from './api.js';
import { Icone } from './ui.jsx';
import Login from './Login.jsx';
import VisaoGeral from './VisaoGeral.jsx';
import Leads, { FILTROS_INICIAIS } from './Leads.jsx';
import DetalheLead from './DetalheLead.jsx';
import './admin.css';

// Rotas (sem react-router): /admin, /admin/leads e /admin/lead/<id>.
function lerRota() {
  const p = window.location.pathname.replace(/\/+$/, '');
  const m = p.match(/^\/admin\/lead\/([^/]+)$/);
  if (m) return { tela: 'lead', id: decodeURIComponent(m[1]) };
  if (p === '/admin/leads') return { tela: 'leads' };
  return { tela: 'visao' };
}
const caminho = ({ tela, id }) =>
  tela === 'lead' ? `/admin/lead/${encodeURIComponent(id)}` : tela === 'leads' ? '/admin/leads' : '/admin';

export default function Admin() {
  const [sessao, setSessao] = useState('verificando'); // verificando | fora | dentro
  const [rota, setRota] = useState(lerRota);
  const [filtros, setFiltros] = useState(FILTROS_INICIAIS);
  const [stats, setStats] = useState(null);

  const tratarErro = useCallback((err) => {
    if (err instanceof NaoAutorizado) setSessao('fora');
    else throw err;
  }, []);

  const recarregarStats = useCallback(
    () =>
      estatisticas()
        .then((s) => {
          setStats(s);
          setSessao('dentro');
        })
        .catch((err) => (err instanceof NaoAutorizado ? setSessao('fora') : setSessao('dentro'))),
    []
  );

  useEffect(() => {
    recarregarStats();
    const aoVoltar = () => setRota(lerRota());
    window.addEventListener('popstate', aoVoltar);
    return () => window.removeEventListener('popstate', aoVoltar);
  }, [recarregarStats]);

  const navegar = useCallback((nova) => {
    window.history.pushState(null, '', caminho(nova));
    setRota(nova);
    window.scrollTo({ top: 0 });
  }, []);

  /** Abre a lista já filtrada (usado pelos atalhos da visão geral). */
  const verLeads = useCallback(
    (extra = {}) => {
      setFiltros({ ...FILTROS_INICIAIS, ...extra });
      navegar({ tela: 'leads' });
    },
    [navegar]
  );

  const encerrar = async () => {
    await sair().catch(() => {});
    setStats(null);
    setSessao('fora');
  };

  if (sessao === 'verificando') return <div className="adm-inicio" aria-busy="true" />;
  if (sessao === 'fora') return <Login onEntrar={recarregarStats} />;

  const link = (destino, icone, rotulo, extra) => (
    <a
      href={caminho(destino)}
      className={`adm-nav-item ${rota.tela === destino.tela || (destino.tela === 'leads' && rota.tela === 'lead') ? 'ativo' : ''}`}
      onClick={(e) => {
        e.preventDefault();
        if (destino.tela === 'leads') verLeads();
        else navegar(destino);
      }}
    >
      <Icone nome={icone} />
      <span>{rotulo}</span>
      {extra}
    </a>
  );

  return (
    <div className="adm">
      <aside className="adm-lateral">
        <a className="adm-marca" href="/admin" onClick={(e) => { e.preventDefault(); navegar({ tela: 'visao' }); }}>
          <span className="adm-marca-icone">ED</span>
          <span>
            Equipe<b>em</b>Dia
            <small>Painel de leads</small>
          </span>
        </a>
        <nav className="adm-nav">
          {link({ tela: 'visao' }, 'painel', 'Visão geral')}
          {link(
            { tela: 'leads' },
            'leads',
            'Leads',
            stats?.porStatus.novo > 0 && (
              <span className="adm-nav-contador" title={`${stats.porStatus.novo} aguardando contato`}>
                {stats.porStatus.novo}
              </span>
            )
          )}
        </nav>
        <button className="adm-sair" onClick={encerrar}>
          <Icone nome="sair" />
          <span>Sair</span>
        </button>
      </aside>

      <main className="adm-conteudo">
        {rota.tela === 'visao' && (
          <VisaoGeral stats={stats} recarregar={recarregarStats} verLeads={verLeads} abrirLead={(id) => navegar({ tela: 'lead', id })} tratarErro={tratarErro} />
        )}
        {rota.tela === 'leads' && (
          <Leads filtros={filtros} setFiltros={setFiltros} stats={stats} abrirLead={(id) => navegar({ tela: 'lead', id })} tratarErro={tratarErro} />
        )}
        {rota.tela === 'lead' && (
          <DetalheLead
            key={rota.id}
            id={rota.id}
            onVoltar={() => navegar({ tela: 'leads' })}
            aoMudar={recarregarStats}
            tratarErro={tratarErro}
          />
        )}
      </main>
    </div>
  );
}
