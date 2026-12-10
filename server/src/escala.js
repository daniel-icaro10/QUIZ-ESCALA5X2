/**
 * Motor de geração de escala 5x2.
 *
 * Convenções:
 *  - Dias da semana indexados de 0 (Seg) a 6 (Dom).
 *  - Códigos na tabela: 'T' = trabalha, 'F' = folga, 'X' = empresa fechada.
 *
 * Regras aplicadas:
 *  - Cada colaborador trabalha no máximo 5 dias por semana-calendário (2 folgas).
 *  - Nunca mais de 6 dias seguidos de trabalho, inclusive na virada de semana
 *    (descanso semanal remunerado até o 7º dia).
 *  - Opcional: folga em pelo menos 1 domingo a cada 3 semanas
 *    (regra do comércio — Lei 10.101/2000, art. 6º, parágrafo único).
 *  - Folgas distribuídas para equilibrar a cobertura diária, protegendo os
 *    dias de maior movimento.
 */

export const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
export const DIAS_LONGOS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];

const DOM = 6;
const MAX_DIAS_SEGUIDOS = 6;
const SEMANAS_MAX_SEM_DOMINGO = 2; // na 3ª semana o domingo é obrigatório

// ---------------------------------------------------------------------------
// Utilitários de horário
// ---------------------------------------------------------------------------

export function hhmmParaMin(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + (m || 0);
}

export function minParaHHMM(min) {
  const total = ((Math.round(min) % 1440) + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatarDuracao(min) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

// ---------------------------------------------------------------------------
// Opções de folga
// ---------------------------------------------------------------------------

/**
 * Gera as combinações de folga possíveis numa semana, conforme os dias em que
 * a empresa abre. Dias fechados já contam como folga.
 */
export function gerarOpcoesFolga(diasAbertos) {
  const fechados = [0, 1, 2, 3, 4, 5, 6].filter((d) => !diasAbertos.includes(d));
  const folgasExtras = Math.max(0, 2 - fechados.length);

  let combinacoes;
  if (folgasExtras === 0) {
    combinacoes = [[]];
  } else if (folgasExtras === 1) {
    combinacoes = diasAbertos.map((d) => [d]);
  } else {
    // Empresa abre os 7 dias: folgas em dupla, de preferência emendadas.
    combinacoes = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [0, 6]];
  }

  return combinacoes.map((extras, idx) => {
    const folgas = [...new Set([...fechados, ...extras])].sort((a, b) => a - b);
    return {
      idx,
      extras,
      folgas,
      primeiraFolga: folgas.length ? folgas[0] : 7,
      ultimaFolga: folgas.length ? folgas[folgas.length - 1] : -1,
      folgaDomingo: folgas.includes(DOM),
      rotulo: extras.length ? extras.map((d) => DIAS[d]).join(' + ') : 'Dias fechados',
    };
  });
}

/**
 * Decide quantas pessoas ficam em cada opção de folga, equilibrando a carga
 * de folgas por dia (dias de pico pesam o dobro, então recebem menos folgas).
 */
export function distribuirVagas(n, opcoes, pesos, minimoDomingo = 0) {
  const carga = Array(7).fill(0);
  const vagas = Array(opcoes.length).fill(0);

  const custo = (op) => {
    let max = 0;
    let soma = 0;
    for (const d of op.extras) {
      const v = (carga[d] + 1) * pesos[d];
      max = Math.max(max, v);
      soma += v;
    }
    return [max, soma, vagas[op.idx]];
  };

  const escolher = (candidatas) =>
    candidatas.reduce((melhor, op) => {
      if (!melhor) return op;
      const a = custo(op);
      const b = custo(melhor);
      for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) return a[i] < b[i] ? op : melhor;
      }
      return melhor;
    }, null);

  const adicionar = (op) => {
    vagas[op.idx]++;
    op.extras.forEach((d) => carga[d]++);
  };

  let restante = n;
  const opcoesDomingo = opcoes.filter((o) => o.extras.includes(DOM));
  if (minimoDomingo > 0 && opcoesDomingo.length) {
    const qtd = Math.min(minimoDomingo, n);
    for (let k = 0; k < qtd; k++) adicionar(escolher(opcoesDomingo));
    restante -= qtd;
  }
  for (; restante > 0; restante--) adicionar(escolher(opcoes));

  return vagas;
}

// ---------------------------------------------------------------------------
// Atribuição semanal
// ---------------------------------------------------------------------------

