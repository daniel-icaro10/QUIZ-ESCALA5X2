import { useState } from 'react';
import { entrar } from './api.js';

export default function Login({ onEntrar }) {
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      await entrar(usuario, senha);
      onEntrar();
    } catch (err) {
      setErro(err.message);
      setSenha('');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <main className="wrap admin-login">
      <form className="card" onSubmit={enviar}>
        <span className="pill">Área restrita</span>
        <h2>Entrar no painel de leads</h2>
        <label className="field">
          <span>Usuário</span>
          <input value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" autoFocus required />
        </label>
        <label className="field">
          <span>Senha</span>
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        {erro && (
          <ul className="erros" role="alert">
            <li>{erro}</li>
          </ul>
        )}
        <button className="btn admin-entrar" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </main>
  );
}
