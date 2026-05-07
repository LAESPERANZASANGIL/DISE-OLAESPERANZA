require('dotenv').config();
const express = require('express');
const config = require('./config');
const { getDb } = require('./db/index');

const app = express();
app.use(express.json());

// ─── Routes ──────────────────────────────────────────────────────────────────

app.use('/webhook', require('./routes/webhook'));
app.use('/api/admin', require('./routes/admin'));

app.get('/health', (_req, res) => res.json({ ok: true, ts: new Date().toISOString() }));

// ─── Bootstrap ───────────────────────────────────────────────────────────────

getDb(); // initialize DB / run migrations on startup

app.listen(config.port, () => {
  console.log(`🚀 Servidor listo en http://localhost:${config.port}`);
  console.log(`   Webhook:  POST /webhook`);
  console.log(`   Admin:    /api/admin  (requiere X-Api-Key)`);
});
