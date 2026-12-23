import React, { useState } from "react";
import { LEGAL } from "./legalConfig";
import { openCookieNotice } from "./Legal";
import { BrandLogo } from "./Intro";
import { APK_URL } from "./brand";

const C = {
  bg: "#090D16",
  bg2: "#122820",
  card: "#152e21",
  line: "#2c4a37",
  text: "#cfe0d4",
  muted: "#8fab9a",
  white: "#f5f3ee",
  amber: "#e8a33d",
  green: "#3fae68",
  red: "#c1443b",
};
const anton = "'Anton', sans-serif";
const mono = "'Space Mono', monospace";

/* Prezzi e funzioni: stessi valori della schermata Piani dell'app (PlansScreen in App.jsx).
   Se cambi i piani là, aggiornali anche qui. */
const PLANS = [
  { id: "base", name: "Base", price: "Gratis", sub: "Per iniziare", features: ["1 squadra", "Partita completa: cronometro, tiri, cambi, cartellini", "Nessuno storico partite", "Nessun export"] },
  { id: "pro", name: "Pro", price: "€4,99", sub: "al mese · €50,99 all'anno", features: ["Fino a 3 squadre", "Storico partite completo", "2 export Excel al mese", "Tutto quanto in Base"], highlight: true },
  { id: "premium", name: "Premium", price: "€9,99", sub: "al mese · €99,99 all'anno", features: ["Squadre illimitate", "Storico partite completo", "Export Excel illimitati", "Statistiche aggregate stagionali", "Accesso condiviso con un vice-allenatore", "Tutto quanto in Pro"] },
];

const FEATURES = [
  ["Partita in tempo reale", "Cronometro per tempo o quarto, punteggio e minuti giocati di ogni giocatore, aggiornati mentre si gioca."],
  ["Tiri sul campo", "Tocchi il campo per segnare dove nasce ogni tiro. Nel basket canestri da 2, da 3 e tiri liberi."],
  ["Cambi e cartellini", "Sostituzioni tra campo e panchina, ammonizioni ed espulsioni, tutto nel registro eventi."],
  ["Annulla e ripeti", "Hai toccato il pulsante sbagliato? Annulli l'ultimo evento senza perdere il filo."],
  ["Squadre e rose", "Calcio o basket, giocatori con numero e ruolo, titolari, panchina e assenti."],
  ["Storico ed Excel", "Ogni partita finita resta nello storico. Esporti il report in Excel per lo staff."],
];

const FAQ = [
  { q: "Serve un'età minima per registrarsi?", a: `Sì, bisogna avere almeno ${LEGAL.minAge} anni. Alla registrazione ti chiediamo la data di nascita per verificarlo. Sotto i 18 anni i piani a pagamento richiedono l'autorizzazione di un genitore.` },
  { q: "Su quali dispositivi funziona?", a: "Su telefono, tablet e computer, direttamente dal browser. Il layout si adatta alla dimensione dello schermo, anche in orizzontale a bordo campo." },
  { q: "Per quali sport?", a: "Calcio e basket. Per ogni squadra scegli lo sport e l'app ti mostra le statistiche giuste." },
  { q: "I miei dati sono al sicuro?", a: "Accedi con email e password o con Google e ognuno vede solo i propri dati. I pagamenti sono gestiti da Stripe: i dati della carta non passano da noi." },
  { q: "Posso disdire l'abbonamento?", a: "Sì, in ogni momento dal portale di fatturazione nella schermata Piani. Puoi anche attivare un piano con un codice prepagato." },
  { q: "Posso provarlo gratis?", a: "Sì. Il piano Base è gratuito e include una squadra e la partita completa." },
];

/* ---------- cornice telefono con anteprima ----------
   Se esiste /screens/<nome>.png (uno screenshot reale dell'app, messo in public/screens/)
   viene mostrato quello, altrimenti si vede la schermata illustrata. */
