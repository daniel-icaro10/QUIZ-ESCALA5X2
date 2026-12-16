import { useEffect, useRef, useState } from 'react';

const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const dataCurta = (ymd) => {
  const [, m, d] = ymd.split('-');
  return `${d}/${m}`;
};
const dataLonga = (ymd) => {
  const dt = new Date(`${ymd}T12:00:00Z`);
  return `${DIAS_SEMANA[dt.getUTCDay()]}, ${dataCurta(ymd)}`;
};

/** Escala "bonita" do eixo: 0 até um teto redondo, com 3 ou 4 marcas. */
function marcasEixo(max) {
  if (max <= 4) return [0, 1, 2, 3, 4].filter((v) => v <= Math.max(max, 2));
  const passo = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find((p) => max / p <= 4) || Math.ceil(max / 4);
  const teto = Math.ceil(max / passo) * passo;
  return Array.from({ length: teto / passo + 1 }, (_, i) => i * passo);
}

/**
 * Barras de leads por dia (uma série, uma cor). Hover/foco mostra o valor do dia;
 * a tabela escondida dá os mesmos números para leitor de tela.
 */
export default function GraficoDias({ dados }) {
  const [ativo, setAtivo] = useState(null);
  // Desenha na largura real do cartão: texto e barras não encolhem no celular.
  const caixa = useRef(null);
  const [L, setL] = useState(720);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const obs = new ResizeObserver(([e]) => setL(Math.max(Math.round(e.contentRect.width), 280)));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  const A = L < 500 ? 200 : 250;
  const M = { topo: 12, dir: 8, base: 26, esq: 30 };
  const larguraPlot = L - M.esq - M.dir;
  const alturaPlot = A - M.topo - M.base;
  const marcas = marcasEixo(Math.max(...dados.map((d) => d.n), 0));
  const teto = marcas.at(-1) || 1;
  const fatia = larguraPlot / dados.length;
  const larguraBarra = Math.max(fatia - 2, 2); // 2px de respiro entre as barras
  const y = (v) => M.topo + alturaPlot - (v / teto) * alturaPlot;
  const total = dados.reduce((t, d) => t + d.n, 0);
  const dia = ativo != null ? dados[ativo] : null;

  return (
    <div className="grafico" ref={caixa}>
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`Leads por dia nos últimos 30 dias: ${total} no total`} onMouseLeave={() => setAtivo(null)}>
        {marcas.map((v) => (
          <g key={v}>
            <line x1={M.esq} x2={L - M.dir} y1={y(v)} y2={y(v)} className={v === 0 ? 'grafico-base' : 'grafico-grade'} />
            <text x={M.esq - 8} y={y(v)} dy="0.32em" textAnchor="end" className="grafico-eixo">
              {v}
            </text>
          </g>
        ))}

        {dados.map((d, i) => {
          const x = M.esq + i * fatia + (fatia - larguraBarra) / 2;
          const topo = y(d.n);
          const altura = y(0) - topo;
          const raio = Math.min(4, altura, larguraBarra / 2);
          // Só a ponta de cima é arredondada; a barra fica presa na linha de base.
          const caminho =
            altura > 0
              ? `M${x},${y(0)} V${topo + raio} Q${x},${topo} ${x + raio},${topo} H${x + larguraBarra - raio} Q${x + larguraBarra},${topo} ${x + larguraBarra},${topo + raio} V${y(0)} Z`
              : null;
          return (
            <g key={d.dia}>
              {caminho && <path d={caminho} className={`grafico-barra ${ativo === i ? 'ativa' : ''} ${ativo != null && ativo !== i ? 'apagada' : ''}`} />}
              {/* Área de hover maior que a barra, da altura toda do gráfico */}
              <rect
                x={M.esq + i * fatia}
                y={M.topo}
                width={fatia}
                height={alturaPlot}
                fill="transparent"
                onMouseEnter={() => setAtivo(i)}
                onFocus={() => setAtivo(i)}
                onBlur={() => setAtivo(null)}
                tabIndex={0}
                aria-label={`${dataLonga(d.dia)}: ${d.n} lead${d.n === 1 ? '' : 's'}`}
              />
              {/* Rótulos contados a partir de "hoje" (de 7 em 7 dias; de 10 em 10 no celular): nunca se encostam */}
              {(dados.length - 1 - i) % (L < 500 ? 10 : 7) === 0 && (
                <text
                  x={M.esq + i * fatia + fatia / 2}
                  y={A - 6}
                  textAnchor={i === dados.length - 1 ? 'end' : 'middle'}
                  dx={i === dados.length - 1 ? fatia / 2 : 0}
                  className="grafico-eixo"
                >
                  {i === dados.length - 1 ? 'hoje' : dataCurta(d.dia)}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {dia && (
        <div
          className="grafico-dica"
          style={{
            left: `${((M.esq + ativo * fatia + fatia / 2) / L) * 100}%`,
            top: `${(y(dia.n) / A) * 100}%`,
          }}
          role="status"
        >
          <small>{dataLonga(dia.dia)}</small>
          <strong>
            {dia.n} lead{dia.n === 1 ? '' : 's'}
          </strong>
        </div>
      )}

      <table className="so-leitor">
        <caption>Leads por dia</caption>
        <thead>
          <tr>
            <th>Dia</th>
            <th>Leads</th>
          </tr>
        </thead>
        <tbody>
          {dados.map((d) => (
            <tr key={d.dia}>
              <td>{dataLonga(d.dia)}</td>
              <td>{d.n}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
