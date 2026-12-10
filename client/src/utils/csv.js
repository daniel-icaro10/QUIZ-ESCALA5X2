import { DIAS, ROTULOS } from './dias.js';

const celula = (v) => {
  const s = String(v ?? '');
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Gera um CSV (separado por ponto e vírgula, compatível com Excel em pt-BR). */
export function escalaParaCsv(dados) {
  const { escala, empresa } = dados;
  const linhas = [[`Escala 5x2 — ${empresa.nome}`], []];

  for (const setor of escala.setores) {
    for (const semana of setor.semanas) {
      linhas.push([`${setor.nome} — Semana ${semana.numero}`]);
      linhas.push(['Colaborador', 'Turno', ...DIAS]);
      semana.linhas.forEach((linha, i) => {
        const c = setor.colaboradores[i];
        linhas.push([c.nome, c.turno, ...linha.map((x) => ROTULOS[x])]);
      });
      linhas.push(['Pessoas trabalhando', '', ...semana.cobertura.map((n, d) => (escala.diasAbertos.includes(d) ? n : '-'))]);
      linhas.push([]);
    }
  }

  return '﻿' + linhas.map((l) => l.map(celula).join(';')).join('\r\n');
}

export function baixarArquivo(conteudo, nome, tipo = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  a.click();
  URL.revokeObjectURL(url);
}
