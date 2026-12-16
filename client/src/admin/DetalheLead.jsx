import { useEffect, useRef, useState } from 'react';
import { STATUS, atualizarLead, formatarData, linkWhatsApp, obterLead } from './api.js';
import { Avatar, Carregando, Icone, IconeWhatsApp, tempoRelativo } from './ui.jsx';
import { DIAS } from '../utils/dias.js';

const ESTRATEGIA = {
  manter_cobertura: 'Manter a cobertura (contratar se precisar)',
  manter_quadro: 'Manter o quadro atual',
};

function mensagemWhatsApp(lead) {
  const primeiro = lead.nome.split(' ')[0];
  return `Olá, ${primeiro}! Aqui é da Equipe em Dia. Vi que você montou a escala 5x2 da ${lead.empresa} no nosso quiz. Posso te ajudar a colocar em prática?`;
}

export default function DetalheLead({ id, onVoltar, aoMudar, tratarErro }) {
  const [lead, setLead] = useState(null);
  const [erro, setErro] = useState('');
  const [notas, setNotas] = useState('');
  const [estadoNotas, setEstadoNotas] = useState('salvo'); // salvo | editando | salvando | erro
  const [salvandoStatus, setSalvandoStatus] = useState(false);
  const [aviso, setAviso] = useState(null);
  const [sugerirContato, setSugerirContato] = useState(false);
  const notasSalvas = useRef('');

  const mostrarAviso = (texto, tipo = 'ok') => {
    setAviso({ texto, tipo });
    clearTimeout(mostrarAviso.t);
    mostrarAviso.t = setTimeout(() => setAviso(null), 2600);
  };

  const lidarErro = (err, alvo) => {
    try {
      tratarErro(err);
    } catch (e) {
      alvo(e.message);
    }
  };

  useEffect(() => {
    obterLead(id)
      .then((l) => {
        setLead(l);
        setNotas(l.notas);
        notasSalvas.current = l.notas;
      })
      .catch((err) => lidarErro(err, setErro));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Notas salvam sozinhas 1 s depois que a pessoa para de digitar.
  useEffect(() => {
    if (!lead || notas === notasSalvas.current) return;
    setEstadoNotas('editando');
    const t = setTimeout(() => salvarNotas(notas), 1000);
    return () => clearTimeout(t);
  }, [notas]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ao sair da tela (voltar, trocar de lead), salva o que ainda não foi salvo.
  const notasAtuais = useRef(notas);
  notasAtuais.current = notas;
  useEffect(
    () => () => {
      if (notasAtuais.current !== notasSalvas.current) atualizarLead(id, { notas: notasAtuais.current }).catch(() => {});
    },
    [id]
  );

  const salvarNotas = async (texto) => {
    setEstadoNotas('salvando');
    try {
      await atualizarLead(id, { notas: texto });
      notasSalvas.current = texto;
      setEstadoNotas((e) => (e === 'salvando' ? 'salvo' : e));
    } catch (err) {
      setEstadoNotas('erro');
      lidarErro(err, (m) => mostrarAviso(m, 'erro'));
    }
  };

  const mudarStatus = async (status) => {
    if (status === lead.status) return;
    const anterior = lead.status;
    setLead((l) => ({ ...l, status }));
    setSalvandoStatus(true);
    setSugerirContato(false);
    try {
      const atualizado = await atualizarLead(id, { status });
      setLead((l) => ({ ...l, status: atualizado.status }));
      mostrarAviso(`Status alterado para “${STATUS[status]}”`);
      aoMudar?.();
    } catch (err) {
      setLead((l) => ({ ...l, status: anterior }));
      lidarErro(err, (m) => mostrarAviso(m, 'erro'));
    } finally {
      setSalvandoStatus(false);
    }
  };

  const copiar = async (texto, rotulo) => {
    try {
      await navigator.clipboard.writeText(texto);
      mostrarAviso(`${rotulo} copiado`);
    } catch {
      mostrarAviso('Não foi possível copiar', 'erro');
    }
  };

  const voltar = (
    <button className="adm-voltar" onClick={onVoltar}>
      <Icone nome="voltar" tamanho={16} /> Leads
    </button>
  );

  if (erro) {
    return (
      <>
        {voltar}
        <div className="adm-cartao adm-vazio">
          <span className="adm-vazio-icone"><Icone nome="fechar" tamanho={22} /></span>
          <strong>Não foi possível abrir este lead</strong>
          <p>{erro}</p>
        </div>
      </>
    );
  }
  if (!lead) {
    return (
      <>
        {voltar}
        <div className="adm-cartao">
          <Carregando linhas={4} />
        </div>
      </>
    );
  }

  const { config = {}, resumo = {} } = lead;
  const wa = linkWhatsApp(lead.whatsapp);
  const waComTexto = wa && `${wa}?text=${encodeURIComponent(mensagemWhatsApp(lead))}`;

  return (
    <>
      {voltar}

      <section className="adm-cartao lead-hero">
        <div className="lead-hero-id">
          <Avatar nome={lead.nome} tamanho={64} />
          <div>
            <h1>{lead.nome}</h1>
            <p>
              <Icone nome="predio" tamanho={15} /> {lead.empresa}
              {lead.segmento && <span className="lead-hero-segmento">{lead.segmento}</span>}
            </p>
            <p className="lead-hero-quando" title={formatarData(lead.criadoEm)}>
              <Icone nome="relogio" tamanho={15} />
              <span>
                Respondeu o quiz {tempoRelativo(lead.criadoEm)} · {formatarData(lead.criadoEm)}
              </span>
            </p>
          </div>
        </div>
        <div className="lead-hero-acoes">
          {waComTexto && (
            <a
              className="adm-btn adm-btn-whatsapp"
              href={waComTexto}
              target="_blank"
              rel="noreferrer"
              onClick={() => lead.status === 'novo' && setSugerirContato(true)}
            >
              <IconeWhatsApp /> Chamar no WhatsApp
            </a>
          )}
          <a className="adm-btn" href={`mailto:${lead.email}`}>
            <Icone nome="email" /> Enviar e-mail
          </a>
        </div>
      </section>

      {sugerirContato && (
        <div className="lead-sugestao" role="status">
          <span>Já chamou {lead.nome.split(' ')[0]}? Atualize o status para acompanhar o funil.</span>
          <div>
            <button className="adm-btn adm-btn-primario" onClick={() => mudarStatus('em_contato')}>
              Marcar como “Em contato”
            </button>
            <button className="adm-link" onClick={() => setSugerirContato(false)}>
              Agora não
            </button>
          </div>
        </div>
      )}

      <div className="lead-grade">
        <div className="lead-principal">
          <section className="adm-cartao">
            <div className="adm-cartao-topo">
              <div>
                <h2>Escala proposta</h2>
                <p>O que o quiz calculou para a {lead.empresa}</p>
              </div>
            </div>
            <Comparacao resumo={resumo} />
          </section>

          <section className="adm-cartao">
            <div className="adm-cartao-topo">
              <div>
                <h2>Funcionamento</h2>
                <p>Respostas do quiz sobre a operação</p>
              </div>
            </div>
            <div className="semana-chips" aria-label="Dias de funcionamento">
              {DIAS.map((d, i) => {
                const aberto = config.diasAbertos?.includes(i);
                const pico = config.diasPico?.includes(i);
                return (
                  <span key={d} className={`dia-chip ${aberto ? 'aberto' : 'fechado'} ${pico ? 'pico' : ''}`}>
                    <strong>{d}</strong>
                    <small>{!aberto ? 'fechado' : pico ? 'pico' : 'aberto'}</small>
                  </span>
                );
              })}
            </div>
            <p className="semana-legenda">
              <span><i className="leg aberto" /> aberto</span>
              <span><i className="leg pico" /> maior movimento</span>
              <span><i className="leg fechado" /> fechado</span>
            </p>
            <dl className="ficha">
              <div>
                <dt>Horário</dt>
                <dd>{config.abertura && config.fechamento ? `${config.abertura} às ${config.fechamento}` : '—'}</dd>
              </div>
              <div>
                <dt>Jornada</dt>
                <dd>
                  {config.jornadaAtual ? `${config.jornadaAtual}h` : '—'} → {config.jornadaSemanal ? `${config.jornadaSemanal}h` : '—'} semanais
                </dd>
              </div>
              <div>
                <dt>Estratégia</dt>
                <dd>{ESTRATEGIA[config.estrategia] || config.estrategia || '—'}</dd>
              </div>
              <div>
                <dt>Folga em domingo</dt>
                <dd>{config.regraDomingo === false ? 'Não exigir' : 'Pelo menos 1 a cada 3 semanas'}</dd>
              </div>
              <div>
                <dt>Semanas geradas</dt>
                <dd>{config.semanas ?? '—'}</dd>
              </div>
            </dl>
          </section>

          {config.setores?.length > 0 && (
            <section className="adm-cartao sem-padding">
              <div className="adm-cartao-topo pad">
                <div>
                  <h2>Setores</h2>
                  <p>
                    {config.setores.length} setor{config.setores.length === 1 ? '' : 'es'} informado{config.setores.length === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
              <div className="tabela-rolagem">
                <table className="tabela-simples">
                  <thead>
                    <tr>
                      <th>Setor</th>
                      <th className="num">Pessoas</th>
                      <th className="num">Em 6x1</th>
                      <th className="num">Mínimo/dia</th>
                      <th>Nomes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {config.setores.map((s, i) => (
                      <tr key={i}>
                        <td><strong>{s.nome}</strong></td>
                        <td className="num">{s.total}</td>
                        <td className="num">{s.em6x1}</td>
                        <td className="num">{s.minimoPorDia || '—'}</td>
                        <td className="nomes">{s.nomes?.length ? s.nomes.join(', ') : <span className="mudo">não informados</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>

        <aside className="lead-lateral">
          <section className="adm-cartao">
            <h2 className="titulo-pequeno">Status</h2>
            <div className="status-opcoes" role="radiogroup" aria-label="Status do lead">
              {Object.entries(STATUS).map(([k, rotulo]) => (
                <button
                  key={k}
                  role="radio"
                  aria-checked={lead.status === k}
                  className={`status-opcao opcao-${k} ${lead.status === k ? 'ativa' : ''}`}
                  disabled={salvandoStatus}
                  onClick={() => mudarStatus(k)}
                >
                  <i className={`status-ponto ponto-${k}`} />
                  {rotulo}
                  {lead.status === k && <Icone nome="check" tamanho={16} />}
                </button>
              ))}
            </div>
          </section>

          <section className="adm-cartao">
            <h2 className="titulo-pequeno">Contato</h2>
            <ul className="contato-lista">
              <li>
                <Icone nome="email" />
                <a href={`mailto:${lead.email}`}>{lead.email}</a>
                <button className="adm-btn-icone" onClick={() => copiar(lead.email, 'E-mail')} title="Copiar e-mail" aria-label="Copiar e-mail">
                  <Icone nome="copiar" tamanho={16} />
                </button>
              </li>
              <li>
                <IconeWhatsApp />
                {wa ? (
                  <a href={wa} target="_blank" rel="noreferrer">
                    {lead.whatsapp}
                  </a>
                ) : (
                  <span>{lead.whatsapp || '—'}</span>
                )}
                <button className="adm-btn-icone" onClick={() => copiar(lead.whatsapp, 'WhatsApp')} title="Copiar WhatsApp" aria-label="Copiar WhatsApp">
                  <Icone nome="copiar" tamanho={16} />
                </button>
              </li>
            </ul>
          </section>

          <section className="adm-cartao">
            <div className="notas-topo">
              <h2 className="titulo-pequeno">Notas</h2>
              <span className={`notas-estado ${estadoNotas}`} aria-live="polite">
                {estadoNotas === 'salvando' && 'Salvando…'}
                {estadoNotas === 'salvo' && notasSalvas.current && (
                  <>
                    <Icone nome="check" tamanho={14} /> Salvo
                  </>
                )}
                {estadoNotas === 'editando' && 'Editando…'}
                {estadoNotas === 'erro' && 'Não salvou'}
              </span>
            </div>
            <textarea
              className="notas-campo"
              rows={7}
              maxLength={5000}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              onBlur={() => notas !== notasSalvas.current && salvarNotas(notas)}
              placeholder="Ex.: liguei dia 15, pediu proposta para 3 lojas. Retornar na sexta."
            />
            <p className="notas-dica">Salva sozinho enquanto você digita.</p>
          </section>
        </aside>
      </div>

      {aviso && (
        <div className={`toast ${aviso.tipo}`} role="status">
          <Icone nome={aviso.tipo === 'erro' ? 'fechar' : 'check'} tamanho={16} />
          {aviso.texto}
        </div>
      )}
    </>
  );
}

/** Antes (6x1) × depois (5x2), em barras na mesma escala. */
function Comparacao({ resumo }) {
  const { atual, em6x1, quadro, contratacoes } = resumo;
  if (atual == null || quadro == null) return <p className="mudo">Resumo indisponível.</p>;
  const maior = Math.max(atual, quadro, 1);
  return (
    <div className="comparacao">
      <div className="comparacao-linha">
        <span className="comparacao-rotulo">
          Hoje <small>{em6x1 != null && em6x1 !== atual ? `${em6x1} de ${atual} em 6x1` : 'em 6x1'}</small>
        </span>
        <span className="comparacao-trilho">
          <span className="comparacao-barra antes" style={{ width: `${(atual / maior) * 100}%` }} />
        </span>
        <strong>{atual}</strong>
      </div>
      <div className="comparacao-linha">
        <span className="comparacao-rotulo">
          Na 5x2 <small>quadro recomendado</small>
        </span>
        <span className="comparacao-trilho">
          <span className="comparacao-barra depois" style={{ width: `${(quadro / maior) * 100}%` }} />
        </span>
        <strong>{quadro}</strong>
      </div>
      <div className={`comparacao-destaque ${contratacoes > 0 ? 'contratar' : ''}`}>
        <Icone nome="equipe" tamanho={20} />
        {contratacoes > 0 ? (
          <span>
            Precisa contratar <strong>{contratacoes} pessoa{contratacoes === 1 ? '' : 's'}</strong> para manter a cobertura. Bom gancho para a conversa.
          </span>
        ) : (
          <span>Consegue migrar para a 5x2 <strong>sem contratar</strong>.</span>
        )}
      </div>
    </div>
  );
}
