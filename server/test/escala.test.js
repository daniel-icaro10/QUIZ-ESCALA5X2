import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gerarEscala, calcularTurnos, dimensionarSetor } from '../src/escala.js';

const base = {
  diasAbertos: [0, 1, 2, 3, 4, 5, 6],
  diasPico: [4, 5],
  abertura: '08:00',
  fechamento: '22:00',
  jornadaSemanal: 44,
  estrategia: 'manter_cobertura',
  regraDomingo: true,
  semanas: 12,
};

for (const total of [1, 2, 3, 5, 7, 10, 13, 25, 60]) {
  test(`7 dias abertos, ${total} colaboradores: respeita as regras`, () => {
    const r = gerarEscala({ ...base, setores: [{ nome: 'Loja', total, em6x1: total, nomes: [] }] });
    const s = r.setores[0];
    assert.equal(s.validacao.okSemana, true, 'máx. 5 dias por semana');
    assert.equal(s.validacao.okSeguidos, true, `máx. 6 dias seguidos (veio ${s.validacao.maxSeguidos})`);
    assert.equal(s.validacao.okDomingo, true, `domingo a cada 3 semanas (veio ${s.validacao.maxSemanasSemDomingo})`);
    for (const sem of s.semanas) {
      for (const linha of sem.linhas) assert.equal(linha.filter((c) => c === 'F').length, 2);
    }
  });
}

test('domingo fechado: folga extra em dia útil e loja nunca vazia com equipe suficiente', () => {
  const r = gerarEscala({
    ...base,
    diasAbertos: [0, 1, 2, 3, 4, 5],
    setores: [{ nome: 'Caixa', total: 6, em6x1: 6, minimoPorDia: 4, nomes: ['Ana', 'Bruno'] }],
  });
  const s = r.setores[0];
  assert.equal(s.colaboradores[0].nome, 'Ana');
  assert.equal(s.quadro, 8); // 6 pessoas x 6 dias = 36 turnos -> 36/5 = 7,2 -> 8
  for (const sem of s.semanas) {
    for (const linha of sem.linhas) {
      assert.equal(linha[6], 'X');
      assert.equal(linha.filter((c) => c === 'F').length, 1);
    }
    sem.cobertura.slice(0, 6).forEach((c) => assert.ok(c >= 4, `cobertura ${c} < 4`));
  }
  assert.equal(s.validacao.okSeguidos, true);
});

test('manter quadro não contrata e avisa a queda de cobertura', () => {
  const r = gerarEscala({ ...base, estrategia: 'manter_quadro', setores: [{ nome: 'A', total: 10, em6x1: 10 }] });
  assert.equal(r.setores[0].quadro, 10);
  assert.equal(r.resumo.contratacoes, 0);
  assert.ok(r.setores[0].alertas.length > 0);
});

test('dimensionamento 6x1 -> 5x2 mantendo cobertura', () => {
  assert.equal(dimensionarSetor({ total: 10, em6x1: 10 }, 7, 'manter_cobertura').quadro, 12);
  assert.equal(dimensionarSetor({ total: 10, em6x1: 0 }, 7, 'manter_cobertura').quadro, 10);
});

test('turnos e jornada diária', () => {
  const t44 = calcularTurnos('08:00', '22:00', 44);
  assert.equal(t44.jornadaDiariaTexto, '8h48');
  assert.equal(t44.turnos.length, 2);
  assert.equal(t44.turnos[0].fim, '17:48');
  assert.equal(t44.turnos[1].inicio, '12:12');
  assert.ok(t44.alertas.some((a) => a.includes('compensação')));

  const t40 = calcularTurnos('09:00', '18:00', 40);
  assert.equal(t40.turnos.length, 1);
  assert.equal(t40.alertas.length, 0);
});
