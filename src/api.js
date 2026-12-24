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
      // Il browser nasconde il motivo: una richiesta "no-cors" dice se il server almeno risponde.
      const reachable = await fetchImpl(`${base}/api/ping`, { mode: "no-cors" }).then(() => true, () => false);
      lastErr = new Error(
        reachable
          ? `Il server ${host(base)} risponde ma blocca la richiesta: funzione "${path}" non pubblicata o in errore, protezione del deploy attiva oppure indirizzo del sito non autorizzato.`
          : `Server ${host(base)} non raggiungibile. Controlla la connessione.`
      );
      continue;
    }
    const type = res.headers.get("content-type") || "";
    if (!type.includes("application/json")) {
      lastErr = new Error(`Il server ${host(base)} non risponde come previsto (HTTP ${res.status}): indirizzo delle API errato o progetto Vercel non pubblicato.`);
      continue;
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || `Errore del server (HTTP ${res.status}).`);
    return json;
  }
  throw lastErr;
}
