import { abrirBanco, DB_PADRAO, LEADS_JSON_PADRAO } from './db.js';
import { criarApp } from './app.js';

const PORT = process.env.PORT || 3001;

const db = abrirBanco({
  arquivo: process.env.DB_FILE || DB_PADRAO,
  leadsJson: process.env.LEADS_FILE || LEADS_JSON_PADRAO,
});

const app = criarApp({ db });
const servidor = app.listen(PORT, () => console.log(`API rodando em http://localhost:${PORT}`));

// Fecha o banco direito quando o Docker parar o container.
for (const sinal of ['SIGTERM', 'SIGINT']) {
  process.on(sinal, () => {
    servidor.close(() => {
      db.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
