import React, { useState } from "react";

const box = { background: "#111827", border: "1px solid #243044", borderRadius: 14, padding: "18px 20px", marginBottom: 14 };
const btn = { padding: "10px 14px", borderRadius: 9, border: "1px solid #33415A", background: "transparent", color: "#EAF0F8", fontWeight: 600, fontSize: 13.5, cursor: "pointer" };
const main = { ...btn, background: "#e8a33d", color: "#111827", border: "none" };
const title = { color: "#8C9AB0", fontSize: 11.5, fontWeight: 600, letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 10 };
const muted = { color: "#8C9AB0", fontSize: 13, lineHeight: 1.55 };

export function StaffCard({ emails, premium, onAdd, onRemove }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const run = async (fn) => {
    setBusy(true);
    setErr("");
    try {
      await fn();
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  };
  return (
    <div style={box}>
      <div style={title}>Staff (massimo 2)</div>
      {!premium && <div style={muted}>Vice allenatori e dirigenti sono inclusi nel piano Premium.</div>}
      {emails.map((e) => (
        <div key={e} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 0", color: "#EAF0F8", fontSize: 14, wordBreak: "break-all" }}>
          {e}
          <button style={btn} disabled={busy} onClick={() => run(() => onRemove(e))}>Rimuovi</button>
        </div>
      ))}
      {premium && emails.length < 2 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
          <input type="email" value={email} onChange={(ev) => setEmail(ev.target.value)} placeholder="Email del collaboratore" style={{ flex: "1 1 180px", padding: 10, borderRadius: 9, border: "1px solid #33415A", background: "#0D1320", color: "#EAF0F8", fontSize: 16 }} />
          <button style={main} disabled={busy || !email.trim()} onClick={() => run(async () => { await onAdd(email); setEmail(""); })}>Invita</button>
        </div>
      )}
      {premium && <div style={{ ...muted, marginTop: 10 }}>Non parte nessuna email: avvisa tu il collaboratore. Deve registrarsi con quell'indirizzo e confermarlo.</div>}
      {err && <div style={{ color: "#e8867a", fontSize: 13, marginTop: 8 }}>{err}</div>}
    </div>
  );
}

export function ControlBar({ holder, onTake, error, onBack }) {
  return (
    <div style={{ position: "sticky", top: 0, zIndex: 50, background: "#1d2638", borderBottom: "1px solid #e8a33d", padding: "10px 14px", display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
      {onBack && <button style={btn} onClick={onBack}>← Indietro</button>}
      <span style={{ color: "#EAF0F8", fontSize: 13.5 }}>{error || `Segna ${holder}. Stai seguendo in diretta.`}</span>
      <button style={main} onClick={onTake}>Prendi il controllo</button>
    </div>
  );
}

export function StaffTeams({ groups, onBack, onMatch, onNewMatch, onHistory }) {
  return (
    <div style={{ maxWidth: 720, margin: "0 auto", padding: "24px 16px 60px" }}>
      <button style={btn} onClick={onBack}>← Indietro</button>
      <div style={{ fontFamily: "'Anton', sans-serif", fontSize: 30, color: "#EAF0F8", margin: "14px 0 18px" }}>
        SQUADRE DELLO <span style={{ color: "#e8a33d" }}>STAFF</span>
      </div>
      {groups.map(({ ownerUid, owner, teams, matches }) =>
        teams.map((t) => {
          const open = matches?.[t.id] && !matches[t.id].matchEnded;
          return (
            <div key={ownerUid + t.id} style={box}>
              <div style={{ color: "#EAF0F8", fontWeight: 700, fontSize: 17 }}>{t.name}</div>
              <div style={{ ...muted, marginBottom: 12 }}>Mister {owner}</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button style={main} onClick={() => (open ? onMatch(ownerUid, t.id) : onNewMatch(ownerUid, t.id))}>{open ? "Partita in corso" : "Nuova partita"}</button>
                <button style={btn} onClick={() => onHistory(ownerUid, t.id)}>Storico e statistiche</button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
