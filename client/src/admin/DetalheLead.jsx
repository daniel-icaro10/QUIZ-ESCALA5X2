import { useEffect, useState } from 'react';
import { STATUS, atualizarLead, formatarData, linkWhatsApp, obterLead } from './api.js';
import { DIAS_LONGOS } from '../utils/dias.js';

const ESTRATEGIA = {
  manter_cobertura: 'Manter a cobertura (contratar se precisar)',
  manter_quadro: 'Manter o quadro atual',
};

const listaDias = (dias) => (dias?.length ? dias.map((d) => DIAS_LONGOS[d]).join(', ') : '—');

export default function DetalheLead({ id, onVoltar, tratarErro }) {
  const [lead, setLead] = useState(null);
  const [erro, setErro] = useState('');
  const [status, setStatus] = useState('novo');
  const [notas, setNotas] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    obterLead(id)
      .then((l) => {
        setLead(l);
        setStatus(l.status);
        setNotas(l.notas);
      })
      .catch((err) => {
        try {
          tratarErro(err);
        } catch (e) {
          setErro(e.message);
        }
      });
  }, [id, tratarErro]);

  const salvar = async (campos) => {
    setSalvando(true);
    setAviso('');
    try {
      const atualizado = await atualizarLead(id, campos);
      setLead(atualizado);
      setAviso('Salvo ✓');
    } catch (err) {
      if (campos.status) setStatus(lead.status); // volta o select se não salvou
      try {
        tratarErro(err);
      } catch (e) {
        setAviso(e.message);
      }
    } finally {
      setSalvando(false);
    }
  };

  const voltar = (
    <button className="btn-sec btn-pequeno" onClick={onVoltar}>
      ← Voltar para a lista
    </button>
  );

  if (erro) {
    return (
      <main className="wrap admin">
        {voltar}
        <ul className="erros" role="alert">
          <li>{erro}</li>
        </ul>
      </main>
    );
  }
  if (!lead) return <p className="wrap admin-carregando">Carregando…</p>;

  const { config = {}, resumo = {} } = lead;
  const whatsapp = linkWhatsApp(lead.whatsapp);
  const notasMudaram = notas !== lead.notas;

  return (
    <main className="wrap admin">
      {voltar}

      <div className="admin-cabecalho">
        <div>
          <h1>{lead.nome}</h1>
          <p className="sub">
            {lead.empresa}
            {lead.segmento && ` · ${lead.segmento}`} · chegou em {formatarData(lead.criadoEm)}
          </p>
        </div>
        <span className={`status status-${lead.status}`}>{STATUS[lead.status]}</span>
      </div>

      <div className="admin-detalhe">
        <section className="card">
          <h3>Contato</h3>
          <dl className="admin-dados">
            <dt>E-mail</dt>
            <dd>
              <a href={`mailto:${lead.email}`}>{lead.email}</a>
            </dd>
            <dt>WhatsApp</dt>
            <dd>{lead.whatsapp}</dd>
          </dl>
          {whatsapp && (
            <a className="btn admin-whatsapp" href={whatsapp} target="_blank" rel="noreferrer">
              Abrir no WhatsApp
            </a>
          )}
        </section>

        <section className="card">
          <h3>Acompanhamento</h3>
          <label className="field">
            <span>Status</span>
            <select
              value={status}
              disabled={salvando}
              onChange={(e) => {
                setStatus(e.target.value);
                salvar({ status: e.target.value });
              }}
            >
              {Object.entries(STATUS).map(([k, rotulo]) => (
                <option key={k} value={k}>
                  {rotulo}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Notas</span>
            <textarea
              rows={5}
              maxLength={5000}
              value={notas}
              onChange={(e) => {
                setNotas(e.target.value);
                setAviso('');
              }}
              placeholder="Ex.: liguei dia 15, pediu proposta para 3 lojas"
            />
          </label>
          <div className="admin-salvar">
            <button className="btn-sec btn-pequeno" disabled={salvando || !notasMudaram} onClick={() => salvar({ notas })}>
              {salvando ? 'Salvando…' : 'Salvar notas'}
            </button>
            {aviso && <span className="dica">{aviso}</span>}
          </div>
        </section>
      </div>

      <h2 className="admin-secao">Resumo da escala</h2>
      <div className="indicadores">
        <Indicador rotulo="Equipe atual" valor={resumo.atual} />
        <Indicador rotulo="Em 6x1" valor={resumo.em6x1} />
        <Indicador rotulo="Quadro em 5x2" valor={resumo.quadro} />
        <Indicador rotulo="Contratações" valor={resumo.contratacoes} destaque={resumo.contratacoes > 0} />
      </div>

      <h2 className="admin-secao">Respostas do quiz</h2>
      <section className="card">
        <dl className="admin-dados">
          <dt>Dias de funcionamento</dt>
          <dd>{listaDias(config.diasAbertos)}</dd>
          <dt>Dias de maior movimento</dt>
          <dd>{listaDias(config.diasPico)}</dd>
          <dt>Horário</dt>
          <dd>{config.abertura && config.fechamento ? `${config.abertura} às ${config.fechamento}` : '—'}</dd>
          <dt>Jornada atual</dt>
          <dd>{config.jornadaAtual ? `${config.jornadaAtual}h semanais` : '—'}</dd>
          <dt>Jornada na 5x2</dt>
          <dd>{config.jornadaSemanal ? `${config.jornadaSemanal}h semanais` : '—'}</dd>
          <dt>Estratégia</dt>
          <dd>{ESTRATEGIA[config.estrategia] || config.estrategia || '—'}</dd>
          <dt>Folga em domingo</dt>
          <dd>{config.regraDomingo === false ? 'Não exigir' : 'Pelo menos 1 a cada 3 semanas'}</dd>
          <dt>Semanas geradas</dt>
          <dd>{config.semanas ?? '—'}</dd>
        </dl>

        {config.setores?.length > 0 && (
          <div className="tabela-scroll">
            <table className="admin-tabela admin-setores">
              <thead>
                <tr>
                  <th>Setor</th>
                  <th>Total</th>
                  <th>Em 6x1</th>
                  <th>Mínimo por dia</th>
                  <th>Nomes informados</th>
                </tr>
              </thead>
              <tbody>
                {config.setores.map((s, i) => (
                  <tr key={i}>
                    <td data-rotulo="Setor">
                      <strong>{s.nome}</strong>
                    </td>
                    <td data-rotulo="Total">{s.total}</td>
                    <td data-rotulo="Em 6x1">{s.em6x1}</td>
                    <td data-rotulo="Mínimo por dia">{s.minimoPorDia || '—'}</td>
                    <td data-rotulo="Nomes">{s.nomes?.length ? s.nomes.join(', ') : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

function Indicador({ rotulo, valor, destaque }) {
  return (
    <div className={`indicador ${destaque ? 'destaque' : ''}`}>
      <small>{rotulo}</small>
      <strong>{valor ?? '—'}</strong>
    </div>
  );
}
