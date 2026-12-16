import { useEffect, useState } from 'react';
import { STATUS, linkWhatsApp, listarLeads } from './api.js';
import { Avatar, Carregando, Icone, IconeWhatsApp, numero, porcento, tempoRelativo } from './ui.jsx';
import GraficoDias from './GraficoDias.jsx';

const hojeExtenso = () =>
  new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: 'numeric', month: 'long' });

export default function VisaoGeral({ stats, recarregar, verLeads, abrirLead, tratarErro }) {
  const [aguardando, setAguardando] = useState(null);
  const [atualizando, setAtualizando] = useState(false);

  const carregarAguardando = () =>
    listarLeads({ status: 'novo', porPagina: 6 })
      .then(setAguardando)
      .catch(tratarErro);

  useEffect(() => {
    carregarAguardando();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const atualizar = async () => {
    setAtualizando(true);
    await Promise.all([recarregar(), carregarAguardando()]);
    setAtualizando(false);
  };

  return (
    <>
      <header className="adm-cabecalho">
        <div>
          <p className="adm-sobretitulo">{hojeExtenso()}</p>
          <h1>Visão geral</h1>
        </div>
        <div className="adm-cabecalho-acoes">
          <button className="adm-btn" onClick={atualizar} disabled={atualizando}>
            {atualizando ? 'Atualizando…' : 'Atualizar'}
          </button>
          <button className="adm-btn adm-btn-primario" onClick={() => verLeads()}>
            <Icone nome="leads" /> Ver todos os leads
          </button>
        </div>
      </header>

      {!stats ? (
        <div className="adm-cartao">
          <Carregando linhas={4} />
        </div>
      ) : (
        <>
          <div className="kpis">
            <Kpi icone="leads" tom="azul" rotulo="Total de leads" valor={numero(stats.total)} rodape="desde o início" onClick={() => verLeads()} />
            <Kpi icone="hoje" tom="verde" rotulo="Hoje" valor={numero(stats.hoje)} rodape="desde 00h (Brasília)" />
            <Kpi
              icone="calendario"
              tom="roxo"
              rotulo="Últimos 7 dias"
              valor={numero(stats.ultimos7Dias)}
              rodape={<Variacao atual={stats.ultimos7Dias} anterior={stats.semanaAnterior} />}
            />
            <Kpi
              icone="alvo"
              tom="laranja"
              rotulo="Taxa de conversão"
              valor={porcento(stats.taxaConversao)}
              rodape={`${numero(stats.porStatus.convertido)} convertido${stats.porStatus.convertido === 1 ? '' : 's'}`}
              onClick={() => verLeads({ status: 'convertido' })}
            />
          </div>

          <div className="adm-grade-2">
            <section className="adm-cartao">
              <div className="adm-cartao-topo">
                <div>
                  <h2>Leads por dia</h2>
                  <p>Últimos 30 dias · {numero(stats.porDia.reduce((t, d) => t + d.n, 0))} leads</p>
                </div>
              </div>
              <GraficoDias dados={stats.porDia} />
            </section>

            <section className="adm-cartao">
              <div className="adm-cartao-topo">
                <div>
                  <h2>Funil de atendimento</h2>
                  <p>Clique numa etapa para ver os leads</p>
                </div>
              </div>
              <Funil porStatus={stats.porStatus} total={stats.total} aoEscolher={(status) => verLeads({ status })} />
            </section>
          </div>
        </>
      )}

      <section className="adm-cartao">
        <div className="adm-cartao-topo">
          <div>
            <h2>
              <Icone nome="sino" /> Aguardando primeiro contato
            </h2>
            <p>Leads com status “Novo”, do mais recente ao mais antigo</p>
          </div>
          {aguardando?.total > 0 && (
            <button className="adm-link" onClick={() => verLeads({ status: 'novo' })}>
              Ver todos ({aguardando.total}) <Icone nome="seta" tamanho={16} />
            </button>
          )}
        </div>

        {!aguardando ? (
          <Carregando />
        ) : aguardando.itens.length === 0 ? (
          <div className="adm-vazio">
            <span className="adm-vazio-icone"><Icone nome="check" tamanho={22} /></span>
            <strong>Tudo em dia!</strong>
            <p>Nenhum lead esperando o primeiro contato.</p>
          </div>
        ) : (
          <ul className="fila">
            {aguardando.itens.map((l) => {
              const wa = linkWhatsApp(l.whatsapp);
              return (
                <li key={l.id}>
                  <button className="fila-lead" onClick={() => abrirLead(l.id)}>
                    <Avatar nome={l.nome} />
                    <span className="fila-texto">
                      <strong>{l.nome}</strong>
                      <small>
                        {l.empresa}
                        {l.segmento && ` · ${l.segmento}`}
                      </small>
                    </span>
                    <span className="fila-tempo" title={new Date(l.criadoEm).toLocaleString('pt-BR')}>
                      {tempoRelativo(l.criadoEm)}
                    </span>
                  </button>
                  {wa && (
                    <a className="adm-btn-icone whatsapp" href={wa} target="_blank" rel="noreferrer" title={`Chamar ${l.nome} no WhatsApp`} aria-label={`Chamar ${l.nome} no WhatsApp`}>
                      <IconeWhatsApp />
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}

function Kpi({ icone, tom, rotulo, valor, rodape, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className={`kpi ${onClick ? 'clicavel' : ''}`} onClick={onClick}>
      <span className={`kpi-icone tom-${tom}`}>
        <Icone nome={icone} tamanho={20} />
      </span>
      <span className="kpi-rotulo">{rotulo}</span>
      <strong className="kpi-valor">{valor}</strong>
      <span className="kpi-rodape">{rodape}</span>
    </Tag>
  );
}

/** Comparação com a semana anterior: seta + texto (nunca só a cor). */
function Variacao({ atual, anterior }) {
  if (!anterior) return <span>{atual ? 'sem dados da semana anterior' : 'nenhum lead na semana'}</span>;
  const diff = (atual - anterior) / anterior;
  if (Math.abs(diff) < 0.005) return <span className="variacao igual">igual à semana anterior</span>;
  const sobe = diff > 0;
  return (
    <span className={`variacao ${sobe ? 'sobe' : 'desce'}`}>
      <Icone nome={sobe ? 'sobe' : 'desce'} tamanho={14} />
      {sobe ? '+' : '−'}
      {porcento(Math.abs(diff))} vs. semana anterior
    </span>
  );
}

function Funil({ porStatus, total, aoEscolher }) {
  const ordem = ['novo', 'em_contato', 'convertido', 'perdido'];
  const maior = Math.max(...ordem.map((s) => porStatus[s]), 1);
  return (
    <ul className="funil">
      {ordem.map((s) => (
        <li key={s}>
          <button onClick={() => aoEscolher(s)}>
            <span className="funil-linha">
              <span className="funil-nome">
                <i className={`status-ponto ponto-${s}`} />
                {STATUS[s]}
              </span>
              <span className="funil-numero">
                <strong>{numero(porStatus[s])}</strong>
                <small>{total ? porcento(porStatus[s] / total) : '0%'}</small>
              </span>
            </span>
            <span className="funil-trilho">
              <span className={`funil-barra barra-${s}`} style={{ width: `${(porStatus[s] / maior) * 100}%` }} />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