function Phone({ name, children, label }) {
  const [imgOk, setImgOk] = useState(true);
  return (
    <figure style={{ margin: 0, textAlign: "center" }}>
      <div
        style={{
          width: 240,
          height: 480,
          margin: "0 auto",
          background: "#0a1a12",
          border: "3px solid #284636",
          borderRadius: 32,
          padding: 7,
          boxShadow: "0 18px 40px rgba(0,0,0,.45)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div style={{ position: "absolute", top: 9, left: "50%", transform: "translateX(-50%)", width: 64, height: 6, borderRadius: 4, background: "#1c3e2c", zIndex: 2 }} />
        <div style={{ width: "100%", height: "100%", borderRadius: 24, overflow: "hidden", background: C.bg2, position: "relative" }}>
          {imgOk && (
            <img
              src={`/screens/${name}.png`}
              alt={label}
              onError={() => setImgOk(false)}
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", zIndex: 1, background: C.bg2 }}
            />
          )}
          {children}
        </div>
      </div>
      <figcaption style={{ marginTop: 12, color: C.muted, fontSize: 13 }}>{label}</figcaption>
    </figure>
  );
}

const mTitle = { fontFamily: anton, fontSize: 17, color: C.white, letterSpacing: 0.4 };
const mCard = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 9, padding: "8px 9px" };
const mBtn = (bg, color = "#0f2318") => ({ background: bg, color, borderRadius: 6, padding: "4px 7px", fontSize: 9, fontWeight: 700, border: bg === "transparent" ? `1px solid ${C.line}` : "none" });

function MockTeams() {
  const teams = [
    { icon: "AR", name: "ASD Rovereto", meta: "Serie D · 18 giocatori" },
    { icon: "BL", name: "Basket Lomazzo U16", meta: "Under 16 · 12 giocatori" },
  ];
  return (
    <div style={{ padding: "26px 12px 12px", fontFamily: "'Inter', sans-serif" }}>
      <div style={mTitle}>
        LE MIE <span style={{ color: C.amber }}>SQUADRE</span>
      </div>
      <div style={{ display: "flex", gap: 6, margin: "10px 0" }}>
        {[["2", "Squadre"], ["30", "Giocatori"], ["14", "Partite"]].map(([n, l]) => (
          <div key={l} style={{ ...mCard, flex: 1, textAlign: "center", padding: "6px 2px" }}>
            <div style={{ fontFamily: anton, fontSize: 16, color: C.amber }}>{n}</div>
            <div style={{ fontSize: 8.5, color: C.muted }}>{l}</div>
          </div>
        ))}
      </div>
      {teams.map((t) => (
        <div key={t.name} style={{ ...mCard, marginBottom: 8 }}>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <div style={{ fontFamily: anton, fontSize: 13, color: C.amber, width: 26 }}>{t.icon}</div>
            <div>
              <div style={{ color: C.white, fontSize: 11.5, fontWeight: 700 }}>{t.name}</div>
              <div style={{ color: C.muted, fontSize: 9 }}>{t.meta}</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 5, marginTop: 8 }}>
            <span style={mBtn(C.green)}>Inizia partita</span>
            <span style={mBtn("transparent", C.text)}>Storico</span>
            <span style={mBtn(C.amber)}>Rosa</span>
          </div>
        </div>
      ))}
      <div style={{ border: `1px dashed ${C.line}`, borderRadius: 9, padding: 9, textAlign: "center", color: C.text, fontSize: 10 }}>+ Nuova squadra</div>
    </div>
  );
}

function MockMatch() {
  const dots = [
    [30, 30, C.green, "★"], [55, 44, C.green, "▲"], [70, 25, C.red, "▲"], [42, 62, C.green, "▲"], [62, 68, C.red, "▲"],
  ];
  return (
    <div style={{ padding: "26px 10px 10px", fontFamily: "'Inter', sans-serif" }}>
      <div style={{ ...mCard, textAlign: "center" }}>
        <div style={{ fontSize: 8.5, color: C.muted }}>1° TEMPO · ASD ROVERETO vs CASTELLO</div>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "baseline", gap: 10 }}>
          <span style={{ fontFamily: anton, fontSize: 30, color: C.white }}>2</span>
          <span style={{ fontFamily: mono, fontSize: 12, color: C.amber }}>34:12</span>
          <span style={{ fontFamily: anton, fontSize: 30, color: C.white }}>1</span>
        </div>
      </div>
      <div style={{ position: "relative", height: 150, margin: "8px 0", borderRadius: 8, background: "#1f5a37", border: "1px solid #2c7a4a" }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: "50%", height: 1, background: "rgba(255,255,255,.35)" }} />
        <div style={{ position: "absolute", left: "50%", top: "50%", width: 36, height: 36, marginLeft: -18, marginTop: -18, borderRadius: "50%", border: "1px solid rgba(255,255,255,.35)" }} />
        <div style={{ position: "absolute", left: "30%", right: "30%", top: 0, height: 24, border: "1px solid rgba(255,255,255,.35)", borderTop: "none" }} />
        {dots.map(([x, y, c, s], i) => (
          <span key={i} style={{ position: "absolute", left: `${x}%`, top: `${y}%`, color: c, fontSize: 13, textShadow: "0 1px 2px #000" }}>
            {s}
          </span>
        ))}
      </div>
      {[["9", "Bianchi", "1 gol · 3 tiri"], ["7", "Rossi", "2 tiri · 1 assist"], ["4", "Verdi", "1 giallo"]].map(([n, p, s]) => (
        <div key={p} style={{ ...mCard, display: "flex", alignItems: "center", gap: 7, marginBottom: 5, padding: "5px 8px" }}>
          <span style={{ fontFamily: anton, color: C.amber, fontSize: 13, width: 14 }}>{n}</span>
          <span style={{ color: C.white, fontSize: 10.5, fontWeight: 600, flex: 1 }}>{p}</span>
          <span style={{ color: C.muted, fontSize: 8.5 }}>{s}</span>
        </div>
      ))}
    </div>
  );
}

