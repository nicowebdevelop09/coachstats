import React, { useState } from "react";
import { LEGAL } from "./legalConfig";
import { openCookieNotice } from "./Legal";

const C = {
  bg: "#0f2318",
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
  { icon: "⏱", title: "Partita in tempo reale", text: "Cronometro per tempo o quarto, punteggio e minuti giocati di ogni giocatore, aggiornati mentre si gioca." },
  { icon: "🎯", title: "Tiri sul campo", text: "Tocca il campo per registrare dove nasce ogni tiro: in porta, fuori, gol; oppure canestri da 2, da 3 e tiri liberi." },
  { icon: "🔁", title: "Cambi e cartellini", text: "Sostituzioni rapide tra campo e panchina, ammonizioni, espulsioni e falli, tutto nel registro eventi." },
  { icon: "↩️", title: "Errori? Annulla", text: "Hai toccato il pulsante sbagliato? Annulla e ripeti l'ultimo evento senza perdere il filo della partita." },
  { icon: "📋", title: "Squadre e rose", text: "Crea le tue squadre di calcio o basket, aggiungi i giocatori con numero e ruolo e scegli titolari, panchina e assenti." },
  { icon: "📊", title: "Storico ed Excel", text: "Ogni partita finita resta nello storico. Esporta il report in Excel per condividerlo con lo staff." },
];

const FAQ = [
  { q: "Serve un'età minima per registrarsi?", a: `Sì, bisogna avere almeno ${LEGAL.minAge} anni. Alla registrazione ti chiediamo la data di nascita per verificarlo.` },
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
    { icon: "⚽", name: "ASD Rovereto", meta: "Serie D · 18 giocatori" },
    { icon: "🏀", name: "Basket Lomazzo U16", meta: "Under 16 · 12 giocatori" },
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
            <div style={{ fontSize: 20 }}>{t.icon}</div>
            <div>
              <div style={{ color: C.white, fontSize: 11.5, fontWeight: 700 }}>{t.name}</div>
              <div style={{ color: C.muted, fontSize: 9 }}>{t.meta}</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 5, marginTop: 8 }}>
            <span style={mBtn(C.green)}>▶ Inizia partita</span>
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
      <div style={{ ...mBtn(C.green), textAlign: "center", padding: "9px 0", fontSize: 11, marginTop: 8, borderRadius: 8 }}>▶ Inizia partita</div>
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
      <div style={{ ...mBtn(C.amber), textAlign: "center", padding: "9px 0", fontSize: 11, marginTop: 8, borderRadius: 8 }}>⬇ Esporta in Excel</div>
    </div>
  );
}

/* ---------- pagina ---------- */
const APK_URL = import.meta.env.VITE_APK_URL || "";

