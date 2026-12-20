const { handlePreflight } = require("./cors");
const { requireAuth } = require("./auth");

// Avvolge un handler di endpoint per gestire in modo uniforme: CORS/preflight,
// autenticazione (opzionale), parsing errori -> risposta JSON coerente.
// `opts.auth` di default true: se false, l'endpoint è pubblico (nessuno oggi lo è,
// ma è lì per estensioni future).
function withHandler(fn, opts = {}) {
  const needsAuth = opts.auth !== false;
  return async (req, res) => {
    if (handlePreflight(req, res)) return;
    require("./cors").applyCors(req, res);

    if (req.method !== "POST") {
      res.status(405).json({ error: "Metodo non consentito." });
      return;
    }

    try {
      let user = null;
      if (needsAuth) {
        user = await requireAuth(req);
      }
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const result = await fn({ req, res, user, body });
      if (!res.headersSent) {
        res.status(200).json(result);
      }
    } catch (err) {
      const status = err.statusCode || 500;
      res.status(status).json({ error: err.message || "Errore interno." });
    }
  };
}

module.exports = { withHandler };
