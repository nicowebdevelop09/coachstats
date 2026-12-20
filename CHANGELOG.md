# Changelog

## 2.3 — 2026-12-20
- Fix deploy web: la Firebase CLI richiede Node 22 (il workflow usava Node 20).
- Repo privato: l'APK non passa più dalle release GitHub ma viene pubblicato sul sito (`/CoachStats.apk`) a ogni push; il pulsante "Scarica per Android" e l'avviso di aggiornamento usano quel link.
- Un solo flusso: `deploy-web.yml` compila l'APK (riusando `build-apk.yml`) e pubblica sito e APK insieme. Se l'APK fallisce, il sito si aggiorna comunque.
- Action aggiornate alle ultime versioni (checkout v7, setup-node v6, setup-java v6, upload-artifact v7, download-artifact v8).
- `firebase.json`: header per il download dell'APK.

## 2.2 — 2026-12-20
- Accesso con Google nativo nell'APK (plugin `@capacitor-firebase/authentication`): il pulsante Google ora compare anche su Android.
- Firma stabile dell'APK con `coachstats-debug.keystore` (stessa impronta SHA-1 a ogni build, necessaria per Google).
- Ogni push su `main` compila l'APK e lo pubblica nella release "latest" (link fisso `CoachStats.apk`).
- Il sito mostra il pulsante "Scarica per Android" e pubblica `version.json`: l'app Android avvisa quando esce una nuova versione.
- `firebase.json`: header CORS per `version.json`.

## 2.1 — 2026-12-20
- ID app Android allineato a Firebase: `com.coachstats` (come in google-services.json).
- `build-apk.yml` copia `google-services.json` (radice del repo) nel progetto Android.

## 2.0 — 2026-12-20
### Sito e pagine legali
- Nuova home pubblica (landing): funzioni, come funziona, anteprime schermate in cornice telefono, piani e prezzi, FAQ, footer.
- Pagine Privacy Policy, Cookie Policy e Termini e Condizioni (`#/privacy`, `#/cookie`, `#/termini`).
- Banner cookie informativo (solo cookie tecnici) con link "Gestisci cookie" nel footer.
- Dati del titolare in un unico file: `src/legalConfig.js` (da completare).

### Registrazione
- Data di nascita obbligatoria con minimo 18 anni e accettazione di Termini e Privacy (anche per "Registrati con Google").
- Conferma età richiesta anche agli account esistenti e agli accessi Google dalla scheda "Accedi". Si salva solo la conferma (non la data di nascita).
- Minorenni: registrazione bloccata.

### Home allenatore e squadre
- Nuova home: saluto, riepilogo (squadre, giocatori, partite), avviso "Partita in corso", card squadra con ultimo risultato, ultime partite.
- Conferma prima di eliminare una squadra.

### App e layout
- Layout adattato a telefono, tablet e PC (spazi sicuri notch, altezza reale schermo, niente zoom automatico su iPhone, colonne più larghe su schermi grandi).
- Manifest web app, meta tag SEO e icona dal logo `public/favicon.png`.
- Sulla versione Android il pulsante Google è nascosto finché non c'è l'accesso Google nativo.

### Build e deploy
- GitHub Action `deploy-web.yml`: build e deploy automatico su coachstats-2026.web.app a ogni push su `main`.
- GitHub Action `build-apk.yml`: APK Android (debug) con id `com.coachstats`, nome "Coach Stats" e icona dal logo.
- Aggiunto Capacitor (`capacitor.config.json`, dipendenze in `package.json`).

## 1.0 — versione di partenza
