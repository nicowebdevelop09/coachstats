# Changelog

## 5.1 — 2027-01-02
- Corretto: aprendo "Account" la pagina restava vuota.

## 5.0 — 2027-01-02
- Premium: staff fino a 2 persone, invitate via email (segnano le partite e vedono lo storico; non modificano squadre e rose).
- Partita condivisa: segna una persona alla volta, le altre seguono in diretta e possono prendere il controllo.
- Corretto: i giocatori segnati assenti non vengono più tolti dalla rosa.
- Nuove regole Firestore (da pubblicare in console).

## 4.29 — 2027-01-02
- Account: massimo 2 dispositivi collegati; il terzo viene bloccato.
- Scheda Account: elenco dei dispositivi con "Scollega"; "Esci" libera il posto; dopo 30 giorni senza accessi il posto si libera da solo.
- Regole Firestore: i dati si leggono e modificano solo da un dispositivo collegato (da pubblicare a mano in console Firebase).
- Privacy e cookie aggiornati.

## 4.28 — 2026-12-30
- Basket: tiri indicati con cerchi (verde pieno segnato, rosso vuoto sbagliato, più grande da 3).
- Tiro libero: si può registrare anche sbagliato; report ed Excel mostrano segnati/tentati.
- Home del sito: le schermate non escono più dai telefoni 3D.

## 4.27 — 2026-12-30
- Sito: versione sotto il logo nel piè di pagina; il link GitHub apre il repository di Coach Stats.

## 4.26 — 2026-12-30
- Pulsanti di download: "Scarica app".
- Link a GitHub tra i contatti del sito.

## 4.25 — 2026-12-30
- Versione in fondo al sito e in basso al centro nell'app.
- L'APK scaricato si chiama CoachStats-<versione>.apk e il pulsante mostra la versione.

## 4.24 — 2026-12-30
- Home del sito: vetrina 3D allineata al nuovo layout della partita in diretta.

## 4.23 — 2026-12-30
- App: nuovo layout della partita in diretta (tabellone, cronometro grande, campo basket scuro) e pulsanti color ambra.

## 4.22 — 2026-12-30
- Home del sito: telefoni 3D animati con analisi in diretta e report.

## 4.21 — 2026-12-30
- Sito web: toccando il logo Coach Stats si torna alla home del sito, anche dopo l'accesso.

## 4.20 — 2026-12-30
- APK: all'avvio ora parte la stessa intro animata del sito web.

## 4.19 — 2026-12-30
- Build APK più resistente: copia di Maven Central, cache Gradle e 3 tentativi, contro l'errore 429.

## 4.18 — 2026-12-29
- Premium: statistiche di squadra e di ogni giocatore per stagione e mese, con grafici di evoluzione, mappa dei tiri, PDF ed Excel (nella schermata Storico).

## 4.17 — 2026-12-29
- Nuovo riepilogo di fine partita (calcio e basket): punteggio, percentuali, mappa dei tiri, zone e giocatori, con esportazione PDF.
- Excel riorganizzato in fogli: Riepilogo, Giocatori, Zone, Periodi, Tiri, Eventi.
- APK: PDF ed Excel si salvano o condividono dalla finestra di Android.
- Nuova palette scura blu notte e ambra nelle schermate.
- Tiro libero registrato sulla lunetta corretta.

## 4.16 — 2026-12-26
- Vercel: configurazione esplicita per pubblicare solo le API (nessuna build del sito).

## 4.15 — 2026-12-26
- Età minima: tolto il blocco di 30 giorni sul dispositivo. Resta la conferma dell’età prima di entrare, anche con Google.

## 4.14 — 2026-12-26
- Elimina account: se il server non risponde, gli account senza pagamenti si eliminano direttamente (servono le nuove regole Firestore).
- Password dimenticata: email in italiano, ritorno all'accesso, messaggi più chiari.
- Età minima: blocco dei nuovi tentativi dopo un'età insufficiente e pulsante «Annulla ed esci» (anche con Google).

## 4.13 — 2026-12-25
- App Android: nuova intro con cross, schiacciata, pallone verso la camera e logo.
- Sito web: all’apertura solo barra di caricamento e formazione del logo.


## 4.12 — 2026-12-24
- Home del sito: nella schermata in alto le squadre ora sono Milano Rosso e Milano Blu.


## 4.11 — 2026-12-24
- Schermate del sito: il numero di versione nell'indirizzo evita che il browser mostri le foto vecchie.


## 4.10 — 2026-12-24
- Schermate del sito e anteprima: nomi di squadra con città reali (Milano, Napoli, Bologna, Torino).


## 4.9 — 2026-12-24
- Schermate del sito: squadre di fantasia al posto dei nomi reali; campi di calcio e basket con tiri dentro, fuori e parate.


## 4.8 — 2026-12-24
- Accesso Google (web e APK): mostra sempre la scelta dell'account.
- Eliminazione account: messaggi di errore veritieri, annulla tutti gli abbonamenti, scollega i codici usati; il webhook non ricrea i dati eliminati.
- Logo del finale dell'animazione usato ovunque (sito, icona APK, anteprima link); tolta la scia ad arco.
- Home del sito: tre schermate dell'app con dati dimostrativi.

