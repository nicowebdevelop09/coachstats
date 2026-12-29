import React, { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { when, buildStats, renderStats, statsWorkbook } from "./stats";
import { saveFile } from "./saveFile";

export default function StatsView({ team, entries, consumeExport }) {
  const seasons = [...new Set(entries.map((e) => when(e).season))].sort().reverse();
  const [season, setSeason] = useState(seasons[0]);
  const [month, setMonth] = useState("");
  const [playerId, setPlayerId] = useState("");
  const [pages, setPages] = useState([]);
  const [msg, setMsg] = useState("");

  const inSeason = entries.filter((e) => when(e).season === season);
  const months = [...new Set([...inSeason].sort((a, b) => when(a).order - when(b).order).map((e) => when(e).month))];
  const players = [...new Map(entries.flatMap((e) => (e.players || []).map((p) => [p.id, p]))).values()];
  const player = players.find((p) => p.id === playerId);
  const title = player ? `#${player.number} ${player.name}` : team.name;
  const subtitle = `Stagione ${season}${month ? `, ${month}` : ""}`;
  const stats = useMemo(
    () => buildStats(team, entries.filter((e) => when(e).season === season && (!month || when(e).month === month)), playerId || null),
    [team, entries, season, month, playerId]
  );
  useEffect(() => {
    let alive = true;
    document.fonts.ready.then(() => alive && setPages(renderStats(stats, title, subtitle)));
    return () => { alive = false; };
  }, [stats, title, subtitle]);

  const download = async (kind) => {
    setMsg("");
    try {
      const res = await consumeExport();
      if (!res.allowed) return setMsg("Il tuo piano non consente altri export questo mese.");
      const file = `Statistiche_${title}_${subtitle}`.replace(/[^a-z0-9]+/gi, "_");
      if (kind === "xlsx") {
        await saveFile(`${file}.xlsx`, XLSX.write(statsWorkbook(stats, title, subtitle), { bookType: "xlsx", type: "base64" }), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      } else {
        const { jsPDF } = await import("jspdf");
        const doc = new jsPDF();
        pages.forEach((c, i) => { if (i) doc.addPage(); doc.addImage(c.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 210, 297); });
        await saveFile(`${file}.pdf`, doc.output("datauristring").split(",")[1], "application/pdf");
      }
    } catch {
      setMsg("File non creato. Controlla la connessione e riprova.");
    }
  };

  const field = { padding: 10, flex: "1 1 130px" };
  const btn = { flex: 1, padding: 12, borderRadius: 8, border: 0, background: "#E8A33D", color: "#090D16", fontWeight: 700 };
  return (
    <div style={{ maxWidth: 620, margin: "0 auto 20px" }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
        <select aria-label="Stagione" style={field} value={season} onChange={(e) => { setSeason(e.target.value); setMonth(""); }}>
          {seasons.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select aria-label="Mese" style={field} value={month} onChange={(e) => setMonth(e.target.value)}>
          <option value="">Tutta la stagione</option>
          {months.map((m) => <option key={m}>{m}</option>)}
        </select>
        <select aria-label="Giocatore" style={field} value={playerId} onChange={(e) => setPlayerId(e.target.value)}>
          <option value="">Tutta la squadra</option>
          {players.map((p) => <option key={p.id} value={p.id}>#{p.number} {p.name}</option>)}
        </select>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <button style={btn} disabled={!pages.length} onClick={() => download("pdf")}>Scarica PDF</button>
        <button style={btn} onClick={() => download("xlsx")}>Scarica Excel</button>
      </div>
      {msg && <p style={{ color: "#E8A33D" }}>{msg}</p>}
      {pages.map((c, i) => (
        <img key={i} alt={`Statistiche, pagina ${i + 1}`} src={c.toDataURL()} style={{ width: "100%", marginTop: 10, border: "1px solid #2A3547", borderRadius: 8 }} />
      ))}
    </div>
  );
}
