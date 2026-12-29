// Statistiche di squadra e giocatore: mensili, stagionali ed evoluzione.
import * as XLSX from "xlsx";
import { matchStats, page, text, path, dot, soccerMap, basketMap } from "./report";

const SURF = "#111827", LINE = "#2A3547", ICE = "#EAF0F8", MUTED = "#8C9AB0", AMBER = "#E8A33D";
const MONTHS = ["Gen", "Feb", "Mar", "Apr", "Mag", "Giu", "Lug", "Ago", "Set", "Ott", "Nov", "Dic"];
const div = (a, b) => (b ? a / b : 0);
const one = (v) => v.toFixed(1).replace(".", ",");
const perc = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : "-");

// data "gg/mm/aaaa"; la stagione va da agosto a luglio
export function when(entry) {
  const [, m, y] = String(entry.date || entry.match?.matchDate || "").split("/").map(Number);
  if (!m || !y) return { season: "Senza data", month: "-", order: 99 };
  const first = m >= 8 ? y : y - 1;
  return { season: `${first}/${first + 1}`, month: MONTHS[m - 1], order: (m + 4) % 12 };
}

// Somma le partite; con playerId considera solo quelle in cui il giocatore ha giocato.
function totals(entries, playerId) {
  const t = { games: 0, w: 0, d: 0, l: 0, pf: 0, pa: 0, sec: 0 };
  entries.forEach((e) => {
    const list = (e.players || []).filter((p) => !playerId || (p.id === playerId && (p.secondsPlayed > 0 || Object.values(p.shots).some(Boolean))));
    if (playerId && !list.length) return;
    t.games++;
    if (e.ourScore > e.opponentGoals) t.w++; else if (e.ourScore < e.opponentGoals) t.l++; else t.d++;
    t.pf += e.ourScore; t.pa += e.opponentGoals;
    list.forEach((p) => {
      t.sec += p.secondsPlayed || 0;
      Object.entries(p.shots).forEach(([k, v]) => (t[k] = (t[k] || 0) + v));
      ["assists", "yellow", "red", "ballsRecovered", "ballsLost", "foulsCommitted"].forEach((k) => (t[k] = (t[k] || 0) + (p[k] || 0)));
    });
  });
  const v = (k) => t[k] || 0;
  t.goals = v("GOAL"); t.onT = v("GOAL") + v("ON_TARGET"); t.shots = t.onT + v("WIDE");
  t.made = v("M2") + v("M3"); t.att = t.made + v("X2") + v("X3");
  t.points = v("M2") * 2 + v("M3") * 3 + v("FT");
  return t;
}

export function buildStats(team, entries, playerId) {
  const soccer = team.sport === "soccer";
  const t = totals(entries, playerId);
  const score = (x) => (soccer ? x.goals : x.points);
  const acc = (x) => (soccer ? [x.onT, x.shots] : [x.made, x.att]);
  const roster = new Map(entries.flatMap((e) => (e.players || []).map((p) => [p.id, p])));
  const groups = {};
  [...entries].sort((a, b) => when(a).order - when(b).order).forEach((e) => (groups[when(e).month] ||= []).push(e));
  const months = Object.entries(groups).map(([month, list]) => ({ month, t: totals(list, playerId) })).filter((m) => m.t.games);

  const kpi = playerId
    ? [["Presenze", t.games], [soccer ? "Gol" : "Punti a gara", soccer ? t.goals : one(div(t.points, t.games))], [soccer ? "Assist" : "% da 3", soccer ? t.assists || 0 : perc(t.M3 || 0, (t.M3 || 0) + (t.X3 || 0))], [soccer ? "% in porta" : "% dal campo", perc(...acc(t))]]
    : [["Partite", t.games], [soccer ? "V / N / P" : "V / P", soccer ? `${t.w}/${t.d}/${t.l}` : `${t.w}/${t.l}`], [soccer ? "Gol a gara" : "Punti a gara", one(div(t.pf, t.games))], [soccer ? "% in porta" : "% dal campo", perc(...acc(t))]];

  const monthCols = ["Mese", "Gare", playerId ? (soccer ? "Gol" : "Punti") : "Fatti", playerId ? "Minuti" : "Subiti", soccer ? "% porta" : "% campo"];
  const monthRows = months.map((m) => [m.month, m.t.games, playerId ? score(m.t) : m.t.pf, playerId ? Math.round(m.t.sec / 60) : m.t.pa, perc(...acc(m.t))]);

  const playerCols = soccer
    ? ["Giocatore", "Gare", "Min", "Gol", "Assist", "Tiri", "% porta", "Gialli", "Rossi"]
    : ["Giocatore", "Gare", "Min", "Punti", "Media", "% da 3", "% campo", "Recuperi", "Perse"];
  const playerRows = [...roster.values()].map((p) => {
    const x = totals(entries, p.id), head = [`#${p.number} ${p.name}`, x.games, Math.round(x.sec / 60)];
    return soccer
      ? [...head, x.goals, x.assists || 0, x.shots, perc(x.onT, x.shots), x.yellow || 0, x.red || 0]
      : [...head, x.points, one(div(x.points, x.games)), perc(x.M3 || 0, (x.M3 || 0) + (x.X3 || 0)), perc(x.made, x.att), x.ballsRecovered || 0, x.ballsLost || 0];
  }).filter((r) => r[1]).sort((a, b) => b[3] - a[3]);

  const shots = entries.flatMap((e) => matchStats(team, e.match, e.players, e.ourScore).shots).filter((s) => !playerId || s.playerId === playerId);
  const charts = [
    { title: soccer ? "Gol a partita" : "Punti a partita", series: [months.map((m) => div(score(m.t), m.t.games)), ...(playerId ? [] : [months.map((m) => div(m.t.pa, m.t.games))])] },
    { title: soccer ? "% tiri in porta" : "% dal campo", series: [months.map((m) => Math.round(div(...acc(m.t)) * 100))] },
  ];
  return { soccer, playerId, kpi, months: months.map((m) => m.month), charts, shots, monthCols, monthRows, playerCols, playerRows };
}

