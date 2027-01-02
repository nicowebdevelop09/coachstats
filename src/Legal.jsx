import React, { useState, useEffect } from "react";
import { LEGAL } from "./legalConfig";

const C = {
  bg: "#0D1320",
  card: "#111827",
  line: "#243044",
  text: "#C9D4E5",
  muted: "#8C9AB0",
  white: "#EAF0F8",
  amber: "#e8a33d",
  green: "#3fae68",
};

/* ---------- piccoli componenti ---------- */
function Missing({ children }) {
  return (
    <span style={{ background: "#2a1e12", border: "1px dashed #5c4426", color: "#e8c33d", padding: "1px 7px", borderRadius: 6, fontSize: 13 }}>
      {children || "da completare"}
    </span>
  );
}

function Field({ value, label }) {
  return value ? <strong style={{ color: C.white }}>{value}</strong> : <Missing>{label} · da completare in src/legalConfig.js</Missing>;
}

function Mail() {
  return (
    <a href={`mailto:${LEGAL.email}`} style={{ color: C.amber }}>
      {LEGAL.email}
    </a>
  );
}

/* ---------- contenuti ---------- */
function Privacy() {
  return (
    <>
      <p>
        Questa informativa spiega come {LEGAL.appName} tratta i tuoi dati personali, ai sensi degli artt. 13 e 14 del Regolamento (UE) 2016/679 (GDPR).
      </p>

      <h2>1. Titolare del trattamento</h2>
      <p>
        Titolare: <Field value={LEGAL.ownerName} label="Nome o ragione sociale" />
        {" · "}P.IVA/C.F.: <Field value={LEGAL.taxId} label="P.IVA o C.F." />
        {" · "}Sede: <Field value={LEGAL.address} label="Indirizzo" />
        <br />
        Contatto per questioni privacy: <Mail />
      </p>

      <h2>2. Quali dati trattiamo</h2>
      <ul>
        <li>
          <strong>Dati dell'account:</strong> indirizzo email e password (la password è gestita da Firebase Authentication e conservata in forma protetta: noi non possiamo leggerla). Se accedi con Google, riceviamo da Google nome, email e identificativo dell'account. Conserviamo anche nome, cognome e sport che indichi.
        </li>
        <li>
          <strong>Conferma dell'età minima e accettazione dei Termini:</strong> registriamo solo che hai dichiarato di avere almeno {LEGAL.minAge} anni, la data della dichiarazione e la versione dei Termini accettata. Non conserviamo la tua data di nascita.
        </li>
        <li>
          <strong>Dati che inserisci nell'app:</strong> squadre, rose (nomi, numeri di maglia, ruoli), partite e statistiche.
        </li>
        <li>
          <strong>Dati di abbonamento:</strong> piano, ciclo di fatturazione, stato e identificativi Stripe. I dati della carta sono gestiti direttamente da Stripe: non li vediamo e non li conserviamo.
        </li>
        <li>
          <strong>Codici prepagati:</strong> codice usato, data e identificativo dell'account che lo ha riscattato.
        </li>
        <li>
          <strong>Dati tecnici:</strong> indirizzo IP, tipo di browser o dispositivo e log di sicurezza generati dai fornitori; elenco dei dispositivi collegati (codice casuale, tipo, date di accesso), per il limite di 2 per account. Con lo staff (Premium): email dei collaboratori invitati, che vedono squadre, rose, partite e statistiche del mister.
        </li>
      </ul>

      <h2>3. Perché li trattiamo e su quale base</h2>
      <ul>
        <li>Creare l'account e fornirti il servizio (esecuzione del contratto, art. 6.1.b GDPR).</li>
        <li>Gestire abbonamenti, pagamenti e obblighi fiscali (contratto e obbligo di legge, art. 6.1.b e 6.1.c).</li>
        <li>Verificare che tu abbia l'età minima e registrare l'accettazione dei Termini (obbligo di legge e legittimo interesse, art. 6.1.c e 6.1.f).</li>
        <li>Sicurezza, prevenzione di abusi e frodi, assistenza (legittimo interesse, art. 6.1.f).</li>
      </ul>
      <p>Non facciamo profilazione né pubblicità e non vendiamo i tuoi dati.</p>

      <h2>4. Dati dei giocatori e minori</h2>
      <p>
        Il servizio è riservato a persone con almeno {LEGAL.minAge} anni. Gli utenti tra {LEGAL.minAge} e 17 anni possono usare l'app con il piano gratuito; per i piani a pagamento serve l'autorizzazione di un genitore o tutore. Le squadre che gestisci possono includere giocatori minorenni. I dati dei giocatori che inserisci sono dati di terzi: sei tu (o la tua società sportiva) a decidere se e come inserirli, e a dover informare i giocatori o i loro genitori. Per questi dati noi li conserviamo e li trattiamo per tuo conto, al solo scopo di far funzionare l'app.
      </p>
      <p>Ti consigliamo di inserire solo il necessario (nome o soprannome, numero, ruolo) e di non inserire dati particolari, come informazioni sulla salute.</p>

      <h2>5. A chi comunichiamo i dati</h2>
      <p>Ci appoggiamo a fornitori che trattano i dati per nostro conto:</p>
      <ul>
        <li>Google Ireland / Google LLC (Firebase Authentication, database Firestore, hosting, accesso con Google). Firebase Authentication tratta i dati negli Stati Uniti.</li>
        <li>Vercel Inc., Stati Uniti (funzioni server per pagamenti, codici prepagati ed eliminazione account).</li>
        <li>Stripe (Stripe Payments Europe, Irlanda, e Stripe Inc., Stati Uniti): pagamenti e fatturazione. Riceve email, identificativo dell'account e i dati di pagamento che inserisci sulla sua pagina.</li>
        <li>GitHub (Microsoft), Stati Uniti: solo se scarichi l'app Android; riceve indirizzo IP e dati tecnici della richiesta.</li>
      </ul>

      <h2>6. Trasferimenti fuori dallo Spazio Economico Europeo</h2>
      <p>
        I fornitori indicati possono trattare dati negli Stati Uniti. Il trasferimento si basa sulla decisione di adeguatezza EU-U.S. Data Privacy Framework, per i fornitori che vi aderiscono, e sulle clausole contrattuali standard della Commissione europea.
      </p>

      <h2>7. Per quanto tempo conserviamo i dati</h2>
      <p>
        Conserviamo i dati dell'account e quelli inseriti nell'app finché il tuo account è attivo. Se elimini l'account (o ce lo chiedi), li eliminiamo, salvo ciò che dobbiamo conservare per legge (ad esempio la documentazione contabile, per 10 anni).
      </p>

      <h2>8. I tuoi diritti</h2>
      <p>
        Puoi chiedere accesso, rettifica, cancellazione, limitazione, portabilità dei dati e opporti al trattamento (artt. 15-22 GDPR). Puoi eliminare il tuo account in autonomia dall'app (dalla scheda Account, "Elimina account"): cancelliamo account, squadre, rose e partite e annulliamo l'abbonamento. Per le altre richieste scrivi a <Mail />. Hai anche il diritto di presentare reclamo al Garante per la protezione dei dati personali (garanteprivacy.it).
      </p>

      <h2>9. Sicurezza</h2>
      <p>
        Le regole del database fanno in modo che ogni utente possa leggere e modificare solo i propri dati, e i dati di abbonamento possono essere scritti solo dal server. Nessun sistema è sicuro al 100%: se ne sei a conoscenza, segnalaci subito qualsiasi problema.
      </p>

      <h2>10. Cookie</h2>
      <p>
        Per i dettagli su cookie e tecnologie simili vedi la <a href="#/cookie">Cookie Policy</a>.
      </p>

      <h2>11. Modifiche</h2>
      <p>Se cambiamo questa informativa aggiorneremo la data in alto e, per le modifiche importanti, ti avviseremo nell'app.</p>
    </>
  );
}

