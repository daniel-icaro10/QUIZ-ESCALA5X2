const API = import.meta.env.VITE_API_URL || '';

export async function gerarEscala(respostas) {
  const corpo = {
    ...respostas,
    equipe: {
      setores: respostas.equipe.setores.map((s) => ({
        nome: s.nome,
        total: Number(s.total),
        em6x1: s.em6x1 === '' ? Number(s.total) : Number(s.em6x1),
        minimoPorDia: s.minimoPorDia === '' ? 0 : Number(s.minimoPorDia),
        nomes: s.nomes,
      })),
    },
  };

  const resp = await fetch(`${API}/api/escala`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  const dados = await resp.json().catch(() => ({}));
  if (!resp.ok) throw { erros: dados.erros };
  return dados;
}
