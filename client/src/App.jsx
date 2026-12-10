import { useState } from 'react';
import { PASSOS, respostasIniciais } from './components/Passos.jsx';
import Resultado from './components/Resultado.jsx';
import { gerarEscala } from './utils/api.js';

export default function App() {
  const [passo, setPasso] = useState(-1); // -1 = tela de boas-vindas
  const [respostas, setRespostas] = useState(respostasIniciais);
  const [erros, setErros] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [resultado, setResultado] = useState(null);

  const atual = PASSOS[passo];
  const ultimo = passo === PASSOS.length - 1;

  const atualizar = (secao, campos) =>
    setRespostas((r) => ({ ...r, [secao]: { ...r[secao], ...campos } }));

  const avancar = async () => {
    const problemas = atual.validar(respostas);
    setErros(problemas);
    if (problemas.length) return;

    if (!ultimo) {
      setPasso((p) => p + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setCarregando(true);
    try {
      setResultado(await gerarEscala(respostas));
    } catch (err) {
      setErros(err.erros || ['Não foi possível gerar a escala. Verifique sua conexão e tente novamente.']);
    } finally {
      setCarregando(false);
    }
  };

  const voltar = () => {
    setErros([]);
    setPasso((p) => p - 1);
  };

  const recomecar = () => {
    setResultado(null);
    setRespostas(respostasIniciais);
    setPasso(-1);
  };

  return (
    <>
      <header className="top no-print">
        <div className="wrap">
          <div className="logo">
            Equipe<span>em</span>Dia
          </div>
        </div>
      </header>

      {resultado ? (
        <Resultado dados={resultado} onRecomecar={recomecar} />
      ) : passo === -1 ? (
        <BoasVindas onComecar={() => setPasso(0)} />
      ) : (
        <main className="quiz wrap">
          <Progresso atual={passo + 1} total={PASSOS.length} />
          <div className="card quiz-card">
            <span className="pill">
              Pergunta {passo + 1} de {PASSOS.length}
            </span>
            <h2>{atual.titulo}</h2>
            {atual.subtitulo && <p className="sub">{atual.subtitulo}</p>}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                avancar();
              }}
              noValidate
            >
              <atual.Componente respostas={respostas} atualizar={atualizar} setRespostas={setRespostas} />

              {erros.length > 0 && (
                <ul className="erros" role="alert">
                  {erros.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}

              <div className="acoes">
                <button type="button" className="btn-sec" onClick={voltar} disabled={passo === 0 || carregando}>
                  ← Voltar
                </button>
                <button type="submit" className="btn" disabled={carregando}>
                  {carregando ? 'Gerando sua escala…' : ultimo ? 'Gerar minha escala 5x2' : 'Continuar →'}
                </button>
              </div>
            </form>
          </div>
          <p className="privacy">🔒 Seus dados estão seguros. Não enviamos spam.</p>
        </main>
      )}
    </>
  );
}

function Progresso({ atual, total }) {
  return (
    <div className="progresso" aria-label={`Etapa ${atual} de ${total}`}>
      <div className="progresso-barra" style={{ width: `${(atual / total) * 100}%` }} />
    </div>
  );
}

function BoasVindas({ onComecar }) {
  return (
    <main className="hero">
      <div className="wrap hero-inner">
        <h1>
          Sua equipe trabalha em <span className="hl">6x1</span>? Descubra como fica a escala{' '}
          <span className="hl">5x2</span>.
        </h1>
        <p className="lead">
          Responda algumas perguntas sobre a sua empresa e receba na hora uma escala 5x2 pronta, com folgas
          distribuídas, domingos em rodízio e o número de pessoas que você precisa.
        </p>
        <ul className="checks">
          <li>Escala de 4 semanas gerada automaticamente</li>
          <li>Cobertura por dia e alerta de dias descobertos</li>
          <li>Cálculo de contratações para manter a loja coberta</li>
          <li>Exporta para Excel e imprime para o mural</li>
        </ul>
        <button className="btn" onClick={onComecar}>
          Começar agora
        </button>
      </div>
    </main>
  );
}
