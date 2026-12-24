// L'app (Firebase Hosting o Vercel) e le API (Vercel) possono vivere su domini
// diversi: servono header CORS espliciti.

function applyCors(req, res) {
  // solo i nostri indirizzi (sito e APK)
  const allowed = [process.env.APP_URL, "https://coachstats-2026.web.app", "https://coachstats-2026.firebaseapp.com", "https://localhost", "http://localhost:5173"]
    .filter(Boolean)
    .map((u) => u.replace(/\/+$/, ""));
  const origin = req.headers.origin;
  const ours = /^(https:\/\/coachstats-2026--[a-z0-9-]+\.web\.app|capacitor:\/\/localhost|http:\/\/localhost(:\d+)?)$/; // anteprime Firebase e app
  if (allowed.includes(origin) || ours.test(origin || "")) res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With, Accept");
}

// Ritorna true se la richiesta era una preflight OPTIONS già gestita (il chiamante deve fare `return`).
function handlePreflight(req, res) {
  applyCors(req, res);
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return true;
  }
  return false;
}

module.exports = { applyCors, handlePreflight };
