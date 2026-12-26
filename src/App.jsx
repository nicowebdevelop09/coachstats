import React, { useState, useEffect, useRef, useCallback } from "react";
import { auth, db } from "./firebase";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCredential,
  deleteUser,
  sendEmailVerification,
} from "firebase/auth";
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp, deleteDoc } from "firebase/firestore";
import * as XLSX from "xlsx";
import courtBasketballImg from "./assets/court-basketball.png";
import { Capacitor } from "@capacitor/core";
import { FirebaseAuthentication } from "@capacitor-firebase/authentication";
import Landing from "./Landing.jsx";
import { IntroOverlay, BrandLogo } from "./Intro.jsx";
import { LegalPage, CookieBanner, LegalFooter, LEGAL_ROUTES } from "./Legal.jsx";
import { LEGAL } from "./legalConfig";
import { apiBases, postJson } from "./api";
import { APK_URL } from "./brand";
import pkg from "../package.json";

const IS_NATIVE = Capacitor.isNativePlatform(); // true solo dentro l'APK: lì non esiste la home del sito

/* ---------------- piani di abbonamento ---------------- */
const PLAN_LABELS = { base: "Base", pro: "Pro", premium: "Premium" };
const TEAM_LIMIT = { base: 1, pro: 3, premium: Infinity };
const EXPORTS_PER_MONTH = { base: 0, pro: 2, premium: Infinity };
const STRIPE_PRICES = {
  pro: { monthly: "price_1TxQNsErElQlkh6NV92kDlH8", annual: "price_1TxQNsErElQlkh6NYFPywWZl" },
  premium: { monthly: "price_1TxQKkErElQlkh6Nq73rqFH3", annual: "price_1TxQSHErElQlkh6NtsTGvuxA" },
};
// Unico indirizzo che vede la schermata admin (il server ripete lo stesso controllo, vedi api/_lib/plans.js).
const ADMIN_EMAILS = ["nico.webdevelop@gmail.com"];

// Base URL delle Vercel Serverless Functions. Se l'app e le API sono sullo stesso
// dominio (deploy unico su Vercel) puoi lasciarlo vuoto: "/api/..." basta da solo.
// Se invece l'app resta su Firebase Hosting e le API sono su un dominio Vercel
// separato, imposta VITE_API_BASE_URL (vedi .env.example) con quel dominio.
// Chiama un endpoint /api/* passando automaticamente il token Firebase dell'utente
// loggato (equivalente di quello che faceva prima httpsCallable in automatico).
async function callApi(path, body) {
  const user = auth.currentUser;
  if (!user) throw new Error("Devi essere autenticato.");
  const idToken = await user.getIdToken(path === "delete-account"); // per eliminare: token appena rinnovato
  return postJson(apiBases(import.meta.env.VITE_API_BASE_URL), path, body, idToken);
}

const callCreateCheckoutSession = (data) => callApi("create-checkout-session", data);
const callCreatePortalSession = () => callApi("create-portal-session", {});
const callConsumeExport = () => callApi("consume-export", {});
const callCreateRedemptionCode = (data) => callApi("create-redemption-code", data);
const callListRedemptionCodes = () => callApi("list-redemption-codes", {});
const callRedeemCode = (data) => callApi("redeem-code", data);

/* ---------------------------------------------------------
   COACH STATS — match-day tracker for soccer & basketball
   Design: stadium scoreboard meets chalkboard tactics board.
--------------------------------------------------------- */

const FONT_IMPORT = ""; // font serviti dal nostro sito (main.jsx)

const SPORTS = {
  soccer: {
    label: "Calcio",
    icon: "⚽",
    periods: [
      { id: "1T", label: "1° Tempo" },
      { id: "2T", label: "2° Tempo" },
      { id: "ST1", label: "Suppl. 1" },
      { id: "ST2", label: "Suppl. 2" },
      { id: "RIG", label: "Rigori" },
    ],
    shotTypes: [
      { id: "WIDE", label: "Fuori", symbol: "▲", color: "#c1443b", made: false, eventLabel: "Tiro Fuori" },
      { id: "ON_TARGET", label: "In porta", symbol: "▲", color: "#3fae68", made: true, eventLabel: "Tiro in Porta" },
      { id: "GOAL", label: "Gol", symbol: "★", color: "#ffffff", made: true, eventLabel: "GOL" },
    ],
    accuracyLabel: "% Tiri in porta",
  },
  basketball: {
    label: "Basket",
    icon: "🏀",
    periods: [
      { id: "Q1", label: "1° Quarto" },
      { id: "Q2", label: "2° Quarto" },
      { id: "Q3", label: "3° Quarto" },
      { id: "Q4", label: "4° Quarto" },
      { id: "OT", label: "Supplementare" },
    ],
    shotTypes: [
      { id: "M2", label: "2pt segnato", symbol: "▲", color: "#3fae68", made: true, eventLabel: "Canestro da 2" },
      { id: "X2", label: "2pt sbagliato", symbol: "▲", color: "#c1443b", made: false, eventLabel: "Errore da 2" },
      { id: "M3", label: "3pt segnato", symbol: "★", color: "#3fae68", made: true, eventLabel: "Canestro da 3" },
      { id: "X3", label: "3pt sbagliato", symbol: "▲", color: "#c1443b", made: false, eventLabel: "Errore da 3" },
      { id: "FT", label: "Tiro libero", symbol: "▲", color: "#3fae68", made: true, eventLabel: "Tiro Libero" },
    ],
    accuracyLabel: "% Tiri a segno",
  },
};

const POSITIONS = {
  soccer: ["Portiere", "Difensore", "Centrocampista", "Attaccante"],
  basketball: ["Playmaker", "Guardia", "Ala", "Centro"],
};

function sortPlayers(list, sport) {
  const byNumber = (a, b) => (parseInt(a.number, 10) || 9999) - (parseInt(b.number, 10) || 9999);
  if (sport === "soccer") {
    const order = POSITIONS.soccer;
    return [...list].sort((a, b) => {
      const ra = order.indexOf(a.position);
      const rb = order.indexOf(b.position);
      const roleA = ra === -1 ? order.length : ra;
      const roleB = rb === -1 ? order.length : rb;
      if (roleA !== roleB) return roleA - roleB;
      return byNumber(a, b);
    });
  }
  return [...list].sort(byNumber);
}

const emptyShots = (sport) => {
  const o = {};
  SPORTS[sport].shotTypes.forEach((s) => (o[s.id] = 0));
  return o;
};

const newPlayer = (sport, number, name, position) => ({
  id: "p_" + Math.random().toString(36).slice(2, 10),
  number,
  name,
  position,
  onPitch: false,
  secondsPlayed: 0,
  shots: emptyShots(sport),
  ballsLost: 0,
  ballsRecovered: 0,
  foulsCommitted: 0,
  foulsSuffered: 0,
  yellow: 0,
  red: 0,
  saves: 0,
  assists: 0,
});

const newMatch = (sport) => ({
  opponent: "",
  periodIndex: 0,
  elapsed: SPORTS[sport].periods.reduce((a, p) => ({ ...a, [p.id]: 0 }), {}),
  running: false,
  periodStatus: SPORTS[sport].periods.reduce((a, p) => ({ ...a, [p.id]: "pending" }), {}),
  shotEvents: [],
  opponentGoals: 0,
  penalties: { our: [], opp: [] },
  matchEnded: false,
  events: [],
  matchDate: null,
  startTime: null,
  endTime: null,
});

// which periods can follow the ended period at a given index, per sport
const NEXT_OPTIONS = {
  soccer: {
    0: [{ index: 1, label: "Inizia 2° Tempo" }],
    1: [
      { index: 2, label: "Supplementari" },
      { index: 4, label: "Vai ai Rigori" },
    ],
    2: [
      { index: 3, label: "Inizia Supplementare 2" },
      { index: 4, label: "Vai ai Rigori" },
    ],
    3: [{ index: 4, label: "Vai ai Rigori" }],
  },
  basketball: {
    0: [{ index: 1, label: "Inizia 2° Quarto" }],
    1: [{ index: 2, label: "Inizia 3° Quarto" }],
    2: [{ index: 3, label: "Inizia 4° Quarto" }],
    3: [{ index: 4, label: "Supplementare" }],
  },
};

const OPP_SCORE_CFG = {
  soccer: { label: "Gol avversario", increments: [1] },
  basketball: { label: "Punti avversario", increments: [1, 2, 3] },
};

// fixed court position of the free-throw spot (matches the circle drawn in CourtLines), in % of the surface
const FT_SPOT = { x: 50, y: 75 };

const fmt = (secs) => {
  const m = Math.floor(secs / 60)
    .toString()
    .padStart(2, "0");
  const s = Math.floor(secs % 60)
    .toString()
    .padStart(2, "0");
  return `${m}:${s}`;
};

