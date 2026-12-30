// Vetrina della home: telefoni 3D con schermate disegnate dal codice (dati dimostrativi).
import React, { useEffect, useRef, useState } from "react";
import { matchStats, renderReport } from "./report";
import "./showcase.css";

function demoReport(sport) {
  let seed = 11;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const soccer = sport === "soccer";
  const types = soccer ? ["WIDE", "ON_TARGET", "GOAL"] : ["M2", "X2", "M3", "X3"];
  const players = Array.from({ length: 10 }, (_, i) => ({ id: "p" + i, number: i + 4, name: "Giocatore " + (i + 1), shots: Object.fromEntries(types.map((t) => [t, 0])) }));
  const shotEvents = Array.from({ length: soccer ? 18 : 96 }, () => {
    const p = players[Math.floor(r() * 10)], type = types[Math.floor(r() * types.length)];
    let x = 26 + r() * 48, y = soccer ? 5 + r() * 27 : 14 + r() * 48;
    if (type[1] === "3") { const a = Math.PI * (0.05 + r() * 0.9); x = 50 + 46 * Math.cos(a); y = 22 + 60 * Math.sin(a); }
    p.shots[type]++;
    return { playerId: p.id, type, x, y };
  });
  const sum = (t) => players.reduce((a, p) => a + (p.shots[t] || 0), 0);
  const ours = soccer ? sum("GOAL") : sum("M2") * 2 + sum("M3") * 3;
  const match = { opponent: "Ospiti", shotEvents, matchDate: "Partita demo", startTime: "18:00", endTime: "19:40", opponentGoals: soccer ? 1 : ours - 7 };
  return renderReport(matchStats({ name: "Casa", sport, league: "Dati dimostrativi" }, match, players, ours))[0].toDataURL();
}

const SPOTS = [[50, 30], [22, 44], [68, 58], [40, 52], [82, 30], [30, 70], [61, 22], [50, 78]];

// Stesso layout della partita in diretta dell'app
function Live() {
  const [t, setT] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setT((v) => v + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const left = 372 - (t % 300);
  return (
    <div className="sc-live">
      <div className="sc-score"><span>Casa</span><b><em>58</em> – 51</b><span>Ospiti</span></div>
      <div className="sc-clock">{String(Math.floor(left / 60)).padStart(2, "0")}:{String(left % 60).padStart(2, "0")}</div>
      <div className="sc-periods"><span>1° Q ✓</span><span>2° Q ✓</span><span className="on">3° Q</span><span>4° Q</span></div>
      <svg viewBox="0 0 963 709" className="sc-court">
        <path d="M4 4H959V705H4Z M68 4V202C90 420 270 527 482 527C694 527 875 420 897 202V4 M325 4V375H636V4 M422 77H541 M401 85V105A80 80 0 0 0 562 105V85" />
        <circle cx="481" cy="375" r="112" />
        <circle cx="481" cy="126" r="34" className="rim" />
        {SPOTS.slice(0, 3 + (t % 6)).map(([x, y], i) => <circle key={i} cx={x * 9.63} cy={y * 7.09} r="24" className={i % 3 === 2 ? "miss" : "made"} />)}
      </svg>
      <div className="sc-ft">Tiro libero</div>
      {[["4", "Giocatore 1"], ["7", "Giocatore 4"], ["9", "Giocatore 6"]].map(([n, name]) => (
        <div className="sc-player" key={n}><b>{n}</b>{name}<em>IN CAMPO</em></div>
      ))}
    </div>
  );
}

export function Phone3D({ kind = "live", delay = 0 }) {
  const ref = useRef(null);
  const [img, setImg] = useState("");
  useEffect(() => {
    if (kind !== "live") document.fonts.ready.then(() => setImg(demoReport(kind)));
    const el = ref.current;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && el.classList.add("in"), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, [kind]);
  const tilt = (e) => {
    const b = ref.current.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5;
    ref.current.style.setProperty("--ry", `${x * 30}deg`);
    ref.current.style.setProperty("--rx", `${-y * 18}deg`);
    ref.current.style.setProperty("--gx", `${50 - x * 90}%`);
  };
  const reset = () => ["--ry", "--rx", "--gx"].forEach((k) => ref.current.style.removeProperty(k));
  return (
    <div ref={ref} className="sc-stage" style={{ transitionDelay: `${delay}ms` }} onPointerMove={tilt} onPointerLeave={reset}>
      <div className="sc-float">
        <div className="sc-phone">
          <div className="sc-screen">{kind === "live" ? <Live /> : img && <img src={img} alt="Report di fine partita, dati dimostrativi" />}</div>
          <div className="sc-island" />
          <div className="sc-glare" />
        </div>
      </div>
    </div>
  );
}
