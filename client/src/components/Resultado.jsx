import { useState } from 'react';
import { DIAS, DIAS_LONGOS, ROTULOS } from '../utils/dias.js';
import { escalaParaCsv, baixarArquivo } from '../utils/csv.js';

export default function Resultado({ dados, onRecomecar }) {
  const { escala, empresa, lead } = dados;
  const [setorAtivo, setSetorAtivo] = useState(0);
  const { resumo, jornada } = escala;
  const primeiroNome = lead.nome.split(' ')[0];

  const okGeral = escala.setores.every((s) => s.validacao.okSeguidos && s.validacao.okDomingo && s.validacao.okSemana);

  const baixarCsv = () => {
    const arquivo = `escala-5x2-${empresa.nome.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.csv`;
    baixarArquivo(escalaParaCsv(dados), arquivo);
  };

  return (
    <main className="resultado wrap">
      <section className="resultado-topo">
        <span className="pill">Escala gerada ✅</span>
        <h1>
          {primeiroNome}, esta é a escala 5x2 da <span className="hl">{empresa.nome}</span>
        </h1>
        <p className="sub">
          {escala.semanas} semanas · funcionamento: {escala.diasAbertos.map((d) => DIAS[d]).join(', ')}
        </p>
        <div className="acoes-resultado no-print">
          <button className="btn" onClick={baixarCsv}>⬇ Baixar para Excel</button>
          <button className="btn-sec" onClick={() => window.print()}>🖨 Imprimir / PDF</button>
          <button className="btn-sec" onClick={onRecomecar}>↺ Refazer quiz</button>
        </div>
      </section>

      <section className="indicadores">
        <Indicador titulo="Equipe hoje" valor={resumo.atual} detalhe={`${resumo.em6x1} em escala 6x1`} />
        <Indicador titulo="Equipe na 5x2" valor={resumo.quadro} detalhe={escala.estrategia === 'manter_cobertura' ? 'para manter a cobertura' : 'mantendo o quadro atual'} />
        <Indicador
          titulo="Contratações"
          valor={resumo.contratacoes > 0 ? `+${resumo.contratacoes}` : '0'}
          detalhe={resumo.contratacoes > 0 ? 'novas vagas' : resumo.recomendado > resumo.quadro ? `recomendado: +${resumo.recomendado - resumo.quadro}` : 'nenhuma necessária'}
          destaque={resumo.contratacoes > 0}
        />
        <Indicador titulo="Jornada diária" valor={jornada.diaria} detalhe={`${jornada.semanal}h semanais${jornada.intervalo ? ` + ${jornada.intervalo} min de intervalo` : ''}`} />
      </section>

      <section className="card info">
        <div>
          <h3>Turnos sugeridos</h3>
          <ul className="turnos">
            {jornada.turnos.map((t) => (
              <li key={t.nome}>
                <strong>{t.nome}</strong> {t.inicio} – {t.fim}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Conferência das regras</h3>
          <ul className="checagem">
            <Check ok={escala.setores.every((s) => s.validacao.okSemana)}>Máximo de 5 dias de trabalho por semana</Check>
            <Check ok={escala.setores.every((s) => s.validacao.okSeguidos)}>Ninguém trabalha mais de 6 dias seguidos</Check>
            {escala.regraDomingo && (
              <Check ok={escala.setores.every((s) => s.validacao.okDomingo)}>Folga em 1 domingo a cada 3 semanas</Check>
            )}
          </ul>
          {!okGeral && <p className="dica">Algum ponto precisa de ajuste manual — revise os destaques abaixo.</p>}
        </div>
      </section>

      {escala.alertas.length > 0 && (
        <section className="alertas">
          {escala.alertas.map((a) => (
            <p key={a}>⚠️ {a}</p>
          ))}
        </section>
      )}

      {escala.setores.length > 1 && (
        <nav className="abas no-print">
          {escala.setores.map((s, i) => (
            <button key={s.nome + i} className={i === setorAtivo ? 'ativo' : ''} onClick={() => setSetorAtivo(i)}>
              {s.nome} <small>({s.quadro})</small>
            </button>
          ))}
        </nav>
      )}

      {escala.setores.map((setor, i) => (
        <Setor key={setor.nome + i} setor={setor} escala={escala} oculto={i !== setorAtivo} />
      ))}

      <section className="legenda">
        <span className="cel T">Trab.</span> trabalha
        <span className="cel F">Folga</span> folga
        <span className="cel X">Fechado</span> empresa fechada
        <span className="pico-tag">pico</span> dia de maior movimento
      </section>

      <section className="cta-final card no-print">
        <h3>Quer ajuda para implantar essa escala?</h3>
        <p>
          Nossa equipe pode revisar com você a convenção coletiva do seu sindicato, o acordo de compensação e a
          comunicação com os colaboradores.
        </p>
        <p className="dica">Esta escala é uma sugestão automática. Confirme as regras com o seu contador ou departamento pessoal.</p>
      </section>
    </main>
  );
}

function Indicador({ titulo, valor, detalhe, destaque }) {
  return (
    <div className={`indicador ${destaque ? 'destaque' : ''}`}>
      <small>{titulo}</small>
      <strong>{valor}</strong>
      <span>{detalhe}</span>
    </div>
  );
}

function Check({ ok, children }) {
  return <li className={ok ? 'ok' : 'falha'}>{ok ? '✓' : '✗'} {children}</li>;
}

function Setor({ setor, escala, oculto }) {
  return (
    <section className={`setor-resultado ${oculto ? 'oculto' : ''}`}>
      <div className="setor-cabecalho">
        <h2>{setor.nome}</h2>
        <p>
          Hoje: <strong>{setor.atual}</strong> pessoas ({setor.em6x1} em 6x1), média de <strong>{setor.coberturaAtual}</strong> por dia
          {' → '}
          5x2: <strong>{setor.quadro}</strong> pessoas, média de <strong>{setor.coberturaNova}</strong> por dia
          {setor.minimoPorDia && <> · mínimo desejado: <strong>{setor.minimoPorDia}</strong></>}
        </p>
      </div>

      {setor.alertas.map((a) => (
        <p className="alerta-setor" key={a}>⚠️ {a}</p>
      ))}

      {setor.semanas.map((semana) => (
        <TabelaSemana key={semana.numero} semana={semana} setor={setor} escala={escala} />
      ))}
    </section>
  );
}

function TabelaSemana({ semana, setor, escala }) {
  const fechado = (d) => !escala.diasAbertos.includes(d);
  const abaixoMinimo = (d) => setor.minimoPorDia && !fechado(d) && semana.cobertura[d] < setor.minimoPorDia;

  return (
    <div className="semana">
      <h4>Semana {semana.numero}</h4>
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
                      {ROTULOS[x]}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td className="col-nome" colSpan={2}>Pessoas trabalhando</td>
              {semana.cobertura.map((n, d) => (
                <td key={d} className={abaixoMinimo(d) ? 'furo' : ''}>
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
