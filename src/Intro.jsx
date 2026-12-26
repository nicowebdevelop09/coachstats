/*
 * Coach Stats – sistema di animazione modulare (solo SVG + React, nessuna libreria, nessuna immagine).
 *
 * UNA SOLA FONTE GRAFICA, tre usi:
 *   <IntroOverlay variant="intro" />   intro della home del sito (3,0 s)
 *   <IntroOverlay variant="splash" />  avvio dell'app Android / APK (3,0 s, chiude sulla schermata principale)
 *   <BrandLogo />                      logo compatto nell'header del sito (1,2 s, una volta sola)
 *
 * Come funziona: la scena è una funzione pura di un solo numero, il tempo `t` (secondi).
 * Ogni oggetto (calciatore, pallone, cestista, canestro, onda, icona) calcola la sua posizione da `t`.
 * Così la scena è identica in tutti i contesti, si può "scrubbare" a mano (dashboard di anteprima)
 * e il movimento ridotto è banale: basta fermare `t` sul fotogramma finale.
 *
 * Logo finale: configurabile in src/brand.js ("timer" | "bars" | "original").
 *
 * Linea del tempo (s):
 *   0.00 – 1.00  CALCIO   il calciatore tira, il pallone disegna un arco luminoso verso l'alto a destra
 *   1.00 – 2.10  BASKET   il cestista salta, prende il pallone al volo e schiaccia; rimbalzo del ferro + onda
 *   2.05 – 3.00  BRAND    tutto converge nell'icona (palla + statistica) e compare "COACH STATS"
 */
import React, { useEffect, useRef, useState } from "react";
import { BRAND } from "./brand";

export const INTRO_DURATION = 3.0;
export const LOGO_DURATION = 1.2;

const BG = "#090D16";
const INK = "#EAF0F8";
const ACCENT = "#E8A33D";
const DIM = "#5B6A80";
const FONT = "'Anton', Impact, 'Arial Narrow', sans-serif";

/* ---------------- matematica di base ---------------- */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a)); // 0..1 tra a e b
const lerp = (a, b, u) => a + (b - a) * u;
const easeOut = (u) => 1 - Math.pow(1 - u, 3);
const easeInOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const easeIn = (u) => u * u;
const easeOutBack = (u) => 1 + 2.4 * Math.pow(u - 1, 3) + 1.4 * Math.pow(u - 1, 2);

/* Interpolazione fluida tra fotogrammi chiave [[tempo, valore|[x,y]], ...] (spline di Hermite:
   la velocità resta continua, quindi salti e movimenti non "scattano" ai fotogrammi chiave). */
