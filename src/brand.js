// Scelta del logo mostrato a fine animazione, nell'header del sito e nell'anteprima del link.
// Cambia SOLO `logo` qui sotto: intro, avvio APK e header si aggiornano insieme.
//
//  "timer"     cronometro + barre + punto (CONSIGLIATO): unisce tempo di gara e statistica, è lo stesso
//              concetto del logo originale (cronometro con grafico) ma in sole linee vettoriali:
//              leggibile a 28 px, stesso spessore di linea dell'animazione, nessuna immagine da caricare.
//  "bars"      anello (palla) + barre: il più essenziale, ma perde il riferimento al cronometro.
//  "original"  il logo originale (public/logo.png, 256 px): fedele all'icona dell'app, ma è un'immagine
//              a colori piena (blu) che stona sul fondo #090D16 e resta poco leggibile sotto i 40 px.
// Link pubblico all'ultimo APK (release "latest" creata da build-apk.yml; richiede repo pubblico).
export const APK_URL = "https://github.com/nicowebdevelop09/coachstats/releases/latest/download/CoachStats.apk";

export const BRAND = { logo: "timer" };

export const LOGO_OPTIONS = [
  { id: "timer", label: "Cronometro con barre", note: "Consigliato: tempo di gara + statistica, vettoriale, leggibile piccolo." },
  { id: "bars", label: "Barre (anello)", note: "Il più essenziale; perde il richiamo al cronometro." },
  { id: "original", label: "Originale", note: "Fedele all'icona, ma immagine piena e poco leggibile in piccolo." },
];
