const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const texto = (v, max = 120) => String(v ?? '').trim().slice(0, max);
const inteiro = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.floor(n) : NaN;
};
const listaDias = (v) =>
  Array.isArray(v) ? [...new Set(v.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))] : [];

/** Valida e normaliza o corpo enviado pelo quiz. */
export function validarPayload(body = {}) {
  const erros = [];
  const { lead = {}, empresa = {}, operacao = {}, equipe = {}, preferencias = {} } = body;

  const dadosLead = {
    nome: texto(lead.nome),
    email: texto(lead.email).toLowerCase(),
    whatsapp: texto(lead.whatsapp, 30),
  };
  if (!dadosLead.nome) erros.push('Informe seu nome.');
  if (!EMAIL.test(dadosLead.email)) erros.push('Informe um e-mail válido.');
  if (dadosLead.whatsapp.replace(/\D/g, '').length < 10) erros.push('Informe um WhatsApp válido com DDD.');

  const dadosEmpresa = {
    nome: texto(empresa.nome),
    segmento: texto(empresa.segmento, 60),
  };
  if (!dadosEmpresa.nome) erros.push('Informe o nome da empresa.');

  const diasAbertos = listaDias(operacao.diasAbertos);
  if (!diasAbertos.length) erros.push('Selecione ao menos um dia de funcionamento.');
  const diasPico = listaDias(operacao.diasPico).filter((d) => diasAbertos.includes(d));
  const abertura = texto(operacao.abertura, 5);
  const fechamento = texto(operacao.fechamento, 5);
  if (!HORA.test(abertura) || !HORA.test(fechamento)) erros.push('Informe horários de abertura e fechamento válidos.');

  const setoresBrutos = Array.isArray(equipe.setores) ? equipe.setores.slice(0, 20) : [];
  if (!setoresBrutos.length) erros.push('Cadastre ao menos um setor.');
  const setores = setoresBrutos.map((s, i) => {
    const total = inteiro(s.total);
    const em6x1 = inteiro(s.em6x1 ?? total);
    const minimo = s.minimoPorDia === '' || s.minimoPorDia == null ? 0 : inteiro(s.minimoPorDia);
    const nome = texto(s.nome, 60) || `Setor ${i + 1}`;
    if (!(total >= 1 && total <= 500)) erros.push(`${nome}: quantidade de funcionários deve ser entre 1 e 500.`);
    if (!(em6x1 >= 0 && em6x1 <= total)) erros.push(`${nome}: funcionários em 6x1 não pode passar do total.`);
    if (!(minimo >= 0 && minimo <= 500)) erros.push(`${nome}: mínimo por dia inválido.`);
    const nomes = (Array.isArray(s.nomes) ? s.nomes : String(s.nomes ?? '').split(/\r?\n|,|;/))
      .map((n) => texto(n, 60))
      .filter(Boolean)
      .slice(0, 500);
    return { nome, total, em6x1, minimoPorDia: minimo || 0, nomes };
  });

  const jornadaSemanal = inteiro(preferencias.jornadaSemanal ?? 44);
  if (!(jornadaSemanal >= 20 && jornadaSemanal <= 44)) erros.push('Jornada semanal deve ficar entre 20h e 44h.');
  const estrategia = preferencias.estrategia === 'manter_quadro' ? 'manter_quadro' : 'manter_cobertura';
  const semanas = Math.min(12, Math.max(1, inteiro(preferencias.semanas) || 4));

  return {
    erros,
    dados: {
      lead: dadosLead,
      empresa: { ...dadosEmpresa, jornadaAtual: inteiro(preferencias.jornadaAtual) || 44 },
      config: {
        diasAbertos,
        diasPico,
        abertura,
        fechamento,
        jornadaSemanal,
        estrategia,
        regraDomingo: preferencias.regraDomingo !== false,
        semanas,
        setores,
      },
    },
  };
}
