import { useState } from 'react';
import { entrar } from './api.js';
import { Icone } from './ui.jsx';
import './admin.css';

export default function Login({ onEntrar }) {
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [verSenha, setVerSenha] = useState(false);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      await entrar(usuario, senha);
      await onEntrar();
    } catch (err) {
      setErro(err.message);
      setSenha('');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="login">
      <section className="login-arte" aria-hidden="true">
        <div className="login-arte-conteudo">
          <span className="adm-marca-icone grande">ED</span>
          <h2>
            Cada lead é uma empresa pronta para sair da <span>6x1</span>.
          </h2>
          <p>Acompanhe quem respondeu o quiz, veja a escala que cada um recebeu e chame no WhatsApp na hora certa.</p>
          <ul>
            <li><Icone nome="check" tamanho={16} /> Leads novos em tempo real</li>
            <li><Icone nome="check" tamanho={16} /> Status e notas de cada contato</li>
            <li><Icone nome="check" tamanho={16} /> Exportação para Excel</li>
          </ul>
        </div>
      </section>

      <section className="login-form-lado">
        <form className="login-form" onSubmit={enviar}>
          <div className="logo">
            Equipe<span>em</span>Dia
          </div>
          <h1>Entrar no painel</h1>
          <p className="sub">Área restrita da equipe.</p>

          <label className="field">
            <span>Usuário</span>
            <input value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" autoFocus required />
          </label>
          <label className="field">
            <span>Senha</span>
            <div className="login-senha">
              <input
                type={verSenha ? 'text' : 'password'}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button type="button" onClick={() => setVerSenha((v) => !v)} aria-pressed={verSenha}>
                {verSenha ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
          </label>

          {erro && (
            <p className="login-erro" role="alert">
              {erro}
            </p>
          )}

          <button className="adm-btn adm-btn-primario login-entrar" disabled={enviando}>
            {enviando ? 'Entrando…' : 'Entrar'}
          </button>
          <p className="login-rodape">
            <Icone nome="cadeado" tamanho={14} /> Acesso protegido. Depois de 5 tentativas erradas, o acesso fica bloqueado por 15 minutos.
          </p>
        </form>
      </section>
    </div>
  );
}
