const admin = require("firebase-admin");

let initialized = false;

// Inizializza l'Admin SDK SOLO alla prima chiamata effettiva (non al require()
// del modulo). È fondamentale: se l'inizializzazione lanciasse un errore al
// caricamento del file, l'intera funzione serverless andrebbe in crash PRIMA
// di poter rispondere anche solo alla richiesta preflight OPTIONS di CORS —
// e il browser mostrerebbe "blocked by CORS policy" invece dell'errore vero.
function ensureInitialized() {
  if (initialized) return;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) {
    throw new Error("Variabile d'ambiente FIREBASE_SERVICE_ACCOUNT_KEY mancante o vuota su Vercel.");
  }
  // Accetta sia il JSON incollato diretto, sia una stringa base64 (utile perché
  // le chiavi private con \n a volte creano problemi nelle env var di Vercel).
  let json = raw;
  if (!raw.trim().startsWith("{")) {
    try {
      json = Buffer.from(raw, "base64").toString("utf8");
    } catch (e) {
      throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY non è né JSON valido né base64 valido.");
    }
  }
  let serviceAccount;
  try {
    serviceAccount = JSON.parse(json);
  } catch (e) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY: JSON non valido (controlla di aver incollato il file .json per intero).");
  }
  if (!admin.apps.length) {
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  }
  initialized = true;
}

function getDb() {
  ensureInitialized();
  return admin.firestore();
}

function getAdmin() {
  ensureInitialized();
  return admin;
}

module.exports = { getDb, getAdmin };
