import { DIAS_LONGOS } from '../utils/dias.js';

let proximoId = 1;
const novoSetor = (nome = '') => ({ id: proximoId++, nome, total: '', em6x1: '', minimoPorDia: '', nomes: '' });

export const respostasIniciais = {
  lead: { nome: '', email: '', whatsapp: '' },
  empresa: { nome: '', segmento: '' },
  operacao: { diasAbertos: [0, 1, 2, 3, 4, 5], diasPico: [], abertura: '08:00', fechamento: '18:00' },
  equipe: { setores: [novoSetor('Atendimento')] },
  preferencias: {
    jornadaAtual: 44,
    jornadaSemanal: 44,
    estrategia: 'manter_cobertura',
    regraDomingo: true,
    semanas: 4,
  },
};

const SEGMENTOS = [
  'Supermercado',
  'Farmácia',
  'Padaria / Confeitaria',
  'Loja de roupas / calçados',
  'Restaurante / Food service',
  'Outro varejo / serviços',
];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const inteiro = (v) => Number.isInteger(Number(v)) && v !== '';

function mascaraTelefone(v) {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function Campo({ label, dica, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {dica && <small>{dica}</small>}
    </label>
  );
}

function SeletorDias({ selecionados, permitidos = [0, 1, 2, 3, 4, 5, 6], onChange }) {
  const alternar = (d) =>
    onChange(selecionados.includes(d) ? selecionados.filter((x) => x !== d) : [...selecionados, d].sort());
  return (
    <div className="chips">
      {permitidos.map((d) => (
        <button
          type="button"
          key={d}
          className={`chip ${selecionados.includes(d) ? 'ativo' : ''}`}
          onClick={() => alternar(d)}
          aria-pressed={selecionados.includes(d)}
        >
          {DIAS_LONGOS[d]}
        </button>
      ))}
    </div>
  );
}

function Opcao({ ativo, onClick, titulo, descricao, icone }) {
  return (
    <button type="button" className={`opcao ${ativo ? 'ativo' : ''}`} onClick={onClick} aria-pressed={ativo}>
      {icone && <span className="opcao-icone">{icone}</span>}
      <span>
        <strong>{titulo}</strong>
        {descricao && <small>{descricao}</small>}
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------------

function PassoContato({ respostas, atualizar }) {
  const { lead } = respostas;
  return (
    <div className="grid">
      <Campo label="Seu nome">
        <input autoFocus value={lead.nome} onChange={(e) => atualizar('lead', { nome: e.target.value })} placeholder="Como podemos te chamar?" />
      </Campo>
      <Campo label="E-mail">
        <input type="email" value={lead.email} onChange={(e) => atualizar('lead', { email: e.target.value })} placeholder="seu@email.com" />
      </Campo>
      <Campo label="WhatsApp">
        <input
          type="tel"
          value={lead.whatsapp}
          onChange={(e) => atualizar('lead', { whatsapp: mascaraTelefone(e.target.value) })}
          placeholder="(00) 00000-0000"
        />
      </Campo>
    </div>
  );
}

function PassoEmpresa({ respostas, atualizar }) {
  const { empresa } = respostas;
  return (
    <>
      <Campo label="Nome da empresa">
        <input autoFocus value={empresa.nome} onChange={(e) => atualizar('empresa', { nome: e.target.value })} placeholder="Ex.: Mercado Bom Preço" />
      </Campo>
      <p className="label">Segmento</p>
      <div className="opcoes">
        {SEGMENTOS.map((s) => (
          <Opcao
            key={s}
            titulo={s}
            ativo={empresa.segmento === s}
            onClick={() => atualizar('empresa', { segmento: s })}
          />
        ))}
      </div>
    </>
  );
}

function PassoFuncionamento({ respostas, atualizar }) {
  const { operacao } = respostas;
  return (
    <>
      <p className="label">Dias em que a empresa abre</p>
      <SeletorDias
        selecionados={operacao.diasAbertos}
        onChange={(dias) =>
          atualizar('operacao', { diasAbertos: dias, diasPico: operacao.diasPico.filter((d) => dias.includes(d)) })
        }
      />
      <div className="grid duas">
        <Campo label="Abre às">
          <input type="time" value={operacao.abertura} onChange={(e) => atualizar('operacao', { abertura: e.target.value })} />
        </Campo>
        <Campo label="Fecha às">
          <input type="time" value={operacao.fechamento} onChange={(e) => atualizar('operacao', { fechamento: e.target.value })} />
        </Campo>
      </div>
    </>
  );
}

function PassoMovimento({ respostas, atualizar }) {
  const { operacao } = respostas;
  return (
    <>
      <SeletorDias
        selecionados={operacao.diasPico}
        permitidos={operacao.diasAbertos}
        onChange={(dias) => atualizar('operacao', { diasPico: dias })}
      />
      <p className="dica">Nesses dias o sistema concentra menos folgas para manter mais gente trabalhando. Pode pular se o movimento for parecido todos os dias.</p>
    </>
  );
}

function PassoEquipe({ respostas, setRespostas }) {
  const { setores } = respostas.equipe;
  const mudarSetores = (fn) =>
    setRespostas((r) => ({ ...r, equipe: { ...r.equipe, setores: fn(r.equipe.setores) } }));
  const editar = (id, campos) => mudarSetores((lista) => lista.map((s) => (s.id === id ? { ...s, ...campos } : s)));

  return (
    <>
      {setores.map((s, i) => (
        <fieldset className="setor" key={s.id}>
          <legend>
            Setor {i + 1}
            {setores.length > 1 && (
              <button type="button" className="link-remover" onClick={() => mudarSetores((l) => l.filter((x) => x.id !== s.id))}>
                remover
              </button>
            )}
          </legend>
          <div className="grid duas">
            <Campo label="Nome do setor">
              <input value={s.nome} onChange={(e) => editar(s.id, { nome: e.target.value })} placeholder="Ex.: Caixa, Reposição, Salão" />
            </Campo>
            <Campo label="Total de funcionários">
              <input type="number" min="1" max="500" inputMode="numeric" value={s.total} onChange={(e) => editar(s.id, { total: e.target.value })} placeholder="Ex.: 10" />
            </Campo>
            <Campo label="Quantos estão em 6x1 hoje?" dica="Deixe em branco se forem todos.">
              <input type="number" min="0" inputMode="numeric" value={s.em6x1} onChange={(e) => editar(s.id, { em6x1: e.target.value })} placeholder={s.total ? `Todos (${s.total})` : 'Todos'} />
            </Campo>
            <Campo label="Mínimo de pessoas por dia" dica="Opcional. Usado para alertar furos.">
              <input type="number" min="0" inputMode="numeric" value={s.minimoPorDia} onChange={(e) => editar(s.id, { minimoPorDia: e.target.value })} placeholder="Ex.: 6" />
            </Campo>
          </div>
          <Campo label="Nomes dos colaboradores (opcional)" dica="Um por linha. Se não preencher, usamos Colaborador 01, 02…">
            <textarea rows="3" value={s.nomes} onChange={(e) => editar(s.id, { nomes: e.target.value })} placeholder={'Ana\nBruno\nCarla'} />
          </Campo>
        </fieldset>
      ))}
      {setores.length < 20 && (
        <button type="button" className="btn-sec largura" onClick={() => mudarSetores((l) => [...l, novoSetor()])}>
          + Adicionar outro setor
        </button>
      )}
    </>
  );
}

function PassoJornada({ respostas, atualizar }) {
  const p = respostas.preferencias;
  const set = (campos) => atualizar('preferencias', campos);
  return (
    <>
      <div className="grid duas">
        <Campo label="Jornada semanal atual (6x1)">
          <select value={p.jornadaAtual} onChange={(e) => set({ jornadaAtual: Number(e.target.value) })}>
            {[44, 42, 40, 36].map((h) => (
              <option key={h} value={h}>{h} horas</option>
            ))}
          </select>
        </Campo>
        <Campo label="Gerar escala para quantas semanas?">
          <select value={p.semanas} onChange={(e) => set({ semanas: Number(e.target.value) })}>
            {[2, 4, 6, 8, 12].map((s) => (
              <option key={s} value={s}>{s} semanas</option>
            ))}
          </select>
        </Campo>
      </div>

      <p className="label">Jornada na nova escala 5x2</p>
      <div className="opcoes duas">
        <Opcao ativo={p.jornadaSemanal === 44} onClick={() => set({ jornadaSemanal: 44 })} titulo="Manter 44h semanais" descricao="8h48 por dia, de segunda a sexta (exige acordo de compensação)" />
        <Opcao ativo={p.jornadaSemanal === 40} onClick={() => set({ jornadaSemanal: 40 })} titulo="Reduzir para 40h semanais" descricao="8h por dia, sem compensação de horas" />
      </div>

      <p className="label">O que é mais importante para você?</p>
      <div className="opcoes duas">
        <Opcao ativo={p.estrategia === 'manter_cobertura'} onClick={() => set({ estrategia: 'manter_cobertura' })} icone="🛡️" titulo="Manter a loja coberta" descricao="Calculamos quantas contratações são necessárias para manter o mesmo número de pessoas por dia" />
        <Opcao ativo={p.estrategia === 'manter_quadro'} onClick={() => set({ estrategia: 'manter_quadro' })} icone="💰" titulo="Manter o quadro atual" descricao="Sem contratar: distribuímos as folgas com a equipe que você já tem" />
      </div>

      <label className="toggle">
        <input type="checkbox" checked={p.regraDomingo} onChange={(e) => set({ regraDomingo: e.target.checked })} />
        <span>Garantir folga em pelo menos 1 domingo a cada 3 semanas (regra do comércio — Lei 10.101/2000)</span>
      </label>
    </>
  );
}

// ---------------------------------------------------------------------------

export const PASSOS = [
  {
    titulo: 'Para começar, como falamos com você?',
    subtitulo: 'Leva menos de 2 minutos. No final você vê a escala pronta na tela.',
    Componente: PassoContato,
    validar: ({ lead }) => {
      const e = [];
      if (!lead.nome.trim()) e.push('Informe seu nome.');
      if (!EMAIL.test(lead.email.trim())) e.push('Informe um e-mail válido.');
      if (lead.whatsapp.replace(/\D/g, '').length < 10) e.push('Informe o WhatsApp com DDD.');
      return e;
    },
  },
  {
    titulo: 'Conte um pouco sobre a sua empresa',
    Componente: PassoEmpresa,
    validar: ({ empresa }) => {
      const e = [];
      if (!empresa.nome.trim()) e.push('Informe o nome da empresa.');
      if (!empresa.segmento) e.push('Escolha o segmento.');
      return e;
    },
  },
  {
    titulo: 'Quando a empresa funciona?',
    subtitulo: 'Dias fechados já contam como folga para todo mundo.',
    Componente: PassoFuncionamento,
    validar: ({ operacao }) => {
      const e = [];
      if (!operacao.diasAbertos.length) e.push('Selecione ao menos um dia.');
      if (!operacao.abertura || !operacao.fechamento) e.push('Informe os horários de abertura e fechamento.');
      return e;
    },
  },
  {
    titulo: 'Quais dias têm mais movimento?',
    subtitulo: 'Selecione os dias de pico (opcional).',
    Componente: PassoMovimento,
    validar: () => [],
  },
  {
    titulo: 'Como está a sua equipe hoje?',
    subtitulo: 'Separe por setor se cada área tem a sua própria escala. Se for uma equipe só, use um setor.',
    Componente: PassoEquipe,
    validar: ({ equipe }) => {
      const e = [];
      equipe.setores.forEach((s, i) => {
        const nome = s.nome.trim() || `Setor ${i + 1}`;
        if (!inteiro(s.total) || s.total < 1 || s.total > 500) e.push(`${nome}: informe o total de funcionários (1 a 500).`);
        if (s.em6x1 !== '' && (!inteiro(s.em6x1) || Number(s.em6x1) < 0 || Number(s.em6x1) > Number(s.total)))
          e.push(`${nome}: funcionários em 6x1 não pode ser maior que o total.`);
        if (s.minimoPorDia !== '' && (!inteiro(s.minimoPorDia) || Number(s.minimoPorDia) < 0))
          e.push(`${nome}: mínimo por dia inválido.`);
      });
      return e;
    },
  },
  {
    titulo: 'Última etapa: jornada e prioridades',
    Componente: PassoJornada,
    validar: () => [],
  },
];