const pad2 = (n) => n.toString().padStart(2, "0");
const dateStr = (d) => `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
const timeStr = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
function generateReportWorkbook(team, match, players, ourScore) {
  const isSoccer = team.sport === "soccer";
  const madeKeys = isSoccer ? ["ON_TARGET", "GOAL"] : ["M2", "M3", "FT"];

  const rows = [];
  rows.push(["COACH STATS — REPORT PARTITA"]);
  rows.push(["PARTITA", `${team.name} vs ${match.opponent || "Avversario"}`]);
  rows.push(["CAMPIONATO", team.league || "-"]);
  rows.push(["SPORT", isSoccer ? "Calcio" : "Basket"]);
  rows.push(["STATO", match.matchEnded ? "CONCLUSA" : "IN CORSO"]);
  rows.push(["RISULTATO FINALE", `${ourScore} - ${match.opponentGoals || 0}`]);
  rows.push(["DATA", match.matchDate || "-"]);
  rows.push(["ORA INIZIO", match.startTime || "-"]);
  rows.push(["ORA FINE", match.endTime || "-"]);
  rows.push([]);

  rows.push(["STATISTICHE COMPRENSIVE PER GIOCATORI"]);
  const header = isSoccer
    ? [
        "Numero", "Nome", "Ruolo", "Stato", "Minuti Giocati",
        "Tiri Totali", "Tiri Fuori", "Tiri in Porta", "Gol", "Shot Accuracy",
        "Assist", "Parate", "Gol Subiti (portiere)",
        "Palle Recuperate", "Palle Perse", "Falli Commessi", "Falli Subiti",
        "Ammonizioni", "Espulsioni",
      ]
    : [
        "Numero", "Nome", "Ruolo", "Stato", "Minuti Giocati",
        "2pt Segnati", "2pt Sbagliati", "3pt Segnati", "3pt Sbagliati", "Liberi Segnati",
        "Tiri Totali", "Shot Accuracy", "Punti Totali",
        "Palle Recuperate", "Palle Perse", "Falli Commessi", "Falli Subiti",
      ];
  rows.push(header);
  sortPlayers(players, team.sport).forEach((p) => {
    const total = Object.values(p.shots).reduce((a, b) => a + b, 0);
    const made = madeKeys.reduce((a, k) => a + (p.shots[k] || 0), 0);
    const pct = total ? Math.round((made / total) * 100) : 0;
    const minutes = Math.round(p.secondsPlayed / 60);
    const status = p.onPitch ? "In Campo" : "Panchina";
    const isKeeper = isSoccer && p.position === "Portiere";
    const concededByThisKeeper = isKeeper
      ? (match.events || []).filter((ev) => ev.type === "Gol Subito" && ev.player === p.name).length
      : "";
    rows.push(
      isSoccer
        ? [
            p.number, p.name, p.position, status, minutes,
            total, p.shots.WIDE || 0, p.shots.ON_TARGET || 0, p.shots.GOAL || 0, `${pct}%`,
            p.assists || 0, isKeeper ? p.saves || 0 : "", concededByThisKeeper,
            p.ballsRecovered, p.ballsLost, p.foulsCommitted, p.foulsSuffered,
            p.yellow, p.red,
          ]
        : [
            p.number, p.name, p.position, status, minutes,
            p.shots.M2 || 0, p.shots.X2 || 0, p.shots.M3 || 0, p.shots.X3 || 0, p.shots.FT || 0,
            total, `${pct}%`, (p.shots.M2 || 0) * 2 + (p.shots.M3 || 0) * 3 + (p.shots.FT || 0),
            p.ballsRecovered, p.ballsLost, p.foulsCommitted, p.foulsSuffered,
          ]
    );
  });
  rows.push([]);

  rows.push(["TIRI REGISTRATI (posizione sul campo)"]);
  rows.push(["#", "Giocatore", "Esito", "Periodo", "Posizione X (%)", "Posizione Y (%)"]);
  const shotTypeLabel = {};
  (SPORTS[team.sport].shotTypes || []).forEach((st) => (shotTypeLabel[st.id] = st.label));
  Object.assign(shotTypeLabel, { SAVE: "Parata", CONCEDED: "Gol subito" });
  const playerNameById = {};
  players.forEach((p) => (playerNameById[p.id] = `#${p.number} ${p.name}`));
  (match.shotEvents || []).forEach((ev, i) => {
    rows.push([i + 1, playerNameById[ev.playerId] || "-", shotTypeLabel[ev.type] || ev.type, ev.periodId || "-", Math.round(ev.x), Math.round(ev.y)]);
  });
  rows.push([]);

  rows.push(["CRONOLOGIA E SEQUENZA CRONOLOGICA DEGLI EVENTI"]);
  rows.push(["Minuto", "Secondo", "Evento", "Giocatore", "Dettagli"]);
  (match.events || []).forEach((ev) => {
    rows.push([ev.minute, ev.second, ev.type, ev.player, ev.details || ""]);
  });

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = header.map(() => ({ wch: 16 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Report");
  return wb;
}

function downloadWorkbook(filename, wb) {
  const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  const blob = new Blob([wbout], { type: "application/octet-stream" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* ---------------- dati coach su Firestore ---------------- */
const DEFAULT_APP_DATA = { teams: [], rosters: {}, matches: {}, matchHistory: {} };
const DEFAULT_BILLING = { plan: "base", billingCycle: null, subscriptionStatus: null, exportCount: 0, exportCountMonth: "" };

async function fetchCoachData(uid) {
  const snap = await getDoc(doc(db, "coaches", uid));
  if (!snap.exists()) return DEFAULT_APP_DATA;
  const raw = snap.data()?.payload;
  if (!raw) return DEFAULT_APP_DATA;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return DEFAULT_APP_DATA;
  }
}
async function saveCoachData(uid, data) {
  try {
    // merge:true è fondamentale: non deve mai toccare/cancellare il campo "billing",
    // che è di competenza esclusiva delle Cloud Functions.
    await setDoc(doc(db, "coaches", uid), { payload: JSON.stringify(data), updatedAt: serverTimestamp() }, { merge: true });
  } catch (e) {
    console.error("Firestore save error", e);
  }
}
function watchBilling(uid, callback) {
  return onSnapshot(doc(db, "coaches", uid), (snap) => {
    callback({ ...DEFAULT_BILLING, ...(snap.data()?.billing || {}) });
  });
}

const RESET_SENT = "Se a questa email è collegato un account con password, riceverai il link per cambiarla (controlla anche lo spam). Se ti sei registrato con Google, usa «Accedi con Google».";

function authErrorMessage(code) {
  const map = {
    "auth/email-already-in-use": "Questa email è già registrata. Prova ad accedere invece.",
    "auth/user-not-found": "Nessun account trovato con questa email.",
    "auth/wrong-password": "Password errata.",
    "auth/invalid-credential": "Email o password errati.",
    "auth/weak-password": "La password deve avere almeno 6 caratteri.",
    "auth/invalid-email": "Email non valida.",
    "auth/too-many-requests": "Troppi tentativi, riprova più tardi.",
    "auth/network-request-failed": "Connessione assente: controlla la rete e riprova.",
    "auth/popup-closed-by-user": "Finestra di accesso Google chiusa prima di completare il login.",
  };
  return map[code] || "Si è verificato un errore. Riprova.";
}

// Route basate sull'hash: "#/privacy", "#/accedi"... (gli ancoraggi della home, tipo "#piani", sono ignorati)
function readRoute() {
  return location.hash.startsWith("#/") ? location.hash.slice(2) : "";
}
// Conserviamo solo la conferma dell'età minima (non la data di nascita) e la versione dei Termini accettata.
const needAgeFor = (d) => !(d?.profile?.ageConfirmed || d?.profile?.over18);
function ageProfile() {
  return { ageConfirmed: true, minAge: LEGAL.minAge, ageConfirmedAt: new Date().toISOString(), termsVersion: LEGAL.termsVersion };
}

// Nome per il saluto "Ciao, Nome": profilo salvato, altrimenti nome dell'account Google, altrimenti "Mister".
function greetName(profile, user) {
  const raw = profile?.firstName || (user?.displayName || "").trim().split(/\s+/)[0] || "Mister";
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

/* ================= APP ================= */
/* Avvio: nell'APK parte l'animazione di avvio (3 s) sopra l'app che intanto carica;
   chiude solo quando l'accesso è stato verificato, così si passa pulito alla schermata giusta. */
export default function App() {
  const [splashDone, setSplashDone] = useState(!IS_NATIVE);
  const [authReady, setAuthReady] = useState(false);
  return (
    <>
      <AppInner onAuthReady={() => setAuthReady(true)} />
      {!splashDone && <IntroOverlay variant="splash" ready={authReady} onDone={() => setSplashDone(true)} />}
    </>
  );
}

function AppInner({ onAuthReady }) {
  const [user, setUser] = useState(undefined); // undefined = ancora da determinare, null = non loggato
  const [data, setData] = useState(null);
  const [screen, setScreen] = useState("teams"); // teams | roster | matchSetup | match
  const [activeTeamId, setActiveTeamId] = useState(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authInfo, setAuthInfo] = useState("");
  const [billing, setBilling] = useState(DEFAULT_BILLING);
  const [route, setRoute] = useState(() => readRoute());
  const [accountScreenBack, setAccountScreenBack] = useState("teams");
  const [introSeen, setIntroSeen] = useState(() => {
    try {
      return sessionStorage.getItem("cs_intro_seen") === "1";
    } catch (e) {
      return false;
    }
  });
  const endIntro = () => {
    try {
      sessionStorage.setItem("cs_intro_seen", "1");
    } catch (e) {
      /* ignora */
    }
    setIntroSeen(true);
  };
  const pendingAge = useRef(false); // true se l'utente ha appena confermato età/termini nel form di registrazione
  const pendingProfile = useRef(null); // nome, cognome e sport inseriti nel form di registrazione
  const [checkoutMsg, setCheckoutMsg] = useState(""); // esito del ritorno da Stripe
  const saveTimer = useRef(null);

  useEffect(() => {
    const onHash = () => setRoute(readRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (!u) onAuthReady?.();
      if (u) {
        let d = await fetchCoachData(u.uid);
        const prof = { ...(d.profile || {}) };
        let changed = false;
        if (pendingAge.current && !(prof.ageConfirmed || prof.over18)) {
          Object.assign(prof, ageProfile());
          changed = true;
        }
        if (!prof.firstName) {
          // nome: dal form di registrazione oppure dall'account Google (nome completo diviso in nome e cognome)
          const pp = pendingProfile.current;
          if (pp?.firstName) {
            Object.assign(prof, { firstName: pp.firstName, lastName: pp.lastName || "" });
            if (pp.sport) prof.sport = pp.sport;
            changed = true;
          } else if (u.displayName) {
            const [first, ...rest] = u.displayName.trim().split(/\s+/);
            Object.assign(prof, { firstName: first, lastName: rest.join(" ") });
            changed = true;
          }
        }
        if (changed) {
          d = { ...d, profile: prof };
          saveCoachData(u.uid, d);
        }
        pendingAge.current = false;
        pendingProfile.current = null;
        setData(d);
        setScreen("teams");
        onAuthReady?.();
      } else {
        setData(null);
        setBilling(DEFAULT_BILLING);
      }
    });
    return unsub;
  }, []);

  // ascolta in tempo reale il piano dell'utente (cambia quando Stripe conferma un pagamento)
  useEffect(() => {
    if (!user) return;
    const unsub = watchBilling(user.uid, setBilling);
    return unsub;
  }, [user]);

  const persist = useCallback(
    (next) => {
      setData(next);
      if (!user) return;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => saveCoachData(user.uid, next), 300);
    },
    [user]
  );

  const handleSignUp = async (email, password, profile) => {
    setAuthError("");
    setAuthInfo("");
    setAuthBusy(true);
    pendingAge.current = true;
    pendingProfile.current = profile || null;
    try {
      await createUserWithEmailAndPassword(auth, email, password);
    } catch (e) {
      pendingAge.current = false;
      pendingProfile.current = null;
      setAuthError(authErrorMessage(e.code));
    }
    setAuthBusy(false);
  };
  const handleSignIn = async (email, password) => {
    setAuthError("");
    setAuthInfo("");
    setAuthBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (e) {
      setAuthError(authErrorMessage(e.code));
    }
    setAuthBusy(false);
  };
  const handleGoogleSignIn = async (ageConfirmed) => {
    setAuthError("");
    setAuthInfo("");
    setAuthBusy(true);
    pendingAge.current = !!ageConfirmed;
    try {
      if (Capacitor.isNativePlatform()) {
        // APK: finestra Google nativa di Android, poi accesso al progetto Firebase con il token ricevuto
        await FirebaseAuthentication.signOut().catch(() => {}); // dimentica l'account: Android ripropone la lista
        const res = await FirebaseAuthentication.signInWithGoogle();
        const idToken = res.credential?.idToken;
        if (!idToken) throw { code: "native/no-token" };
        await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
      } else {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        await signInWithPopup(auth, provider);
      }
    } catch (e) {
      pendingAge.current = false;
      const msg = String(e?.message || e || "").toLowerCase();
      if (!(msg.includes("cancel") || e?.code === "12501")) {
        // mostra il motivo reale (es. DEVELOPER_ERROR = impronta SHA-1 o google-services.json non allineati)
        const detail = [e?.code, e?.message].filter(Boolean).join(": ");
        setAuthError(e?.code?.startsWith?.("auth/") ? authErrorMessage(e.code) : `Accesso con Google non riuscito.${detail ? ` (${detail})` : ""}`);
      }
    }
    setAuthBusy(false);
  };
  const handlePasswordReset = async (email) => {
    setAuthError("");
    setAuthInfo("");
    if (!email.trim()) {
      setAuthError("Inserisci la tua email qui sopra, poi tocca di nuovo \"Password dimenticata\".");
      return;
    }
    setAuthBusy(true);
    try {
      auth.languageCode = "it";
      await sendPasswordResetEmail(auth, email.trim(), { url: "https://coachstats-2026.web.app/#/accedi" });
      setAuthInfo(RESET_SENT);
    } catch (e) {
      if (e.code === "auth/user-not-found") setAuthInfo(RESET_SENT);
      else setAuthError(authErrorMessage(e.code));
    }
    setAuthBusy(false);
  };
  const confirmProfile = ({ firstName, lastName }) => {
    const cur = data.profile || {};
    const needAge = !(cur.ageConfirmed || cur.over18);
    const prof = { ...cur, ...(needAge ? ageProfile() : {}), ...(firstName ? { firstName, lastName } : {}) };
    const next = { ...data, profile: prof };
    setData(next);
    saveCoachData(user.uid, next);
  };
  const rejectMinor = async () => {
    try {
      await deleteUser(auth.currentUser);
    } catch (e) {
      /* se non si può eliminare, esce comunque */
    }
    await signOut(auth).catch(() => {});
    setAuthError(`Coach Stats è riservato a chi ha almeno ${LEGAL.minAge} anni.`);
    location.hash = "#/accedi";
  };
  // "Annulla": un account appena creato e non confermato viene rimosso, gli altri escono soltanto
  const cancelGate = async () => {
    const fresh = Date.now() - Date.parse(user.metadata.creationTime) < 10 * 60 * 1000;
    if (fresh && needAgeFor(data)) await deleteUser(auth.currentUser).catch(() => {});
    await handleLogout();
    location.hash = "#/accedi";
  };
  const goHome = () => {
    if (location.hash) history.replaceState(null, "", location.pathname);
    setRoute("");
    window.scrollTo(0, 0);
  };
  // Elimina account: lo fa il server (annulla l'abbonamento, cancella i dati e l'utente), poi si esce.
  const handleDeleteAccount = async () => {
    const ref = doc(db, "coaches", user.uid);
    const b = (await getDoc(ref)).data()?.billing || {};
    if (saveTimer.current) clearTimeout(saveTimer.current);
    try {
      await callApi("delete-account", {});
    } catch (e) {
      // con pagamenti Stripe serve il server, che annulla l'abbonamento
      if (b.stripeCustomerId || b.stripeSubscriptionId) throw e;
      if (Date.now() - Date.parse(user.metadata.lastSignInTime) > 4 * 60 * 1000) {
        throw new Error("Per sicurezza esci, accedi di nuovo e ripeti subito l'eliminazione.");
      }
      try {
        await deleteDoc(ref);
        await deleteUser(auth.currentUser);
      } catch (e2) {
        throw new Error(`Eliminazione non riuscita (${e2.code || "errore"}). ${e.message}`);
      }
    }
    await signOut(auth).catch(() => {});
    setActiveTeamId(null);
    setScreen("teams");
    location.hash = "#/accedi";
    setAuthInfo("Account eliminato. I tuoi dati sono stati cancellati.");
  };
  // ritorno da Stripe (?checkout=success|cancel): messaggio e pulizia dell'indirizzo
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("checkout");
    if (!q) return;
    setCheckoutMsg(q === "success" ? "Pagamento ricevuto. L'abbonamento si attiva in pochi secondi." : "Pagamento annullato: non è stato addebitato nulla.");
    history.replaceState(null, "", location.pathname + location.hash);
  }, []);

  const handleLogout = async () => {
    await signOut(auth);
    if (Capacitor.isNativePlatform()) await FirebaseAuthentication.signOut().catch(() => {});
    goHome();
    setActiveTeamId(null);
    setScreen("teams");
  };

  if (LEGAL_ROUTES.includes(route)) {
    return (
      <>
        <LegalPage page={route} onBack={(e) => { e?.preventDefault?.(); goHome(); }} />
        <CookieBanner />
      </>
    );
  }
  if (user === undefined) return <FullscreenMsg text="Caricamento…" />;
  if (!user && !IS_NATIVE && route !== "accedi" && route !== "registrati") {
    return (
      <>
        <Landing onLogin={() => (location.hash = "#/accedi")} onSignup={() => (location.hash = "#/registrati")} version={pkg.version} />
        {!introSeen && <IntroOverlay variant="intro" onDone={endIntro} />}
        <CookieBanner />
      </>
    );
  }
  if (!user) {
    return (
      <>
      <LoginScreen
        initialMode={route === "registrati" ? "signup" : "signin"}
        onBack={IS_NATIVE ? undefined : goHome}
        onSignIn={handleSignIn}
        onSignUp={handleSignUp}
        onGoogleSignIn={handleGoogleSignIn}
        onPasswordReset={handlePasswordReset}
        loading={authBusy}
        error={authError}
        info={authInfo}
      />
      <CookieBanner />
      </>
    );
  }
  if (!data) return <FullscreenMsg text="Caricamento…" />;
  const needAge = !(data.profile?.ageConfirmed || data.profile?.over18);
  const needName = !data.profile?.firstName;
  if (needAge || needName) {
    const [gf, ...gl] = (user.displayName || "").trim().split(/\s+/);
    return <ProfileGateScreen needAge={needAge} needName={needName} defaults={{ firstName: gf || "", lastName: gl.join(" ") }} onConfirm={confirmProfile} onReject={rejectMinor} onCancel={cancelGate} />;
  }

  const activeTeam = data.teams.find((t) => t.id === activeTeamId);
  const isAdminUser = ADMIN_EMAILS.includes((user.email || "").toLowerCase()) && user.emailVerified === true;

  const startMatchSetup = (teamId) => {
    setActiveTeamId(teamId);
    setScreen("matchSetup");
  };

  const resumeMatch = (teamId) => {
    setActiveTeamId(teamId);
    setScreen("match");
  };

  const confirmMatchSetup = (teamId, { opponent, statusMap }) => {
    const roster = data.rosters[teamId] || [];
    const team_ = data.teams.find((t) => t.id === teamId);
    const updatedRoster = roster.map((p) => ({
      ...p,
      onPitch: statusMap[p.id] === "titolare",
      secondsPlayed: 0,
      shots: emptyShots(team_.sport),
      ballsLost: 0,
      ballsRecovered: 0,
      foulsCommitted: 0,
      foulsSuffered: 0,
      yellow: 0,
      red: 0,
      saves: 0,
      assists: 0,
    }));
    const absentIds = roster.filter((p) => statusMap[p.id] === "assente").map((p) => p.id);
    const freshMatch = { ...newMatch(team_.sport), opponent, absentIds };
    persist({
      ...data,
      rosters: { ...data.rosters, [teamId]: updatedRoster },
      matches: { ...data.matches, [teamId]: freshMatch },
    });
    setActiveTeamId(teamId);
    setScreen("match");
  };

  const openHistory = (teamId) => {
    setActiveTeamId(teamId);
    setScreen("history");
  };

  return (
    <div className="cs-root" style={{ minHeight: "100vh", background: "#122820", fontFamily: "'Inter', sans-serif" }}>
      <style>{`
        * { box-sizing: border-box; }
        ${FONT_IMPORT}
        html, body { margin:0; }
        body { -webkit-tap-highlight-color: transparent; overscroll-behavior-y: none; }
        ::-webkit-scrollbar { width: 8px; height:8px; }
        ::-webkit-scrollbar-thumb { background:#3a5c46; border-radius:4px; }
        button { font-family: inherit; cursor:pointer; touch-action: manipulation; }
        button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid #e8a33d; outline-offset:2px; }
        input, select { touch-action: manipulation; }

        html { -webkit-text-size-adjust: 100%; }
        .cs-root { min-height: 100dvh !important; padding-top: env(safe-area-inset-top); padding-bottom: env(safe-area-inset-bottom); padding-left: env(safe-area-inset-left); padding-right: env(safe-area-inset-right); }
        img { max-width: 100%; }

        /* tablet e PC: usa meglio lo spazio nelle schermate a colonna stretta */
        @media (min-width: 900px) {
          .cs-container[style*="max-width: 760px"], .cs-container[style*="max-width: 820px"] { max-width: 980px !important; }
        }
        @media (min-width: 1400px) {
          .cs-container[style*="max-width: 1100px"], .cs-container[style*="max-width: 1040px"] { max-width: 1240px !important; }
        }

        /* touch targets: minimo 40px sui dispositivi touch, come da linee guida tablet/telefono */
        @media (hover: none) and (pointer: coarse) {
          button { min-height: 40px; }
        }

        /* telefono verticale: riduci i margini laterali per guadagnare spazio */
        @media (max-width: 480px) {
          .cs-container { padding-left: 10px !important; padding-right: 10px !important; }
          input, select, textarea { font-size: 16px !important; } /* evita lo zoom automatico su iPhone */
        }

        /* telefono orizzontale / tablet con poca altezza: riduci i padding verticali */
        @media (orientation: landscape) and (max-height: 480px) {
          .cs-container { padding-top: 8px !important; padding-bottom: 24px !important; }
          .cs-field-col { flex-basis: 300px !important; }
        }
      `}</style>

      {checkoutMsg && (
        <div style={{ background: "#e8a33d", color: "#152e21", padding: "10px 16px", fontSize: 13.5, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <span>{checkoutMsg}</span>
          <button onClick={() => setCheckoutMsg("")} style={{ background: "transparent", border: "1px solid #152e21", color: "#152e21", borderRadius: 7, padding: "4px 10px", fontWeight: 700 }}>
            Chiudi
          </button>
        </div>
      )}
      {screen === "teams" && (
        <TeamsScreen
          data={data}
          persist={persist}
          greetName={greetName(data.profile, user)}
          onOpenAccount={() => setScreen("account")}
          onOpenTeam={(id) => {
            setActiveTeamId(id);
            setScreen("roster");
          }}
          onStartMatch={startMatchSetup}
          onResumeMatch={resumeMatch}
          onOpenHistory={openHistory}
          billing={billing}
          onOpenPlans={() => setScreen("plans")}
        />
      )}
      {screen === "roster" && activeTeam && (
        <RosterScreen
          data={data}
          persist={persist}
          team={activeTeam}
          onBack={() => setScreen("teams")}
          onStartMatch={() => startMatchSetup(activeTeam.id)}
        />
      )}
      {screen === "matchSetup" && activeTeam && (
        <MatchSetupScreen
          data={data}
          team={activeTeam}
          onBack={() => setScreen("teams")}
          onConfirm={(setup) => confirmMatchSetup(activeTeam.id, setup)}
        />
      )}
      {screen === "match" && activeTeam && (
        <MatchScreen data={data} persist={persist} team={activeTeam} onBack={() => setScreen("teams")} billing={billing} onOpenPlans={() => setScreen("plans")} />
      )}
      {screen === "history" && activeTeam && (
        <MatchHistoryScreen data={data} team={activeTeam} onBack={() => setScreen("teams")} billing={billing} onOpenPlans={() => setScreen("plans")} />
      )}
      {screen === "account" && (
        <AccountScreen
          user={user}
          data={data}
          persist={persist}
          billing={billing}
          isAdmin={isAdminUser}
          onBack={() => setScreen("teams")}
          onOpenPlans={() => setScreen("plans")}
          onOpenAdmin={() => setScreen("admin")}
          onLogout={handleLogout}
          onDeleteAccount={handleDeleteAccount}
        />
      )}
      {screen === "admin" && isAdminUser && <AdminScreen onBack={() => setScreen("account")} />}
      {screen === "plans" && <PlansScreen billing={billing} onBack={() => setScreen("teams")} />}
      <LegalFooter version={pkg.version} />
      <CookieBanner />
    </div>
  );
}

/* ================= ADMIN: CODICI PREPAGATI =================
   Raggiungibile solo dalla scheda Account e solo se l'utente è l'amministratore (ADMIN_EMAILS, email verificata).
   Il server ripete lo stesso controllo: anche chiamando l'API a mano, un altro utente riceve "Non autorizzato". */
function AdminScreen({ onBack }) {
  const [err, setErr] = useState("");
  const [adminPlan, setAdminPlan] = useState("pro");
  const [adminCycle, setAdminCycle] = useState("monthly");
  const [adminQty, setAdminQty] = useState(1);
  const [adminNote, setAdminNote] = useState("");
  const [adminBusy, setAdminBusy] = useState(false);
  const [generatedCodes, setGeneratedCodes] = useState([]);
  const [codeHistory, setCodeHistory] = useState([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const generateCodes = async () => {
    setAdminBusy(true);
    setGeneratedCodes([]);
    try {
      const res = await callCreateRedemptionCode({ plan: adminPlan, cycle: adminCycle, quantity: adminQty, note: adminNote });
      setGeneratedCodes(res.codes || []);
    } catch (e) {
      setErr(e.message || "Errore nella generazione dei codici.");
    }
    setAdminBusy(false);
  };

  const loadHistory = async () => {
    setHistoryOpen(true);
    try {
      const res = await callListRedemptionCodes();
      setCodeHistory(res.codes || []);
    } catch (e) {
      setErr(e.message || "Errore nel caricamento dello storico codici.");
    }
  };

  return (
    <div className="cs-container" style={{ maxWidth: 760, margin: "0 auto", padding: "28px 20px 60px" }}>
      <button onClick={onBack} style={backBtnStyle}>
        ← Account
      </button>
      <div style={{ fontFamily: "'Anton', sans-serif", fontSize: 32, color: "#f5f3ee", margin: "14px 0 18px" }}>
        CODICI <span style={{ color: "#e8a33d" }}>PREPAGATI</span>
      </div>
      {err && <div style={{ color: "#e8867a", background: "#2e1712", border: "1px solid #5c2e26", borderRadius: 8, padding: "8px 12px", fontSize: 13, marginBottom: 14 }}>{err}</div>}
              <div style={{ background: "#1c2e1e", border: "1px solid #3fae68", borderRadius: 12, padding: "16px 18px", marginBottom: 20 }}>
          <div style={{ color: "#3fae68", fontWeight: 700, fontSize: 14, marginBottom: 10 }}>Genera codici prepagati</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
            <select
              value={adminPlan}
              onChange={(e) => setAdminPlan(e.target.value)}
              style={{ padding: "9px 10px", borderRadius: 8, border: "1px solid #3a5c46", background: "#0f2318", color: "#f5f3ee", fontSize: 13 }}
            >
              <option value="pro">Pro</option>
              <option value="premium">Premium</option>
            </select>
            <select
              value={adminCycle}
              onChange={(e) => setAdminCycle(e.target.value)}
              style={{ padding: "9px 10px", borderRadius: 8, border: "1px solid #3a5c46", background: "#0f2318", color: "#f5f3ee", fontSize: 13 }}
            >
              <option value="monthly">1 mese</option>
              <option value="annual">1 anno</option>
            </select>
            <input
              type="number"
              min={1}
              max={50}
              value={adminQty}
              onChange={(e) => setAdminQty(Math.min(50, Math.max(1, parseInt(e.target.value, 10) || 1)))}
              style={{ width: 70, padding: "9px 10px", borderRadius: 8, border: "1px solid #3a5c46", background: "#0f2318", color: "#f5f3ee", fontSize: 13 }}
            />
            <input
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder="Nota (es. nome cliente)"
              style={{ flex: "1 1 160px", padding: "9px 10px", borderRadius: 8, border: "1px solid #3a5c46", background: "#0f2318", color: "#f5f3ee", fontSize: 13 }}
            />
            <button
              disabled={adminBusy}
              onClick={generateCodes}
              style={{ padding: "9px 16px", borderRadius: 8, border: "none", background: "#e8a33d", color: "#152e21", fontWeight: 700, fontSize: 13 }}
            >
              {adminBusy ? "Genero…" : "Genera"}
            </button>
          </div>

          {generatedCodes.length > 0 && (
            <div style={{ background: "#0f2318", borderRadius: 8, padding: 12, marginBottom: 10 }}>
              <div style={{ color: "#8fab9a", fontSize: 11.5, marginBottom: 6 }}>Codici generati (copiali prima di uscire, non verranno mostrati di nuovo qui):</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {generatedCodes.map((c) => (
                  <span key={c} style={{ fontFamily: "'Space Mono', monospace", background: "#152e21", border: "1px solid #3a5c46", borderRadius: 6, padding: "5px 9px", color: "#e8a33d", fontSize: 12.5 }}>
                    {c}
                  </span>
                ))}
              </div>
            </div>
          )}

          <button onClick={loadHistory} style={{ background: "none", border: "none", color: "#8fab9a", fontSize: 12, textDecoration: "underline", padding: 0 }}>
            {historyOpen ? "Aggiorna storico codici" : "Vedi storico codici generati"}
          </button>
          {historyOpen && (
            <div style={{ marginTop: 10, maxHeight: 220, overflowY: "auto", display: "grid", gap: 6 }}>
              {codeHistory.length === 0 && <div style={{ color: "#6d8a78", fontSize: 12 }}>Nessun codice generato finora.</div>}
              {codeHistory.map((c) => (
                <div
                  key={c.code}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 8,
                    fontSize: 12,
                    color: c.used ? "#6d8a78" : "#cfe0d4",
                    borderBottom: "1px solid #2c4a37",
                    paddingBottom: 5,
                    flexWrap: "wrap",
                  }}
                >
                  <span style={{ fontFamily: "'Space Mono', monospace" }}>{c.code}</span>
                  <span>
                    {PLAN_LABELS[c.plan]} · {c.cycle === "monthly" ? "1 mese" : "1 anno"} {c.note ? `· ${c.note}` : ""} · {c.used ? "usato" : "disponibile"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
    </div>
  );
}

/* ================= PIANI DI ABBONAMENTO ================= */
function PlansScreen({ billing, onBack }) {
  const [cycle, setCycle] = useState("monthly");
  const [busyPlan, setBusyPlan] = useState(null);
  const [error, setError] = useState("");

  const [redeemInput, setRedeemInput] = useState("");
  const [redeemBusy, setRedeemBusy] = useState(false);
  const [redeemMsg, setRedeemMsg] = useState("");


  const redeem = async () => {
    if (!redeemInput.trim()) return;
    setRedeemMsg("");
    setRedeemBusy(true);
    try {
      const res = await callRedeemCode({ code: redeemInput.trim() });
      if (res.ok) {
        setRedeemMsg(`Codice attivato! Piano ${PLAN_LABELS[res.plan]} attivo fino al ${new Date(res.until).toLocaleDateString("it-IT")}.`);
        setRedeemInput("");
      } else {
        const reasons = { not_found: "Codice non valido.", already_used: "Questo codice è già stato usato." };
        setRedeemMsg(reasons[res.reason] || "Codice non valido.");
      }
    } catch (e) {
      setRedeemMsg(e.message || "Errore durante il riscatto del codice.");
    }
    setRedeemBusy(false);
  };

  const plans = [
    {
      id: "base",
      name: "Base",
      tagline: "Per iniziare a tracciare la tua squadra",
      priceMonthly: 0,
      priceAnnual: 0,
      features: ["1 squadra", "Partita corrente completa (cronometro, tiri, cambi, cartellini)", "Nessuno storico partite", "Nessun export"],
    },
    {
      id: "pro",
      name: "Pro",
      tagline: "Per chi segue più squadre durante la stagione",
      priceMonthly: 4.99,
      priceAnnual: 50.99,
      features: ["Fino a 3 squadre", "Storico partite completo", "2 export Excel al mese", "Tutto quanto in Base"],
    },
    {
      id: "premium",
      name: "Premium",
      tagline: "Per società e staff strutturati",
      priceMonthly: 9.99,
      priceAnnual: 99.99,
      features: ["Squadre illimitate", "Storico partite completo", "Export Excel illimitati", "Statistiche aggregate stagionali", "Accesso condiviso con un vice-allenatore", "Tutto quanto in Pro"],
    },
  ];

  const subscribe = async (planId) => {
    setError("");
    const priceId = STRIPE_PRICES[planId]?.[cycle];
    if (!priceId) {
      setError("Piano non ancora configurato. Riprova più tardi.");
      return;
    }
    setBusyPlan(planId);
    try {
      const res = await callCreateCheckoutSession({ priceId });
      window.location.href = res.url;
    } catch (e) {
      setError(e.message || "Errore durante l'apertura del pagamento.");
      setBusyPlan(null);
    }
  };

  const manageBilling = async () => {
    setError("");
    setBusyPlan("manage");
    try {
      const res = await callCreatePortalSession();
      window.location.href = res.url;
    } catch (e) {
      setError(e.message || "Errore durante l'apertura del portale abbonamento.");
      setBusyPlan(null);
    }
  };

  return (
    <div className="cs-container" style={{ maxWidth: 980, margin: "0 auto", padding: "28px 20px 60px" }}>
      <button onClick={onBack} style={backBtnStyle}>
        ← Squadre
      </button>
      <div style={{ fontFamily: "'Anton', sans-serif", fontSize: 30, color: "#f5f3ee", margin: "10px 0 4px" }}>
        SCEGLI IL TUO <span style={{ color: "#e8a33d" }}>PIANO</span>
      </div>
      <div style={{ color: "#8fab9a", fontSize: 13.5, marginBottom: 20 }}>
        Piano attuale: <strong style={{ color: "#f5f3ee" }}>{PLAN_LABELS[billing.plan]}</strong>
        {billing.plan !== "base" && billing.subscriptionStatus && ` · stato: ${billing.subscriptionStatus}`}
      </div>

      {billing.plan !== "base" && (
        <button
          disabled={busyPlan === "manage"}
          onClick={manageBilling}
          style={{ marginBottom: 20, padding: "10px 16px", borderRadius: 8, border: "1px solid #3a5c46", background: "transparent", color: "#cfe0d4", fontSize: 13, fontWeight: 700 }}
        >
          {busyPlan === "manage" ? "Apertura…" : "Gestisci abbonamento (fattura, disdetta, metodo di pagamento)"}
        </button>
      )}

      <div style={{ display: "inline-flex", gap: 4, background: "#0f2318", borderRadius: 10, padding: 4, marginBottom: 22 }}>
        {[
          { id: "monthly", label: "Mensile" },
          { id: "annual", label: "Annuale (risparmi 2 mesi)" },
        ].map((c) => (
          <button
            key={c.id}
            onClick={() => setCycle(c.id)}
            style={{
              padding: "9px 16px",
              borderRadius: 7,
              border: "none",
              background: cycle === c.id ? "#e8a33d" : "transparent",
              color: cycle === c.id ? "#152e21" : "#8fab9a",
              fontWeight: 700,
              fontSize: 13,
            }}
          >
            {c.label}
          </button>
        ))}
      </div>

      {error && (
        <div style={{ color: "#e8867a", background: "#2e1712", border: "1px solid #5c2e26", borderRadius: 8, padding: "10px 12px", fontSize: 13, marginBottom: 18 }}>
          {error}
        </div>
      )}

      {/* RISCATTA CODICE PREPAGATO — per chi ha pagato in contanti */}
      <div style={{ background: "#152e21", border: "1px solid #2c4a37", borderRadius: 12, padding: "16px 18px", marginBottom: 22 }}>
        <div style={{ color: "#f5f3ee", fontWeight: 700, fontSize: 14, marginBottom: 8 }}>Hai un codice prepagato?</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input
            value={redeemInput}
            onChange={(e) => setRedeemInput(e.target.value.toUpperCase())}
            placeholder="es. CS-XXXX-XXXX"
            style={{
              flex: "1 1 220px",
              padding: "10px 12px",
              borderRadius: 8,
              border: "1px solid #3a5c46",
              background: "#0f2318",
              color: "#f5f3ee",
              fontFamily: "'Space Mono', monospace",
              fontSize: 13,
            }}
          />
          <button
            disabled={redeemBusy || !redeemInput.trim()}
            onClick={redeem}
            style={{ padding: "10px 18px", borderRadius: 8, border: "none", background: "#3fae68", color: "#0f2318", fontWeight: 700, fontSize: 13 }}
          >
            {redeemBusy ? "Verifica…" : "Attiva"}
          </button>
        </div>
        {redeemMsg && <div style={{ color: "#cfe0d4", fontSize: 12.5, marginTop: 8 }}>{redeemMsg}</div>}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
        {plans.map((p) => {
          const isCurrent = billing.plan === p.id;
          const price = cycle === "monthly" ? p.priceMonthly : p.priceAnnual;
          return (
            <div
              key={p.id}
              style={{
                background: "#152e21",
                border: isCurrent ? "2px solid #e8a33d" : "1px solid #2c4a37",
                borderRadius: 14,
                padding: "20px 18px",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div style={{ color: "#f5f3ee", fontWeight: 700, fontSize: 18, marginBottom: 2 }}>{p.name}</div>
              <div style={{ color: "#8fab9a", fontSize: 12.5, marginBottom: 14 }}>{p.tagline}</div>
              <div style={{ color: "#e8a33d", fontFamily: "'Space Mono', monospace", fontSize: 28, fontWeight: 700, marginBottom: 4 }}>
                {price === 0 ? "Gratis" : `€${price}`}
                {price !== 0 && <span style={{ fontSize: 13, color: "#8fab9a", fontWeight: 400 }}>{cycle === "monthly" ? "/mese" : "/anno"}</span>}
              </div>
              <div style={{ display: "grid", gap: 7, margin: "14px 0 18px" }}>
                {p.features.map((f) => (
                  <div key={f} style={{ color: "#cfe0d4", fontSize: 12.5, display: "flex", gap: 7 }}>
                    <span style={{ color: "#3fae68" }}>✓</span> {f}
                  </div>
                ))}
              </div>
              <div style={{ marginTop: "auto" }}>
                {isCurrent ? (
                  <div style={{ textAlign: "center", padding: "10px 0", borderRadius: 8, border: "1px solid #3a5c46", color: "#8fab9a", fontSize: 13, fontWeight: 700 }}>
                    Piano attuale
                  </div>
                ) : p.id === "base" ? (
                  <div style={{ textAlign: "center", padding: "10px 0", color: "#6d8a78", fontSize: 12 }}>
                    Passa a un piano superiore per sbloccare altre funzioni
                  </div>
                ) : (
                  <button
                    disabled={busyPlan === p.id}
                    onClick={() => subscribe(p.id)}
                    style={{ width: "100%", padding: "11px 0", borderRadius: 8, border: "none", background: "#e8a33d", color: "#152e21", fontWeight: 700, fontSize: 13.5 }}
                  >
                    {busyPlan === p.id ? "Apertura pagamento…" : `Passa a ${p.name}`}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function FullscreenMsg({ text }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#122820",
        color: "#f5f3ee",
        fontFamily: "'Inter', sans-serif",
      }}
    >
      {text}
    </div>
  );
}

/* ================= LOGIN / REGISTRAZIONE ================= */
const MIN_AGE = LEGAL.minAge;

function ageFromDate(iso) {
  if (!iso) return null;
  const b = new Date(iso + "T00:00:00");
  if (isNaN(b.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}
const todayIso = () => new Date().toISOString().slice(0, 10);

function AgeFields({ birth, setBirth, accepted, setAccepted }) {
  const age = ageFromDate(birth);
  const tooYoung = age !== null && age < MIN_AGE;
  return (
    <>
      <label style={{ color: "#cfe0d4", fontSize: 12, fontWeight: 600, letterSpacing: 0.5 }}>DATA DI NASCITA</label>
      <input
        type="date"
        value={birth}
        max={todayIso()}
        onChange={(e) => setBirth(e.target.value)}
        style={{ width: "100%", marginTop: 8, marginBottom: 6, padding: "12px 14px", borderRadius: 10, border: `1px solid ${tooYoung ? "#c1443b" : "#3a5c46"}`, background: "#0f2318", color: "#f5f3ee", fontSize: 15 }}
      />
      <div style={{ fontSize: 12, color: tooYoung ? "#e8867a" : "#6d8a78", marginBottom: 14 }}>
        {tooYoung ? `Devi avere almeno ${MIN_AGE} anni per usare Coach Stats.` : `Il servizio è riservato a chi ha almeno ${MIN_AGE} anni.`}
      </div>
      <label style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 16, color: "#cfe0d4", fontSize: 12.5, lineHeight: 1.5, cursor: "pointer" }}>
        <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} style={{ marginTop: 2, width: 18, height: 18, accentColor: "#e8a33d", flexShrink: 0 }} />
        <span>
          Dichiaro di avere almeno {MIN_AGE} anni e accetto i{" "}
          <a href="#/termini" style={{ color: "#e8a33d" }}>Termini e Condizioni</a> e la{" "}
          <a href="#/privacy" style={{ color: "#e8a33d" }}>Privacy Policy</a>.
        </span>
      </label>
    </>
  );
}

export function LoginScreen({ initialMode = "signin", onBack, onSignIn, onSignUp, onGoogleSignIn, onPasswordReset, loading, error, info }) {
  const [mode, setMode] = useState(initialMode); // signin | signup
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [birth, setBirth] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [sport, setSport] = useState("");
  const [localError, setLocalError] = useState("");

  useEffect(() => setMode(initialMode), [initialMode]);

  const inputStyle = {
    width: "100%",
    marginTop: 8,
    marginBottom: 16,
    padding: "12px 14px",
    borderRadius: 10,
    border: "1px solid #3a5c46",
    background: "#0f2318",
    color: "#f5f3ee",
    fontSize: 15,
  };
  const labelStyle = { color: "#cfe0d4", fontSize: 12, fontWeight: 600, letterSpacing: 0.5 };

  // controlla età e consenso (solo in registrazione); ritorna i dati da salvare oppure null
  const checkAge = () => {
    const age = ageFromDate(birth);
    if (age === null) return setLocalError("Inserisci la tua data di nascita."), null;
    if (age < MIN_AGE) return setLocalError(`Devi avere almeno ${MIN_AGE} anni per registrarti.`), null;
    if (!accepted) return setLocalError("Per continuare devi accettare i Termini e la Privacy Policy."), null;
    setLocalError("");
    return { ageConfirmed: true };
  };

  const submit = () => {
    if (!email.trim() || !password || loading) return;
    if (mode === "signin") {
      setLocalError("");
      onSignIn(email.trim(), password);
      return;
    }
    if (!firstName.trim() || !lastName.trim()) return setLocalError("Inserisci nome e cognome.");
    if (checkAge()) onSignUp(email.trim(), password, { firstName: firstName.trim(), lastName: lastName.trim(), sport });
  };

  const google = () => {
    if (mode === "signup" && !checkAge()) return;
    setLocalError("");
    onGoogleSignIn(mode === "signup");
  };

  const shownError = localError || error;

  return (
    <div
      style={{
        minHeight: "100dvh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "radial-gradient(circle at 30% 20%, #1c3e2c 0%, #0f2318 65%, #0a1a12 100%)",
        fontFamily: "'Inter', sans-serif",
        padding: 20,
      }}
    >
      <style>{`${FONT_IMPORT}`}</style>
      <div
        style={{
          background: "#152e21",
          border: "1px solid #2c4a37",
          borderRadius: 16,
          padding: "32px 28px",
          width: 400,
          maxWidth: "100%",
          boxShadow: "0 20px 60px rgba(0,0,0,0.4)",
        }}
      >
        {onBack && (
          <button onClick={onBack} style={{ background: "none", border: "none", color: "#8fab9a", fontSize: 13, padding: 0, marginBottom: 14 }}>
            ← Torna al sito
          </button>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 4 }}>
          <img src="/favicon.png" alt="" width="40" height="40" style={{ borderRadius: 9 }} />
          <div style={{ fontFamily: "'Anton', sans-serif", fontSize: 38, letterSpacing: 1, color: "#f5f3ee", lineHeight: 1 }}>
            COACH<span style={{ color: "#e8a33d" }}>STATS</span>
          </div>
        </div>
        <div style={{ color: "#9db8a8", fontSize: 13, marginBottom: 22 }}>Traccia le prestazioni dei tuoi giocatori, partita dopo partita.</div>

        <div style={{ display: "flex", gap: 6, marginBottom: 20, background: "#0f2318", borderRadius: 10, padding: 4 }}>
          {[
            { id: "signin", label: "Accedi" },
            { id: "signup", label: "Registrati" },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => {
                setMode(m.id);
                setLocalError("");
              }}
              style={{
                flex: 1,
                padding: "9px 0",
                borderRadius: 7,
                border: "none",
                background: mode === m.id ? "#e8a33d" : "transparent",
                color: mode === m.id ? "#152e21" : "#8fab9a",
                fontWeight: 700,
                fontSize: 13,
              }}
            >
              {m.label}
            </button>
          ))}
        </div>

        {mode === "signup" && (
          <>
            <div style={{ display: "flex", gap: 10 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <label style={labelStyle}>NOME</label>
                <input value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" style={inputStyle} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <label style={labelStyle}>COGNOME</label>
                <input value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" style={inputStyle} />
              </div>
            </div>
          </>
        )}
        <label style={labelStyle}>EMAIL</label>
        <input
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="allenatore@email.com"
          style={inputStyle}
        />
        <label style={labelStyle}>PASSWORD</label>
        <input
          type="password"
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder={mode === "signup" ? "Almeno 6 caratteri" : "••••••••"}
          style={inputStyle}
        />

        {mode === "signup" && (
          <>
            <label style={labelStyle}>SPORT CHE ALLENI (FACOLTATIVO)</label>
            <div style={{ display: "flex", gap: 6, margin: "8px 0 16px" }}>
              {[["soccer", "Calcio"], ["basketball", "Basket"], ["both", "Entrambi"]].map(([id, l]) => (
                <button key={id} type="button" onClick={() => setSport(sport === id ? "" : id)} style={{ flex: 1, padding: "9px 0", borderRadius: 8, border: sport === id ? "1px solid #e8a33d" : "1px solid #3a5c46", background: sport === id ? "#2a3d24" : "transparent", color: "#f5f3ee", fontSize: 13 }}>
                  {l}
                </button>
              ))}
            </div>
            <AgeFields birth={birth} setBirth={setBirth} accepted={accepted} setAccepted={setAccepted} />
          </>
        )}

        {mode === "signin" && (
          <button
            onClick={() => onPasswordReset(email)}
            disabled={loading}
            style={{ display: "block", marginTop: -10, marginBottom: 16, background: "none", border: "none", padding: 0, color: "#8fab9a", fontSize: 12.5, textDecoration: "underline", cursor: "pointer" }}
          >
            Password dimenticata?
          </button>
        )}

        {info && (
          <div style={{ color: "#8fd6a8", background: "#132a1c", border: "1px solid #2c5c3c", borderRadius: 8, padding: "8px 10px", fontSize: 12.5, marginBottom: 14 }}>{info}</div>
        )}
        {shownError && (
          <div style={{ color: "#e8867a", background: "#2e1712", border: "1px solid #5c2e26", borderRadius: 8, padding: "8px 10px", fontSize: 12.5, marginBottom: 14 }}>{shownError}</div>
        )}

        <button
          disabled={!email.trim() || !password || loading}
          onClick={submit}
          style={{
            width: "100%",
            padding: "13px 0",
            borderRadius: 10,
            border: "none",
            background: email.trim() && password ? "#e8a33d" : "#3a5c46",
            color: "#152e21",
            fontWeight: 700,
            fontSize: 15,
            letterSpacing: 0.3,
          }}
        >
          {loading ? "Un attimo…" : mode === "signin" ? "Entra" : "Crea account"}
        </button>

        {(
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "18px 0" }}>
              <div style={{ flex: 1, height: 1, background: "#2c4a37" }} />
              <span style={{ color: "#6d8a78", fontSize: 11 }}>oppure</span>
              <div style={{ flex: 1, height: 1, background: "#2c4a37" }} />
            </div>
            <button
              disabled={loading}
              onClick={google}
              style={{ width: "100%", padding: "12px 0", borderRadius: 10, border: "1px solid #3a5c46", background: "#f5f3ee", color: "#152e21", fontWeight: 700, fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
            >
              {mode === "signup" ? "Registrati con Google" : "Accedi con Google"}
            </button>
          </>
        )}

        <div style={{ marginTop: 18, textAlign: "center", fontSize: 11.5, color: "#6d8a78" }}>
          <a href="#/privacy" style={{ color: "#8fab9a" }}>Privacy</a> · <a href="#/cookie" style={{ color: "#8fab9a" }}>Cookie</a> · <a href="#/termini" style={{ color: "#8fab9a" }}>Termini</a>
        </div>
      </div>
    </div>
  );
}

/* Schermata mostrata se all'account manca ancora l'età minima confermata e/o il nome
   (accesso con Google dalla scheda "Accedi", account creati prima di questa versione). */
export function ProfileGateScreen({ needAge, needName, defaults, onConfirm, onReject, onCancel }) {
  const [birth, setBirth] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [firstName, setFirstName] = useState(defaults?.firstName || "");
  const [lastName, setLastName] = useState(defaults?.lastName || "");
  const [err, setErr] = useState("");
  const field = { width: "100%", marginTop: 8, marginBottom: 14, padding: "12px 14px", borderRadius: 10, border: "1px solid #3a5c46", background: "#0f2318", color: "#f5f3ee", fontSize: 15 };
  const label = { color: "#cfe0d4", fontSize: 12, fontWeight: 600, letterSpacing: 0.5 };

  const go = () => {
    if (needName && !firstName.trim()) return setErr("Inserisci il tuo nome.");
    if (needAge) {
      const age = ageFromDate(birth);
      if (age === null) return setErr("Inserisci la tua data di nascita.");
      if (age < MIN_AGE) return onReject();
      if (!accepted) return setErr("Per continuare devi accettare i Termini e la Privacy Policy.");
    }
    onConfirm({ firstName: firstName.trim(), lastName: lastName.trim() });
  };

  return (
    <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0f2318", fontFamily: "'Inter', sans-serif", padding: 20 }}>
      <div style={{ background: "#152e21", border: "1px solid #2c4a37", borderRadius: 16, padding: "30px 26px", width: 400, maxWidth: "100%" }}>
        <div style={{ fontFamily: "'Anton', sans-serif", fontSize: 26, color: "#f5f3ee", marginBottom: 6 }}>
          UN ULTIMO <span style={{ color: "#e8a33d" }}>PASSAGGIO</span>
        </div>
        <div style={{ color: "#9db8a8", fontSize: 13.5, lineHeight: 1.6, marginBottom: 18 }}>
          {needName && needAge ? "Dicci come ti chiami e confermaci l'età." : needName ? "Dicci come ti chiami: lo useremo per salutarti." : "Confermaci l'età e accetta i Termini."}
        </div>
        {needName && (
          <div style={{ display: "flex", gap: 10 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <label style={label}>NOME</label>
              <input value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" style={field} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <label style={label}>COGNOME</label>
              <input value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" style={field} />
            </div>
          </div>
        )}
        {needAge && <AgeFields birth={birth} setBirth={setBirth} accepted={accepted} setAccepted={setAccepted} />}
        {err && <div style={{ color: "#e8867a", background: "#2e1712", border: "1px solid #5c2e26", borderRadius: 8, padding: "8px 10px", fontSize: 12.5, marginBottom: 14 }}>{err}</div>}
        <button onClick={go} style={{ width: "100%", padding: "13px 0", borderRadius: 10, border: "none", background: "#e8a33d", color: "#152e21", fontWeight: 700, fontSize: 15 }}>
          Continua
        </button>
        <button onClick={onCancel} style={{ width: "100%", marginTop: 10, padding: "11px 0", borderRadius: 10, border: "1px solid #3a5c46", background: "transparent", color: "#9db8a8", fontSize: 14 }}>
          Annulla ed esci
        </button>
      </div>
    </div>
  );
}

/* ================= HOME ALLENATORE / SQUADRE ================= */
function matchResult(h) {
  const a = h.ourScore ?? 0;
  const b = h.opponentGoals ?? 0;
  return a > b ? "V" : a < b ? "S" : "P";
}
const RESULT_COLOR = { V: "#3fae68", P: "#e8a33d", S: "#c1443b" };

function StatCard({ label, value, hint }) {
  return (
    <div style={{ background: "#152e21", border: "1px solid #2c4a37", borderRadius: 12, padding: "14px 16px" }}>
      <div style={{ color: "#8fab9a", fontSize: 11.5, fontWeight: 600, letterSpacing: 0.6, textTransform: "uppercase" }}>{label}</div>
      <div style={{ fontFamily: "'Anton', sans-serif", fontSize: 30, color: "#e8a33d", lineHeight: 1.15, marginTop: 4 }}>{value}</div>
      {hint && <div style={{ color: "#6d8a78", fontSize: 12 }}>{hint}</div>}
    </div>
  );
}

export function TeamsScreen({ data, persist, greetName, onOpenAccount, onOpenTeam, onStartMatch, onResumeMatch, onOpenHistory, billing, onOpenPlans }) {
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState("");
  const [league, setLeague] = useState("");
  const [sport, setSport] = useState("soccer");
  const [limitMsg, setLimitMsg] = useState("");
  const teamLimit = TEAM_LIMIT[billing.plan] ?? 1;
  const atTeamLimit = data.teams.length >= teamLimit;

  const hasOngoing = (t) => {
    const m = data.matches[t.id];
    return !!(m && !m.matchEnded && m.periodStatus && Object.values(m.periodStatus).some((s) => s !== "pending"));
  };
  const history = (id) => data.matchHistory?.[id] || [];

  const totalPlayers = data.teams.reduce((n, t) => n + (data.rosters[t.id] || []).length, 0);
  const totalMatches = data.teams.reduce((n, t) => n + history(t.id).length, 0);
  const ongoing = data.teams.filter(hasOngoing);
  const recent = data.teams
    .flatMap((t) => history(t.id).map((h) => ({ ...h, teamName: t.name, sport: t.sport })))
    .sort((a, b) => String(b.endTime || b.date || "").localeCompare(String(a.endTime || a.date || "")))
    .slice(0, 5);
  const limitText = () => `Il piano ${PLAN_LABELS[billing.plan]} permette al massimo ${teamLimit} squadr${teamLimit === 1 ? "a" : "e"}. Passa a un piano superiore per aggiungerne altre.`;

  const addTeam = () => {
    if (!name.trim()) return;
    if (atTeamLimit) return setLimitMsg(limitText());
    const team = { id: "t_" + Math.random().toString(36).slice(2, 10), name: name.trim(), league: league.trim(), sport };
    persist({ ...data, teams: [...data.teams, team], rosters: { ...data.rosters, [team.id]: [] } });
    setName("");
    setLeague("");
    setSport("soccer");
    setShowNew(false);
    onOpenTeam(team.id);
  };

  const removeTeam = (t) => {
    if (!window.confirm(`Eliminare "${t.name}" con rosa, partite e storico? L'operazione non si può annullare.`)) return;
    const teams = data.teams.filter((x) => x.id !== t.id);
    const rosters = { ...data.rosters };
    delete rosters[t.id];
    const matches = { ...data.matches };
    delete matches[t.id];
    const matchHistory = { ...(data.matchHistory || {}) };
    delete matchHistory[t.id];
    persist({ ...data, teams, rosters, matches, matchHistory });
  };

  const btn = (bg, color, border) => ({ background: bg, color, border: border || "none", borderRadius: 8, padding: "9px 14px", fontWeight: 700, fontSize: 13 });

  return (
    <div className="cs-container cs-home" style={{ maxWidth: 1040, margin: "0 auto", padding: "22px 20px 60px" }}>
      {/* barra superiore */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 26 }}>
        <div style={{ marginRight: "auto" }}>
          <BrandLogo size={30} />
        </div>
        <button onClick={onOpenPlans} style={billing.plan === "base" ? btn("#e8a33d", "#152e21") : btn("transparent", "#cfe0d4", "1px solid #3a5c46")}>
          {billing.plan === "base" ? "Passa a Pro" : `Piano ${PLAN_LABELS[billing.plan]}`}
        </button>
        <button onClick={onOpenAccount} style={btn("transparent", "#cfe0d4", "1px solid #3a5c46")}>
          Account
        </button>
      </div>

      {/* saluto */}
      <div style={{ marginBottom: 22 }}>
        <div style={{ fontFamily: "'Anton', sans-serif", fontSize: "clamp(30px, 6vw, 44px)", color: "#f5f3ee", lineHeight: 1.1 }}>
          CIAO, <span style={{ color: "#e8a33d" }}>{greetName.toUpperCase()}</span>
        </div>
        <div style={{ color: "#8fab9a", fontSize: 14, marginTop: 6 }}>
          {data.teams.length === 0 ? "Crea la tua prima squadra per iniziare." : "Ecco la situazione delle tue squadre."}
        </div>
      </div>

      {/* numeri */}
      <div className="cs-stats" style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(3, minmax(0, 1fr))", marginBottom: 20 }}>
        <StatCard label="Squadre" value={teamLimit === Infinity ? data.teams.length : `${data.teams.length}/${teamLimit}`} hint={`Piano ${PLAN_LABELS[billing.plan]}`} />
        <StatCard label="Giocatori" value={totalPlayers} />
        <StatCard label="Partite" value={totalMatches} hint={billing.plan === "base" ? "Storico con piano Pro" : "nello storico"} />
      </div>

      {/* partite in corso */}
      {ongoing.map((t) => (
        <div key={t.id} style={{ background: "#1c2e1e", border: "1px solid #3fae68", borderRadius: 12, padding: "14px 16px", marginBottom: 12, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
          <div>
            <div style={{ color: "#3fae68", fontSize: 11.5, fontWeight: 700, letterSpacing: 0.6 }}>PARTITA IN CORSO</div>
            <div style={{ color: "#f5f3ee", fontWeight: 700, fontSize: 16 }}>
              {t.name}
              {data.matches[t.id]?.opponent ? ` vs ${data.matches[t.id].opponent}` : ""}
            </div>
          </div>
          <button onClick={() => onResumeMatch(t.id)} style={btn("#3fae68", "#0f2318")}>
            Riprendi
          </button>
        </div>
      ))}

      <div style={{ color: "#cfe0d4", fontWeight: 700, fontSize: 14, margin: "22px 0 10px" }}>Le mie squadre</div>

      {data.teams.length === 0 && !showNew && (
        <div style={{ background: "#152e21", border: "1px dashed #3a5c46", borderRadius: 12, padding: "26px 20px", textAlign: "center", marginBottom: 12 }}>
          <div style={{ color: "#f5f3ee", fontWeight: 700, marginBottom: 6 }}>Inizia da qui</div>
          <div style={{ color: "#8fab9a", fontSize: 13.5, lineHeight: 1.6 }}>1. Crea una squadra · 2. Aggiungi i giocatori · 3. Avvia la partita e traccia le statistiche.</div>
        </div>
      )}

      <div className="cs-team-grid" style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 440px), 1fr))" }}>
        {[...data.teams].sort((a, b) => (a.league || "\uffff").localeCompare(b.league || "\uffff")).map((t, i, list) => {
          const newLeague = i === 0 || (list[i - 1].league || "") !== (t.league || "");
          const rec = history(t.id).reduce((r, h) => {
            const f = h.ourScore ?? 0, s = h.opponentGoals ?? 0;
            r[f > s ? "v" : f < s ? "p" : "n"]++;
            r.f += f; r.s += s;
            return r;
          }, { v: 0, n: 0, p: 0, f: 0, s: 0 });
          const soccer = t.sport === "soccer";
          const cells = soccer
            ? [["Punti", rec.v * 3 + rec.n], ["V", rec.v], ["N", rec.n], ["P", rec.p], ["Gol", `${rec.f}-${rec.s}`]]
            : [["Vinte", rec.v], ["Perse", rec.p], ["Fatti", rec.f], ["Subiti", rec.s]];
          const roster = (data.rosters[t.id] || []).length;
          const hist = history(t.id);
          const last = hist[hist.length - 1];
          const live = hasOngoing(t);
          return (
            <React.Fragment key={t.id}>
            {newLeague && (
              <h2 style={{ gridColumn: "1 / -1", margin: "8px 0 0", fontFamily: "'Anton', sans-serif", fontWeight: 400, fontSize: 22, color: "#f5f3ee", borderBottom: "2px solid #e8a33d", paddingBottom: 6 }}>{t.league || "Senza campionato"}</h2>
            )}
            <div style={{ background: "linear-gradient(160deg,#1a3a29,#152e21 60%)", border: "1px solid #2c4a37", borderRadius: 14, padding: 16, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 44, height: 44, borderRadius: 10, background: "#0f2318", border: "1px solid #2c4a37", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Anton', sans-serif", fontSize: 17, color: "#e8a33d", letterSpacing: 0.5, flexShrink: 0 }}>{t.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ color: "#f5f3ee", fontWeight: 700, fontSize: 17, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.name}</div>
                  <div style={{ color: "#8fab9a", fontSize: 12.5 }}>
                    {SPORTS[t.sport].label} · {roster} giocatori · {hist.length} partite
                  </div>
                </div>
                {last && (
                  <div title="Ultima partita" style={{ textAlign: "center", flexShrink: 0 }}>
                    <div style={{ width: 30, height: 30, borderRadius: 8, background: RESULT_COLOR[matchResult(last)], color: "#0f2318", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{matchResult(last)}</div>
                    <div style={{ color: "#6d8a78", fontSize: 10.5, marginTop: 2 }}>
                      {last.ourScore}-{last.opponentGoals ?? 0}
                    </div>
                  </div>
                )}
              </div>
              {hist.length > 0 && (
                <dl style={{ display: "grid", gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))`, margin: "14px 0 0", background: "#0f2318", borderRadius: 10, padding: "8px 0", textAlign: "center" }}>
                  {cells.map(([k, v]) => (
                    <div key={k}>
                      <dd style={{ margin: 0, fontFamily: "'Anton', sans-serif", fontSize: 19, color: k === "Punti" || k === "Vinte" ? "#e8a33d" : "#f5f3ee" }}>{v}</dd>
                      <dt style={{ fontSize: 11, color: "#8fab9a" }}>{k}</dt>
                    </div>
                  ))}
                </dl>
              )}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
                <button onClick={() => (live ? onResumeMatch(t.id) : onStartMatch(t.id))} disabled={roster === 0} style={{ ...btn(roster === 0 ? "#2c4a37" : "#3fae68", "#0f2318"), flex: "1 1 140px" }}>
                  {live ? "Riprendi" : "Inizia partita"}
                </button>
                <button onClick={() => onOpenTeam(t.id)} style={btn("#e8a33d", "#152e21")}>Rosa</button>
                <button onClick={() => onOpenHistory(t.id)} style={btn("transparent", "#cfe0d4", "1px solid #3a5c46")}>Storico</button>
                <button onClick={() => removeTeam(t)} aria-label={`Elimina ${t.name}`} style={btn("transparent", "#c1443b", "1px solid #4a2c2c")}>Elimina</button>
              </div>
              {roster === 0 && <div style={{ color: "#8fab9a", fontSize: 12, marginTop: 8 }}>Aggiungi almeno un giocatore dalla Rosa per iniziare una partita.</div>}
            </div>
            </React.Fragment>
          );
        })}
      </div>

      {limitMsg && (
        <div style={{ marginTop: 16, background: "#2a1e12", border: "1px solid #5c4426", borderRadius: 10, padding: "12px 14px", color: "#e8c33d", fontSize: 13, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span>{limitMsg}</span>
          <button onClick={onOpenPlans} style={{ padding: "7px 14px", borderRadius: 7, border: "none", background: "#e8a33d", color: "#152e21", fontWeight: 700, fontSize: 12.5, whiteSpace: "nowrap" }}>
            Vedi piani
          </button>
        </div>
      )}

      {!showNew ? (
        <button
          onClick={() => {
            if (atTeamLimit) setLimitMsg(limitText());
            else {
              setLimitMsg("");
              setShowNew(true);
            }
          }}
          style={{ marginTop: 14, width: "100%", padding: "14px 0", borderRadius: 12, border: "1px dashed #3a5c46", background: "transparent", color: "#cfe0d4", fontSize: 14, fontWeight: 600 }}
        >
          + Nuova squadra {teamLimit !== Infinity ? `(${data.teams.length}/${teamLimit})` : ""}
        </button>
      ) : (
        <div style={{ marginTop: 14, background: "#152e21", border: "1px solid #2c4a37", borderRadius: 12, padding: 18, maxWidth: 560 }}>
          <div style={{ color: "#f5f3ee", fontWeight: 700, marginBottom: 14 }}>Crea nuova squadra</div>
          <FieldLabel>Sport</FieldLabel>
          <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
            {Object.entries(SPORTS).map(([key, s]) => (
              <button key={key} onClick={() => setSport(key)} style={{ flex: 1, padding: "10px 0", borderRadius: 8, border: sport === key ? "1px solid #e8a33d" : "1px solid #3a5c46", background: sport === key ? "#2a3d24" : "transparent", color: "#f5f3ee", fontSize: 13 }}>
                {s.label}
              </button>
            ))}
          </div>
          <FieldLabel>Nome squadra</FieldLabel>
          <Input value={name} onChange={setName} placeholder="es. ASD Rovereto" />
          <FieldLabel>Campionato</FieldLabel>
          <Input value={league} onChange={setLeague} placeholder="es. Serie D Girone B" />
          <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
            <button onClick={addTeam} style={{ flex: 1, padding: "11px 0", borderRadius: 8, border: "none", background: "#e8a33d", color: "#152e21", fontWeight: 700 }}>Crea squadra</button>
            <button onClick={() => setShowNew(false)} style={{ padding: "11px 16px", borderRadius: 8, border: "1px solid #3a5c46", background: "transparent", color: "#cfe0d4" }}>Annulla</button>
          </div>
        </div>
      )}

      {/* ultime partite */}
      {recent.length > 0 && (
        <>
          <div style={{ color: "#cfe0d4", fontWeight: 700, fontSize: 14, margin: "30px 0 10px" }}>Ultime partite</div>
          <div style={{ display: "grid", gap: 8 }}>
            {recent.map((h) => (
              <div key={h.id} style={{ background: "#152e21", border: "1px solid #2c4a37", borderLeft: `4px solid ${RESULT_COLOR[matchResult(h)]}`, borderRadius: 10, padding: "10px 14px", display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ color: "#f5f3ee", fontWeight: 600, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {h.teamName} vs {h.opponent || "—"}
                  </div>
                  <div style={{ color: "#6d8a78", fontSize: 12 }}>{h.date || ""}</div>
                </div>
                <div style={{ fontFamily: "'Anton', sans-serif", fontSize: 20, color: "#f5f3ee" }}>
                  {h.ourScore} – {h.opponentGoals ?? 0}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

    </div>
  );
}

/* ================= ACCOUNT ================= */
const SPORT_LABELS = { soccer: "Calcio", basketball: "Basket", both: "Calcio e basket" };

function fmtDate(ms) {
  return new Date(ms).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });
}

// Stato abbonamento in parole + tempo rimanente (giorni) a partire da billing.currentPeriodEnd.
export function subscriptionInfo(billing, now = Date.now()) {
  const plan = billing.plan || "base";
  if (plan === "base") return { plan, title: "Piano Base", detail: "Gratuito, senza scadenza.", days: null };
  const end = billing.currentPeriodEnd;
  const endMs = end?.toMillis ? end.toMillis() : end ? new Date(end).getTime() : null;
  const stripe = !!billing.stripeSubscriptionId;
  if (!endMs) return { plan, title: `Piano ${PLAN_LABELS[plan]}`, detail: "Attivo.", days: null };
  const days = Math.max(0, Math.ceil((endMs - now) / 86400000));
  const renew = stripe && billing.subscriptionStatus !== "canceled";
  return {
    plan,
    title: `Piano ${PLAN_LABELS[plan]}`,
    detail: renew ? `Si rinnova il ${fmtDate(endMs)}.` : `Attivo fino al ${fmtDate(endMs)}.`,
    days,
  };
}

export function AccountScreen({ user, data, persist, billing, isAdmin, onBack, onOpenPlans, onOpenAdmin, onLogout, onDeleteAccount }) {
  const profile = data.profile || {};
  const [firstName, setFirstName] = useState(profile.firstName || "");
  const [lastName, setLastName] = useState(profile.lastName || "");
  const [saved, setSaved] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const sub = subscriptionInfo(billing);
  const dirty = firstName.trim() !== (profile.firstName || "") || lastName.trim() !== (profile.lastName || "");

  const saveProfile = () => {
    if (!firstName.trim()) return;
    persist({ ...data, profile: { ...profile, firstName: firstName.trim(), lastName: lastName.trim() } });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };
  const portal = async () => {
    setBusy(true);
    setMsg("");
    try {
      const res = await callCreatePortalSession();
      window.location.href = res.url;
    } catch (e) {
      setMsg(e.message || "Non è stato possibile aprire la gestione abbonamento.");
      setBusy(false);
    }
  };
  const verify = async () => {
    try {
      await sendEmailVerification(auth.currentUser);
      setMsg("Ti abbiamo inviato un'email di verifica. Dopo averla confermata, esci e rientra.");
    } catch (e) {
      setMsg("Non è stato possibile inviare l'email di verifica. Riprova tra poco.");
    }
  };
  const wantsAdmin = ADMIN_EMAILS.includes((user.email || "").toLowerCase());

  const card = { background: "#152e21", border: "1px solid #2c4a37", borderRadius: 14, padding: "18px 20px", marginBottom: 14 };
  const h = { color: "#8fab9a", fontSize: 11.5, fontWeight: 600, letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 12 };
  const row = { display: "flex", justifyContent: "space-between", gap: 12, padding: "8px 0", borderBottom: "1px solid #234030", fontSize: 14 };
  const ghost = { padding: "10px 16px", borderRadius: 9, border: "1px solid #3a5c46", background: "transparent", color: "#cfe0d4", fontWeight: 600, fontSize: 13.5 };

  return (
    <div className="cs-container" style={{ maxWidth: 720, margin: "0 auto", padding: "28px 20px 60px" }}>
      <button onClick={onBack} style={backBtnStyle}>
        ← Indietro
      </button>
      <div style={{ fontFamily: "'Anton', sans-serif", fontSize: 34, color: "#f5f3ee", margin: "14px 0 20px" }}>
        IL TUO <span style={{ color: "#e8a33d" }}>ACCOUNT</span>
      </div>

      <div style={card}>
        <div style={h}>Dati personali</div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 160px" }}>
            <FieldLabel>Nome</FieldLabel>
            <Input value={firstName} onChange={setFirstName} />
          </div>
          <div style={{ flex: "1 1 160px" }}>
            <FieldLabel>Cognome</FieldLabel>
            <Input value={lastName} onChange={setLastName} />
          </div>
        </div>
        <div style={{ ...row, marginTop: 14 }}>
          <span style={{ color: "#8fab9a" }}>Email</span>
          <span style={{ color: "#f5f3ee", wordBreak: "break-all", textAlign: "right" }}>{user.email}</span>
        </div>
        {profile.sport && (
          <div style={row}>
            <span style={{ color: "#8fab9a" }}>Sport</span>
            <span style={{ color: "#f5f3ee" }}>{SPORT_LABELS[profile.sport]}</span>
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 14 }}>
          <button onClick={saveProfile} disabled={!dirty || !firstName.trim()} style={{ padding: "10px 18px", borderRadius: 9, border: "none", background: dirty && firstName.trim() ? "#e8a33d" : "#3a5c46", color: "#152e21", fontWeight: 700, fontSize: 13.5 }}>
            Salva
          </button>
          {saved && <span style={{ color: "#8fd6a8", fontSize: 13 }}>Salvato</span>}
        </div>
      </div>

      <div style={card}>
        <div style={h}>Abbonamento</div>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <div>
            <div style={{ color: "#f5f3ee", fontWeight: 700, fontSize: 18 }}>{sub.title}</div>
            <div style={{ color: "#8fab9a", fontSize: 13.5, marginTop: 2 }}>{sub.detail}</div>
          </div>
          {sub.days !== null && (
            <div style={{ textAlign: "right" }}>
              <div style={{ fontFamily: "'Anton', sans-serif", fontSize: 32, color: "#e8a33d", lineHeight: 1 }}>{sub.days}</div>
              <div style={{ color: "#8fab9a", fontSize: 12 }}>{sub.days === 1 ? "giorno rimanente" : "giorni rimanenti"}</div>
            </div>
          )}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
          <button onClick={onOpenPlans} style={{ ...ghost, background: billing.plan === "base" ? "#e8a33d" : "transparent", color: billing.plan === "base" ? "#152e21" : "#cfe0d4", border: billing.plan === "base" ? "none" : ghost.border }}>
            {billing.plan === "base" ? "Scegli un piano" : "Piani e codici"}
          </button>
          {billing.stripeSubscriptionId && billing.subscriptionStatus !== "canceled" && (
            <button onClick={portal} disabled={busy} style={ghost}>
              {busy ? "Apro…" : "Gestisci abbonamento"}
            </button>
          )}
        </div>
      </div>

      <div style={card}>
        <div style={h}>App Android</div>
        <div style={{ color: "#8fab9a", fontSize: 13.5, marginBottom: 12 }}>Scarica il file e aprilo sul telefono: si installa sopra l'app esistente.</div>
        <a href={APK_URL} style={{ ...ghost, display: "inline-block", textDecoration: "none" }}>
          Scarica ultima versione
        </a>
      </div>

      {isAdmin && (
        <div style={card}>
          <div style={h}>Amministrazione</div>
          <button onClick={onOpenAdmin} style={ghost}>
            Codici prepagati
          </button>
        </div>
      )}
      {wantsAdmin && !isAdmin && (
        <div style={{ ...card, borderColor: "#5c4426" }}>
          <div style={h}>Amministrazione</div>
          <div style={{ color: "#e8c33d", fontSize: 13.5, lineHeight: 1.55, marginBottom: 12 }}>Per usare la schermata admin l'email deve essere verificata.</div>
          <button onClick={verify} style={ghost}>
            Invia email di verifica
          </button>
        </div>
      )}

      {msg && <div style={{ color: "#cfe0d4", fontSize: 13.5, marginBottom: 14 }}>{msg}</div>}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "6px 0 26px" }}>
        <button onClick={onLogout} style={ghost}>
          Esci
        </button>
      </div>

      <div style={{ border: "1px solid #4a2c2c", borderRadius: 14, padding: "18px 20px" }}>
        <div style={{ ...h, color: "#c1443b" }}>Elimina account</div>
        <div style={{ color: "#cfe0d4", fontSize: 13.5, lineHeight: 1.6, marginBottom: 14 }}>
          Cancella per sempre account, squadre, rose e storico. Se hai un abbonamento attivo viene annullato subito. L'operazione non si può annullare.
        </div>
        <button onClick={() => setShowDelete(true)} style={{ padding: "10px 16px", borderRadius: 9, border: "1px solid #c1443b", background: "transparent", color: "#e8867a", fontWeight: 700, fontSize: 13.5 }}>
          Elimina il mio account
        </button>
      </div>
      {showDelete && <DeleteAccountModal paid={billing.plan !== "base"} onClose={() => setShowDelete(false)} onConfirm={onDeleteAccount} />}
    </div>
  );
}

function DeleteAccountModal({ paid, onClose, onConfirm }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ok = text.trim().toUpperCase() === "ELIMINA";
  const go = async () => {
    if (!ok || busy) return;
    setBusy(true);
    setErr("");
    try {
      await onConfirm();
    } catch (e) {
      setErr(e.message || "Non è stato possibile eliminare l'account. Riprova.");
      setBusy(false);
    }
  };
  return (
    <div role="dialog" aria-modal="true" style={{ position: "fixed", inset: 0, zIndex: 3000, background: "rgba(0,0,0,.7)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ background: "#152e21", border: "1px solid #5c2e26", borderRadius: 14, padding: 22, width: 420, maxWidth: "100%" }}>
        <div style={{ fontFamily: "'Anton', sans-serif", fontSize: 24, color: "#f5f3ee", marginBottom: 8 }}>
          ELIMINA <span style={{ color: "#c1443b" }}>ACCOUNT</span>
        </div>
        <div style={{ color: "#cfe0d4", fontSize: 13.5, lineHeight: 1.6, marginBottom: 12 }}>
          Verranno cancellati per sempre il tuo account, le squadre, le rose, le partite e lo storico. L'operazione non si può annullare.
          {paid && " Anche l'abbonamento attivo verrà annullato subito, senza rimborso del periodo già pagato."} Le fatture restano conservate solo per gli obblighi di legge.
        </div>
        <div style={{ color: "#8fab9a", fontSize: 12, marginBottom: 6 }}>Per confermare scrivi ELIMINA</div>
        <input value={text} onChange={(e) => setText(e.target.value)} autoCapitalize="characters" placeholder="ELIMINA" style={{ width: "100%", padding: "11px 12px", borderRadius: 9, border: "1px solid #3a5c46", background: "#0f2318", color: "#f5f3ee", fontSize: 15, marginBottom: 12 }} />
        {err && <div style={{ color: "#e8867a", background: "#2e1712", border: "1px solid #5c2e26", borderRadius: 8, padding: "8px 10px", fontSize: 12.5, marginBottom: 12 }}>{err}</div>}
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={go} disabled={!ok || busy} style={{ flex: 1, padding: "11px 0", borderRadius: 9, border: "none", background: ok ? "#c1443b" : "#4a2c2c", color: "#fff", fontWeight: 700 }}>
            {busy ? "Elimino…" : "Elimina definitivamente"}
          </button>
          <button onClick={onClose} disabled={busy} style={{ padding: "11px 16px", borderRadius: 9, border: "1px solid #3a5c46", background: "transparent", color: "#cfe0d4" }}>
            Annulla
          </button>
        </div>
      </div>
    </div>
  );
}

function FieldLabel({ children }) {
  return <div style={{ color: "#8fab9a", fontSize: 11.5, fontWeight: 600, letterSpacing: 0.4, marginBottom: 6, marginTop: 10 }}>{children}</div>;
}
function Input({ value, onChange, placeholder, type = "text" }) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      style={{
        width: "100%",
        padding: "10px 12px",
        borderRadius: 8,
        border: "1px solid #3a5c46",
        background: "#0f2318",
        color: "#f5f3ee",
        fontSize: 14,
      }}
    />
  );
}

/* ================= ROSTER ================= */
function RosterScreen({ data, persist, team, onBack, onStartMatch }) {
  const roster = data.rosters[team.id] || [];
  const [number, setNumber] = useState("");
  const [name, setName] = useState("");
  const [position, setPosition] = useState(POSITIONS[team.sport][0]);

  const addPlayer = () => {
    if (!name.trim()) return;
    const p = newPlayer(team.sport, number.trim(), name.trim(), position);
    persist({ ...data, rosters: { ...data.rosters, [team.id]: [...roster, p] } });
    setNumber("");
    setName("");
    setPosition(POSITIONS[team.sport][0]);
  };

  const removePlayer = (id) => {
    persist({ ...data, rosters: { ...data.rosters, [team.id]: roster.filter((p) => p.id !== id) } });
  };

  const toggleStarter = (id) => {
    const next = roster.map((p) => (p.id === id ? { ...p, onPitch: !p.onPitch } : p));
    persist({ ...data, rosters: { ...data.rosters, [team.id]: next } });
  };

  return (
    <div className="cs-container" style={{ maxWidth: 760, margin: "0 auto", padding: "28px 20px 60px" }}>
      <button onClick={onBack} style={backBtnStyle}>
        ← Squadre
      </button>
      <div style={{ fontFamily: "'Anton', sans-serif", fontSize: 28, color: "#f5f3ee", marginTop: 10 }}>
        {team.name}
      </div>
      <div style={{ color: "#8fab9a", fontSize: 13, marginBottom: 22 }}>
        {SPORTS[team.sport].icon} {SPORTS[team.sport].label} · {team.league || "—"}
      </div>

      <div style={{ background: "#152e21", border: "1px solid #2c4a37", borderRadius: 12, padding: 16, marginBottom: 20 }}>
        <div style={{ color: "#f5f3ee", fontWeight: 700, marginBottom: 12, fontSize: 14 }}>Aggiungi giocatore</div>
        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ width: 70 }}>
            <FieldLabel>N°</FieldLabel>
            <Input value={number} onChange={setNumber} placeholder="7" />
          </div>
          <div style={{ flex: 1 }}>
            <FieldLabel>Nome</FieldLabel>
            <Input value={name} onChange={setName} placeholder="Nome Cognome" />
          </div>
          <div style={{ width: 150 }}>
            <FieldLabel>Ruolo</FieldLabel>
            <select
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              style={{
                width: "100%",
                padding: "10px 8px",
                borderRadius: 8,
                border: "1px solid #3a5c46",
                background: "#0f2318",
                color: "#f5f3ee",
                fontSize: 13.5,
              }}
            >
              {POSITIONS[team.sport].map((pos) => (
                <option key={pos} value={pos}>
                  {pos}
                </option>
              ))}
            </select>
          </div>
        </div>
        <button
          onClick={addPlayer}
          style={{ marginTop: 12, padding: "10px 18px", borderRadius: 8, border: "none", background: "#e8a33d", color: "#152e21", fontWeight: 700 }}
        >
          + Aggiungi alla rosa
        </button>
      </div>

      <div style={{ display: "grid", gap: 8 }}>
        {roster.length === 0 && (
          <div style={{ color: "#6d8a78", fontSize: 14, textAlign: "center", padding: "20px 0" }}>
            Nessun giocatore in rosa. Aggiungine uno per iniziare.
          </div>
        )}
        {sortPlayers(roster, team.sport).map((p) => (
          <div
            key={p.id}
            style={{
              background: "#152e21",
              border: "1px solid #2c4a37",
              borderRadius: 10,
              padding: "10px 14px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: "50%",
                  background: "#0f2318",
                  border: "1px solid #3a5c46",
                  color: "#e8a33d",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: "'Space Mono', monospace",
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {p.number || "-"}
              </div>
              <div>
                <div style={{ color: "#f5f3ee", fontSize: 14, fontWeight: 600 }}>{p.name}</div>
                <div style={{ color: "#8fab9a", fontSize: 11.5 }}>{p.position || "—"}</div>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <button
                onClick={() => toggleStarter(p.id)}
                style={{
                  fontSize: 11,
                  padding: "6px 10px",
                  borderRadius: 6,
                  border: p.onPitch ? "1px solid #3fae68" : "1px solid #3a5c46",
                  background: p.onPitch ? "#183823" : "transparent",
                  color: p.onPitch ? "#3fae68" : "#8fab9a",
                  fontWeight: 700,
                }}
              >
                {p.onPitch ? "TITOLARE" : "PANCHINA"}
              </button>
              <button
                onClick={() => removePlayer(p.id)}
                style={{ background: "transparent", border: "none", color: "#c1443b", fontSize: 12.5 }}
              >
                Rimuovi
              </button>
            </div>
          </div>
        ))}
      </div>

      <button
        disabled={roster.length === 0}
        onClick={onStartMatch}
        style={{
          marginTop: 24,
          width: "100%",
          padding: "14px 0",
          borderRadius: 10,
          border: "none",
          background: roster.length ? "#3fae68" : "#2c4a37",
          color: "#0f2318",
          fontWeight: 700,
          fontSize: 15,
        }}
      >
        Avvia partita →
      </button>
    </div>
  );
}

const backBtnStyle = {
  background: "transparent",
  border: "none",
  color: "#8fab9a",
  fontSize: 13,
  padding: 0,
};

/* ================= MATCH SETUP (pre-partita) ================= */
const MATCH_STATUSES = [
  { id: "titolare", label: "Titolare", color: "#3fae68" },
  { id: "panchina", label: "Panchina", color: "#e8a33d" },
  { id: "assente", label: "Assente", color: "#c1443b" },
];

function MatchSetupScreen({ data, team, onBack, onConfirm }) {
  const roster = sortPlayers(data.rosters[team.id] || [], team.sport);
  const [opponent, setOpponent] = useState("");
  const [statusMap, setStatusMap] = useState(() => {
    const m = {};
    roster.forEach((p) => {
      m[p.id] = p.onPitch ? "titolare" : "panchina";
    });
    return m;
  });

  const setStatus = (id, status) => setStatusMap((s) => ({ ...s, [id]: status }));

  const counts = roster.reduce(
    (acc, p) => {
      acc[statusMap[p.id]] = (acc[statusMap[p.id]] || 0) + 1;
      return acc;
    },
    { titolare: 0, panchina: 0, assente: 0 }
  );

  return (
    <div className="cs-container" style={{ maxWidth: 760, margin: "0 auto", padding: "28px 20px 60px" }}>
      <button onClick={onBack} style={backBtnStyle}>
        ← Squadre
      </button>
      <div style={{ fontFamily: "'Anton', sans-serif", fontSize: 28, color: "#f5f3ee", marginTop: 10 }}>
        Prepara la Partita
      </div>
      <div style={{ color: "#8fab9a", fontSize: 13, marginBottom: 20 }}>
        {team.name} · {SPORTS[team.sport].icon} {SPORTS[team.sport].label}
      </div>

      <FieldLabel>Squadra avversaria</FieldLabel>
      <Input value={opponent} onChange={setOpponent} placeholder="es. ASD Rivale" />

      <div style={{ marginTop: 20, marginBottom: 10, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ color: "#f5f3ee", fontWeight: 700, fontSize: 14 }}>Convocazione</div>
        <div style={{ color: "#8fab9a", fontSize: 12 }}>
          {counts.titolare} titolari · {counts.panchina} panchina · {counts.assente} assenti
        </div>
      </div>

      <div style={{ display: "grid", gap: 8 }}>
        {roster.length === 0 && (
          <div style={{ color: "#6d8a78", fontSize: 14, textAlign: "center", padding: "20px 0" }}>
            Questa squadra non ha ancora giocatori in rosa.
          </div>
        )}
        {roster.map((p) => (
          <div
            key={p.id}
            style={{
              background: "#152e21",
              border: "1px solid #2c4a37",
              borderRadius: 10,
              padding: "10px 14px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: "50%",
                  background: "#0f2318",
                  border: "1px solid #3a5c46",
                  color: "#e8a33d",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: "'Space Mono', monospace",
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {p.number || "-"}
              </div>
              <div>
                <div style={{ color: "#f5f3ee", fontSize: 14, fontWeight: 600 }}>{p.name}</div>
                <div style={{ color: "#8fab9a", fontSize: 11.5 }}>{p.position || "—"}</div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              {MATCH_STATUSES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setStatus(p.id, s.id)}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 6,
                    border: statusMap[p.id] === s.id ? `1px solid ${s.color}` : "1px solid #3a5c46",
                    background: statusMap[p.id] === s.id ? "#0f2318" : "transparent",
                    color: statusMap[p.id] === s.id ? s.color : "#8fab9a",
                    fontSize: 11.5,
                    fontWeight: 700,
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <button
        disabled={roster.length === 0}
        onClick={() => onConfirm({ opponent: opponent.trim(), statusMap })}
        style={{
          marginTop: 24,
          width: "100%",
          padding: "14px 0",
          borderRadius: 10,
          border: "none",
          background: roster.length ? "#3fae68" : "#2c4a37",
          color: "#0f2318",
          fontWeight: 700,
          fontSize: 15,
        }}
      >
        ▶ Avvia Partita
      </button>
    </div>
  );
}

/* ================= MATCH ================= */
export function MatchScreen({ data, persist, team, onBack, billing, onOpenPlans }) {
  const sportCfg = SPORTS[team.sport];
  const fullRoster = data.rosters[team.id] || [];
  const initialMatch = { ...newMatch(team.sport), ...(data.matches[team.id] || {}) };
  const roster = fullRoster.filter((p) => !(initialMatch.absentIds || []).includes(p.id));
  const [match, setMatch] = useState(() => initialMatch);
  const [players, setPlayers] = useState(roster);
  const [tapMenu, setTapMenu] = useState(null); // {x,y}
  const [tapPlayerId, setTapPlayerId] = useState(null);
  const [pendingGoal, setPendingGoal] = useState(null); // {playerId, pos} while choosing an optional assist
  const [ftMenu, setFtMenu] = useState(false); // selettore numero per il tiro libero (basket)
  const tickCount = useRef(0);
  const didMount = useRef(false);

  // undo/redo history for logged events (goals, shots, fouls, cards, subs, saves, opponent goals).
  // Clock-related fields (elapsed, running, period) are intentionally NOT part of this history —
  // undoing an event never rewinds the match clock, it only reverses that specific stat/event.
  const [hist, setHist] = useState(() => ({
    index: 0,
    stack: [{ match: initialMatch, players: roster }],
  }));
  const canUndo = hist.index > 0 && !match.matchEnded;
  const canRedo = hist.index < hist.stack.length - 1 && !match.matchEnded;
  const undo = () => setHist((h) => (h.index > 0 ? { ...h, index: h.index - 1 } : h));
  const redo = () => setHist((h) => (h.index < h.stack.length - 1 ? { ...h, index: h.index + 1 } : h));

  // persist helper (debounced via parent persist)
  const commit = useCallback(
    (nextMatch, nextPlayers) => {
      const nextData = {
        ...data,
        matches: { ...data.matches, [team.id]: nextMatch },
        rosters: { ...data.rosters, [team.id]: nextPlayers },
      };
      persist(nextData);
    },
    [data, persist, team.id]
  );

  // whenever the history pointer moves (new event logged, or undo/redo pressed),
  // apply that snapshot's content to the live state while preserving the live clock fields.
  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }
    const snap = hist.stack[hist.index];
    if (!snap) return;
    const restoredPlayers = players.map((lp) => {
      const sp = snap.players.find((x) => x.id === lp.id);
      return sp ? { ...sp, secondsPlayed: lp.secondsPlayed } : lp;
    });
    const restoredMatch = {
      ...snap.match,
      elapsed: match.elapsed,
      running: match.running,
      periodIndex: match.periodIndex,
      periodStatus: match.periodStatus,
      matchDate: match.matchDate,
      startTime: match.startTime,
      endTime: match.endTime,
      matchEnded: match.matchEnded,
    };
    setPlayers(restoredPlayers);
    setMatch(restoredMatch);
    commit(restoredMatch, restoredPlayers);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hist.index]);

  // timer tick
  useEffect(() => {
    if (!match.running) return;
    const interval = setInterval(() => {
      setMatch((m) => {
        const periodId = sportCfg.periods[m.periodIndex].id;
        return { ...m, elapsed: { ...m.elapsed, [periodId]: (m.elapsed[periodId] || 0) + 1 } };
      });
      setPlayers((ps) => ps.map((p) => (p.onPitch ? { ...p, secondsPlayed: p.secondsPlayed + 1 } : p)));
      tickCount.current += 1;
      if (tickCount.current % 10 === 0) {
        // periodic save
        setMatch((m) => {
          setPlayers((ps) => {
            commit(m, ps);
            return ps;
          });
          return m;
        });
      }
    }, 1000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.running, match.periodIndex]);

  const updateMatch = (patch) => {
    const next = { ...match, ...patch };
    setMatch(next);
    commit(next, players);
  };

  const updatePlayer = (id, patch) => {
    const next = players.map((p) => (p.id === id ? { ...p, ...patch } : p));
    setPlayers(next);
    commit(match, next);
  };

  const pushHistory = (nextMatch, nextPlayers) => {
    setHist((h) => {
      const truncated = h.stack.slice(0, h.index + 1);
      return { index: truncated.length, stack: [...truncated, { match: nextMatch, players: nextPlayers }] };
    });
  };

  // records a player-stat change and a match-level change (e.g. events list) together, as one
  // undoable step in the history stack.
  const applyPlayerAndMatch = (playerId, playerPatch, matchPatch) => {
    const nextPlayers = playerId ? players.map((p) => (p.id === playerId ? { ...p, ...playerPatch } : p)) : players;
    const nextMatch = { ...match, ...matchPatch };
    pushHistory(nextMatch, nextPlayers);
  };

  const buildEvent = (type, playerName, details = "") => {
    // cumulative match minute across periods, so events stay in true chronological order
    // even after moving from 1st half into 2nd half / supplementari / quarti, etc.
    let total = 0;
    for (const per of sportCfg.periods) {
      total += match.elapsed[per.id] || 0;
      if (per.id === currentPeriod.id) break;
    }
    return {
      id: "e_" + Math.random().toString(36).slice(2, 9),
      minute: Math.floor(total / 60) + 1,
      second: total % 60,
      type,
      player: playerName,
      details,
    };
  };

  const logShot = (playerId, shotTypeId, pos, assistId) => {
    const p = players.find((x) => x.id === playerId);
    if (!p) return;
    const assistP = assistId ? players.find((x) => x.id === assistId) : null;
    const shotEvent = {
      id: "s_" + Math.random().toString(36).slice(2, 10),
      playerId,
      type: shotTypeId,
      x: pos.x,
      y: pos.y,
      periodId: currentPeriod.id,
    };
    const st = sportCfg.shotTypes.find((s) => s.id === shotTypeId);
    const details = shotTypeId === "GOAL" && assistP ? `Assist di ${assistP.name}` : "";
    const ev = buildEvent(st?.eventLabel || shotTypeId, p.name, details);
    const nextPlayers = players.map((pl) => {
      if (pl.id === playerId) return { ...pl, shots: { ...pl.shots, [shotTypeId]: pl.shots[shotTypeId] + 1 } };
      if (assistP && pl.id === assistId) return { ...pl, assists: (pl.assists || 0) + 1 };
      return pl;
    });
    pushHistory(
      { ...match, shotEvents: [...(match.shotEvents || []), shotEvent], events: [...(match.events || []), ev] },
      nextPlayers
    );
  };

  // tiro avversario (per il portiere): punto di partenza del tiro, disegnato tratteggiato sul campo
  const keeperShot = (playerId, type, pos) => ({ id: "s_" + Math.random().toString(36).slice(2, 10), playerId, type, x: pos.x, y: pos.y, periodId: currentPeriod.id });

  const logSave = (playerId, pos) => {
    const p = players.find((x) => x.id === playerId);
    if (!p) return;
    applyPlayerAndMatch(playerId, { saves: (p.saves || 0) + 1 }, {
      events: [...(match.events || []), buildEvent("Parata", p.name)],
      shotEvents: [...(match.shotEvents || []), keeperShot(playerId, "SAVE", pos)],
    });
  };

  const logConceded = (playerId, pos) => {
    const p = players.find((x) => x.id === playerId);
    if (!p) return;
    updateMatch({
      opponentGoals: (match.opponentGoals || 0) + 1,
      events: [...(match.events || []), buildEvent("Gol Subito", p.name)],
      shotEvents: [...(match.shotEvents || []), keeperShot(playerId, "CONCEDED", pos)],
    });
  };

  const EVENT_LABELS = {
    ballsRecovered: "Palla Recuperata",
    ballsLost: "Palla Persa",
    foulsCommitted: "Fallo Commesso",
    foulsSuffered: "Fallo Subito",
    yellow: "Ammonizione",
    red: "Espulsione",
  };

  const bump = (id, field, delta) => {
    const p = players.find((x) => x.id === id);
    if (!p) return;
    const nextVal = Math.max(0, p[field] + delta);
    if (delta > 0 && EVENT_LABELS[field]) {
      const isRedCard = field === "red";
      const playerPatch = isRedCard ? { [field]: nextVal, onPitch: false } : { [field]: nextVal };
      const label = isRedCard ? "Espulsione" : EVENT_LABELS[field];
      const details = isRedCard ? "Uscita automatica dal campo" : "";
      applyPlayerAndMatch(id, playerPatch, { events: [...(match.events || []), buildEvent(label, p.name, details)] });
    } else {
      updatePlayer(id, { [field]: nextVal });
    }
  };

  const [subFor, setSubFor] = useState(null); // id del giocatore per cui si sta scegliendo il cambio

  const substitute = (outId, inId) => {
    const outP = players.find((x) => x.id === outId);
    const inP = players.find((x) => x.id === inId);
    if (!outP || !inP) return;
    const nextPlayers = players.map((p) => {
      if (p.id === outId) return { ...p, onPitch: false };
      if (p.id === inId) return { ...p, onPitch: true };
      return p;
    });
    const ev = buildEvent("Sostituzione", inP.name, `Esce ${outP.name}`);
    pushHistory({ ...match, events: [...(match.events || []), ev] }, nextPlayers);
    setSubFor(null);
  };

  const currentPeriod = sportCfg.periods[match.periodIndex];
  const tapPlayer = players.find((p) => p.id === tapPlayerId);
  const isKeeperTap = team.sport === "soccer" && tapPlayer?.position === "Portiere";
  const currentStatus = match.periodStatus?.[currentPeriod.id] || "pending";
  const isPenaltyPhase = team.sport === "soccer" && currentPeriod.id === "RIG";

  const startPeriod = () => {
    const now = new Date();
    const patch = { running: true, periodStatus: { ...match.periodStatus, [currentPeriod.id]: "running" } };
    if (!match.matchDate) {
      patch.matchDate = dateStr(now);
      patch.startTime = timeStr(now);
    }
    updateMatch(patch);
  };
  const togglePause = () => updateMatch({ running: !match.running });
  const endPeriod = () =>
    updateMatch({ running: false, periodStatus: { ...match.periodStatus, [currentPeriod.id]: "ended" } });
  const goToPeriod = (index) => {
    const pid = sportCfg.periods[index].id;
    updateMatch({ periodIndex: index, running: false, periodStatus: { ...match.periodStatus, [pid]: "pending" } });
  };
  const endMatch = () => {
    const finishedAt = timeStr(new Date());
    const nextMatch = { ...match, running: false, matchEnded: true, endTime: finishedAt };
    const finalScore =
      team.sport === "soccer"
        ? players.reduce((a, p) => a + (p.shots.GOAL || 0), 0)
        : players.reduce((a, p) => a + (p.shots.M2 || 0) * 2 + (p.shots.M3 || 0) * 3 + (p.shots.FT || 0), 0);
    const historyEntry = {
      id: "h_" + Math.random().toString(36).slice(2, 10),
      opponent: nextMatch.opponent,
      date: nextMatch.matchDate,
      startTime: nextMatch.startTime,
      endTime: finishedAt,
      ourScore: finalScore,
      opponentGoals: nextMatch.opponentGoals || 0,
      sport: team.sport,
      match: nextMatch,
      players,
    };
    const nextHistory = [...(data.matchHistory?.[team.id] || []), historyEntry];
    setMatch(nextMatch);
    persist({
      ...data,
      matches: { ...data.matches, [team.id]: nextMatch },
      rosters: { ...data.rosters, [team.id]: players },
      matchHistory: { ...(data.matchHistory || {}), [team.id]: nextHistory },
    });
  };

  const addOpponentGoal = (amount) => {
    const ev = buildEvent("GOL_SUBITO", "Avversario", amount > 1 ? `+${amount}` : "");
    updateMatch({ opponentGoals: (match.opponentGoals || 0) + amount, events: [...(match.events || []), ev] });
  };
  const removeOpponentGoal = () => updateMatch({ opponentGoals: Math.max(0, (match.opponentGoals || 0) - 1) });

  const addPenalty = (team_, result) => {
    const key = team_ === "us" ? "our" : "opp";
    const prev = match.penalties || { our: [], opp: [] };
    updateMatch({ penalties: { ...prev, [key]: [...(prev[key] || []), result] } });
  };

  const ourScore =
    team.sport === "soccer"
      ? players.reduce((a, p) => a + (p.shots.GOAL || 0), 0)
      : players.reduce((a, p) => a + (p.shots.M2 || 0) * 2 + (p.shots.M3 || 0) * 3 + (p.shots.FT || 0), 0);
  const oppCfg = OPP_SCORE_CFG[team.sport];

  const [exportBusy, setExportBusy] = useState(false);
  const [exportMsg, setExportMsg] = useState("");
  const handleDownloadReport = async () => {
    setExportMsg("");
    setExportBusy(true);
    try {
      const res = await callConsumeExport();
      if (!res.allowed) {
        setExportMsg(
          res.reason === "plan"
            ? `Il piano ${PLAN_LABELS[billing.plan]} non include l'export Excel. Passa a un piano superiore per sbloccarlo.`
            : `Hai raggiunto il limite di export di questo mese per il piano ${PLAN_LABELS[billing.plan]}.`
        );
        setExportBusy(false);
        return;
      }
      const wb = generateReportWorkbook(team, match, players, ourScore);
      const safe = (s) => (s || "avversario").toString().replace(/[^a-z0-9]+/gi, "_");
      downloadWorkbook(`Report_${safe(team.name)}_vs_${safe(match.opponent)}.xlsx`, wb);
    } catch (e) {
      setExportMsg("Errore durante la verifica del piano. Riprova.");
    }
    setExportBusy(false);
  };

  return (
    <div className="cs-container" style={{ maxWidth: 1100, margin: "0 auto", padding: "18px 16px 60px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
        <button onClick={onBack} style={backBtnStyle}>
          ← Rosa
        </button>
        <div style={{ color: "#8fab9a", fontSize: 13 }}>
          {team.name} {match.opponent ? `vs ${match.opponent}` : ""}
        </div>
      </div>

      {/* SCORE + OPPONENT — always at the top */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "#152e21",
          border: "1px solid #2c4a37",
          borderRadius: 12,
          padding: "12px 16px",
          marginBottom: 8,
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 20, color: "#f5f3ee", fontWeight: 700 }}>
          {team.name.split(" ")[0]} <span style={{ color: "#3fae68" }}>{ourScore}</span>
          {"  –  "}
          <span style={{ color: "#c1443b" }}>{match.opponentGoals || 0}</span> {match.opponent || "Avversario"}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ color: "#8fab9a", fontSize: 11.5 }}>{oppCfg.label}:</span>
          <button
            onClick={removeOpponentGoal}
            disabled={match.matchEnded}
            style={{ padding: "4px 9px", borderRadius: 6, border: "1px solid #3a5c46", background: "transparent", color: match.matchEnded ? "#3a5c46" : "#8fab9a" }}
          >
            −
          </button>
          {oppCfg.increments.map((n) => (
            <button
              key={n}
              onClick={() => addOpponentGoal(n)}
              disabled={match.matchEnded}
              style={{
                padding: "4px 9px",
                borderRadius: 6,
                border: "1px solid #c1443b",
                background: match.matchEnded ? "transparent" : "#2a1e1e",
                color: match.matchEnded ? "#5c3a3a" : "#c1443b",
                fontWeight: 700,
              }}
            >
              +{n}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginBottom: 6, flexWrap: "wrap", alignItems: "center" }}>
        {exportMsg && (
          <div style={{ color: "#e8c33d", fontSize: 12, display: "flex", alignItems: "center", gap: 8 }}>
            {exportMsg}
            <button onClick={onOpenPlans} style={{ padding: "5px 10px", borderRadius: 6, border: "none", background: "#e8a33d", color: "#152e21", fontWeight: 700, fontSize: 11.5 }}>
              Vedi piani
            </button>
          </div>
        )}
        {match.matchEnded && (
          <button
            disabled={exportBusy}
            onClick={handleDownloadReport}
            style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid #3fae68", background: "#152e21", color: "#3fae68", fontSize: 12.5, fontWeight: 700 }}
          >
            {exportBusy ? "Verifica piano…" : "⬇ Scarica report partita (Excel)"}
          </button>
        )}
        {!match.matchEnded && (
          <button
            onClick={endMatch}
            style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid #c1443b", background: "transparent", color: "#c1443b", fontSize: 12.5, fontWeight: 600 }}
          >
            ■ Termina partita
          </button>
        )}
      </div>

      <input
        value={match.opponent}
        onChange={(e) => updateMatch({ opponent: e.target.value })}
        placeholder="Nome squadra avversaria"
        disabled={match.matchEnded}
        style={{
          width: "100%",
          marginBottom: 12,
          padding: "6px 12px",
          borderRadius: 8,
          border: "1px solid #2c4a37",
          background: "transparent",
          color: "#8fab9a",
          fontSize: 12,
        }}
      />

      {match.matchEnded && (
        <div style={{ color: "#e8a33d", fontSize: 12, marginBottom: 12, textAlign: "center" }}>
          🔒 Partita conclusa: nessuna statistica o impostazione è più modificabile. Scarica il report per conservare i dati.
        </div>
      )}

      {/* SCOREBOARD / PHASE FLOW — period + timer, with the time options below */}
      {match.matchEnded ? (
        <div
          style={{
            background: "linear-gradient(180deg,#0d1f16,#0a1810)",
            border: "1px solid #2c4a37",
            borderRadius: 14,
            padding: "20px",
            textAlign: "center",
            color: "#e8a33d",
            fontFamily: "'Anton', sans-serif",
            fontSize: 22,
            marginBottom: 18,
          }}
        >
          PARTITA TERMINATA
        </div>
      ) : isPenaltyPhase ? (
        <PenaltyShootout match={match} addPenalty={addPenalty} endMatch={endMatch} teamName={team.name} opponent={match.opponent} />
      ) : (
        <div
          style={{
            background: "linear-gradient(180deg,#0d1f16,#0a1810)",
            border: "1px solid #2c4a37",
            borderRadius: 14,
            padding: "16px 20px",
            marginBottom: 18,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
            <div
              style={{
                fontFamily: "'Space Mono', monospace",
                fontSize: 44,
                fontWeight: 700,
                color: "#e8a33d",
                letterSpacing: 2,
                minWidth: 140,
              }}
            >
              {fmt(match.elapsed[currentPeriod.id] || 0)}
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {sportCfg.periods.map((per, i) => {
                const st = match.periodStatus?.[per.id] || "pending";
                return (
                  <div
                    key={per.id}
                    style={{
                      padding: "7px 11px",
                      borderRadius: 7,
                      border: i === match.periodIndex ? "1px solid #e8a33d" : "1px solid #3a5c46",
                      background: i === match.periodIndex ? "#2a3d24" : "transparent",
                      color: st === "ended" ? "#3fae68" : "#f5f3ee",
                      fontSize: 12,
                    }}
                  >
                    {per.label} {st === "ended" ? "✓" : ""}
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ marginTop: 16 }}>
            {currentStatus === "pending" && (
              <button
                onClick={startPeriod}
                style={{ padding: "12px 24px", borderRadius: 9, border: "none", background: "#3fae68", color: "#0f2318", fontWeight: 700, fontSize: 14 }}
              >
                ▶ Inizia {currentPeriod.label}
              </button>
            )}
            {currentStatus === "running" && (
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button
                  onClick={togglePause}
                  style={{
                    padding: "12px 22px",
                    borderRadius: 9,
                    border: "none",
                    background: match.running ? "#e8a33d" : "#3fae68",
                    color: "#0f2318",
                    fontWeight: 700,
                    fontSize: 14,
                  }}
                >
                  {match.running ? "⏸ Pausa" : "▶ Riprendi"}
                </button>
                <button
                  onClick={endPeriod}
                  style={{ padding: "12px 22px", borderRadius: 9, border: "1px solid #c1443b", background: "transparent", color: "#c1443b", fontWeight: 700, fontSize: 14 }}
                >
                  ■ Fine {currentPeriod.label}
                </button>
              </div>
            )}
            {currentStatus === "ended" && (
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                <span style={{ color: "#8fab9a", fontSize: 12.5 }}>{currentPeriod.label} conclus{currentPeriod.label.endsWith("a") ? "a" : "o"}. Prossimo passo:</span>
                {(NEXT_OPTIONS[team.sport][match.periodIndex] || []).map((opt) => (
                  <button
                    key={opt.index}
                    onClick={() => goToPeriod(opt.index)}
                    style={{ padding: "10px 18px", borderRadius: 8, border: "1px solid #e8a33d", background: "#2a3d24", color: "#e8a33d", fontWeight: 700, fontSize: 13 }}
                  >
                    {opt.label}
                  </button>
                ))}
                <button
                  onClick={endMatch}
                  style={{ padding: "10px 16px", borderRadius: 8, border: "1px solid #3a5c46", background: "transparent", color: "#8fab9a", fontSize: 13 }}
                >
                  Termina partita
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <div style={{ display: "flex", gap: 18, flexWrap: "wrap", alignItems: "flex-start" }}>
        {/* LEFT: field / court */}
        <div className="cs-field-col" style={{ flex: "1 1 380px", minWidth: 280 }}>
          <div style={{ color: "#8fab9a", fontSize: 12, marginBottom: 8 }}>
            {match.matchEnded ? "Partita conclusa: il campo non è più modificabile." : "Tocca il campo per registrare un tiro: sceglierai numero e risultato lì stesso."}
          </div>
          <div style={{ position: "relative" }}>
            <ShotSurface
              sport={team.sport}
              sportCfg={sportCfg}
              onTap={(pos) => {
                if (match.matchEnded) return;
                setTapMenu(pos);
                setTapPlayerId(null);
              }}
              shotEvents={match.shotEvents || []}
            />
            {team.sport === "soccer" && <ShotLegend />}
            {tapMenu && (
              <div
                onClick={() => {
                  setTapMenu(null);
                  setTapPlayerId(null);
                  setPendingGoal(null);
                }}
                style={{
                  position: "absolute",
                  inset: 0,
                  background: "rgba(10,20,15,0.72)",
                  borderRadius: 10,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: 12,
                }}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    background: "#152e21",
                    border: "1px solid #2c4a37",
                    borderRadius: 12,
                    padding: 14,
                    width: "100%",
                    maxWidth: 320,
                  }}
                >
                  <div style={{ color: "#8fab9a", fontSize: 11.5, fontWeight: 600, marginBottom: 6 }}>1. NUMERO TIRATORE</div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
                    {sortPlayers(players, team.sport).map((p) => (
                      <button
                        key={p.id}
                        onClick={() => setTapPlayerId(p.id)}
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: "50%",
                          border: tapPlayerId === p.id ? "2px solid #e8a33d" : "1px solid #3a5c46",
                          background: tapPlayerId === p.id ? "#2a3d24" : "#0f2318",
                          color: tapPlayerId === p.id ? "#e8a33d" : "#f5f3ee",
                          fontFamily: "'Space Mono', monospace",
                          fontWeight: 700,
                          fontSize: 13,
                        }}
                      >
                        {p.number || "-"}
                      </button>
                    ))}
                  </div>

                  {isKeeperTap ? (
                    <>
                      <div style={{ color: "#8fab9a", fontSize: 11.5, fontWeight: 600, marginBottom: 6 }}>2. AZIONE PORTIERE</div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <button
                          onClick={() => {
                            logSave(tapPlayerId, tapMenu);
                            setTapMenu(null);
                            setTapPlayerId(null);
                          }}
                          style={{
                            flex: "1 1 auto",
                            padding: "10px 8px",
                            borderRadius: 8,
                            border: "1px solid #5b9bd5",
                            background: "#0f2318",
                            color: "#5b9bd5",
                            fontSize: 12.5,
                            fontWeight: 700,
                          }}
                        >
                          Parata
                        </button>
                        <button
                          onClick={() => {
                            logConceded(tapPlayerId, tapMenu);
                            setTapMenu(null);
                            setTapPlayerId(null);
                          }}
                          style={{
                            flex: "1 1 auto",
                            padding: "10px 8px",
                            borderRadius: 8,
                            border: "1px solid #c1443b",
                            background: "#0f2318",
                            color: "#c1443b",
                            fontSize: 12.5,
                            fontWeight: 700,
                          }}
                        >
                          Gol Subito
                        </button>
                      </div>
                      <button
                        onClick={() => {
                          setTapMenu(null);
                          setTapPlayerId(null);
                        }}
                        style={{ marginTop: 12, width: "100%", padding: "8px 0", borderRadius: 8, border: "1px solid #3a5c46", background: "transparent", color: "#8fab9a", fontSize: 12.5 }}
                      >
                        Annulla
                      </button>
                    </>
                  ) : !pendingGoal ? (
                    <>
                      <div style={{ color: "#8fab9a", fontSize: 11.5, fontWeight: 600, marginBottom: 6 }}>2. RISULTATO TIRO</div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        {sportCfg.shotTypes
                          .filter((st) => st.id !== "FT")
                          .map((st) => (
                            <button
                              key={st.id}
                              disabled={!tapPlayerId}
                              onClick={() => {
                                if (st.id === "GOAL" && team.sport === "soccer") {
                                  setPendingGoal({ playerId: tapPlayerId, pos: tapMenu });
                                } else {
                                  logShot(tapPlayerId, st.id, tapMenu);
                                  setTapMenu(null);
                                  setTapPlayerId(null);
                                }
                              }}
                              style={{
                                flex: "1 1 auto",
                                padding: "10px 8px",
                                borderRadius: 8,
                                border: `1px solid ${st.color}`,
                                background: tapPlayerId ? "#0f2318" : "transparent",
                                color: tapPlayerId ? st.color : "#3a5c46",
                                fontSize: 12.5,
                                fontWeight: 700,
                              }}
                            >
                              {st.symbol} {st.label}
                            </button>
                          ))}
                      </div>
                      <button
                        onClick={() => {
                          setTapMenu(null);
                          setTapPlayerId(null);
                        }}
                        style={{ marginTop: 12, width: "100%", padding: "8px 0", borderRadius: 8, border: "1px solid #3a5c46", background: "transparent", color: "#8fab9a", fontSize: 12.5 }}
                      >
                        Annulla
                      </button>
                    </>
                  ) : (
                    <>
                      <div style={{ color: "#8fab9a", fontSize: 11.5, fontWeight: 600, marginBottom: 6 }}>3. ASSIST? (opzionale)</div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {sortPlayers(players, team.sport)
                          .filter((p) => p.id !== pendingGoal.playerId)
                          .map((p) => (
                            <button
                              key={p.id}
                              onClick={() => {
                                logShot(pendingGoal.playerId, "GOAL", pendingGoal.pos, p.id);
                                setPendingGoal(null);
                                setTapMenu(null);
                                setTapPlayerId(null);
                              }}
                              style={{
                                width: 40,
                                height: 40,
                                borderRadius: "50%",
                                border: "1px solid #3a5c46",
                                background: "#0f2318",
                                color: "#f5f3ee",
                                fontFamily: "'Space Mono', monospace",
                                fontWeight: 700,
                                fontSize: 13,
                              }}
                            >
                              {p.number || "-"}
                            </button>
                          ))}
                      </div>
                      <button
                        onClick={() => {
                          logShot(pendingGoal.playerId, "GOAL", pendingGoal.pos, null);
                          setPendingGoal(null);
                          setTapMenu(null);
                          setTapPlayerId(null);
                        }}
                        style={{ marginTop: 12, width: "100%", padding: "8px 0", borderRadius: 8, border: "1px solid #3fae68", background: "#152e21", color: "#3fae68", fontSize: 12.5, fontWeight: 700 }}
                      >
                        Nessun assist / Conferma gol
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
          {team.sport === "basketball" && (
            <>
              <button
                disabled={match.matchEnded}
                onClick={() => setFtMenu(true)}
                style={{
                  width: "100%",
                  marginTop: 10,
                  padding: "11px 0",
                  borderRadius: 8,
                  border: "1px solid #3fae68",
                  background: !match.matchEnded ? "#152e21" : "transparent",
                  color: !match.matchEnded ? "#3fae68" : "#3a5c46",
                  fontWeight: 700,
                  fontSize: 13,
                }}
              >
                🎯 Tiro libero (posizionato automaticamente sul dischetto)
              </button>
              {ftMenu && (
                <div
                  onClick={() => setFtMenu(false)}
                  style={{
                    position: "fixed",
                    inset: 0,
                    background: "rgba(10,20,15,0.72)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 12,
                    zIndex: 20,
                  }}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{ background: "#152e21", border: "1px solid #2c4a37", borderRadius: 12, padding: 14, width: "100%", maxWidth: 320 }}
                  >
                    <div style={{ color: "#8fab9a", fontSize: 11.5, fontWeight: 600, marginBottom: 6 }}>NUMERO TIRATORE (Tiro Libero)</div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
                      {sortPlayers(players, team.sport).map((p) => (
                        <button
                          key={p.id}
                          onClick={() => {
                            logShot(p.id, "FT", FT_SPOT);
                            setFtMenu(false);
                          }}
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: "50%",
                            border: "1px solid #3a5c46",
                            background: "#0f2318",
                            color: "#f5f3ee",
                            fontFamily: "'Space Mono', monospace",
                            fontWeight: 700,
                            fontSize: 13,
                          }}
                        >
                          {p.number || "-"}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => setFtMenu(false)}
                      style={{ width: "100%", padding: "8px 0", borderRadius: 8, border: "1px solid #3a5c46", background: "transparent", color: "#8fab9a", fontSize: 12.5 }}
                    >
                      Annulla
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* RIGHT: player stats */}
        <div style={{ flex: "1 1 420px", minWidth: 280 }}>
          {(() => {
            const sorted = sortPlayers(players, team.sport);
            const onPitchPlayers = sorted.filter((p) => p.onPitch);
            const benchPlayers = sorted.filter((p) => !p.onPitch);
            const renderRow = (p) => (
              <PlayerRow
                key={p.id}
                player={p}
                sportCfg={sportCfg}
                locked={match.matchEnded}
                onOpenSub={() => setSubFor(p.id)}
                onBump={(field, delta) => bump(p.id, field, delta)}
              />
            );
            return (
              <>
                <div style={{ color: "#3fae68", fontWeight: 700, fontSize: 12.5, letterSpacing: 0.5, marginBottom: 6 }}>
                  IN CAMPO ({onPitchPlayers.length})
                </div>
                <div style={{ display: "grid", gap: 8, marginBottom: 18 }}>
                  {onPitchPlayers.length === 0 ? (
                    <div style={{ color: "#6d8a78", fontSize: 12.5, padding: "6px 2px" }}>Nessun giocatore in campo.</div>
                  ) : (
                    onPitchPlayers.map(renderRow)
                  )}
                </div>

                <div style={{ color: "#8fab9a", fontWeight: 700, fontSize: 12.5, letterSpacing: 0.5, marginBottom: 6 }}>
                  PANCHINA ({benchPlayers.length})
                </div>
                <div style={{ display: "grid", gap: 8 }}>
                  {benchPlayers.length === 0 ? (
                    <div style={{ color: "#6d8a78", fontSize: 12.5, padding: "6px 2px" }}>Nessun giocatore in panchina.</div>
                  ) : (
                    benchPlayers.map(renderRow)
                  )}
                </div>
              </>
            );
          })()}

          {subFor &&
            (() => {
              const initiator = players.find((x) => x.id === subFor);
              if (!initiator) return null;
              const candidates = players.filter((x) => x.id !== subFor && x.onPitch !== initiator.onPitch && x.red === 0);
              return (
                <div
                  onClick={() => setSubFor(null)}
                  style={{
                    position: "fixed",
                    inset: 0,
                    background: "rgba(10,20,15,0.72)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 16,
                    zIndex: 40,
                  }}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{ background: "#152e21", border: "1px solid #2c4a37", borderRadius: 12, padding: 16, width: "100%", maxWidth: 340 }}
                  >
                    <div style={{ color: "#f5f3ee", fontWeight: 700, fontSize: 14, marginBottom: 4 }}>
                      Cambio per #{initiator.number} {initiator.name}
                    </div>
                    <div style={{ color: "#8fab9a", fontSize: 12, marginBottom: 12 }}>
                      {initiator.onPitch ? "Scegli chi entra al suo posto:" : "Scegli chi esce per farlo entrare:"}
                    </div>
                    <div style={{ display: "grid", gap: 6 }}>
                      {candidates.length === 0 && <div style={{ color: "#6d8a78", fontSize: 12.5 }}>Nessun giocatore disponibile.</div>}
                      {candidates.map((c) => (
                        <button
                          key={c.id}
                          onClick={() => (initiator.onPitch ? substitute(initiator.id, c.id) : substitute(c.id, initiator.id))}
                          style={{
                            textAlign: "left",
                            padding: "10px 12px",
                            borderRadius: 8,
                            border: "1px solid #3a5c46",
                            background: "#0f2318",
                            color: "#f5f3ee",
                            fontSize: 13,
                          }}
                        >
                          #{c.number} {c.name} <span style={{ color: "#8fab9a", fontSize: 11.5 }}>({c.onPitch ? "in campo" : "panchina"})</span>
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => setSubFor(null)}
                      style={{ marginTop: 12, width: "100%", padding: "8px 0", borderRadius: 8, border: "1px solid #3a5c46", background: "transparent", color: "#8fab9a", fontSize: 12.5 }}
                    >
                      Annulla
                    </button>
                  </div>
                </div>
              );
            })()}
        </div>
      </div>

      <EventLog events={match.events || []} canUndo={canUndo} canRedo={canRedo} onUndo={undo} onRedo={redo} />
    </div>
  );
}

/* ================= STORICO PARTITE ================= */
function MatchHistoryScreen({ data, team, onBack, billing, onOpenPlans }) {
  const list = (data.matchHistory?.[team.id] || []).slice().reverse();
  const [expandedId, setExpandedId] = useState(null);
  const [exportBusyId, setExportBusyId] = useState(null);
  const [exportMsg, setExportMsg] = useState("");

  const download = async (entry) => {
    setExportMsg("");
    setExportBusyId(entry.id);
    try {
      const res = await callConsumeExport();
      if (!res.allowed) {
        setExportMsg(
          res.reason === "plan"
            ? `Il piano ${PLAN_LABELS[billing.plan]} non include l'export Excel. Passa a un piano superiore per sbloccarlo.`
            : `Hai raggiunto il limite di export di questo mese per il piano ${PLAN_LABELS[billing.plan]}.`
        );
        setExportBusyId(null);
        return;
      }
      const wb = generateReportWorkbook(team, entry.match, entry.players, entry.ourScore);
      const safe = (s) => (s || "avversario").toString().replace(/[^a-z0-9]+/gi, "_");
      const safeDate = (entry.date || "").replace(/[^0-9a-z]+/gi, "-");
      downloadWorkbook(`Report_${safe(team.name)}_vs_${safe(entry.opponent)}_${safeDate}.xlsx`, wb);
    } catch (e) {
      setExportMsg("Errore durante la verifica del piano. Riprova.");
    }
    setExportBusyId(null);
  };

  if (billing.plan === "base") {
    return (
      <div className="cs-container" style={{ maxWidth: 820, margin: "0 auto", padding: "24px 20px 60px" }}>
        <button onClick={onBack} style={backBtnStyle}>
          ← Squadre
        </button>
        <div style={{ fontFamily: "'Anton', sans-serif", fontSize: 26, color: "#f5f3ee", margin: "10px 0 4px" }}>
          STORICO <span style={{ color: "#e8a33d" }}>{team.name.toUpperCase()}</span>
        </div>
        <div style={{ background: "#152e21", border: "1px solid #2c4a37", borderRadius: 12, padding: "26px 20px", marginTop: 20, textAlign: "center" }}>
          <div style={{ color: "#f5f3ee", fontWeight: 700, fontSize: 15, marginBottom: 8 }}>Lo storico partite è una funzione Pro/Premium</div>
          <div style={{ color: "#8fab9a", fontSize: 13, marginBottom: 16 }}>
            Le tue partite vengono comunque salvate: passa a un piano superiore in qualsiasi momento per consultarle.
          </div>
          <button onClick={onOpenPlans} style={{ padding: "10px 18px", borderRadius: 8, border: "none", background: "#e8a33d", color: "#152e21", fontWeight: 700, fontSize: 13.5 }}>
            Vedi i piani
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="cs-container" style={{ maxWidth: 820, margin: "0 auto", padding: "24px 20px 60px" }}>
      <button onClick={onBack} style={backBtnStyle}>
        ← Squadre
      </button>
      <div style={{ fontFamily: "'Anton', sans-serif", fontSize: 26, color: "#f5f3ee", margin: "10px 0 4px" }}>
        STORICO <span style={{ color: "#e8a33d" }}>{team.name.toUpperCase()}</span>
      </div>
      <div style={{ color: "#8fab9a", fontSize: 13, marginBottom: 12 }}>
        {list.length} partit{list.length === 1 ? "a" : "e"} conclus{list.length === 1 ? "a" : "e"}
      </div>
      {exportMsg && (
        <div style={{ color: "#e8c33d", fontSize: 12.5, marginBottom: 14, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {exportMsg}
          <button onClick={onOpenPlans} style={{ padding: "5px 10px", borderRadius: 6, border: "none", background: "#e8a33d", color: "#152e21", fontWeight: 700, fontSize: 11.5 }}>
            Vedi piani
          </button>
        </div>
      )}

      {list.length === 0 && (
        <div style={{ color: "#6d8a78", fontSize: 14, padding: "30px 0", textAlign: "center" }}>
          Nessuna partita conclusa ancora. Le partite terminate compariranno qui.
        </div>
      )}

      <div style={{ display: "grid", gap: 10 }}>
        {list.map((entry) => (
          <div key={entry.id} style={{ background: "#152e21", border: "1px solid #2c4a37", borderRadius: 12, padding: "14px 16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <div>
                <div style={{ color: "#f5f3ee", fontWeight: 700, fontSize: 15 }}>
                  {team.name} <span style={{ color: "#3fae68" }}>{entry.ourScore}</span>
                  {"  –  "}
                  <span style={{ color: "#c1443b" }}>{entry.opponentGoals}</span> {entry.opponent || "Avversario"}
                </div>
                <div style={{ color: "#8fab9a", fontSize: 12 }}>
                  {entry.date || "-"} · {entry.startTime || "-"} — {entry.endTime || "-"}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  onClick={() => setExpandedId(expandedId === entry.id ? null : entry.id)}
                  style={{ padding: "7px 12px", borderRadius: 7, border: "1px solid #3a5c46", background: "transparent", color: "#cfe0d4", fontSize: 12.5 }}
                >
                  {expandedId === entry.id ? "Chiudi" : "Dettagli"}
                </button>
                <button
                  disabled={exportBusyId === entry.id}
                  onClick={() => download(entry)}
                  style={{ padding: "7px 12px", borderRadius: 7, border: "1px solid #3fae68", background: "#0f2318", color: "#3fae68", fontWeight: 700, fontSize: 12.5 }}
                >
                  {exportBusyId === entry.id ? "Verifica…" : "⬇ Excel"}
                </button>
              </div>
            </div>
            {expandedId === entry.id && (
              <div style={{ marginTop: 12 }}>
                <EventLog events={entry.match.events || []} canUndo={false} canRedo={false} onUndo={() => {}} onRedo={() => {}} />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function EventLog({ events, canUndo, canRedo, onUndo, onRedo }) {  const lastEvent = events[events.length - 1] || null;

  return (
    <div style={{ marginTop: 20, background: "#152e21", border: "1px solid #2c4a37", borderRadius: 12, padding: 16 }}>
      <div style={{ color: "#f5f3ee", fontWeight: 700, fontSize: 14, marginBottom: 4 }}>Cronologia Eventi</div>
      <div style={{ color: "#8fab9a", fontSize: 11.5, marginBottom: 12 }}>
        Le frecce annullano o ripristinano l'ultimo evento registrato (es. un gol assegnato per errore).
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
        <button
          onClick={onUndo}
          disabled={!canUndo}
          title="Annulla l'ultimo evento"
          style={{
            padding: "10px 14px",
            borderRadius: 8,
            border: canUndo ? "1px solid #c1443b" : "1px solid #2c4a37",
            background: "transparent",
            color: canUndo ? "#c1443b" : "#3a5c46",
            fontSize: 16,
            fontWeight: 700,
          }}
        >
          ‹ Annulla
        </button>
        <div style={{ flex: 1, background: "#0f2318", border: "1px solid #2c4a37", borderRadius: 8, padding: "10px 14px", textAlign: "center" }}>
          {lastEvent ? (
            <>
              <div style={{ color: "#8fab9a", fontSize: 11 }}>
                Ultimo evento · {pad2(lastEvent.minute)}':{pad2(lastEvent.second)}"
              </div>
              <div style={{ color: "#e8a33d", fontWeight: 700, fontSize: 15, marginTop: 2 }}>{lastEvent.type}</div>
              <div style={{ color: "#f5f3ee", fontSize: 13 }}>
                {lastEvent.player}
                {lastEvent.details ? ` — ${lastEvent.details}` : ""}
              </div>
            </>
          ) : (
            <div style={{ color: "#6d8a78", fontSize: 12.5 }}>Nessun evento registrato ancora.</div>
          )}
        </div>
        <button
          onClick={onRedo}
          disabled={!canRedo}
          title="Ripristina l'evento annullato"
          style={{
            padding: "10px 14px",
            borderRadius: 8,
            border: canRedo ? "1px solid #3fae68" : "1px solid #2c4a37",
            background: "transparent",
            color: canRedo ? "#3fae68" : "#3a5c46",
            fontSize: 16,
            fontWeight: 700,
          }}
        >
          Ripristina ›
        </button>
      </div>

      {events.length > 0 && (
        <div style={{ maxHeight: 220, overflowY: "auto", display: "grid", gap: 4 }}>
          {events.map((ev, i) => (
            <div
              key={ev.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 8,
                padding: "6px 10px",
                borderRadius: 6,
                background: i === events.length - 1 ? "#2a3d24" : "transparent",
                border: i === events.length - 1 ? "1px solid #e8a33d" : "1px solid transparent",
                fontSize: 12.5,
              }}
            >
              <span style={{ color: "#8fab9a", fontFamily: "'Space Mono', monospace", minWidth: 54 }}>
                {pad2(ev.minute)}':{pad2(ev.second)}"
              </span>
              <span style={{ color: "#e8a33d", flex: "0 0 130px" }}>{ev.type}</span>
              <span style={{ color: "#f5f3ee", flex: 1 }}>{ev.player}</span>
              <span style={{ color: "#8fab9a" }}>{ev.details}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PenaltyShootout({ match, addPenalty, endMatch, teamName, opponent }) {
  const our = match.penalties?.our || [];
  const opp = match.penalties?.opp || [];
  const ourScore = our.filter((r) => r === "G").length;
  const oppScore = opp.filter((r) => r === "G").length;
  const rounds = Math.max(our.length, opp.length, 1);

  return (
    <div
      style={{
        background: "linear-gradient(180deg,#0d1f16,#0a1810)",
        border: "1px solid #2c4a37",
        borderRadius: 14,
        padding: "18px 20px",
        marginBottom: 18,
      }}
    >
      <div style={{ fontFamily: "'Anton', sans-serif", fontSize: 20, color: "#f5f3ee", marginBottom: 4 }}>
        RIGORI
      </div>
      <div style={{ color: "#8fab9a", fontSize: 13, marginBottom: 14 }}>
        {teamName} <span style={{ color: "#3fae68", fontWeight: 700 }}>{ourScore}</span> —{" "}
        <span style={{ color: "#c1443b", fontWeight: 700 }}>{oppScore}</span> {opponent || "Avversario"}
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
        <button onClick={() => addPenalty("us", "G")} style={penBtnStyle("#3fae68")}>
          + Gol ({teamName.split(" ")[0]})
        </button>
        <button onClick={() => addPenalty("us", "X")} style={penBtnStyle("#c1443b")}>
          + Sbagliato ({teamName.split(" ")[0]})
        </button>
        <button onClick={() => addPenalty("opp", "G")} style={penBtnStyle("#3fae68")}>
          + Gol ({opponent || "Avversario"})
        </button>
        <button onClick={() => addPenalty("opp", "X")} style={penBtnStyle("#c1443b")}>
          + Sbagliato ({opponent || "Avversario"})
        </button>
      </div>

      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead>
          <tr>
            <th style={thStyle}>Tiro</th>
            <th style={thStyle}>{teamName}</th>
            <th style={thStyle}>{opponent || "Avversario"}</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rounds }).map((_, i) => (
            <tr key={i}>
              <td style={tdStyle}>{i + 1}</td>
              <td style={tdStyle}>
                <ResultBadge value={our[i]} />
              </td>
              <td style={tdStyle}>
                <ResultBadge value={opp[i]} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <button
        onClick={endMatch}
        style={{ marginTop: 16, padding: "10px 18px", borderRadius: 8, border: "1px solid #3a5c46", background: "transparent", color: "#8fab9a", fontSize: 13 }}
      >
        Termina partita
      </button>
    </div>
  );
}
const penBtnStyle = (color) => ({
  padding: "9px 14px",
  borderRadius: 8,
  border: `1px solid ${color}`,
  background: "#152e21",
  color,
  fontWeight: 700,
  fontSize: 12.5,
});
const thStyle = { textAlign: "center", color: "#8fab9a", padding: "6px 4px", borderBottom: "1px solid #2c4a37" };
const tdStyle = { textAlign: "center", color: "#f5f3ee", padding: "6px 4px", borderBottom: "1px solid #1c3324" };
function ResultBadge({ value }) {
  if (!value) return <span style={{ color: "#3a5c46" }}>—</span>;
  return value === "G" ? (
    <span style={{ color: "#3fae68", fontWeight: 700 }}>● Gol</span>
  ) : (
    <span style={{ color: "#c1443b", fontWeight: 700 }}>✕ Sbagliato</span>
  );
}

const COURT_BASKETBALL_RATIO = 963 / 709; // larghezza/altezza dell'immagine reale del campo

export function ShotSurface({ sport, sportCfg, onTap, shotEvents }) {
  const ref = useRef(null);
  const handleClick = (e) => {
    const rect = ref.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    onTap({ x, y });
  };

  const typeById = {};
  sportCfg.shotTypes.forEach((s) => (typeById[s.id] = s));
  const isBasketball = sport !== "soccer";

  return (
    <div
      ref={ref}
      onClick={handleClick}
      style={{
        position: "relative",
        width: "100%",
        aspectRatio: isBasketball ? `${COURT_BASKETBALL_RATIO} / 1` : "2 / 3",
        background: isBasketball
          ? `url(${courtBasketballImg})`
          : "#1f4a2f",
        backgroundSize: "100% 100%",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        border: "2px solid #cfe0d4",
        borderRadius: 10,
        cursor: "crosshair",
        overflow: "hidden",
        maxWidth: isBasketball ? "100%" : 480,
        margin: isBasketball ? 0 : "0 auto",
      }}
    >
      {sport === "soccer" && <SoccerFieldLines />}
      {sport === "soccer" && <SoccerShotLines shotEvents={shotEvents} />}
      {isBasketball && shotEvents.map((ev) => {
        const t = typeById[ev.type];
        if (!t) return null;
        const isGoalLike = ev.type === "GOAL" || ev.type === "M3";
        return (
          <div
            key={ev.id}
            title={t.label}
            style={{
              position: "absolute",
              left: `${ev.x}%`,
              top: `${ev.y}%`,
              transform: "translate(-50%, -50%)",
              color: t.color,
              fontSize: isGoalLike ? 20 : 15,
              textShadow: "0 0 3px rgba(0,0,0,0.6)",
              pointerEvents: "none",
              lineHeight: 1,
            }}
          >
            {t.symbol}
          </div>
        );
      })}
    </div>
  );
}

/* Tiri sul campo di calcio (viewBox 200x300). Ogni tiro è una linea dal punto toccato verso la porta più vicina:
   in porta = verde, gol = bianco, fuori = rosso oltre il palo dal lato del tiro (sinistro o destro).
   Tiri avversari (portiere): tratteggiati, parata = verde, gol subito = bianco. */
const POST_LEFT = 82;
const POST_RIGHT = 118;
export function shotLine(ev) {
  const x1 = ev.x * 2;
  const y1 = ev.y * 3;
  const top = ev.y < 50;
  const goalY = top ? 2 : 298;
  let x2 = Math.max(POST_LEFT + 5, Math.min(POST_RIGHT - 5, 100 + (x1 - 100) * 0.2)); // dentro lo specchio
  if (ev.type === "WIDE") x2 = x1 < 100 ? POST_LEFT - 18 : POST_RIGHT + 18;
  const color = ev.type === "WIDE" ? "#ff5a4f" : ev.type === "GOAL" || ev.type === "CONCEDED" ? "#ffffff" : "#4ade80";
  return { x1, y1, x2, y2: goalY, color, dashed: ev.type === "SAVE" || ev.type === "CONCEDED", goal: ev.type === "GOAL" || ev.type === "CONCEDED" };
}

function SoccerShotLines({ shotEvents }) {
  return (
    <svg viewBox="0 0 200 300" style={{ width: "100%", height: "100%", position: "absolute", top: 0, left: 0, pointerEvents: "none" }}>
      {[2, 298].map((y) => (
        <line key={y} x1={POST_LEFT} y1={y} x2={POST_RIGHT} y2={y} stroke="#ffffff" strokeWidth={4} />
      ))}
      {shotEvents.map((ev) => {
        const l = shotLine(ev);
        return (
          <g key={ev.id}>
            <line x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={l.color} strokeWidth={l.goal ? 2.2 : 1.6} strokeDasharray={l.dashed ? "5 3" : undefined} strokeLinecap="round" opacity={0.95} />
            <circle cx={l.x1} cy={l.y1} r={l.goal ? 4 : 3} fill={l.color} stroke="#0f2318" strokeWidth={0.8} />
          </g>
        );
      })}
    </svg>
  );
}

export function ShotLegend() {
  const items = [["In porta", "#4ade80"], ["Gol", "#ffffff"], ["Fuori", "#ff5a4f"]];
  return (
    <div style={{ display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center", marginTop: 8, color: "#8fab9a", fontSize: 12 }}>
      {items.map(([l, c]) => (
        <span key={l} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <span style={{ width: 16, height: 3, background: c }} />
          {l}
        </span>
      ))}
      <span>Tratteggiata: tiro avversario (parata o gol subito)</span>
    </div>
  );
}

function SoccerFieldLines() {
  const line = { stroke: "#cfe0d4", strokeWidth: 1, fill: "none", opacity: 0.75 };
  return (
    <svg viewBox="0 0 200 300" style={{ width: "100%", height: "100%", position: "absolute", top: 0, left: 0 }}>
      <rect x="2" y="2" width="196" height="296" style={line} />
      <line x1="2" y1="150" x2="198" y2="150" style={line} />
      <circle cx="100" cy="150" r="28" style={line} />
      <rect x="45" y="2" width="110" height="45" style={line} />
      <rect x="70" y="2" width="60" height="18" style={line} />
      <rect x="45" y="253" width="110" height="45" style={line} />
      <rect x="70" y="280" width="60" height="18" style={line} />
    </svg>
  );
}

function PlayerRow({ player: p, sportCfg, onOpenSub, onBump, locked }) {
  const totalShots = Object.values(p.shots).reduce((a, b) => a + b, 0);
  const madeKeys = sportCfg === SPORTS.soccer ? ["ON_TARGET", "GOAL"] : ["M2", "M3", "FT"];
  const made = madeKeys.reduce((a, k) => a + (p.shots[k] || 0), 0);
  const pct = totalShots ? Math.round((made / totalShots) * 100) : 0;
  const expelled = p.red > 0;
  const isKeeper = sportCfg === SPORTS.soccer && p.position === "Portiere";

  return (
    <div
      style={{
        background: "#152e21",
        border: "1px solid #2c4a37",
        borderRadius: 10,
        padding: "10px 12px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 26,
              height: 26,
              borderRadius: "50%",
              background: "#0f2318",
              border: "1px solid #3a5c46",
              color: "#e8a33d",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: "'Space Mono', monospace",
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            {p.number || "-"}
          </div>
          <div style={{ color: "#f5f3ee", fontWeight: 700, fontSize: 13.5 }}>{p.name}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ color: "#8fab9a", fontFamily: "'Space Mono', monospace", fontSize: 12.5 }}>{fmt(p.secondsPlayed)}</div>
          {expelled ? (
            <div
              style={{
                fontSize: 11,
                padding: "5px 9px",
                borderRadius: 6,
                border: "1px solid #c1443b",
                background: "#2a1e1e",
                color: "#c1443b",
                fontWeight: 700,
              }}
            >
              ESPULSO
            </div>
          ) : (
            <button
              disabled={locked}
              onClick={onOpenSub}
              style={{
                fontSize: 11,
                padding: "5px 9px",
                borderRadius: 6,
                border: p.onPitch ? "1px solid #3fae68" : "1px solid #3a5c46",
                background: p.onPitch ? "#183823" : "transparent",
                color: locked ? "#3a5c46" : p.onPitch ? "#3fae68" : "#8fab9a",
                fontWeight: 700,
              }}
            >
              {p.onPitch ? "IN CAMPO ⇄" : "PANCHINA ⇄"}
            </button>
          )}
        </div>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8, fontSize: 11 }}>
        <Stat label={sportCfg.accuracyLabel} value={`${pct}%`} accent="#e8a33d" />
        {sportCfg === SPORTS.soccer && <Stat label="Gol" value={p.shots.GOAL} accent="#3fae68" />}
        {sportCfg === SPORTS.soccer &&
          (isKeeper ? (
            <Stat label="Parate" value={p.saves || 0} accent="#5b9bd5" />
          ) : (
            <Stat label="Assist" value={p.assists || 0} accent="#5b9bd5" />
          ))}
        <StatBump label="Palle recuperate" value={p.ballsRecovered} disabled={locked} onDec={() => onBump("ballsRecovered", -1)} onInc={() => onBump("ballsRecovered", 1)} />
        <StatBump label="Palle perse" value={p.ballsLost} disabled={locked} onDec={() => onBump("ballsLost", -1)} onInc={() => onBump("ballsLost", 1)} />
        <StatBump label="Falli commessi" value={p.foulsCommitted} disabled={locked} onDec={() => onBump("foulsCommitted", -1)} onInc={() => onBump("foulsCommitted", 1)} />
        <StatBump label="Falli subiti" value={p.foulsSuffered} disabled={locked} onDec={() => onBump("foulsSuffered", -1)} onInc={() => onBump("foulsSuffered", 1)} />
        {sportCfg === SPORTS.soccer && (
          <>
            <StatBump label="Gialli" value={p.yellow} color="#e8c33d" disabled={locked} onDec={() => onBump("yellow", -1)} onInc={() => onBump("yellow", 1)} />
            <StatBump label="Rossi" value={p.red} color="#c1443b" disabled={locked} onDec={() => onBump("red", -1)} onInc={() => onBump("red", 1)} />
          </>
        )}
      </div>
    </div>

  );
}

function Stat({ label, value, accent }) {
  return (
    <div style={{ background: "#0f2318", border: "1px solid #2c4a37", borderRadius: 6, padding: "5px 8px", color: "#cfe0d4" }}>
      <span style={{ color: accent, fontWeight: 700, fontFamily: "'Space Mono', monospace" }}>{value}</span>{" "}
      <span style={{ color: "#8fab9a" }}>{label}</span>
    </div>
  );
}
function StatBump({ label, value, onDec, onInc, color = "#cfe0d4", disabled = false }) {
  return (
    <div style={{ background: "#0f2318", border: "1px solid #2c4a37", borderRadius: 6, padding: "3px 6px", display: "flex", alignItems: "center", gap: 6, color: "#8fab9a" }}>
      <button
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          onDec();
        }}
        style={{ background: "transparent", border: "none", color: disabled ? "#3a5c46" : "#8fab9a", fontSize: 13, padding: "0 3px" }}
      >
        −
      </button>
      <span style={{ color, fontWeight: 700, fontFamily: "'Space Mono', monospace", minWidth: 12, textAlign: "center" }}>{value}</span>
      <button
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          onInc();
        }}
        style={{ background: "transparent", border: "none", color: disabled ? "#3a5c46" : "#8fab9a", fontSize: 13, padding: "0 3px" }}
      >
        +
      </button>
      <span style={{ fontSize: 10 }}>{label}</span>
    </div>
  );
}
