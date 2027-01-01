// Riepilogo di fine partita: statistiche, grafica (canvas → schermo e PDF) e fogli Excel.
import * as XLSX from "xlsx";

const BG = "#090D16", SURF = "#111827", LINE = "#2A3547", ICE = "#EAF0F8", MUTED = "#8C9AB0", AMBER = "#E8A33D";
const HEAT = ["#3B6FD8", "#49C6E5", "#FFD23F", "#F28C28", "#E5383B"];
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const n = (p, k) => p.shots?.[k] || 0;

export function matchStats(team, match, players, ourScore) {
  const soccer = team.sport === "soccer";
  const sum = (k) => players.reduce((a, p) => a + n(p, k), 0);
  const names = Object.fromEntries(players.map((p) => [p.id, `#${p.number} ${p.name}`]));
  const types = soccer ? ["WIDE", "ON_TARGET", "GOAL"] : ["M2", "X2", "M3", "X3"];
  const shots = (match.shotEvents || []).filter((e) => types.includes(e.type)).map((e) => {
    // calcio: tutte le porzioni di campo vengono ribaltate verso la stessa porta
    const flip = soccer && e.y > 50;
    const x = flip ? 100 - e.x : e.x, y = flip ? 100 - e.y : e.y;
    const made = soccer ? e.type === "GOAL" : e.type[0] === "M";
    let zone;
    if (soccer) zone = x >= 35 && x <= 65 && y <= 6.7 ? "Area piccola" : x >= 22.5 && x <= 77.5 && y <= 15.7 ? "Area di rigore" : "Fuori area";
    else if (e.type.endsWith("3")) zone = y <= 28.5 ? "Angoli da 3" : "Arco da 3";
    else zone = x >= 33.7 && x <= 66 && y <= 53 ? "Area" : "Media distanza";
    return { ...e, x, y, made, zone, player: names[e.playerId] || "-" };
  });
  const zoneNames = soccer ? ["Area piccola", "Area di rigore", "Fuori area"] : ["Area", "Media distanza", "Angoli da 3", "Arco da 3"];
  const zones = zoneNames.map((z) => {
    const list = shots.filter((s) => s.zone === z);
    return { zone: z, att: list.length, made: list.filter((s) => s.made).length, share: pct(list.length, shots.length) };
  });
  const goals = sum("GOAL"), onT = sum("ON_TARGET"), wide = sum("WIDE"), tot = goals + onT + wide;
  const m2 = sum("M2"), a2 = m2 + sum("X2"), m3 = sum("M3"), a3 = m3 + sum("X3"), ft = sum("FT"), fta = ft + sum("XFT");
  const kpi = soccer
    ? [["Tiri", tot, null], ["In porta", goals + onT, pct(goals + onT, tot)], ["Gol", goals, pct(goals, tot)], ["Fuori", wide, pct(wide, tot)]]
    : [["Da 2", `${m2}/${a2}`, pct(m2, a2)], ["Da 3", `${m3}/${a3}`, pct(m3, a3)], ["Dal campo", `${m2 + m3}/${a2 + a3}`, pct(m2 + m3, a2 + a3)], ["Liberi", `${ft}/${fta}`, pct(ft, fta)]];
  const cols = soccer
    ? ["Giocatore", "Min", "Tiri", "Porta", "Gol", "% porta", "Assist", "Parate", "Rec", "Perse", "Falli", "Gialli", "Rossi"]
    : ["Giocatore", "Min", "Punti", "2PT", "3PT", "TL", "% campo", "Rec", "Perse", "Falli", "Subiti"];
  const rows = [...players].sort((a, b) => Number(a.number) - Number(b.number)).map((p) => {
    const name = `#${p.number} ${p.name}`, min = Math.round((p.secondsPlayed || 0) / 60);
    if (soccer) {
      const t = n(p, "WIDE") + n(p, "ON_TARGET") + n(p, "GOAL"), on = n(p, "ON_TARGET") + n(p, "GOAL");
      return [name, min, t, on, n(p, "GOAL"), pct(on, t) / 100, p.assists || 0, p.saves || 0, p.ballsRecovered || 0, p.ballsLost || 0, p.foulsCommitted || 0, p.yellow || 0, p.red || 0];
    }
    const made = n(p, "M2") + n(p, "M3"), att = made + n(p, "X2") + n(p, "X3");
    return [name, min, n(p, "M2") * 2 + n(p, "M3") * 3 + n(p, "FT"), `${n(p, "M2")}/${n(p, "M2") + n(p, "X2")}`, `${n(p, "M3")}/${n(p, "M3") + n(p, "X3")}`, `${n(p, "FT")}/${n(p, "FT") + n(p, "XFT")}`, pct(made, att) / 100, p.ballsRecovered || 0, p.ballsLost || 0, p.foulsCommitted || 0, p.foulsSuffered || 0];
  });
  const periods = [...new Set(shots.map((s) => s.periodId))].map((id) => {
    const l = shots.filter((s) => s.periodId === id);
    return [id, l.length, l.filter((s) => s.made).length, pct(l.filter((s) => s.made).length, l.length) / 100];
  });
  return {
    soccer, shots, zones, kpi, cols, rows, periods,
    team: team.name, opponent: match.opponent || "Avversario", league: team.league || "-",
    date: match.matchDate || "-", start: match.startTime || "-", end: match.endTime || "-",
    ours: ourScore, theirs: match.opponentGoals || 0, events: match.events || [],
  };
}

