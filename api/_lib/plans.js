const EXPORTS_PER_MONTH = { base: 0, pro: 2, premium: Infinity };
const TEAM_LIMIT = { base: 1, pro: 3, premium: Infinity };
const CYCLE_DAYS = { monthly: 30, annual: 365 };

// Solo queste email possono generare codici prepagati.
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || "nico.webdevelop@gmail.com")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

function priceMap() {
  return {
    [process.env.PRICE_PRO_MONTHLY]: { plan: "pro", cycle: "monthly" },
    [process.env.PRICE_PRO_ANNUAL]: { plan: "pro", cycle: "annual" },
    [process.env.PRICE_PREMIUM_MONTHLY]: { plan: "premium", cycle: "monthly" },
    [process.env.PRICE_PREMIUM_ANNUAL]: { plan: "premium", cycle: "annual" },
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
    s += chars[Math.floor(Math.random() * chars.length)];
  }
  return "CS-" + s;
}

module.exports = { EXPORTS_PER_MONTH, TEAM_LIMIT, CYCLE_DAYS, ADMIN_EMAILS, priceMap, currentMonthKey, effectivePlan, randomCode };