function Cookie() {
  const rows = [
    { name: "firebaseLocalStorageDb (IndexedDB)", who: "Firebase Authentication (Google)", why: "Ti mantiene collegato dopo l'accesso", type: "Tecnico", dur: "Fino al logout" },
    { name: "cs_device (Local Storage)", who: "Coach Stats", why: "Identifica il dispositivo per il limite di 2 per account", type: "Tecnico", dur: "Finché non cancelli i dati del browser" },
    { name: "cs_cookie_notice (Local Storage)", who: "Coach Stats", why: "Ricorda che hai visto questo avviso", type: "Tecnico", dur: "Finché non cancelli i dati del browser" },
    { name: "cs_intro_seen (Session Storage)", who: "Coach Stats", why: "Evita di ripetere l'animazione iniziale", type: "Tecnico", dur: "Fino alla chiusura della scheda" },
    { name: "Cookie di Google", who: "Google", why: "Solo se scegli «Accedi con Google», nella finestra di Google", type: "Tecnico di terze parti", dur: "Secondo Google" },
    { name: "Cookie di Stripe", who: "Stripe", why: "Solo nelle pagine di pagamento e gestione abbonamento su stripe.com", type: "Tecnico e antifrode", dur: "Secondo Stripe" },
  ];
  return (
    <>
      <p>
        Questa pagina spiega quali cookie e tecnologie simili (come il Local Storage e IndexedDB del browser) usa {LEGAL.appName}.
      </p>

      <h2>1. Cosa usiamo</h2>
      <div style={{ overflowX: "auto", margin: "12px 0" }}>
        <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 560, fontSize: 13.5 }}>
          <thead>
            <tr>
              {["Nome", "Fornitore", "A cosa serve", "Tipo", "Durata"].map((h) => (
                <th key={h} style={{ textAlign: "left", padding: "8px 10px", borderBottom: `1px solid ${C.line}`, color: C.white }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                {[r.name, r.who, r.why, r.type, r.dur].map((v, i) => (
                  <td key={i} style={{ padding: "8px 10px", borderBottom: `1px solid ${C.line}`, verticalAlign: "top" }}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>2. Cosa non usiamo</h2>
      <p>
        I caratteri tipografici sono serviti dal nostro sito. Non usiamo cookie di profilazione, di pubblicità o di analisi statistica, e non includiamo pulsanti o strumenti dei social network. Per questo motivo non serve un tuo consenso: ti informiamo soltanto. Se in futuro aggiungeremo strumenti di analisi o marketing, ti chiederemo il consenso prima di attivarli e aggiorneremo questa pagina.
      </p>

      <h2>3. Come controllarli dal browser</h2>
      <p>
        Puoi cancellare o bloccare cookie e dati del sito dalle impostazioni del tuo browser. Se elimini i dati di accesso, dovrai rifare il login.
      </p>

      <h2>4. Cambiare idea</h2>
      <p>
        Puoi rivedere l'avviso in qualsiasi momento dal link "Gestisci cookie" in fondo alle pagine del sito.
      </p>

      <h2>5. Contatti</h2>
      <p>
        Titolare: <Field value={LEGAL.ownerName} label="Nome o ragione sociale" />. Per domande scrivi a <Mail />.
      </p>
    </>
  );
}

function Terms() {
  return (
    <>
      <p>
        Questi Termini e Condizioni regolano l'uso di {LEGAL.appName} (sito, web app e app Android). Registrandoti dichiari di averli letti e accettati.
      </p>

      <h2>1. Il servizio</h2>
      <p>
        {LEGAL.appName} è uno strumento per allenatori di calcio e basket per tracciare le statistiche dei giocatori durante le partite, gestire squadre e rose e consultare lo storico.
      </p>

      <h2>2. Chi può usarlo</h2>
      <p>
        Per registrarti devi avere almeno <strong style={{ color: C.white }}>{LEGAL.minAge} anni</strong>. Al momento della registrazione ti chiediamo di confermarlo e di indicare la tua data di nascita; se hai meno di {LEGAL.minAge} anni non puoi creare l'account. Se hai tra {LEGAL.minAge} e 17 anni puoi usare il piano gratuito; per acquistare un piano a pagamento serve l'autorizzazione di un genitore o tutore. Dichiarare il falso può comportare la chiusura dell'account.
      </p>

      <h2>3. Account e sicurezza</h2>
      <p>
        Sei responsabile della riservatezza delle tue credenziali e di ciò che accade con il tuo account. Fornisci dati veritieri e avvisaci se sospetti un uso non autorizzato.
      </p>

      <h2>4. Piani e pagamenti</h2>
      <ul>
        <li>Il piano Base è gratuito. I piani Pro e Premium sono a pagamento, con fatturazione mensile o annuale, e si rinnovano automaticamente fino a disdetta.</li>
        <li>I pagamenti sono gestiti da Stripe. I prezzi e le caratteristiche dei piani sono quelli mostrati nella schermata Piani al momento dell'acquisto.</li>
        <li>Puoi gestire o disdire l'abbonamento in ogni momento dal portale di fatturazione, raggiungibile dalla schermata Piani. La disdetta ha effetto alla fine del periodo già pagato.</li>
        <li>Se sei un consumatore puoi esercitare il diritto di recesso nei casi e nei limiti previsti dal Codice del Consumo (D.Lgs. 206/2005). Per farlo scrivi a <Mail />.</li>
      </ul>

      <h2>5. Codici prepagati</h2>
      <p>
        I codici prepagati attivano un piano per il periodo indicato, sono monouso e personali, e non sono rimborsabili, salvo quanto previsto dalla legge.
      </p>

      <h2>6. Uso corretto</h2>
      <p>
        Non puoi usare il servizio per attività illecite, per tentare di eludere i limiti dei piani o di accedere a dati altrui, né per compromettere il funzionamento dell'app. Puoi sospendere o chiudere l'account in caso di violazione.
      </p>

      <h2>7. I tuoi contenuti</h2>
      <p>
        I dati che inserisci (squadre, rose, partite, statistiche) restano tuoi. Ci autorizzi a conservarli e trattarli solo per erogarti il servizio. Sei responsabile di avere il diritto di inserire i dati di giocatori e collaboratori e di informarli come richiesto dalla legge (vedi la <a href="#/privacy">Privacy Policy</a>).
      </p>

      <h2>8. Proprietà intellettuale</h2>
      <p>
        Il software, il marchio, il logo e la grafica di {LEGAL.appName} sono del titolare. Ti concediamo un diritto personale, non esclusivo e revocabile di usare l'app secondo questi Termini.
      </p>

      <h2>9. Disponibilità e responsabilità</h2>
      <p>
        Facciamo il possibile perché il servizio sia sempre disponibile e i dati al sicuro, ma non possiamo garantire l'assenza di interruzioni o errori. Le statistiche sono uno strumento di supporto: le decisioni sportive restano tue. Nei limiti consentiti dalla legge, non rispondiamo di danni indiretti o di perdita di dati dovuti a cause non imputabili a noi. Nulla di questo articolo limita i diritti che la legge riconosce ai consumatori.
      </p>

      <h2>10. Modifiche ai Termini e al servizio</h2>
      <p>
        Possiamo aggiornare i Termini o modificare il servizio. Per le modifiche importanti ti avviseremo nell'app o via email. Se continui a usare il servizio dopo l'avviso, accetti la nuova versione.
      </p>

      <h2>11. Legge applicabile e foro competente</h2>
      <p>
        Si applica la legge italiana. Se sei un consumatore resta competente il foro del tuo luogo di residenza o domicilio.
      </p>

      <h2>12. Contatti</h2>
      <p>
        Titolare: <Field value={LEGAL.ownerName} label="Nome o ragione sociale" />. Per assistenza e comunicazioni scrivi a <Mail />.
      </p>
    </>
  );
}

const PAGES = {
  privacy: { title: "Privacy Policy", Body: Privacy },
  cookie: { title: "Cookie Policy", Body: Cookie },
  termini: { title: "Termini e Condizioni", Body: Terms },
};

export const LEGAL_ROUTES = Object.keys(PAGES);

/* ---------- pagina legale ---------- */
export function LegalPage({ page, onBack }) {
  const cfg = PAGES[page];
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);
  if (!cfg) return null;
  const { Body } = cfg;
  return (
    <div style={{ minHeight: "100dvh", background: C.bg, color: C.text, fontFamily: "'Inter', sans-serif" }}>
      <style>{`
        .lg h2 { font-family: 'Anton', sans-serif; font-weight: 400; letter-spacing: .4px; font-size: 20px; color: ${C.white}; margin: 30px 0 8px; }
        .lg p, .lg li { font-size: 15px; line-height: 1.65; }
        .lg ul { padding-left: 20px; margin: 8px 0; }
        .lg li { margin: 6px 0; }
        .lg a { color: ${C.amber}; }
        .lg-tab { padding: 8px 12px; border-radius: 8px; font-size: 13px; font-weight: 600; text-decoration: none; border: 1px solid ${C.line}; color: ${C.text}; white-space: nowrap; }
        .lg-tab.on { background: ${C.amber}; color: #111827; border-color: ${C.amber}; }
      `}</style>
      <header
        style={{
          borderBottom: `1px solid ${C.line}`,
          padding: "12px 20px",
          paddingTop: "max(12px, env(safe-area-inset-top))",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <a href="#/" onClick={onBack} style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none" }}>
          <img src="/favicon.png" alt="" width="32" height="32" style={{ borderRadius: 8 }} />
          <span style={{ fontFamily: "'Anton', sans-serif", fontSize: 20, color: C.white, letterSpacing: 0.5 }}>
            COACH<span style={{ color: C.amber }}>STATS</span>
          </span>
        </a>
        <a href="#/" onClick={onBack} style={{ color: C.text, fontSize: 13, textDecoration: "none", border: `1px solid ${C.line}`, padding: "8px 12px", borderRadius: 8 }}>
          ← Torna indietro
        </a>
      </header>

      <main style={{ maxWidth: 760, margin: "0 auto", padding: "24px 20px 80px" }}>
        <nav style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 6 }}>
          {Object.entries(PAGES).map(([id, p]) => (
            <a key={id} href={`#/${id}`} className={`lg-tab${id === page ? " on" : ""}`}>
              {p.title}
            </a>
          ))}
        </nav>
        <h1 style={{ fontFamily: "'Anton', sans-serif", fontWeight: 400, fontSize: 34, color: C.white, margin: "22px 0 4px", lineHeight: 1.1 }}>{cfg.title}</h1>
        <div style={{ color: C.muted, fontSize: 13 }}>Ultimo aggiornamento: {LEGAL.lastUpdate}</div>
        <div className="lg">
          <Body />
        </div>
      </main>
    </div>
  );
}

/* ---------- link legali sempre visibili (sito e app) ---------- */
export function LegalFooter({ version }) {
  const a = { color: "#8C9AB0", fontSize: 12, textDecoration: "none" };
  return (
    <footer style={{ borderTop: "1px solid #243044", background: "#0D1320", padding: "12px 20px", paddingBottom: "max(12px, env(safe-area-inset-bottom))", display: "flex", gap: 16, flexWrap: "wrap", justifyContent: "center", fontFamily: "'Inter', sans-serif" }}>
      <a href="#/privacy" style={a}>Privacy</a>
      <a href="#/cookie" style={a}>Cookie</a>
      <a href="#/termini" style={a}>Termini</a>
      <a href="#/cookie" style={a} onClick={(e) => { e.preventDefault(); openCookieNotice(); }}>Gestisci cookie</a>
      {version && <div style={{ ...a, color: "#6B7890", flexBasis: "100%", textAlign: "center" }}>Coach Stats v{version}</div>}
    </footer>
  );
}

/* ---------- banner cookie ---------- */
const NOTICE_KEY = "cs_cookie_notice";

export function openCookieNotice() {
  window.dispatchEvent(new Event("cs-open-cookie"));
}

export function CookieBanner() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let seen = false;
    try {
      seen = !!localStorage.getItem(NOTICE_KEY);
    } catch (e) {
      /* storage non disponibile: mostra l'avviso */
    }
    setOpen(!seen);
    const reopen = () => setOpen(true);
    window.addEventListener("cs-open-cookie", reopen);
    return () => window.removeEventListener("cs-open-cookie", reopen);
  }, []);

  const close = () => {
    try {
      localStorage.setItem(NOTICE_KEY, new Date().toISOString());
    } catch (e) {
      /* ignora */
    }
    setOpen(false);
  };

  if (!open) return null;
  return (
    <div
      role="dialog"
      className="cs-cookie"
      aria-label="Informativa sui cookie"
      style={{
        position: "fixed",
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 1000,
        background: C.card,
        borderTop: `1px solid ${C.line}`,
        boxShadow: "0 -10px 30px rgba(0,0,0,.35)",
        padding: "14px 20px",
        paddingBottom: "max(14px, env(safe-area-inset-bottom))",
        fontFamily: "'Inter', sans-serif",
      }}
    >
      <div style={{ maxWidth: 980, margin: "0 auto", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
        <p style={{ flex: "1 1 320px", margin: 0, color: C.text, fontSize: 13.5, lineHeight: 1.55 }}>
          Usiamo solo cookie e dati tecnici necessari al funzionamento (ad esempio per mantenerti collegato). Non usiamo cookie di profilazione né pubblicitari. Dettagli nella{" "}
          <a href="#/cookie" style={{ color: C.amber }}>
            Cookie Policy
          </a>{" "}
          e nella{" "}
          <a href="#/privacy" style={{ color: C.amber }}>
            Privacy Policy
          </a>
          .
        </p>
        <button onClick={close} style={{ padding: "11px 22px", borderRadius: 9, border: "none", background: C.amber, color: "#111827", fontWeight: 700, fontSize: 14 }}>
          Ho capito
        </button>
      </div>
    </div>
  );
}
