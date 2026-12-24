const EXPORTS_PER_MONTH = { base: 0, pro: 2, premium: Infinity };
const TEAM_LIMIT = { base: 1, pro: 3, premium: Infinity };
const CYCLE_DAYS = { monthly: 30, annual: 365 };

// Solo queste email possono generare codici prepagati (variabile ADMIN_EMAILS su Vercel;
// se manca vale l'indirizzo qui sotto, lo stesso che il client usa per mostrare la schermata admin).
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || "nico.webdevelop@gmail.com")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

// Admin = email nell'elenco E email verificata (gli account Google lo sono sempre).
// Senza la verifica, chiunque potrebbe registrarsi con quell'indirizzo e diventare admin.
function isAdmin(user) {
  return !!user && !!user.email && user.emailVerified === true && ADMIN_EMAILS.includes(user.email.toLowerCase());
}

// Dominio dell'app per i ritorni da Stripe (mai localhost, mai l'origine "https://localhost" dell'APK).
function appUrl() {
  return (process.env.APP_URL || "https://coachstats-2026.web.app").replace(/\/+$/, "");
}

// Price ID Stripe: le variabili su Vercel hanno la precedenza; altrimenti valgono gli stessi ID
// che l'app invia (STRIPE_PRICES in src/App.jsx), così non serve tenerli allineati a mano.
function priceMap() {
  return {
    [process.env.PRICE_PRO_MONTHLY || "price_1TxQNsErElQlkh6NV92kDlH8"]: { plan: "pro", cycle: "monthly" },
    [process.env.PRICE_PRO_ANNUAL || "price_1TxQNsErElQlkh6NYFPywWZl"]: { plan: "pro", cycle: "annual" },
    [process.env.PRICE_PREMIUM_MONTHLY || "price_1TxQKkErElQlkh6Nq73rqFH3"]: { plan: "premium", cycle: "monthly" },
    [process.env.PRICE_PREMIUM_ANNUAL || "price_1TxQSHErElQlkh6NtsTGvuxA"]: { plan: "premium", cycle: "annual" },
  };
}

function currentMonthKey() {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

// Il piano "effettivo" è base se currentPeriodEnd è passato, qualunque sia la fonte
// (rinnovo Stripe scaduto, codice prepagato scaduto, ecc.) — unica fonte di verità.
function effectivePlan(billing) {
  const plan = billing?.plan || "base";
  if (plan === "base") return "base";
  const end = billing?.currentPeriodEnd;
  if (!end) return plan;
  const endMs = typeof end.toMillis === "function" ? end.toMillis() : new Date(end).getTime();
  if (Date.now() > endMs) return "base";
  return plan;
}

function randomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // niente 0/O/1/I per evitare ambiguità
  let s = "";
  for (let i = 0; i < 10; i++) {
    if (i === 4) s += "-";
    s += chars[require("crypto").randomInt(chars.length)];
  }
  return "CS-" + s;
}

module.exports = { EXPORTS_PER_MONTH, TEAM_LIMIT, CYCLE_DAYS, ADMIN_EMAILS, isAdmin, appUrl, priceMap, currentMonthKey, effectivePlan, randomCode };
