// Chiamate alle API su Vercel (Stripe, codici prepagati, eliminazione account).
// Indirizzo: VITE_API_BASE_URL se valido, altrimenti il dominio di riserva. Se l'indirizzo configurato
// non risponde con JSON (scritto male, senza https, progetto Vercel diverso) si riprova col dominio di riserva.
export const FALLBACK_API = "https://coach-stats-2026.vercel.app";

// "coach.vercel.app/", "https://coach.vercel.app/api" -> "https://coach.vercel.app"
export function normalizeBase(v) {
  let s = String(v || "").trim();
  if (!s) return "";
  if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  return s.replace(/\/+$/, "").replace(/\/api$/i, "");
}

export function apiBases(envValue) {
  const primary = normalizeBase(envValue);
  return primary && primary !== FALLBACK_API ? [primary, FALLBACK_API] : [FALLBACK_API];
}

const host = (b) => b.replace(/^https?:\/\//, "");

export async function postJson(bases, path, body, token, fetchImpl = fetch) {
  let lastErr = new Error("Server non raggiungibile.");
  for (const base of bases) {
    let res;
    try {
      res = await fetchImpl(`${base}/api/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body || {}),
      });
    } catch (e) {
      lastErr = new Error(`Impossibile contattare il server (${host(base)}). Controlla la connessione.`);
      continue;
    }
    const type = res.headers.get("content-type") || "";
    if (!type.includes("application/json")) {
      lastErr = new Error(`Il server ${host(base)} non risponde come previsto: indirizzo delle API errato o progetto Vercel non pubblicato.`);
      continue;
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || "Errore di rete.");
    return json;
  }
  throw lastErr;
}
