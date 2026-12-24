const { applyCors } = require("./_lib/cors");

// Controllo rapido (apri nel browser: https://<dominio-vercel>/api/ping): dice se le API sono raggiungibili
// . Non mostra la configurazione.
module.exports = (req, res) => {
  applyCors(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  res.status(200).json({ ok: true });
};
