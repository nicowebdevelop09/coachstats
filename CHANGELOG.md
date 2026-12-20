# Changelog

## 3.2 — 2026-12-20
- Fix build APK: la schermata di caricamento scura è generata con Python (su GitHub `convert` di ImageMagick non c'è).


## 3.1 — 2026-12-20
- Età minima abbassata a 16 anni (un solo valore: `minAge` in `src/legalConfig.js`). Tra 16 e 17 anni piano gratuito; per i piani a pagamento serve l'autorizzazione di un genitore (scritto in Termini, Privacy e FAQ).
- Privacy, Cookie e Termini sempre raggiungibili: footer fisso con i link su tutte le schermate dell'app, nel login e nel sito, più "Gestisci cookie".
- L'avviso cookie compare anche nell'APK (prima solo sul sito).
- Conferma età salvata come `ageConfirmed` (gli account già confermati restano validi).


## 3.0 — 2026-12-20
### Animazione (nuovo sistema modulare, solo SVG)
- Intro della home del sito (3,0 s): calcio (cross ad arco) → basket (presa al volo e schiacciata, rimbalzo del ferro, onda) → icona "palla + statistica" e nome Coach Stats. Una volta per sessione, tocca per saltare.
- Avvio dell'APK: stessa sequenza (3,0 s); chiude solo quando l'accesso è stato verificato. Schermata di caricamento Android scura, senza lampo bianco.
- Logo compatto animato nell'header del sito (1,2 s una volta, si ripete solo al passaggio/tocco).
- Movimento ridotto (`prefers-reduced-motion`): resta il solo disegno finale, senza movimento.
- File: `src/Intro.jsx` (scena, icona, logo, intro/splash).

### Flusso app e sito
- La home del sito (landing, banner cookie) esiste solo online. Nell'APK: animazione di avvio → accesso → app.
- Se il sito non ha l'APK: il piano Spark di Firebase vieta i file `.apk`. L'APK viene pubblicato nella release "latest" del repo (privato) a ogni push.
- Fix workflow: deploy web e APK separati (se uno fallisce, l'altro parte comunque).

### Account
- "Elimina account" in fondo alla schermata principale (conferma scrivendo ELIMINA). Il server (`api/delete-account.js`) annulla l'abbonamento Stripe, cancella i dati e l'utente.
- `api/stripe-webhook.js`: non ricrea i dati di un account già eliminato.
- Privacy Policy aggiornata (cancellazione dall'app).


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