/* ---------- grafica ---------- */
const W = 1240, H = 1754;
export function page() {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  g.fillStyle = BG; g.fillRect(0, 0, W, H);
  return [c, g];
}
export function text(g, s, x, y, size = 24, color = ICE, align = "left", font = "Inter", max) {
  g.font = `${size}px ${font}, sans-serif`; g.fillStyle = color; g.textAlign = align;
  g.fillText(String(s), x, y, max);
}
export function path(g, pts, color = "#6B7890", width = 2) {
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.strokeStyle = color; g.lineWidth = width; g.stroke();
}
export function dot(g, x, y, r, fill, stroke) {
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = 3; g.stroke(); }
}
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];

export function soccerMap(g, s, top) {
  const px = (x) => 170 + x * 9, py = (y) => top + y * 13; // metà campo, porta in alto
  [box(0, 0, 100, 50), box(22.5, 0, 77.5, 15.7), box(35, 0, 65, 6.7)].forEach((b) => path(g, b.map(([x, y]) => [px(x), py(y)])));
  path(g, box(44, -1.6, 56, 0).map(([x, y]) => [px(x), py(y)]), ICE);
  g.beginPath(); g.arc(px(50), py(50), 126, Math.PI, 0); g.stroke();
  s.shots.forEach((e) => dot(g, px(e.x), py(Math.min(e.y, 49)), 10,
    e.type === "GOAL" ? AMBER : e.type === "WIDE" ? MUTED : null, e.type === "ON_TARGET" ? ICE : null));
  [["Gol", AMBER, null], ["In porta, no gol", null, ICE], ["Fuori", MUTED, null]].forEach(([l, f, st], i) => {
    dot(g, 250 + i * 300, top + 690, 10, f, st); text(g, l, 272 + i * 300, top + 698, 22, MUTED);
  });
}

export function basketMap(g, s, top) {
  // vista prospettica: il canestro è in fondo (in alto)
  const pr = (x, y) => { const t = y / 100; return [W / 2 + (x - 50) * (8 + 3.6 * t), top + 640 * (0.7 * t + 0.3 * t * t)]; };
  const line = (pts) => path(g, pts.map(([x, y]) => pr(x, y)));
  line(box(0, 0, 100, 100)); line(box(33.7, 0, 66, 53));
  const q = (a, c, b) => Array.from({ length: 41 }, (_, i) => { const t = i / 40; return [0, 1].map((k) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c[k] + t * t * b[k]); });
  line([[7.1, 0], ...q([7.1, 28.5], [10, 74], [50, 74]), ...q([50, 74], [90, 74], [93.1, 28.5]), [93.1, 0]]);
  line(Array.from({ length: 37 }, (_, i) => [50 + 11.6 * Math.cos((i / 36) * 2 * Math.PI), 53 + 15.8 * Math.sin((i / 36) * 2 * Math.PI)]));
  dot(g, ...pr(50, 17.8), 16, null, AMBER);
  const cells = {};
  s.shots.forEach((e) => {
    const k = `${Math.floor(e.x / 5)}_${Math.floor(e.y / 6)}`;
    const c = (cells[k] ||= { x: Math.floor(e.x / 5) * 5 + 2.5, y: Math.floor(e.y / 6) * 6 + 3, att: 0, made: 0 });
    c.att++; if (e.made) c.made++;
  });
  const max = Math.max(1, ...Object.values(cells).map((c) => c.att));
  Object.values(cells).forEach((c) => dot(g, ...pr(c.x, c.y), 8 + 14 * Math.sqrt(c.att / max), HEAT[Math.round((c.made / c.att) * 4)]));
  text(g, "Efficacia: bassa", 250, top + 694, 22, MUTED, "right");
  HEAT.forEach((col, i) => dot(g, 285 + i * 38, top + 686, 13, col));
  text(g, "alta", 470, top + 694, 22, MUTED);
  [7, 12, 18].forEach((r, i) => dot(g, 840 + i * 46, top + 686, r, MUTED));
  text(g, "Frequenza", 800, top + 694, 22, MUTED, "right");
}

