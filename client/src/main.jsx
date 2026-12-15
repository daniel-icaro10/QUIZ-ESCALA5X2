import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

// /admin carrega à parte: o quiz público não baixa o código do painel.
const Admin = lazy(() => import('./admin/Admin.jsx'));
const ehAdmin = /^\/admin(\/|$)/.test(window.location.pathname);

if (ehAdmin) {
  const robots = document.createElement('meta');
  robots.name = 'robots';
  robots.content = 'noindex, nofollow';
  document.head.appendChild(robots);
  document.title = 'Admin — Equipe em Dia';
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {ehAdmin ? (
      <Suspense fallback={null}>
        <Admin />
      </Suspense>
    ) : (
      <App />
    )}
  </React.StrictMode>
);