function atribuirSemana(estados, vagasBase, opcoes, exigeDomingo) {
  const vagas = [...vagasBase];
  const k = opcoes.length;
  const pendentes = new Set(estados.map((_, i) => i));
  const escolhas = Array(estados.length);

  const viavel = (e, op) => e.seguidos + op.primeiraFolga <= MAX_DIAS_SEGUIDOS;
  const precisaDomingo = (e) => exigeDomingo && e.semanasSemDomingo >= SEMANAS_MAX_SEM_DOMINGO;

  const candidatas = (e, respeitarVagas) =>
    opcoes.filter(
      (op) =>
        viavel(e, op) &&
        (!respeitarVagas || vagas[op.idx] > 0) &&
        (!precisaDomingo(e) || op.folgaDomingo)
    );

  const pontuar = (e, op) => {
    let s = ((op.idx - e.ultimaOpcao - 1 + k) % k); // prefere girar para a próxima opção
    if (op.idx === e.ultimaOpcao) s += 5; // evita repetir a mesma folga
    if (exigeDomingo && op.extras.includes(DOM) && e.semanasSemDomingo === 0) s += 8; // reparte os domingos
    return s;
  };

  while (pendentes.size) {
    // Atende primeiro quem tem menos opções (mais restrito).
    let escolhido = null;
    let chave = null;
    for (const i of pendentes) {
      const e = estados[i];
      const c = [candidatas(e, true).length, precisaDomingo(e) ? 0 : 1, -e.seguidos, i];
      if (!chave || compararTupla(c, chave) < 0) {
        chave = c;
        escolhido = i;
      }
    }

    const e = estados[escolhido];
    let lista = candidatas(e, true);
    if (!lista.length) lista = candidatas(e, false); // ultrapassa a vaga, mas mantém a lei
    if (!lista.length) lista = opcoes.filter((op) => viavel(e, op));
    if (!lista.length) lista = opcoes;

    const op = lista.reduce((m, o) => (pontuar(e, o) < pontuar(e, m) ? o : m), lista[0]);

    escolhas[escolhido] = op;
    vagas[op.idx]--;
    e.seguidos = op.folgas.length ? 6 - op.ultimaFolga : e.seguidos + 7;
    e.semanasSemDomingo = op.folgaDomingo ? 0 : e.semanasSemDomingo + 1;
    e.ultimaOpcao = op.idx;
    pendentes.delete(escolhido);
  }

  return escolhas;
}

function compararTupla(a, b) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  }
  return 0;
}

// ---------------------------------------------------------------------------
// Turnos
// ---------------------------------------------------------------------------

export function calcularTurnos(abertura, fechamento, jornadaSemanal) {
  const jornadaDiaria = Math.round((jornadaSemanal * 60) / 5);
  const intervalo = jornadaDiaria > 360 ? 60 : jornadaDiaria > 240 ? 15 : 0;
  const duracaoTurno = jornadaDiaria + intervalo;

  const ini = hhmmParaMin(abertura);
  let fim = hhmmParaMin(fechamento);
  if (fim <= ini) fim += 1440;
  const funcionamento = fim - ini;

  const turnos = [];
  const alertas = [];

  if (funcionamento <= duracaoTurno) {
    turnos.push({ nome: 'Turno único', inicio: abertura, fim: minParaHHMM(ini + duracaoTurno) });
  } else {
    turnos.push({ nome: 'Turno A (abertura)', inicio: abertura, fim: minParaHHMM(ini + duracaoTurno) });
    turnos.push({ nome: 'Turno B (fechamento)', inicio: minParaHHMM(fim - duracaoTurno), fim: minParaHHMM(fim) });
    if (funcionamento > duracaoTurno * 2) {
      alertas.push(
        `O horário de funcionamento (${formatarDuracao(funcionamento)}) é maior que dois turnos somados — ` +
          `entre ${minParaHHMM(ini + duracaoTurno)} e ${minParaHHMM(fim - duracaoTurno)} ninguém estaria escalado. Considere um turno intermediário.`
      );
    }
  }

  if (jornadaDiaria > 480) {
    alertas.push(
      `Com ${jornadaSemanal}h semanais em 5 dias, a jornada diária fica em ${formatarDuracao(jornadaDiaria)} ` +
        `(acima de 8h). É necessário acordo de compensação de horas (art. 59 da CLT) ou convenção coletiva que autorize.`
    );
  }

  return { jornadaDiaria, jornadaDiariaTexto: formatarDuracao(jornadaDiaria), intervalo, turnos, alertas };
}

