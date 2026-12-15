import { useCallback, useEffect, useState } from 'react';
import { NaoAutorizado, estatisticas, sair } from './api.js';
import Login from './Login.jsx';
import Painel, { FILTROS_INICIAIS } from './Painel.jsx';
import DetalheLead from './DetalheLead.jsx';

// Rotas: /admin (painel) e /admin/lead/<id> (detalhe). Sem react-router.
const leadDaUrl = () => {
  const m = window.location.pathname.match(/^\/admin\/lead\/([^/]+)\/?$/);
  return m ? decodeURIComponent(m[1]) : null;
};

export default function Admin() {
  const [sessao, setSessao] = useState('verificando'); // verificando | fora | dentro
  const [leadId, setLeadId] = useState(leadDaUrl);
  const [filtros, setFiltros] = useState(FILTROS_INICIAIS);

  useEffect(() => {
    estatisticas()
      .then(() => setSessao('dentro'))
      .catch(() => setSessao('fora'));
    const aoVoltar = () => setLeadId(leadDaUrl());
    window.addEventListener('popstate', aoVoltar);
    return () => window.removeEventListener('popstate', aoVoltar);
  }, []);

  const navegar = useCallback((id) => {
    window.history.pushState(null, '', id ? `/admin/lead/${encodeURIComponent(id)}` : '/admin');
    setLeadId(id);
    window.scrollTo({ top: 0 });
  }, []);

  // Qualquer 401 no meio do uso (sessão expirada) volta para o login.
  const tratarErro = useCallback((err) => {
    if (err instanceof NaoAutorizado) setSessao('fora');
    else throw err;
  }, []);

  const encerrar = async () => {
    await sair().catch(() => {});
    setSessao('fora');
  };

  return (
    <>
      <header className="top no-print">
        <div className="wrap admin-topo">
          <a className="logo" href="/admin" onClick={(e) => { e.preventDefault(); navegar(null); }}>
            Equipe<span>em</span>Dia <small className="admin-selo">admin</small>
          </a>
          {sessao === 'dentro' && (
            <button className="btn-sec btn-pequeno" onClick={encerrar}>
              Sair
            </button>
          )}
        </div>
      </header>

      {sessao === 'verificando' && <p className="wrap admin-carregando">Carregando…</p>}
      {sessao === 'fora' && <Login onEntrar={() => setSessao('dentro')} />}
      {sessao === 'dentro' &&
        (leadId ? (
          <DetalheLead id={leadId} onVoltar={() => navegar(null)} tratarErro={tratarErro} />
        ) : (
          <Painel filtros={filtros} setFiltros={setFiltros} onAbrir={navegar} tratarErro={tratarErro} />
        ))}
    </>
  );
}
