import React, { useState } from "react";

const box = { background: "#111827", border: "1px solid #243044", borderRadius: 14, padding: "18px 20px", marginBottom: 14 };
const btn = { padding: "10px 16px", borderRadius: 9, border: "1px solid #33415A", background: "transparent", color: "#EAF0F8", fontWeight: 600, fontSize: 13.5, cursor: "pointer" };
const day = (ms) => new Date(ms).toLocaleDateString("it-IT", { day: "numeric", month: "long" });

function Rows({ devices, current, onUnlink, busy }) {
  return Object.entries(devices || {}).map(([id, d]) => (
    <div key={id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "10px 0", borderBottom: "1px solid #1F293B" }}>
      <div>
        <div style={{ color: "#EAF0F8", fontSize: 14, fontWeight: 600 }}>{d.name}</div>
        <div style={{ color: "#8C9AB0", fontSize: 12.5 }}>{id === current ? "Questo dispositivo" : `Ultimo accesso: ${day(d.seen)}`}</div>
      </div>
      {onUnlink && id !== current && (
        <button style={btn} disabled={busy} onClick={() => onUnlink(id)}>Scollega</button>
      )}
    </div>
  ));
}

export function DevicesCard({ devices, current, onUnlink }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const unlink = async (id) => {
    setBusy(true);
    setErr("");
    try {
      await onUnlink(id);
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  };
  return (
    <div style={box}>
      <div style={{ color: "#8C9AB0", fontSize: 11.5, fontWeight: 600, letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 6 }}>Dispositivi collegati (massimo 2)</div>
      <Rows devices={devices} current={current} onUnlink={unlink} busy={busy} />
      {err && <div style={{ color: "#e8867a", fontSize: 13, marginTop: 10 }}>{err}</div>}
    </div>
  );
}

export function DeviceBlocked({ devices, error, onRetry, onLogout }) {
  return (
    <div style={{ minHeight: "100dvh", background: "#090D16", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: "'Inter', sans-serif" }}>
      <div style={{ ...box, width: "100%", maxWidth: 420 }}>
        <div style={{ fontFamily: "'Anton', sans-serif", fontSize: 28, color: "#e8a33d", marginBottom: 10 }}>
          {error ? "CONTROLLO NON RIUSCITO" : "TROPPI DISPOSITIVI"}
        </div>
        <div style={{ color: "#C9D4E5", fontSize: 14, lineHeight: 1.6, marginBottom: 12 }}>
          {error || "Questo account è già collegato a 2 dispositivi. Per usarlo qui, da uno di quelli apri Account e tocca «Scollega», oppure esci dall'account. Un dispositivo non usato per 30 giorni si libera da solo."}
        </div>
        <Rows devices={devices} />
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          <button style={{ ...btn, background: "#e8a33d", color: "#111827", border: "none" }} onClick={onRetry}>Riprova</button>
          <button style={btn} onClick={onLogout}>Esci</button>
        </div>
      </div>
    </div>
  );
}