// ---------------------------------------------------------------------------
// Dimensionamento
// ---------------------------------------------------------------------------

export function dimensionarSetor(setor, qtdDiasAbertos, estrategia) {
  const total = setor.total;
  const em6x1 = Math.min(setor.em6x1, total);
  const outros = total - em6x1;
  const dias5x2 = Math.min(5, qtdDiasAbertos);
  const dias6x1 = Math.min(6, qtdDiasAbertos);

  const coberturaAtual = (em6x1 * dias6x1 + outros * dias5x2) / qtdDiasAbertos;
  const necessarioCobertura = Math.ceil((coberturaAtual * qtdDiasAbertos) / dias5x2 - 1e-9);
  const necessarioMinimo = setor.minimoPorDia
    ? Math.ceil((setor.minimoPorDia * qtdDiasAbertos) / dias5x2 - 1e-9)
    : 0;
  const recomendado = Math.max(total, necessarioCobertura, necessarioMinimo);
  const quadro = estrategia === 'manter_cobertura' ? recomendado : total;

  return {
    atual: total,
    em6x1,
    recomendado,
    quadro,
    contratacoes: quadro - total,
    coberturaAtual: arred(coberturaAtual),
    coberturaNova: arred((quadro * dias5x2) / qtdDiasAbertos),
  };
}

const arred = (n) => Math.round(n * 10) / 10;

// ---------------------------------------------------------------------------
// Geração principal
// ---------------------------------------------------------------------------

/**
 * @param {object} cfg
 * @param {number[]} cfg.diasAbertos        dias em que a empresa abre (0=Seg..6=Dom)
 * @param {number[]} cfg.diasPico           dias de maior movimento
 * @param {string}   cfg.abertura           "08:00"
 * @param {string}   cfg.fechamento         "20:00"
 * @param {number}   cfg.jornadaSemanal     horas semanais na nova escala (ex.: 44 ou 40)
 * @param {string}   cfg.estrategia         'manter_quadro' | 'manter_cobertura'
 * @param {boolean}  cfg.regraDomingo       garantir 1 domingo de folga a cada 3 semanas
 * @param {number}   cfg.semanas            quantidade de semanas a gerar
 * @param {object[]} cfg.setores            [{ nome, total, em6x1, minimoPorDia, nomes: [] }]
 */