## 4.7 — 2026-12-24
- 404: tolta la linea rossa.
- Home allenatore: squadre divise per campionato, con punti, vittorie e gol di ogni squadra.
- Privacy e Cookie Policy aggiornate (fornitori, trasferimenti UE/USA, archiviazione nel browser).
- Caratteri serviti dal sito: rimosso Google Fonts.
- Sicurezza: API accessibili solo dai nostri indirizzi, codici prepagati generati con casualità sicura, `/api/ping` non mostra più la configurazione, intestazioni di protezione sul sito.

## 4.6 — 2026-12-23
- Pagina 404 personalizzata (`public/404.html`); tolto da `firebase.json` il reindirizzamento di tutti gli indirizzi alla home.
- Telefono: zoom bloccato, niente scorrimento laterale, header che entra negli schermi piccoli, banner cookie più compatto, tabella cookie leggibile.


## 4.5 — 2026-12-23
- Calcio: i tiri sono linee dal punto toccato alla porta più vicina (verde in porta, bianca gol, rossa fuori, oltre il palo dal lato del tiro).
- Portiere: parata (verde) e gol subito (bianco) salvano il punto del tiro e si vedono tratteggiati; compaiono anche nell'export Excel. Le parate registrate prima non hanno il punto e non vengono disegnate.


## 4.4 — 2026-12-23
- Home più semplice: "Scarica l'app Android" è il pulsante principale (anche in alto), tre punti "Prima / Durante / Dopo", tolta la sezione con le schermate.
- Fix struttura: `auth.js` e `plans.js` vanno in `api/_lib/` (erano finiti in `api/`, rompendo pagamenti e codici prepagati).


## 4.3 — 2026-12-23
- Repo pubblico: nuova chiave di firma conservata nel secret `ANDROID_KEYSTORE_B64` (la vecchia `coachstats-debug.keystore` va eliminata). Nuova SHA-1: E2:3B:00:70:D0:EC:CE:ED:14:09:A2:DE:56:5F:CD:B6:4A:7F:81:54.
- "Scarica ultima versione" sul sito e nella scheda Account.
- `.gitignore`: esclude le chiavi di firma.

## 4.2 — 2026-12-21
- Fix firma APK: Gradle non usava la chiave del repo ma una generata sul momento, diversa a ogni build (quindi niente aggiornamento sopra l'app installata e accesso Google non riconosciuto). Ora la chiave `coachstats-debug.keystore` è indicata direttamente in `android/app/build.gradle`.


## 4.1 — 2026-12-21
- APK che si aggiorna sopra se stesso: numero di versione che cresce a ogni commit (prima dipendeva dal `package.json` e poteva restare uguale) e controllo della firma nel build, che fallisce se non è quella attesa (SHA-1 47:D5:31:76:...:7F:70).
- API: l'indirizzo viene sistemato se scritto male (manca `https://`, slash o `/api` finali) e, se non risponde con JSON, si riprova col dominio di riserva; gli errori dicono quale server è stato contattato.
- Nuovo `api/ping.js`: aprendo `https://coach-stats-2026.vercel.app/api/ping` nel browser si vede se le API sono raggiungibili e quali variabili (Stripe, Firebase) sono impostate, senza mostrare segreti.


## 4.0 — 2026-12-21
### Aggiornamenti dell'app installata
- L'APK carica l'app dal sito (`server.url` in `capacitor.config.json`): ogni deploy del sito aggiorna subito anche l'app già installata, senza reinstallare. L'APK va reinstallato solo se cambia la parte nativa.
- Rimosso l'avviso "nuova versione" (non serve più).

### Account e registrazione
- Registrazione con nome, cognome e sport (facoltativo). Il saluto "Ciao, Nome" usa il nome salvato; con Google usa il nome dell'account Google (fallback "Mister"). Account senza nome: viene chiesto una volta.
- Nuova scheda Account: dati personali modificabili, abbonamento con giorni rimanenti, gestione abbonamento, esci ed elimina account (con conferma). Tolto il link "Elimina account" in fondo alla home.

### Pagamenti e codici prepagati
- Stripe: i ritorni dopo il pagamento non vanno più su localhost (dominio di riserva `https://coachstats-2026.web.app`); date di rinnovo lette anche dalle API Stripe recenti; Price ID di riserva uguali a quelli dell'app; niente secondo abbonamento se ce n'è già uno; messaggio al ritorno dal pagamento.
- Le chiamate alle API usano un dominio di riserva se `VITE_API_BASE_URL` manca e mostrano un errore chiaro se la risposta non è valida (prima fallivano in silenzio).
- Codici prepagati: ora in una schermata Admin separata, raggiungibile solo dalla scheda Account e solo per l'email admin con indirizzo verificato; il server rifiuta chiunque altro.
- Accesso Google da APK: l'errore reale viene mostrato a schermo (utile per capire cosa manca).

### Animazione, logo e sito
- Animazione rifinita: griglia tecnica quasi invisibile, tacche lungo la traiettoria, anticipazione a mezz'aria, spessore di linea uniforme.
- Logo selezionabile in `src/brand.js` (cronometro con barre, barre, originale). Default: cronometro con barre.
- Home del sito semplificata: niente emoji, niente card identiche, più respiro. Meno emoji e icone anche nella home dell'app.
- Anteprima del link: meta tag Open Graph e Twitter, immagine `public/og-image.png` (1200x630). Logo originale ridotto in `public/logo.png`.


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