export default function Landing({ onLogin, onSignup, version }) {
  const [menu, setMenu] = useState(false);
  const links = [
    ["funzioni", "Funzioni"],
    ["come-funziona", "Come funziona"],
    ["schermate", "Schermate"],
    ["piani", "Piani"],
    ["faq", "Domande"],
  ];

  const section = { maxWidth: 1120, margin: "0 auto", padding: "72px 20px" };
  const h2 = { fontFamily: anton, fontWeight: 400, fontSize: "clamp(28px, 5vw, 40px)", color: C.white, margin: "0 0 10px", lineHeight: 1.1 };
  const lead = { color: C.muted, fontSize: 16, lineHeight: 1.6, maxWidth: 620, margin: "0 0 36px" };
  const primary = { padding: "14px 24px", borderRadius: 10, border: "none", background: C.amber, color: "#152e21", fontWeight: 700, fontSize: 15 };
  const ghost = { padding: "13px 22px", borderRadius: 10, border: `1px solid ${C.line}`, background: "transparent", color: C.white, fontWeight: 600, fontSize: 15 };

  return (
    <div style={{ background: C.bg, color: C.text, fontFamily: "'Inter', sans-serif", minHeight: "100dvh" }}>
      <style>{`
        html { scroll-behavior: smooth; scroll-padding-top: 70px; }
        .lp-navlinks { display: flex; gap: 2px; }
        .lp-navlinks a { color: ${C.text}; text-decoration: none; font-size: 14px; padding: 8px 10px; border-radius: 8px; }
        .lp-navlinks a:hover { background: ${C.card}; }
        .lp-burger { display: none; }
        .lp-grid { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); }
        .lp-hero { display: grid; gap: 40px; grid-template-columns: 1.1fr .9fr; align-items: center; }
        .lp-phones { display: grid; gap: 34px 20px; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); justify-items: center; }
        .lp-foot a { color: ${C.muted}; text-decoration: none; font-size: 13.5px; }
        .lp-foot a:hover { color: ${C.white}; }
        @media (max-width: 860px) {
          .lp-navlinks { display: none; }
          .lp-navlinks.open { display: flex; position: absolute; top: 100%; left: 0; right: 0; flex-direction: column; background: ${C.bg}; border-bottom: 1px solid ${C.line}; padding: 8px 12px 14px; }
          .lp-burger { display: inline-flex; }
          .lp-hero { grid-template-columns: 1fr; }
          .lp-hero-phone { order: -1; }
        }
        @media (max-width: 520px) {
          .lp-cta button { width: 100%; }
          .lp-nav-btns .lp-hide-sm { display: none; }
        }
      `}</style>

      {/* NAV */}
      <header style={{ position: "sticky", top: 0, zIndex: 50, background: "rgba(15,35,24,.96)", borderBottom: `1px solid ${C.line}`, paddingTop: "env(safe-area-inset-top)" }}>
        <div style={{ maxWidth: 1120, margin: "0 auto", padding: "10px 20px", display: "flex", alignItems: "center", gap: 14, position: "relative" }}>
          <a href="#" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none", marginRight: "auto" }}>
            <img src="/favicon.png" alt="Logo Coach Stats" width="34" height="34" style={{ borderRadius: 8 }} />
            <span style={{ fontFamily: anton, fontSize: 21, color: C.white, letterSpacing: 0.5 }}>
              COACH<span style={{ color: C.amber }}>STATS</span>
            </span>
          </a>
          <nav className={`lp-navlinks${menu ? " open" : ""}`}>
            {links.map(([id, l]) => (
              <a key={id} href={`#${id}`} onClick={() => setMenu(false)}>
                {l}
              </a>
            ))}
          </nav>
          <div className="lp-nav-btns" style={{ display: "flex", gap: 8 }}>
            <button className="lp-hide-sm" onClick={onLogin} style={{ ...ghost, padding: "9px 16px", fontSize: 14 }}>
              Accedi
            </button>
            <button onClick={onSignup} style={{ ...primary, padding: "9px 16px", fontSize: 14 }}>
              Inizia gratis
            </button>
            <button className="lp-burger" aria-label="Menu" onClick={() => setMenu((m) => !m)} style={{ ...ghost, padding: "8px 12px", alignItems: "center", fontSize: 16 }}>
              {menu ? "✕" : "☰"}
            </button>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section style={{ ...section, paddingTop: 56 }}>
        <div className="lp-hero">
          <div>
            <div style={{ color: C.amber, fontFamily: mono, fontSize: 12, letterSpacing: 1.2, marginBottom: 14 }}>PER ALLENATORI DI CALCIO E BASKET</div>
            <h1 style={{ fontFamily: anton, fontWeight: 400, fontSize: "clamp(40px, 7vw, 68px)", lineHeight: 1.02, color: C.white, margin: "0 0 18px" }}>
              Le statistiche della tua squadra, <span style={{ color: C.amber }}>mentre si gioca.</span>
            </h1>
            <p style={{ fontSize: 18, lineHeight: 1.6, color: C.text, maxWidth: 520, margin: "0 0 28px" }}>
              Cronometro, tiri, cambi e cartellini a portata di dito. A fine partita hai già il report di ogni giocatore, da rivedere o esportare in Excel.
            </p>
            <div className="lp-cta" style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <button onClick={onSignup} style={primary}>
                Crea il tuo account gratis
              </button>
              <a href="#schermate" style={{ ...ghost, textDecoration: "none", display: "inline-block", textAlign: "center" }}>
                Guarda l'app
              </a>
              {APK_URL && (
                <a href={APK_URL} style={{ ...ghost, textDecoration: "none", display: "inline-block", textAlign: "center" }}>
                  ⬇ Scarica per Android
                </a>
              )}
            </div>
            <div style={{ color: C.muted, fontSize: 13, marginTop: 16 }}>Piano Base gratuito · Per maggiori di {LEGAL.minAge} anni · Telefono, tablet e PC</div>
          </div>
          <div className="lp-hero-phone">
            <Phone name="partita" label="La partita in corso">
              <MockMatch />
            </Phone>
          </div>
        </div>
      </section>

      {/* STRISCIA */}
      <div style={{ background: C.bg2, borderTop: `1px solid ${C.line}`, borderBottom: `1px solid ${C.line}` }}>
        <div style={{ maxWidth: 1120, margin: "0 auto", padding: "18px 20px", display: "flex", gap: "10px 34px", flexWrap: "wrap", justifyContent: "center", color: C.text, fontSize: 14 }}>
          <span>⚽ Calcio</span>
          <span>🏀 Basket</span>
          <span>📱 Telefono, tablet e PC</span>
          <span>☁️ Dati salvati nel cloud</span>
          <span>📊 Export Excel</span>
        </div>
      </div>

      {/* FUNZIONI */}
      <section id="funzioni" style={section}>
        <h2 style={h2}>
          Tutto quello che serve <span style={{ color: C.amber }}>a bordo campo</span>
        </h2>
        <p style={lead}>Pensata per essere usata durante la partita: pulsanti grandi, pochi tocchi, nessuna distrazione.</p>
        <div className="lp-grid">
          {FEATURES.map((f) => (
            <div key={f.title} style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: 22 }}>
              <div style={{ fontSize: 26, marginBottom: 10 }}>{f.icon}</div>
              <div style={{ color: C.white, fontWeight: 700, fontSize: 17, marginBottom: 6 }}>{f.title}</div>
              <div style={{ fontSize: 14.5, lineHeight: 1.6 }}>{f.text}</div>
            </div>
          ))}
        </div>
      </section>

      {/* COME FUNZIONA */}
      <section id="come-funziona" style={{ background: C.bg2, borderTop: `1px solid ${C.line}`, borderBottom: `1px solid ${C.line}` }}>
        <div style={section}>
          <h2 style={h2}>
            Come <span style={{ color: C.amber }}>funziona</span>
          </h2>
          <p style={lead}>Dalla registrazione alla prima partita tracciata in pochi minuti.</p>
          <div className="lp-grid">
            {[
              ["1", "Crea la squadra", "Scegli lo sport, dai un nome alla squadra e aggiungi i giocatori con numero e ruolo."],
              ["2", "Imposta la partita", "Indica l'avversario e segna chi è titolare, chi in panchina e chi assente."],
              ["3", "Traccia e rivedi", "Registra gli eventi durante il gioco. A fine partita trovi tutto nello storico, pronto da esportare."],
            ].map(([n, t, d]) => (
              <div key={n} style={{ display: "flex", gap: 16 }}>
                <div style={{ fontFamily: anton, fontSize: 44, color: C.amber, lineHeight: 1 }}>{n}</div>
                <div>
                  <div style={{ color: C.white, fontWeight: 700, fontSize: 17, marginBottom: 6 }}>{t}</div>
                  <div style={{ fontSize: 14.5, lineHeight: 1.6 }}>{d}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SCHERMATE */}
      <section id="schermate" style={section}>
        <h2 style={h2}>
          L'app <span style={{ color: C.amber }}>da vicino</span>
        </h2>
        <p style={lead}>Le schermate che userai ogni settimana: squadre, rosa, partita e storico.</p>
        <div className="lp-phones">
          <Phone name="squadre" label="Le tue squadre">
            <MockTeams />
          </Phone>
          <Phone name="rosa" label="La rosa e i titolari">
            <MockRoster />
          </Phone>
          <Phone name="partita" label="La partita in tempo reale">
            <MockMatch />
          </Phone>
          <Phone name="storico" label="Storico ed export">
            <MockHistory />
          </Phone>
        </div>
      </section>

      {/* PIANI */}
      <section id="piani" style={{ background: C.bg2, borderTop: `1px solid ${C.line}`, borderBottom: `1px solid ${C.line}` }}>
        <div style={section}>
          <h2 style={h2}>
            Scegli il tuo <span style={{ color: C.amber }}>piano</span>
          </h2>
          <p style={lead}>Parti gratis. Passa a Pro o Premium quando ti servono più squadre e lo storico.</p>
          <div className="lp-grid">
            {PLANS.map((p) => (
              <div key={p.id} style={{ background: C.card, border: `${p.highlight ? 2 : 1}px solid ${p.highlight ? C.amber : C.line}`, borderRadius: 14, padding: 24, display: "flex", flexDirection: "column" }}>
                <div style={{ color: C.white, fontWeight: 700, fontSize: 18 }}>{p.name}</div>
                <div style={{ fontFamily: anton, fontSize: 38, color: C.amber, margin: "6px 0 0" }}>{p.price}</div>
                <div style={{ color: C.muted, fontSize: 13, marginBottom: 16 }}>{p.sub}</div>
                <ul style={{ listStyle: "none", padding: 0, margin: "0 0 20px", flex: 1 }}>
                  {p.features.map((f) => (
                    <li key={f} style={{ fontSize: 14.5, lineHeight: 1.5, padding: "5px 0", display: "flex", gap: 8 }}>
                      <span style={{ color: C.green }}>✓</span>
                      {f}
                    </li>
                  ))}
                </ul>
                <button onClick={onSignup} style={p.highlight ? primary : ghost}>
                  {p.id === "base" ? "Inizia gratis" : "Registrati e scegli"}
                </button>
              </div>
            ))}
          </div>
          <p style={{ color: C.muted, fontSize: 13, marginTop: 18 }}>Prezzi IVA inclusa dove applicabile. Disdici quando vuoi dal portale di fatturazione.</p>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" style={{ ...section, maxWidth: 820 }}>
        <h2 style={h2}>
          Domande <span style={{ color: C.amber }}>frequenti</span>
        </h2>
        <div style={{ marginTop: 24 }}>
          {FAQ.map((f) => (
            <details key={f.q} style={{ borderTop: `1px solid ${C.line}`, padding: "16px 0" }}>
              <summary style={{ color: C.white, fontWeight: 600, fontSize: 16, cursor: "pointer" }}>{f.q}</summary>
              <p style={{ margin: "10px 0 0", fontSize: 15, lineHeight: 1.65 }}>{f.a}</p>
            </details>
          ))}
          <div style={{ borderTop: `1px solid ${C.line}` }} />
        </div>
      </section>

      {/* CTA FINALE */}
      <section style={{ background: C.amber }}>
        <div style={{ maxWidth: 1120, margin: "0 auto", padding: "52px 20px", textAlign: "center" }}>
          <h2 style={{ fontFamily: anton, fontWeight: 400, fontSize: "clamp(28px, 5vw, 42px)", color: "#152e21", margin: "0 0 10px" }}>Pronto per la prossima partita?</h2>
          <p style={{ color: "#3a2a0c", margin: "0 0 22px", fontSize: 16 }}>Crea l'account gratuito e traccia la tua prima partita oggi.</p>
          <button onClick={onSignup} style={{ ...primary, background: "#152e21", color: C.white }}>
            Inizia gratis
          </button>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="lp-foot" style={{ borderTop: `1px solid ${C.line}`, paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div style={{ maxWidth: 1120, margin: "0 auto", padding: "36px 20px", display: "grid", gap: 28, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
              <img src="/favicon.png" alt="" width="30" height="30" style={{ borderRadius: 7 }} />
              <span style={{ fontFamily: anton, fontSize: 19, color: C.white }}>
                COACH<span style={{ color: C.amber }}>STATS</span>
              </span>
            </div>
            <div style={{ color: C.muted, fontSize: 13, lineHeight: 1.6 }}>Statistiche di partita per allenatori di calcio e basket.</div>
          </div>
          <div style={{ display: "grid", gap: 8, alignContent: "start" }}>
            <div style={{ color: C.white, fontWeight: 700, fontSize: 13, marginBottom: 2 }}>Legale</div>
            <a href="#/privacy">Privacy Policy</a>
            <a href="#/cookie">Cookie Policy</a>
            <a href="#/termini">Termini e Condizioni</a>
            <a
              href="#/cookie"
              onClick={(e) => {
                e.preventDefault();
                openCookieNotice();
              }}
            >
              Gestisci cookie
            </a>
          </div>
          <div style={{ display: "grid", gap: 8, alignContent: "start" }}>
            <div style={{ color: C.white, fontWeight: 700, fontSize: 13, marginBottom: 2 }}>Contatti</div>
            <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>
            <span style={{ color: C.muted, fontSize: 13 }}>Servizio riservato a maggiori di {LEGAL.minAge} anni</span>
          </div>
        </div>
        <div style={{ borderTop: `1px solid ${C.line}`, padding: "14px 20px", textAlign: "center", color: C.muted, fontSize: 12.5 }}>
          © {new Date().getFullYear()} {LEGAL.ownerName || LEGAL.appName} · v{version}
        </div>
      </footer>
    </div>
  );
}
