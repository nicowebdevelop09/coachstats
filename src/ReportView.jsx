import React, { useEffect, useState } from "react";
import { matchStats, renderReport } from "./report";
import { saveFile } from "./saveFile";

export default function ReportView({ team, match, players, ourScore, consumeExport, onOpenPlans }) {
  const [pages, setPages] = useState([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    document.fonts.ready.then(() => alive && setPages(renderReport(matchStats(team, match, players, ourScore))));
    return () => { alive = false; };
  }, [team, match, players, ourScore]);

  const pdf = async () => {
    setBusy(true); setMsg("");
    try {
      const { jsPDF } = await import("jspdf");
      const res = await consumeExport();
      if (!res.allowed) setMsg("Il tuo piano non consente altri export questo mese.");
      else {
        const doc = new jsPDF({ unit: "mm", format: "a4" });
        pages.forEach((c, i) => { if (i) doc.addPage(); doc.addImage(c.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 210, 297); });
        const safe = `${team.name}_vs_${match.opponent || "avversario"}`.replace(/[^a-z0-9]+/gi, "_");
        await saveFile(`Report_${safe}.pdf`, doc.output("datauristring").split(",")[1], "application/pdf");
      }
    } catch {
      setMsg("PDF non creato. Controlla la connessione e riprova.");
    }
    setBusy(false);
  };

  return (
    <div style={{ margin: "12px auto", maxWidth: 620 }}>
      <button disabled={busy || !pages.length} onClick={pdf} style={{ width: "100%", padding: 12, borderRadius: 8, border: 0, background: "#E8A33D", color: "#090D16", fontWeight: 700 }}>
        {busy ? "Creo il PDF…" : "Scarica PDF"}
      </button>
      {msg && <p style={{ color: "#E8A33D" }}>{msg} <button onClick={onOpenPlans}>Vedi piani</button></p>}
      {pages.map((c, i) => (
        <img key={i} alt={`Report, pagina ${i + 1}`} src={c.toDataURL()} style={{ width: "100%", marginTop: 10, border: "1px solid #2A3547", borderRadius: 8 }} />
      ))}
    </div>
  );
}