export function renderReport(s) {
  const [c, g] = page();
  text(g, "Coach Stats", 70, 80, 30, AMBER, "left", "Anton");
  text(g, `${s.date}  ${s.start} – ${s.end}`, W - 70, 80, 22, MUTED, "right");
  text(g, s.team, 70, 185, 52, ICE, "left", "Anton", 390);
  text(g, `${s.ours} – ${s.theirs}`, W / 2, 195, 90, AMBER, "center", "Anton");
  text(g, s.opponent, W - 70, 185, 52, ICE, "right", "Anton", 390);
  text(g, s.league, W / 2, 245, 24, MUTED, "center");
  s.kpi.forEach(([label, value, p], i) => {
    const x = 215 + i * 270, y = 385;
    dot(g, x, y, 90, SURF, LINE);
    if (p) { g.beginPath(); g.arc(x, y, 90, -Math.PI / 2, -Math.PI / 2 + (p / 100) * Math.PI * 2); g.strokeStyle = AMBER; g.lineWidth = 9; g.stroke(); }
    text(g, value, x, y + 8, 44, ICE, "center", "Anton");
    if (p !== null) text(g, `${p}%`, x, y + 46, 24, AMBER, "center");
    text(g, label, x, y + 132, 24, MUTED, "center");
  });
  (s.soccer ? soccerMap : basketMap)(g, s, 600);
  text(g, "Zone di tiro", 70, 1400, 34, ICE, "left", "Anton");
  s.zones.forEach((z, i) => {
    const y = 1460 + i * 62;
    text(g, z.zone, 70, y, 24);
    g.fillStyle = SURF; g.fillRect(340, y - 20, 560, 20);
    g.fillStyle = AMBER; g.fillRect(340, y - 20, 5.6 * z.share, 20);
    text(g, `${z.made}/${z.att} ${s.soccer ? "gol" : "segnati"} (${pct(z.made, z.att)}%)`, W - 70, y, 24, MUTED, "right");
  });

  const pages = [c];
  for (let start = 0; start < s.rows.length; start += 30) {
    const [pc, pg] = page();
    text(pg, `Giocatori — ${s.team}`, 50, 90, 40, ICE, "left", "Anton", 1100);
    const step = 870 / (s.cols.length - 1);
    const draw = (r, y, color) => r.forEach((v, i) => {
      const val = s.cols[i].startsWith("%") && typeof v === "number" ? `${Math.round(v * 100)}%` : v;
      text(pg, val, i ? 320 + (i - 0.5) * step : 50, y, 20, color, i ? "center" : "left", "Inter", i ? step - 6 : 260);
    });
    draw(s.cols, 160, AMBER);
    s.rows.slice(start, start + 30).forEach((r, i) => {
      path(pg, [[50, 180 + i * 50], [W - 50, 180 + i * 50]], LINE, 1);
      draw(r, 214 + i * 50, ICE);
    });
    pages.push(pc);
  }
  return pages;
}

/* ---------- Excel ---------- */
export function buildWorkbook(team, match, players, ourScore) {
  const s = matchStats(team, match, players, ourScore);
  const wb = XLSX.utils.book_new();
  const add = (name, rows, pctCols = []) => {
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = rows.reduce((w, r) => r.map((v, i) => ({ wch: Math.min(40, Math.max(w[i]?.wch || 10, String(v ?? "").length + 2)) })), []);
    rows.forEach((r, R) => pctCols.forEach((C) => {
      const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })];
      if (cell?.t === "n") cell.z = "0%";
    }));
    if (name !== "Riepilogo") ws["!autofilter"] = { ref: ws["!ref"] };
    XLSX.utils.book_append_sheet(wb, ws, name);
  };
  add("Riepilogo", [["Coach Stats — report partita"], ["Squadra", s.team], ["Avversario", s.opponent], ["Competizione", s.league],
    ["Data", s.date], ["Inizio", s.start], ["Fine", s.end], ["Risultato", `${s.ours} - ${s.theirs}`], [],
    ["Statistica", "Valore", "%"], ...s.kpi.map(([l, v, p]) => [l, v, p === null ? "" : p / 100])], [2]);
  add("Giocatori", [s.cols, ...s.rows], [s.cols.findIndex((c) => c.startsWith("%"))]);
  add("Zone", [["Zona", "Tiri", s.soccer ? "Gol" : "Segnati", "Efficacia", "Frequenza"], ...s.zones.map((z) => [z.zone, z.att, z.made, pct(z.made, z.att) / 100, z.share / 100])], [3, 4]);
  add("Periodi", [["Periodo", "Tiri", s.soccer ? "Gol" : "Segnati", "Efficacia"], ...s.periods], [3]);
  const label = { WIDE: "Fuori", ON_TARGET: "In porta", GOAL: "Gol", M2: "2pt segnato", X2: "2pt sbagliato", M3: "3pt segnato", X3: "3pt sbagliato" };
  // X/Y in % del campo; nel calcio sono riportate tutte verso la stessa porta
  add("Tiri", [["#", "Giocatore", "Esito", "Zona", "Periodo", "X %", "Y %"], ...s.shots.map((e, i) => [i + 1, e.player, label[e.type], e.zone, e.periodId || "-", Math.round(e.x), Math.round(e.y)])]);
  add("Eventi", [["Minuto", "Secondo", "Evento", "Giocatore", "Dettagli"], ...s.events.map((e) => [e.minute, e.second, e.type, e.player, e.details || ""])]);
  return wb;
}