export function gerarEscala(cfg) {
  const diasAbertos = [...new Set(cfg.diasAbertos)].sort((a, b) => a - b);
  const domingoAberto = diasAbertos.includes(DOM);
  const exigeDomingo = Boolean(cfg.regraDomingo) && domingoAberto;
  const pesos = DIAS.map((_, d) => (cfg.diasPico?.includes(d) ? 2 : 1));

  const opcoes = gerarOpcoesFolga(diasAbertos);
  const jornada = calcularTurnos(cfg.abertura, cfg.fechamento, cfg.jornadaSemanal);
  const alertasGerais = [...jornada.alertas];

  if (diasAbertos.length < 5) {
    alertasGerais.push(
      `A empresa abre só ${diasAbertos.length} dia(s) por semana: os colaboradores trabalharão menos de 5 dias. ` +
        `Avalie distribuir a jornada nesses dias respeitando o limite diário.`
    );
  }
  if (exigeDomingo && cfg.diasPico?.includes(DOM)) {
    alertasGerais.push(
      'O domingo está entre os dias de pico, mas a regra do comércio exige folga em pelo menos 1 domingo a cada 3 semanas. ' +
        'Por isso cerca de 1/3 da equipe folga em cada domingo.'
    );
  }

  const setores = cfg.setores.map((setor) => {
    const dim = dimensionarSetor(setor, diasAbertos.length, cfg.estrategia);
    const n = dim.quadro;

    const colaboradores = Array.from({ length: n }, (_, i) => {
      const novo = i >= setor.total;
      const nome = novo
        ? `Nova contratação ${i - setor.total + 1}`
        : setor.nomes?.[i]?.trim() || `Colaborador ${String(i + 1).padStart(2, '0')}`;
      return { nome, novo, turno: jornada.turnos[i % jornada.turnos.length].nome };
    });

    const minimoDomingo = exigeDomingo ? Math.ceil(n / (SEMANAS_MAX_SEM_DOMINGO + 1)) : 0;
    const vagas = distribuirVagas(n, opcoes, pesos, minimoDomingo);

    const estados = colaboradores.map((_, i) => ({
      seguidos: 0,
      semanasSemDomingo: exigeDomingo ? i % (SEMANAS_MAX_SEM_DOMINGO + 1) : 0,
      ultimaOpcao: Math.floor((i * opcoes.length) / Math.max(n, 1)) - 1,
    }));

    const semanas = [];
    for (let w = 0; w < cfg.semanas; w++) {
      const escolhas = atribuirSemana(estados, vagas, opcoes, exigeDomingo);
      const linhas = escolhas.map((op) =>
        DIAS.map((_, d) => (!diasAbertos.includes(d) ? 'X' : op.folgas.includes(d) ? 'F' : 'T'))
      );
      const cobertura = DIAS.map((_, d) => linhas.reduce((s, l) => s + (l[d] === 'T' ? 1 : 0), 0));
      semanas.push({ numero: w + 1, linhas, cobertura });
    }

    const validacao = validar(semanas, n, exigeDomingo);
    const alertas = [];

    if (setor.minimoPorDia) {
      const furos = new Set();
      semanas.forEach((s) =>
        s.cobertura.forEach((c, d) => {
          if (diasAbertos.includes(d) && c < setor.minimoPorDia) furos.add(d);
        })
      );
      if (furos.size) {
        alertas.push(
          `Com ${n} pessoa(s), ${[...furos].map((d) => DIAS_LONGOS[d]).join(', ')} ficam abaixo do mínimo de ` +
            `${setor.minimoPorDia} por dia. Recomendado: ${dim.recomendado} pessoa(s) neste setor.`
        );
      }
    }
    if (cfg.estrategia === 'manter_quadro' && dim.recomendado > dim.atual) {
      alertas.push(
        `Mantendo ${dim.atual} pessoa(s), a média diária cai de ${dim.coberturaAtual} para ${dim.coberturaNova}. ` +
          `Para manter a cobertura de hoje seriam necessárias ${dim.recomendado} (${dim.recomendado - dim.atual} contratação(ões)).`
      );
    }

    return {
      nome: setor.nome,
      minimoPorDia: setor.minimoPorDia || null,
      ...dim,
      colaboradores,
      semanas,
      validacao,
      alertas,
    };
  });

  const resumo = setores.reduce(
    (acc, s) => {
      acc.atual += s.atual;
      acc.em6x1 += s.em6x1;
      acc.quadro += s.quadro;
      acc.recomendado += s.recomendado;
      acc.contratacoes += s.contratacoes;
      return acc;
    },
    { atual: 0, em6x1: 0, quadro: 0, recomendado: 0, contratacoes: 0 }
  );

  return {
    dias: DIAS,
    diasAbertos,
    diasPico: cfg.diasPico || [],
    semanas: cfg.semanas,
    estrategia: cfg.estrategia,
    regraDomingo: exigeDomingo,
    jornada: {
      semanal: cfg.jornadaSemanal,
      diaria: jornada.jornadaDiariaTexto,
      intervalo: jornada.intervalo,
      turnos: jornada.turnos,
    },
    resumo,
    alertas: alertasGerais,
    setores,
  };
}

/** Confere as regras na escala gerada (dias seguidos e domingos). */
export function validar(semanas, n, exigeDomingo) {
  let maxSeguidos = 0;
  let maxSemanasSemDomingo = 0;
  let maxDiasTrabalhadosSemana = 0;

  for (let i = 0; i < n; i++) {
    let seguidos = 0;
    let semDomingo = 0;
    for (const s of semanas) {
      const linha = s.linhas[i];
      maxDiasTrabalhadosSemana = Math.max(maxDiasTrabalhadosSemana, linha.filter((c) => c === 'T').length);
      for (const c of linha) {
        seguidos = c === 'T' ? seguidos + 1 : 0;
        maxSeguidos = Math.max(maxSeguidos, seguidos);
      }
      semDomingo = linha[DOM] === 'T' ? semDomingo + 1 : 0;
      maxSemanasSemDomingo = Math.max(maxSemanasSemDomingo, semDomingo);
    }
  }

  return {
    maxSeguidos,
    maxSemanasSemDomingo,
    maxDiasTrabalhadosSemana,
    okSeguidos: maxSeguidos <= MAX_DIAS_SEGUIDOS,
    okDomingo: !exigeDomingo || maxSemanasSemDomingo <= SEMANAS_MAX_SEM_DOMINGO,
    okSemana: maxDiasTrabalhadosSemana <= 5,
  };
}