function chart(g, c, labels, x, y, w) {
  g.fillStyle = SURF; g.fillRect(x, y, w, 320);
  text(g, c.title, x + 24, y + 44, 28, ICE, "left", "Anton");
  const max = Math.max(1, ...c.series.flat()), step = (w - 100) / Math.max(1, labels.length - 1);
  const px = (i) => (labels.length > 1 ? x + 50 + i * step : x + w / 2), py = (v) => y + 260 - (v / max) * 160;
  c.series.forEach((values, s) => {
    const color = s ? MUTED : AMBER;
    path(g, values.map((v, i) => [px(i), py(v)]), color, 4);
    values.forEach((v, i) => {
      dot(g, px(i), py(v), 7, color);
      if (!s) text(g, Number.isInteger(v) ? v : one(v), px(i), py(v) - 18, 20, ICE, "center");
    });
  });
  labels.forEach((l, i) => text(g, l, px(i), y + 298, 20, MUTED, "center"));
  if (c.series.length > 1) text(g, "Fatti (ambra), subiti (grigio)", x + w - 24, y + 42, 18, MUTED, "right");
}

function table(g, cols, rows, y) {
  const step = 880 / (cols.length - 1);
  [cols, ...rows].forEach((r, j) => {
    r.forEach((v, i) => text(g, v, i ? 310 + (i - 0.5) * step : 50, y + j * 44, 21, j ? ICE : AMBER, i ? "center" : "left", "Inter", i ? step - 6 : 250));
    path(g, [[50, y + j * 44 + 15], [1190, y + j * 44 + 15]], LINE, 1);
  });
}

export function renderStats(s, title, subtitle) {
  const [c, g] = page();
  text(g, "Coach Stats", 70, 80, 30, AMBER, "left", "Anton");
  text(g, title, 70, 160, 58, ICE, "left", "Anton", 1100);
  text(g, subtitle, 70, 205, 24, MUTED);
  s.kpi.forEach(([label, value], i) => {
    const x = 215 + i * 270;
    dot(g, x, 340, 90, SURF, AMBER);
    text(g, value, x, 355, 42, ICE, "center", "Anton", 160);
    text(g, label, x, 472, 24, MUTED, "center");
  });
  chart(g, s.charts[0], s.months, 50, 520, 560);
  chart(g, s.charts[1], s.months, 630, 520, 560);
  text(g, "Mappa dei tiri", 70, 920, 34, ICE, "left", "Anton");
  (s.soccer ? soccerMap : basketMap)(g, s, 960);

  const pages = [c];
  const [m, mg] = page();
  text(mg, "Mese per mese", 50, 90, 40, ICE, "left", "Anton");
  table(mg, s.monthCols, s.monthRows, 150);
  pages.push(m);
  if (!s.playerId) {
    for (let i = 0; i < s.playerRows.length; i += 34) {
      const [p, pg] = page();
      text(pg, "Giocatori", 50, 90, 40, ICE, "left", "Anton");
      table(pg, s.playerCols, s.playerRows.slice(i, i + 34), 150);
      pages.push(p);
    }
  }
  return pages;
}

export function statsWorkbook(s, title, subtitle) {
  const wb = XLSX.utils.book_new();
  const add = (name, rows) => {
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = rows[rows.length - 1].map((_, i) => ({ wch: i ? 14 : 28 }));
    XLSX.utils.book_append_sheet(wb, ws, name);
  };
  add("Riepilogo", [[title], [subtitle], [], ...s.kpi]);
  add("Mesi", [s.monthCols, ...s.monthRows]);
  if (!s.playerId) add("Giocatori", [s.playerCols, ...s.playerRows]);
  return wb;
}
