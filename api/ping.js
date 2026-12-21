const { applyCors } = require("./_lib/cors");
const { appUrl } = require("./_lib/plans");

// Controllo rapido (apri nel browser: https://<dominio-vercel>/api/ping): dice se le API sono raggiungibili
// e se le variabili d'ambiente ci sono. Non mostra nessun valore segreto.
module.exports = (req, res) => {
  applyCors(req, res);
  if (req.method === "OPTIONS") return res.status(204).end();
  res.status(200).json({
    ok: true,
    stripeKey: !!process.env.STRIPE_SECRET_KEY,
    stripeWebhookSecret: !!process.env.STRIPE_WEBHOOK_SECRET,
    firebaseAdminKey: !!process.env.FIREBASE_SERVICE_ACCOUNT_KEY,
    appUrl: appUrl(),
    adminEmailsFromEnv: !!process.env.ADMIN_EMAILS,
  });
};
