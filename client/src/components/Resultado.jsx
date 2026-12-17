import { useState } from 'react';
import { DIAS, DIAS_LONGOS, ROTULOS } from '../utils/dias.js';
import { escalaParaCsv, baixarArquivo } from '../utils/csv.js';

const CURTOS = { T: 'T', F: 'F', X: '–' };
const WHATSAPP = '5562999616645';

export default function Resultado({ dados, onRecomecar }) {
  const { escala, empresa, lead } = dados;
  const [setorAtivo, setSetorAtivo] = useState(0);
  const { resumo, jornada } = escala;
  const primeiroNome = lead.nome.split(' ')[0];

  const regras = [
    { ok: escala.setores.every((s) => s.validacao.okSemana), texto: 'Máximo de 5 dias de trabalho por semana' },
    { ok: escala.setores.every((s) => s.validacao.okSeguidos), texto: 'Ninguém trabalha mais de 6 dias seguidos' },
  ];
  if (escala.regraDomingo) {
    regras.push({ ok: escala.setores.every((s) => s.validacao.okDomingo), texto: 'Folga em 1 domingo a cada 3 semanas' });
  }
  const okGeral = regras.every((r) => r.ok);

  const alertas = [
    ...escala.alertas,
    ...escala.setores.flatMap((s) => s.alertas.map((a) => (escala.setores.length > 1 ? `${s.nome}: ${a}` : a))),
  ];

  const baixarCsv = () => {
    const arquivo = `escala-5x2-${empresa.nome.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.csv`;
    baixarArquivo(escalaParaCsv(dados), arquivo);
  };

  const contratacoesDetalhe =
    resumo.contratacoes > 0
      ? 'para manter a cobertura de hoje'
      : resumo.recomendado > resumo.quadro
        ? `recomendado: +${resumo.recomendado - resumo.quadro} para manter a cobertura`
        : 'a equipe atual dá conta';

  return (
    <main className="resultado wrap">
      <section className="resultado-topo">
        <div>
          <h1>
            {primeiroNome}, esta é a escala 5x2 da <span className="hl">{empresa.nome}</span>
          </h1>
          <p className="resultado-meta">
            {escala.semanas} semanas · Funcionamento: {escala.diasAbertos.map((d) => DIAS[d]).join(', ')} · Jornada de{' '}
            {jornada.semanal}h semanais
          </p>
        </div>
        <div className="acoes-resultado no-print">
          <button className="btn" onClick={baixarCsv}>Baixar para Excel</button>
          <button className="btn-sec" onClick={() => window.print()}>Imprimir / PDF</button>
          <button className="btn-link" onClick={onRecomecar}>Refazer o quiz</button>
        </div>
      </section>

      <section className="resumo-card card">
        <div className="comparacao">
          <div className="comparacao-item">
            <small>Hoje</small>
            <strong>{resumo.atual}</strong>
            <span>{resumo.atual === 1 ? 'pessoa' : 'pessoas'}, {resumo.em6x1} em escala 6x1</span>
          </div>
          <div className="comparacao-seta" aria-hidden="true" />
          <div className="comparacao-item novo">
            <small>Na escala 5x2</small>
            <strong>{resumo.quadro}</strong>
            <span>{escala.estrategia === 'manter_cobertura' ? 'pessoas para manter a cobertura' : 'pessoas, mantendo o quadro atual'}</span>
          </div>
        </div>
        <div className="resumo-numeros">
          <div className={`numero ${resumo.contratacoes > 0 ? 'destaque' : ''}`}>
            <small>Contratações</small>
            <strong>{resumo.contratacoes > 0 ? `+${resumo.contratacoes}` : 'Nenhuma'}</strong>
            <span>{contratacoesDetalhe}</span>
          </div>
          <div className="numero">
            <small>Jornada diária</small>
            <strong>{jornada.diaria}</strong>
            <span>{jornada.intervalo ? `mais ${jornada.intervalo} min de intervalo` : 'sem intervalo obrigatório'}</span>
          </div>
        </div>
      </section>

      <section className="detalhes">
        <div className="card detalhe">
          <h3>Turnos sugeridos</h3>
          <ul className="turnos">
            {jornada.turnos.map((t) => (
              <li key={t.nome}>
                <span>{t.nome}</span>
                <strong>{t.inicio} às {t.fim}</strong>
              </li>
            ))}
          </ul>
        </div>
        <div className="card detalhe">
          <h3>Conferência das regras</h3>
          <ul className="checagem">
            {regras.map((r) => (
              <li key={r.texto} className={r.ok ? 'ok' : 'falha'}>
                <span className="marcador" aria-label={r.ok ? 'Atendida' : 'Não atendida'} />
                {r.texto}
              </li>
            ))}
          </ul>
          {!okGeral && <p className="dica">Algum ponto precisa de ajuste manual. Revise os destaques na escala abaixo.</p>}
        </div>
      </section>

      {alertas.length > 0 && (
        <section className="alertas">
          <h3>Pontos de atenção</h3>
          <ul>
            {alertas.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="escala-bloco">
        <div className="escala-bloco-topo">
          <h2>Escala por semana</h2>
          <Legenda />
        </div>

        {escala.setores.length > 1 && (
          <nav className="abas no-print" aria-label="Setores">
            {escala.setores.map((s, i) => (
              <button key={s.nome + i} className={i === setorAtivo ? 'ativo' : ''} onClick={() => setSetorAtivo(i)}>
                {s.nome} <small>{s.quadro}</small>
              </button>
            ))}
          </nav>
        )}

        {escala.setores.map((setor, i) => (
          <Setor key={setor.nome + i} setor={setor} escala={escala} oculto={i !== setorAtivo} varios={escala.setores.length > 1} />
        ))}
      </section>

      <section className="cta-final card no-print">
        <h3>Quer ajuda para implantar essa escala?</h3>
        <p>
          Nossa equipe pode revisar com você a convenção coletiva do seu sindicato, o acordo de compensação e a
          comunicação com os colaboradores.
        </p>
        <a
          className="btn btn-whatsapp"
          href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(
            `Olá! Sou ${lead.nome}, da ${empresa.nome}. Montei a escala 5x2 no site e quero ajuda para implantar.`,
          )}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Falar no WhatsApp
        </a>
      </section>
      <p className="aviso-final">
        Esta escala é uma sugestão automática. Confirme as regras com o seu contador ou departamento pessoal.
      </p>
    </main>
  );
}

function Legenda() {
  return (
    <div className="legenda">
      <span><i className="cel T"><span className="rot-longo">Trab.</span><span className="rot-curto">{CURTOS.T}</span></i> trabalha</span>
      <span><i className="cel F"><span className="rot-longo">Folga</span><span className="rot-curto">{CURTOS.F}</span></i> folga</span>
      <span><i className="cel X"><span className="rot-longo">Fechado</span><span className="rot-curto">{CURTOS.X}</span></i> empresa fechada</span>
      <span><i className="pico-tag">pico</i> maior movimento</span>
    </div>
  );
}

function Setor({ setor, escala, oculto, varios }) {
  const [semanaAtiva, setSemanaAtiva] = useState(0);

  return (
    <section className={`setor-resultado ${oculto ? 'oculto' : ''}`}>
      <div className="setor-cabecalho">
        {varios && <h3>{setor.nome}</h3>}
        <div className="setor-stats">
          <span>Hoje: <strong>{setor.atual}</strong> pessoas, média de <strong>{setor.coberturaAtual}</strong> por dia</span>
          <span>Na 5x2: <strong>{setor.quadro}</strong> pessoas, média de <strong>{setor.coberturaNova}</strong> por dia</span>
          {setor.minimoPorDia && <span>Mínimo desejado: <strong>{setor.minimoPorDia}</strong> por dia</span>}
        </div>
      </div>

      {setor.semanas.length > 1 && (
        <div className="semanas-nav no-print" role="tablist" aria-label="Semanas">
          {setor.semanas.map((s, i) => (
            <button
              key={s.numero}
              role="tab"
              aria-selected={i === semanaAtiva}
              className={i === semanaAtiva ? 'ativo' : ''}
              onClick={() => setSemanaAtiva(i)}
            >
              Semana {s.numero}
            </button>
          ))}
        </div>
      )}

      {setor.semanas.map((semana, i) => (
        <TabelaSemana key={semana.numero} semana={semana} setor={setor} escala={escala} oculta={i !== semanaAtiva} />
      ))}
    </section>
  );
}

function TabelaSemana({ semana, setor, escala, oculta }) {
  const fechado = (d) => !escala.diasAbertos.includes(d);
  const abaixoMinimo = (d) => setor.minimoPorDia && !fechado(d) && semana.cobertura[d] < setor.minimoPorDia;

  return (
    <div className={`semana ${oculta ? 'oculta-tela' : ''}`}>
      <h4 className="so-impressao">
        {setor.nome} · Semana {semana.numero}
      </h4>
      <div className="tabela-scroll">
        <table className="escala">
          <thead>
            <tr>
              <th className="col-nome">Colaborador</th>
              <th className="col-turno">Turno</th>
              {DIAS.map((d, i) => (
                <th key={d} title={DIAS_LONGOS[i]} className={escala.diasPico.includes(i) ? 'pico' : ''}>
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {semana.linhas.map((linha, i) => {
              const c = setor.colaboradores[i];
              return (
                <tr key={i} className={c.novo ? 'novo' : ''}>
                  <td className="col-nome">
                    {c.nome}
                    {c.novo && <span className="tag-novo">nova vaga</span>}
                  </td>
                  <td className="col-turno">{c.turno.replace(/ \(.*\)/, '')}</td>
                  {linha.map((x, d) => (
                    <td key={d} className={`cel ${x}`}>
                      <span className="rot-longo">{ROTULOS[x]}</span>
                      <span className="rot-curto" aria-hidden="true">{CURTOS[x]}</span>
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td className="col-nome">Pessoas trabalhando</td>
              <td className="col-turno" />
              {semana.cobertura.map((n, d) => (
                <td key={d} className={abaixoMinimo(d) ? 'furo' : ''} title={abaixoMinimo(d) ? 'Abaixo do mínimo desejado' : undefined}>
                  {fechado(d) ? '–' : n}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