function MockRoster() {
  const rows = [["1", "Neri", "Portiere", "Titolare"], ["4", "Verdi", "Difensore", "Titolare"], ["7", "Rossi", "Centrocampista", "Titolare"], ["9", "Bianchi", "Attaccante", "Panchina"], ["11", "Gallo", "Attaccante", "Assente"]];
  const col = { Titolare: C.green, Panchina: C.amber, Assente: C.red };
  return (
    <div style={{ padding: "26px 12px 12px", fontFamily: "'Inter', sans-serif" }}>
      <div style={mTitle}>
        LA <span style={{ color: C.amber }}>ROSA</span>
      </div>
      <div style={{ color: C.muted, fontSize: 9, margin: "2px 0 10px" }}>ASD Rovereto · Imposta la partita</div>
      {rows.map(([n, p, r, s]) => (
        <div key={p} style={{ ...mCard, display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
          <span style={{ fontFamily: anton, color: C.amber, fontSize: 15, width: 18 }}>{n}</span>
          <div style={{ flex: 1 }}>
            <div style={{ color: C.white, fontSize: 11, fontWeight: 700 }}>{p}</div>
            <div style={{ color: C.muted, fontSize: 8.5 }}>{r}</div>
          </div>
          <span style={{ fontSize: 8.5, fontWeight: 700, color: col[s], border: `1px solid ${col[s]}`, borderRadius: 5, padding: "2px 5px" }}>{s}</span>
        </div>
      ))}
      <div style={{ ...mBtn(C.green), textAlign: "center", padding: "9px 0", fontSize: 11, marginTop: 8, borderRadius: 8 }}>Inizia partita</div>
    </div>
  );
}

function MockHistory() {
  const rows = [["14 dic", "Castello", "3 – 1", C.green], ["7 dic", "Pro Lario", "0 – 0", C.amber], ["30 nov", "Olimpia", "1 – 2", C.red], ["23 nov", "Real Monte", "2 – 0", C.green]];
  return (
    <div style={{ padding: "26px 12px 12px", fontFamily: "'Inter', sans-serif" }}>
      <div style={mTitle}>
        STORICO <span style={{ color: C.amber }}>PARTITE</span>
      </div>
      <div style={{ color: C.muted, fontSize: 9, margin: "2px 0 10px" }}>ASD Rovereto</div>
      {rows.map(([d, o, s, c]) => (
        <div key={d} style={{ ...mCard, display: "flex", alignItems: "center", gap: 8, marginBottom: 6, borderLeft: `3px solid ${c}` }}>
          <div style={{ flex: 1 }}>
            <div style={{ color: C.white, fontSize: 11, fontWeight: 700 }}>vs {o}</div>
            <div style={{ color: C.muted, fontSize: 8.5 }}>{d}</div>
          </div>
          <span style={{ fontFamily: anton, color: C.white, fontSize: 15 }}>{s}</span>
        </div>
      ))}
      <div style={{ ...mBtn(C.amber), textAlign: "center", padding: "9px 0", fontSize: 11, marginTop: 8, borderRadius: 8 }}>Esporta in Excel</div>
    </div>
  );
}

/* ---------- pagina ---------- */
export default function Landing({ onLogin, onSignup, version }) {
  const wrap = { maxWidth: 1040, margin: "0 auto", padding: "0 24px" };
  const sec = { ...wrap, padding: "96px 24px" };
  const h2 = { fontFamily: anton, fontWeight: 400, fontSize: "clamp(28px, 4.5vw, 38px)", color: C.white, margin: "0 0 40px", lineHeight: 1.1 };
  const primary = { padding: "14px 26px", borderRadius: 8, border: "none", background: C.amber, color: "#152e21", fontWeight: 700, fontSize: 15 };
  const text = { background: "none", border: "none", color: C.text, fontSize: 14, padding: "10px 6px" };

  return (
    <div style={{ background: C.bg, color: C.text, fontFamily: "'Inter', sans-serif", minHeight: "100dvh" }}>
      <style>{`
        html { scroll-behavior: smooth; scroll-padding-top: 70px; }
        .lp-nav a { color: ${C.text}; text-decoration: none; font-size: 14px; padding: 8px 12px; }
        .lp-nav a:hover { color: ${C.white}; }
        .lp-hero { display: grid; gap: 56px; grid-template-columns: 1.15fr .85fr; align-items: center; }
        .lp-rows { display: grid; grid-template-columns: 1fr 1fr; column-gap: 64px; }
        .lp-phones { display: grid; gap: 40px 24px; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); justify-items: center; }
        .lp-plans { display: grid; gap: 0 40px; grid-template-columns: repeat(3, 1fr); }
        .lp-foot a { color: ${C.muted}; text-decoration: none; font-size: 13.5px; }
        .lp-foot a:hover { color: ${C.white}; }
        details > summary { list-style: none; cursor: pointer; }
        details > summary::-webkit-details-marker { display: none; }
        @media (max-width: 860px) {
          .lp-nav { display: none; }
          .lp-hero { grid-template-columns: 1fr; gap: 40px; }
          .lp-hero-phone { order: 2; }
          .lp-rows { grid-template-columns: 1fr; }
          .lp-plans { grid-template-columns: 1fr; gap: 36px 0; }
        }
      `}</style>

      <header style={{ position: "sticky", top: 0, zIndex: 50, background: "rgba(9,13,22,.94)", borderBottom: `1px solid ${C.line}`, paddingTop: "env(safe-area-inset-top)" }}>
        <div style={{ ...wrap, padding: "12px 24px", display: "flex", alignItems: "center", gap: 8 }}>
          <a href="#" aria-label="Coach Stats" style={{ textDecoration: "none", marginRight: "auto" }}>
            <BrandLogo size={30} />
          </a>
          <nav className="lp-nav" style={{ display: "flex" }}>
            <a href="#funzioni">Funzioni</a>
            <a href="#schermate">L'app</a>
            <a href="#piani">Piani</a>
            <a href="#faq">Domande</a>
          </nav>
          <button onClick={onLogin} style={text}>
            Accedi
          </button>
          <button onClick={onSignup} style={{ ...primary, padding: "9px 16px", fontSize: 14 }}>
            Inizia gratis
          </button>
        </div>
      </header>

      <section style={{ ...sec, paddingTop: 88 }}>
        <div className="lp-hero">
          <div>
            <h1 style={{ fontFamily: anton, fontWeight: 400, fontSize: "clamp(40px, 6.4vw, 64px)", lineHeight: 1.04, color: C.white, margin: "0 0 22px" }}>
              Le statistiche della tua squadra, mentre si gioca.
            </h1>
            <p style={{ fontSize: 17.5, lineHeight: 1.65, color: C.text, maxWidth: 480, margin: "0 0 32px" }}>
              Coach Stats raccoglie i dati di gara di calcio e basket: tiri, cambi, minuti e cartellini. A fine partita il report di ogni giocatore è già pronto.
            </p>
            <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
              <button onClick={onSignup} style={primary}>
                Crea l'account gratuito
              </button>
              <a href="#schermate" style={{ color: C.text, fontSize: 14.5, textDecoration: "underline", textUnderlineOffset: 4 }}>
                Guarda l'app
              </a>
              <a href={APK_URL} style={{ color: C.text, fontSize: 14.5, textDecoration: "underline", textUnderlineOffset: 4 }}>
                Scarica l'ultima versione (Android)
              </a>
            </div>
            <div style={{ color: C.muted, fontSize: 13, marginTop: 18 }}>Piano Base gratuito · Dai {LEGAL.minAge} anni · Telefono, tablet e computer</div>
          </div>
          <div className="lp-hero-phone">
            <Phone name="partita" label="">
              <MockMatch />
            </Phone>
          </div>
        </div>
      </section>

      <section id="funzioni" style={{ ...sec, borderTop: `1px solid ${C.line}` }}>
        <h2 style={h2}>Cosa registri durante la partita</h2>
        <div className="lp-rows">
          {FEATURES.map(([t, d]) => (
            <div key={t} style={{ padding: "20px 0", borderTop: `1px solid ${C.line}` }}>
              <div style={{ color: C.white, fontWeight: 600, fontSize: 16, marginBottom: 6 }}>{t}</div>
              <div style={{ fontSize: 14.5, lineHeight: 1.65, color: C.text }}>{d}</div>
            </div>
          ))}
        </div>
      </section>

      <section id="schermate" style={{ ...sec, borderTop: `1px solid ${C.line}` }}>
        <h2 style={h2}>L'app</h2>
        <div className="lp-phones">
          <Phone name="squadre" label="Le tue squadre">
            <MockTeams />
          </Phone>
          <Phone name="partita" label="La partita">
            <MockMatch />
          </Phone>
          <Phone name="storico" label="Storico ed export">
            <MockHistory />
          </Phone>
        </div>
      </section>

      <section id="piani" style={{ ...sec, borderTop: `1px solid ${C.line}` }}>
        <h2 style={h2}>Piani</h2>
        <div className="lp-plans">
          {PLANS.map((p) => (
            <div key={p.id} style={{ borderTop: `2px solid ${p.highlight ? C.amber : C.line}`, paddingTop: 20, display: "flex", flexDirection: "column" }}>
              <div style={{ color: C.white, fontWeight: 600, fontSize: 16 }}>{p.name}</div>
              <div style={{ fontFamily: anton, fontSize: 36, color: C.white, margin: "8px 0 2px" }}>{p.price}</div>
              <div style={{ color: C.muted, fontSize: 13, marginBottom: 20 }}>{p.sub}</div>
              <div style={{ flex: 1, marginBottom: 22 }}>
                {p.features.map((f) => (
                  <div key={f} style={{ fontSize: 14.5, lineHeight: 1.5, padding: "9px 0", borderTop: `1px solid ${C.line}` }}>
                    {f}
                  </div>
                ))}
              </div>
              <button onClick={onSignup} style={p.highlight ? primary : { ...primary, background: "transparent", color: C.white, border: `1px solid ${C.line}` }}>
                {p.id === "base" ? "Inizia gratis" : "Registrati e scegli"}
              </button>
            </div>
          ))}
        </div>
        <p style={{ color: C.muted, fontSize: 13, marginTop: 24 }}>Puoi disdire in ogni momento dalla schermata Account. Sotto i 18 anni i piani a pagamento richiedono l'autorizzazione di un genitore.</p>
      </section>

      <section id="faq" style={{ ...sec, maxWidth: 820, borderTop: `1px solid ${C.line}` }}>
        <h2 style={h2}>Domande frequenti</h2>
        {FAQ.map((f) => (
          <details key={f.q} style={{ borderTop: `1px solid ${C.line}`, padding: "18px 0" }}>
            <summary style={{ color: C.white, fontWeight: 600, fontSize: 16 }}>{f.q}</summary>
            <p style={{ margin: "10px 0 0", fontSize: 15, lineHeight: 1.7 }}>{f.a}</p>
          </details>
        ))}
        <div style={{ borderTop: `1px solid ${C.line}` }} />
      </section>

      <footer className="lp-foot" style={{ borderTop: `1px solid ${C.line}`, paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div style={{ ...wrap, padding: "36px 24px", display: "flex", gap: "12px 28px", flexWrap: "wrap", alignItems: "center" }}>
          <BrandLogo size={24} showName />
          <span style={{ flex: 1 }} />
          <a href="#/privacy">Privacy</a>
          <a href="#/cookie">Cookie</a>
          <a href="#/termini">Termini</a>
          <a href="#/cookie" onClick={(e) => { e.preventDefault(); openCookieNotice(); }}>Gestisci cookie</a>
          <a href={`mailto:${LEGAL.email}`}>Contatti</a>
          <span style={{ color: C.muted, fontSize: 12.5 }}>v{version}</span>
        </div>
      </footer>
    </div>
  );
}