function kf(t, frames) {
  const isVec = Array.isArray(frames[0][1]);
  const dims = isVec ? frames[0][1].length : 1;
  const val = (i, d) => (isVec ? frames[i][1][d] : frames[i][1]);
  const n = frames.length;
  if (t <= frames[0][0]) return isVec ? frames[0][1].slice() : frames[0][1];
  if (t >= frames[n - 1][0]) return isVec ? frames[n - 1][1].slice() : frames[n - 1][1];
  let i = 0;
  while (t > frames[i + 1][0]) i++;
  const t0 = frames[i][0];
  const t1 = frames[i + 1][0];
  const h = t1 - t0;
  const s = (t - t0) / h;
  const out = [];
  for (let d = 0; d < dims; d++) {
    const p0 = val(i, d);
    const p1 = val(i + 1, d);
    const m0 = i === 0 ? 0 : ((p0 - val(i - 1, d)) / (t0 - frames[i - 1][0]) + (p1 - p0) / h) / 2;
    const m1 = i + 1 === n - 1 ? 0 : ((p1 - p0) / h + (val(i + 2, d) - p1) / (frames[i + 2][0] - t1)) / 2;
    const s2 = s * s;
    const s3 = s2 * s;
    out.push((2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * h * m0 + (-2 * s3 + 3 * s2) * p1 + (s3 - s2) * h * m1);
  }
  return isVec ? out : out[0];
}

/* Cinematica inversa a due segmenti (anca→ginocchio→piede, spalla→gomito→mano). */
function ik(h, f, l1, l2, dir) {
  let dx = f[0] - h[0];
  let dy = f[1] - h[1];
  let d = Math.hypot(dx, dy) || 0.001;
  const max = l1 + l2 - 0.5;
  if (d > max) {
    f = [h[0] + (dx / d) * max, h[1] + (dy / d) * max];
    dx = f[0] - h[0];
    dy = f[1] - h[1];
    d = max;
  }
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const mx = h[0] + (dx * a) / d;
  const my = h[1] + (dy * a) / d;
  return [h, [mx + (-dy / d) * hh * dir, my + (dx / d) * hh * dir], f];
}
const pts = (arr) => arr.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");

/* ---------------- geometria della scena (viewBox 640 x 360) ---------------- */
const W = 640;
const H = 360;
const GROUND = 300;
const CENTER = [320, 150]; // centro dell'icona finale
const CROSS = { p0: [172, 289], p1: [300, -40], p2: [490, 118] }; // arco del cross (Bézier quadratica)
const RIM = { x1: 558, x2: 592, y: 114, cx: 575 };
const LW = 5; // spessore di linea UNICO per figure, canestro e logo
const LIMB = { stroke: INK, strokeWidth: LW, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" };

const bez = (u) => [
  (1 - u) * (1 - u) * CROSS.p0[0] + 2 * (1 - u) * u * CROSS.p1[0] + u * u * CROSS.p2[0],
  (1 - u) * (1 - u) * CROSS.p0[1] + 2 * (1 - u) * u * CROSS.p1[1] + u * u * CROSS.p2[1],
];
const CROSS_PATH = `M${CROSS.p0[0]},${CROSS.p0[1]} Q${CROSS.p1[0]},${CROSS.p1[1]} ${CROSS.p2[0]},${CROSS.p2[1]}`;

/* Posizione del pallone in ogni istante: è UN solo oggetto che passa da una scena all'altra. */
function ballAt(t) {
  const T_KICK = 0.3;
  const T_CATCH = 1.3;
  const T_ABOVE = 1.55;
  const T_SLAM = 1.67;
  const rimTop = [RIM.cx, 97];
  const hole = [RIM.cx, RIM.y + 6];
  if (t < T_KICK) return { pos: CROSS.p0, spin: 0 };
  if (t < T_CATCH) {
    const u = seg(t, T_KICK, T_CATCH);
    return { pos: bez(u), spin: u * 520 };
  }
  if (t < T_ABOVE) {
    const u = easeInOut(seg(t, T_CATCH, T_ABOVE));
    return { pos: [lerp(CROSS.p2[0], rimTop[0], u), lerp(CROSS.p2[1], rimTop[1], u) - Math.sin(u * Math.PI) * 10], spin: 520 + u * 120 };
  }
  if (t < T_SLAM) {
    const u = easeIn(seg(t, T_ABOVE, T_SLAM));
    return { pos: [rimTop[0], lerp(rimTop[1], hole[1], u)], spin: 640 };
  }
  if (t < 2.05) {
    const u = easeOut(seg(t, T_SLAM, 2.05));
    return { pos: [RIM.cx, lerp(hole[1], 152, u)], spin: 640 };
  }
  return { pos: [RIM.cx, 152], spin: 640 };
}

/* ---------------- personaggi ---------------- */
function Footballer({ t }) {
  const op = seg(t, 0, 0.15) * (1 - seg(t, 2.2, 2.5));
  const hip = [122, 238];
  const lean = kf(t, [[0, 0], [0.12, -5], [0.3, 5], [0.55, 6], [0.95, 0]]);
  const sh = [hip[0] + 3 + lean, 194];
  const foot = kf(t, [[0, [124, 300]], [0.12, [92, 276]], [0.3, [168, 291]], [0.55, [190, 252]], [0.95, [150, 296]]]);
  const handBack = kf(t, [[0, [104, 226]], [0.12, [134, 214]], [0.3, [96, 218]], [0.55, [92, 208]], [0.95, [104, 226]]]);
  const handFront = kf(t, [[0, [142, 226]], [0.12, [100, 226]], [0.3, [150, 214]], [0.55, [154, 224]], [0.95, [142, 226]]]);
  return (
    <g opacity={op}>
      <polyline points={pts(ik(hip, [114, 300], 36, 36, -1))} {...LIMB} />
      <polyline points={pts(ik(hip, foot, 36, 36, -1))} {...LIMB} />
      <polyline points={pts([hip, sh])} {...LIMB} />
      <polyline points={pts(ik(sh, handBack, 24, 24, 1))} {...LIMB} />
      <polyline points={pts(ik(sh, handFront, 24, 24, 1))} {...LIMB} />
      <circle cx={sh[0] + 2 + lean * 0.3} cy={176} r={11} fill={INK} />
    </g>
  );
}

function Baller({ t, ball }) {
  const op = seg(t, 0.45, 0.85) * (1 - seg(t, 2.2, 2.5));
  const hx = kf(t, [[0.45, 462], [1.0, 468], [1.3, 484], [1.55, 536], [1.9, 556], [2.3, 556]]);
  const hy = kf(t, [[0.45, 236], [0.82, 236], [0.95, 247], [1.3, 188], [1.56, 160], [1.86, 214], [2.0, 236], [2.12, 243], [2.3, 236]]);
  const hip = [hx, hy];
  // anticipation: a mezz'aria, poco prima della presa, il corpo si raccoglie (busto indietro, gambe su)
  const coil = Math.sin(seg(t, 1.1, 1.3) * Math.PI);
  const sh = [hx + 3 - coil * 5, hy - 46 + coil * 2];
  const air = smoothAir(t);
  const footL = [lerp(hx - 10, hx - 14, air), lerp(GROUND, hy + 46 - coil * 8, air)];
  const footR = [lerp(hx + 12, hx + 14, air), lerp(GROUND, hy + 32 - coil * 8, air)];
  // mani: posizione di attesa -> seguono il pallone (presa e schiacciata) -> tornano giù
  const ready = [[sh[0] + 6, sh[1] - 22], [sh[0] + 22, sh[1] - 16]];
  const hang = [[sh[0] - 12, sh[1] + 30], [sh[0] + 10, sh[1] + 32]];
  const wTrack = seg(t, 1.0, 1.3) * (1 - seg(t, 1.68, 1.95));
  const wHang = seg(t, 1.68, 1.95);
  const dy = lerp(7, -7, seg(t, 1.42, 1.55));
  const tracked = [[ball.pos[0] - 9, ball.pos[1] + dy], [ball.pos[0] + 9, ball.pos[1] + dy]];
  const hands = [0, 1].map((i) => {
    const base = [lerp(ready[i][0], hang[i][0], wHang), lerp(ready[i][1], hang[i][1], wHang)];
    return [lerp(base[0], tracked[i][0], wTrack), lerp(base[1], tracked[i][1], wTrack)];
  });
  return (
    <g opacity={op}>
      <polyline points={pts(ik(hip, footL, 36, 36, -1))} {...LIMB} />
      <polyline points={pts(ik(hip, footR, 36, 36, -1))} {...LIMB} />
      <polyline points={pts([hip, sh])} {...LIMB} />
      <polyline points={pts(ik(sh, hands[0], 24, 24, -1))} {...LIMB} />
      <polyline points={pts(ik(sh, hands[1], 24, 24, 1))} {...LIMB} />
      <circle cx={sh[0] + 2} cy={sh[1] - 19} r={11} fill={INK} />
    </g>
  );
}
const smoothAir = (t) => seg(t, 0.95, 1.08) * (1 - seg(t, 1.85, 2.0));

/* ---------------- canestro, onda, pallone, scia ---------------- */
function Hoop({ t }) {
  const op = seg(t, 0.25, 0.7) * (1 - seg(t, 2.2, 2.5));
  const tau = Math.max(0, t - 1.67);
  const bounce = t > 1.67 ? 4.5 * Math.sin(tau * 38) * Math.exp(-tau * 7.5) : 0;
  const y = RIM.y;
  return (
    <g opacity={op}>
      <line x1={598} y1={74} x2={598} y2={136} stroke={INK} strokeWidth={LW} strokeLinecap="round" />
      <g transform={`translate(0 ${bounce.toFixed(2)})`}>
        <line x1={RIM.x1} y1={RIM.y} x2={598} y2={RIM.y} stroke={ACCENT} strokeWidth={LW - 1} strokeLinecap="round" />
        <path d={`M${RIM.x1 + 2},${y + 2} L${RIM.x1 + 10},${y + 28} M${RIM.x1 + 12},${y + 2} L${RIM.x1 + 18},${y + 28} M${RIM.x1 + 22},${y + 2} L${RIM.x1 + 22},${y + 28} M${RIM.x2 - 2},${y + 2} L${RIM.x2 - 8},${y + 28} M${RIM.x1 + 10},${y + 28} L${RIM.x2 - 8},${y + 28}`} stroke={INK} strokeWidth={1.6} fill="none" opacity={0.7} strokeLinecap="round" />
      </g>
    </g>
  );
}

function Shockwave({ t }) {
  const tau = t - 1.67;
  if (tau < 0 || tau > 0.7) return null;
  return (
    <g>
      {[0, 0.09].map((delay, i) => {
        const u = seg(tau, delay, delay + 0.5);
        if (u <= 0 || u >= 1) return null;
        return <circle key={i} cx={RIM.cx} cy={RIM.y + 2} r={lerp(6, i ? 40 : 56, easeOut(u))} fill="none" stroke={ACCENT} strokeWidth={lerp(3, 0.6, u)} opacity={(1 - u) * (i ? 0.45 : 0.85)} />;
      })}
    </g>
  );
}

function Trail({ t }) {
  // "cometa" che segue il pallone; dopo l'arrivo resta come arco e poi si dissolve
  const u = seg(t, 0.3, 1.3);
  const start = t < 1.3 ? Math.max(0, u - 0.42) : lerp(0.58, 0, seg(t, 1.3, 1.75));
  const op = seg(t, 0.3, 0.38) * (1 - seg(t, 1.9, 2.45));
  if (op <= 0) return null;
  const dash = `${Math.max(0.001, u - start)} 2`;
  const off = -start;
  return (
    <g opacity={op} fill="none" strokeLinecap="round">
      <path d={CROSS_PATH} pathLength={1} stroke={ACCENT} strokeWidth={9} opacity={0.14} strokeDasharray={dash} strokeDashoffset={off} />
      <path d={CROSS_PATH} pathLength={1} stroke={ACCENT} strokeWidth={3} strokeDasharray={dash} strokeDashoffset={off} />
    </g>
  );
}

function Ticks({ t }) {
  // 3 micro-tacche discrete lungo l'arco: compaiono al passaggio del pallone e svaniscono con la scia
  const fade = seg(t, 0.3, 0.38) * (1 - seg(t, 1.9, 2.45));
  if (fade <= 0) return null;
  return (
    <g stroke={ACCENT} strokeWidth={2} strokeLinecap="round" opacity={0.8 * fade}>
      {[0.28, 0.5, 0.72].map((u) => {
        const shown = seg(t, 0.3 + u * 1.0, 0.3 + u * 1.0 + 0.08);
        if (shown <= 0) return null;
        const a = bez(u - 0.01);
        const b = bez(u + 0.01);
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const d = Math.hypot(dx, dy);
        const nx = -dy / d;
        const ny = dx / d;
        const c = bez(u);
        return <line key={u} x1={c[0] - nx * 7} y1={c[1] - ny * 7} x2={c[0] + nx * 7} y2={c[1] + ny * 7} opacity={shown} />;
      })}
    </g>
  );
}

function Grid({ t }) {
  // griglia tecnica quasi impercettibile
  const op = seg(t, 0, 0.4) * 0.05 * (1 - seg(t, 2.2, 2.6));
  const v = [];
  for (let x = 0; x <= W; x += 40) v.push(<line key={`v${x}`} x1={x} y1={0} x2={x} y2={H} />);
  for (let y = 0; y <= H; y += 40) v.push(<line key={`h${y}`} x1={0} y1={y} x2={W} y2={y} />);
  return (
    <g stroke={INK} strokeWidth={1} opacity={op}>
      {v}
    </g>
  );
}

function Ball({ t, logo }) {
  const b = ballAt(t);
  const toDot = easeInOut(seg(t, 2.05, 2.6));
  const d = DOT[logo];
  const dot = d ? [CENTER[0] + d[0], CENTER[1] + d[1]] : [CENTER[0], CENTER[1]];
  const x = lerp(b.pos[0], dot[0], toDot);
  const y = lerp(b.pos[1], dot[1], toDot);
  const r = lerp(9, d ? 5.5 : 0, toDot);
  const op = seg(t, 0, 0.1);
  return (
    <g transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(b.spin * (1 - toDot)).toFixed(1)})`} opacity={op}>
      <circle r={r} fill={ACCENT} />
      <path d={`M${-r * 0.8},${-r * 0.25} Q0,${r * 0.55} ${r * 0.8},${-r * 0.25}`} stroke={BG} strokeWidth={r > 7 ? 1.4 : 0} fill="none" opacity={0.55} />
    </g>
  );
}

/* ---------------- icona del brand ----------------
 * Coordinate locali centrate su (0,0). ring / bars[3] / dot sono avanzamenti 0..1, così l'icona si
 * anima identica in scena e nell'header. Tre varianti (vedi src/brand.js): "timer", "bars", "original".
 */
const DOT = { timer: [15, -20], bars: [18, -28], original: null }; // dove "atterra" il pallone nell'icona
const BARS = { timer: { xs: [-15, 0, 15], base: 24, hs: [11, 21, 32], w: 8 }, bars: { xs: [-18, 0, 18], base: 22, hs: [14, 26, 40], w: 9 } };

export function BrandMark({ variant = BRAND.logo, ring = 1, bars = [1, 1, 1], dot = 0 }) {
  if (variant === "original") {
    const o = easeOut(clamp(ring));
    return <image href="/logo.png" x={-46} y={-46} width={92} height={92} opacity={o} transform={`scale(${lerp(0.85, 1, o)})`} />;
  }
  const g = BARS[variant] || BARS.timer;
  const timer = variant !== "bars";
  const cy = timer ? 6 : 0;
  const r = timer ? 38 : 44;
  const d = DOT[variant] || DOT.timer;
  return (
    <g>
      <circle cx={0} cy={0} r={r} fill="none" stroke={INK} strokeWidth={LW} strokeLinecap="round" pathLength={100} strokeDasharray="100 100" strokeDashoffset={100 * (1 - ring)} transform={`translate(0 ${cy}) rotate(-90)`} />
      {timer && (
        <g stroke={INK} strokeWidth={LW} strokeLinecap="round" opacity={clamp(ring * 2)}>
          <line x1={0} y1={-32} x2={0} y2={-40} />
          <line x1={-8} y1={-44} x2={8} y2={-44} />
          <line x1={27} y1={-21} x2={33} y2={-27} />
        </g>
      )}
      {g.hs.map((h, i) => {
        const hh = h * bars[i];
        return hh > 0.2 ? <rect key={i} x={g.xs[i] - g.w / 2} y={g.base - hh} width={g.w} height={hh} rx={2.5} fill={INK} /> : null;
      })}
      {dot > 0 && <circle cx={d[0]} cy={d[1]} r={5.5 * dot} fill={ACCENT} />}
    </g>
  );
}

function Brand({ t, logo }) {
  const ring = easeInOut(seg(t, 2.15, 2.7));
  const bars = [0, 1, 2].map((i) => easeOutBack(seg(t, 2.35 + i * 0.09, 2.75 + i * 0.09)));
  const tp = easeOut(seg(t, 2.55, 3.0));
  return (
    <g>
      <g transform={`translate(${CENTER[0]} ${CENTER[1]})`}>
        <BrandMark variant={logo} ring={ring} bars={bars} dot={0} />
      </g>
      <text x={W / 2} y={252 + (1 - tp) * 10} textAnchor="middle" fontFamily={FONT} fontSize={40} letterSpacing={3} opacity={tp}>
        <tspan fill={INK}>COACH </tspan>
        <tspan fill={ACCENT}>STATS</tspan>
      </text>
    </g>
  );
}

/* ---------------- scena completa ---------------- */
export function Scene({ t, logo = BRAND.logo }) {
  const ball = ballAt(t);
  const p = easeInOut(seg(t, 2.05, 2.55));
  const s = lerp(1, 0.18, p); // gli elementi si raccolgono verso il centro dell'icona
  const groundOp = seg(t, 0, 0.3) * 0.55 * (1 - seg(t, 2.1, 2.45));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Coach Stats" style={{ display: "block" }}>
      <rect width={W} height={H} fill={BG} />
      <Grid t={t} />
      <g transform={`translate(${CENTER[0]} ${CENTER[1]}) scale(${s.toFixed(3)}) translate(${-CENTER[0]} ${-CENTER[1]})`}>
        <line x1={60} y1={GROUND} x2={600} y2={GROUND} stroke={DIM} strokeWidth={1.5} opacity={groundOp} />
        <Hoop t={t} />
        <Footballer t={t} />
        <Baller t={t} ball={ball} />
        <Shockwave t={t} />
      </g>
      <Ball t={t} logo={logo} />
      <Brand t={t} logo={logo} />
    </svg>
  );
}

/* ---------------- tempo e movimento ridotto ---------------- */
export function useReducedMotion(override) {
  const [rm, setRm] = useState(() => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)").matches : false));
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setRm(mq.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  return override === undefined ? rm : override;
}

function useClock(duration, runKey, freezeAt) {
  const [t, setT] = useState(freezeAt ?? 0);
  useEffect(() => {
    if (freezeAt != null) {
      setT(freezeAt);
      return;
    }
    let raf;
    let start = null;
    setT(0);
    const loop = (now) => {
      if (start == null) start = now;
      const el = (now - start) / 1000;
      setT(Math.min(el, duration));
      if (el < duration) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [duration, runKey, freezeAt]);
  return t;
}

/* ---------------- avvio APK: filmato a fotogrammi (public/intro-film.jpg, griglia 5x4) ---------------- */
const FILM_HIT = 3.66; // 9 fotogrammi di calcio + 8 di basket (0,18 s) + 0,6 s di pallone verso la camera
const SPLASH_DURATION = FILM_HIT + 1;
const SITE_DURATION = 1.2;

// solo la formazione del logo; u = secondi dall'inizio
function LogoForm({ u, logo = BRAND.logo, loading }) {
  const T = 2.1 + u;
  const d = DOT[logo];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" role="img" aria-label="Coach Stats" style={{ display: "block" }}>
      <Brand t={T} logo={logo} />
      {d && <circle cx={CENTER[0] + d[0]} cy={CENTER[1] + d[1]} r={5.5 * seg(T, 2.3, 2.7)} fill={ACCENT} />}
      {loading && <rect x={W / 2 - 60} y={290} width={120 * clamp(u / SITE_DURATION)} height={3} rx={1.5} fill={ACCENT} />}
    </svg>
  );
}

function Film({ t, img }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current;
    const w = cv.clientWidth;
    const h = cv.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = w * dpr;
    cv.height = h * dpr;
    const g = cv.getContext("2d");
    g.scale(dpr, dpr);
    const n = Math.min(16, Math.floor(t / 0.18));
    const size = (i) => (i < 9 ? [439, 386] : [411, 411]);
    const draw = (i, alpha = 1) => {
      const [fw, fh] = size(i);
      const k = Math.min(w / fw, h / fh);
      g.globalAlpha = alpha;
      g.drawImage(img, (i % 5) * 440, Math.floor(i / 5) * 412, fw, fh, (w - fw * k) / 2, (h - fh * k) / 2, fw * k, fh * k);
      g.globalAlpha = 1;
    };
    const cut = n === 0 || n === 9;
    if (!cut) draw(n - 1);
    draw(n, cut ? 1 : clamp((t / 0.18 - n) / 0.4));
    if (n === 9) {
      g.fillStyle = `rgba(255,255,255,${0.8 * (1 - clamp((t - 1.62) / 0.25))})`;
      g.fillRect(0, 0, w, h);
    }
    // il pallone da basket (ritagliato dal primo fotogramma di basket) arriva sulla camera
    const u = clamp((t - 3.06) / 0.6);
    if (u > 0) {
      const k = Math.min(w / 411, h / 411);
      const x0 = (w - 411 * k) / 2 + 308 * k;
      const y0 = (h - 411 * k) / 2 + 85 * k;
      const r = 22 * k + Math.hypot(w, h) * 0.6 * u * u * u;
      g.translate(lerp(x0, w / 2, u), lerp(y0, h / 2, u));
      g.rotate(u * 5);
      g.beginPath();
      g.arc(0, 0, r, 0, 7);
      g.clip();
      g.drawImage(img, 4 * 440 + 83, 412 + 1, 84, 84, -r, -r, r * 2, r * 2);
    }
  }, [t, img]);
  return <canvas ref={ref} style={{ display: "block", width: "100%", height: "100%" }} />;
}

// carica l'immagine: null = in corso, false = non disponibile (si passa subito al logo)
function useImage(src, wanted) {
  const [img, setImg] = useState(null);
  useEffect(() => {
    if (!wanted) return;
    const i = new Image();
    const giveUp = setTimeout(() => setImg((v) => v ?? false), 2500);
    i.onload = () => setImg((v) => v ?? i);
    i.onerror = () => setImg(false);
    i.src = src;
    return () => clearTimeout(giveUp);
  }, [src, wanted]);
  return img;
}

/* ---------------- intro a schermo intero (sito) / splash (APK) ----------------
 * variant   "intro" | "splash"  (stessa sequenza; lo splash aspetta `ready` prima di chiudere)
 * onDone    chiamata a fine animazione e dissolvenza (max ~3,4 s in totale)
 * ready     solo splash: se false resta sul logo finale finché l'app non ha finito di caricare
 * inline    true = dentro un riquadro (dashboard di anteprima) invece che fisso a schermo intero
 * freezeAt  ferma la scena a un istante (dashboard / test)
 * reduced   forza il movimento ridotto (dashboard); di default segue le impostazioni del sistema
 */
export function IntroOverlay({ variant = "intro", onDone, ready = true, inline = false, runKey = 0, freezeAt, reduced, logo }) {
  const rm = useReducedMotion(reduced);
  const splash = variant === "splash";
  const img = useImage("/intro-film.jpg", splash && !rm);
  const duration = splash ? SPLASH_DURATION : SITE_DURATION;
  const frozen = freezeAt != null ? freezeAt : rm ? duration : splash && img === null ? 0 : undefined;
  const clock = useClock(duration, `${runKey}:${img === null}`, frozen);
  const t = splash && img === false ? FILM_HIT + Math.min(clock, 1) : clock;
  const [skipped, setSkipped] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    setSkipped(false);
    setLeaving(false);
  }, [runKey]);

  const finished = skipped || (freezeAt == null && t >= duration);
  useEffect(() => {
    if (!finished || !ready || inline) return;
    // movimento ridotto: breve pausa sul logo, poi via; altrimenti 120 ms di respiro
    const id = setTimeout(() => setLeaving(true), rm ? 700 : 120);
    return () => clearTimeout(id);
  }, [finished, ready, inline, rm]);
  useEffect(() => {
    if (!leaving) return;
    const id = setTimeout(() => onDone && onDone(), 300);
    return () => clearTimeout(id);
  }, [leaving, onDone]);

  const style = inline
    ? { position: "relative", width: "100%", height: "100%", background: BG, overflow: "hidden" }
    : { position: "fixed", inset: 0, zIndex: 4000, background: BG, display: "flex", alignItems: "center", justifyContent: "center", opacity: leaving ? 0 : 1, transition: "opacity .3s ease", paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" };
  return (
    <div style={style} onClick={() => !inline && setSkipped(true)} role="presentation" data-variant={variant}>
      {splash && img && !skipped && t < FILM_HIT ? (
        <Film t={t} img={img} />
      ) : (
        <div style={{ width: "100%", maxWidth: inline ? "none" : 960, aspectRatio: `${W} / ${H}` }}>
          <LogoForm u={skipped ? 1.2 : splash ? Math.max(0, t - FILM_HIT) : t} logo={logo} loading={!splash} />
        </div>
      )}
    </div>
  );
}

/* ---------------- logo compatto per l'header ----------------
 * Si anima UNA volta (1,2 s) al caricamento e di nuovo solo se l'utente ci passa sopra / lo tocca.
 * Con movimento ridotto resta fermo sul disegno finale. Nessun loop.
 */
export function BrandLogo({ size = 32, replayKey = 0, reduced, showName = true, logo = BRAND.logo }) {
  const rm = useReducedMotion(reduced);
  const [hover, setHover] = useState(0);
  const t = useClock(LOGO_DURATION, `${replayKey}:${hover}`, rm ? LOGO_DURATION : undefined);
  const ring = easeInOut(seg(t, 0, 0.55));
  const bars = [0, 1, 2].map((i) => easeOutBack(seg(t, 0.25 + i * 0.07, 0.6 + i * 0.07)));
  const dot = easeOutBack(seg(t, 0.75, 1.0));
  return (
    <span onMouseEnter={() => !rm && t >= LOGO_DURATION && setHover((h) => h + 1)} onClick={() => !rm && t >= LOGO_DURATION && setHover((h) => h + 1)} style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
      <svg viewBox="-50 -52 100 104" width={size} height={size} aria-hidden="true" style={{ display: "block", flexShrink: 0 }}>
        <BrandMark variant={logo} ring={ring} bars={bars} dot={logo === "original" ? 0 : dot} />
      </svg>
      {showName && (
        <span style={{ fontFamily: FONT, fontSize: Math.round(size * 0.66), letterSpacing: 1, color: INK, lineHeight: 1, whiteSpace: "nowrap" }}>
          COACH <span style={{ color: ACCENT }}>STATS</span>
        </span>
      )}
    </span>
  );
}
