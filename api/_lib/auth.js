const { getAdmin } = require("./firebaseAdmin");

// Il frontend invia l'ID token Firebase dell'utente loggato come:
//   Authorization: Bearer <idToken>
// (con httpsCallable di Firebase questo passaggio era automatico; su Vercel
// dobbiamo verificarlo noi a mano con l'Admin SDK).
async function requireAuth(req) {
  const header = req.headers.authorization || req.headers.Authorization;
  if (!header || !header.startsWith("Bearer ")) {
    const err = new Error("Devi essere autenticato.");
    err.statusCode = 401;
    throw err;
  }
  const idToken = header.slice("Bearer ".length).trim();
  const adminAuth = getAdmin().auth(); // se la chiave su Vercel è errata, l'errore resta leggibile
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    return { uid: decoded.uid, email: decoded.email, emailVerified: decoded.email_verified === true, dev: decoded.dev || null };
  } catch (e) {
    const err = new Error(`Sessione non valida o scaduta (${e.code || "errore"}). Esci e accedi di nuovo.`);
    err.statusCode = 401;
    throw err;
  }
}

module.exports = { requireAuth };
