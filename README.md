# Coach Stats

App per allenatori per tracciare le statistiche dei giocatori (calcio e basket), con login reale via **Firebase Authentication** (email/password + Google) e dati salvati su **Cloud Firestore**.

## 1. Prova in locale

```bash
npm install
npm run dev
```

Apri l'indirizzo che ti mostra il terminale (di solito http://localhost:5173).

## 2. Configura Firebase (una volta sola)

Nella [Console Firebase](https://console.firebase.google.com/) del progetto `coachstats-2026`:

1. **Authentication → Sign-in method** → attiva **Email/Password** e **Google**.
2. **Firestore Database** → crea il database (modalità **produzione**, in una region vicina a te), se non esiste già.
3. **Firestore → Regole** → incolla il contenuto di `firestore.rules` (già nel progetto) e pubblica.
4. Se attivi **Google Sign-In**: in **Authentication → Sign-in method → Google**, verifica che sia presente un "Web client ID" — Firebase lo crea da solo quando abiliti il provider Google, non serve fare altro qui.
5. **Authentication → Settings → Authorized domains** → aggiungi il dominio dove pubblicherai l'app (es. `coachstats-2026.web.app` se usi Firebase Hosting, oppure il dominio Vercel).

## 3. Attiva gli abbonamenti (Stripe + Vercel Serverless Functions)

L'app ha 3 piani (Base gratis / Pro / Premium) gestiti con Stripe. La logica di pagamento (checkout, webhook, codici prepagati) **non gira più su Firebase Cloud Functions**, ma su **Vercel Serverless Functions** (cartella `/api`), per evitare il piano a pagamento Blaze di Firebase. Firebase resta solo per Auth + Firestore, che sono gratuiti.

### 3.1 Genera la chiave del Service Account Firebase
Le funzioni su Vercel devono poter leggere/scrivere su Firestore con permessi di admin, quindi serve una chiave di servizio (non serve invece passare a Firebase Blaze — questo passaggio è gratuito):

**Console Firebase → ⚙️ Impostazioni progetto → Account di servizio → Genera nuova chiave privata** → scarica il file `.json`. Tienilo da parte, non va mai committato su Git.

### 3.2 Crea il progetto su Vercel
```bash
npm install -g vercel   # una volta sola
vercel login
vercel link             # dalla cartella del progetto, crea/collega il progetto Vercel
```

### 3.3 Imposta le variabili d'ambiente su Vercel
Vai su **Vercel Dashboard → il tuo progetto → Settings → Environment Variables** e aggiungi (vedi anche `.env.example`):

| Nome | Valore |
|---|---|
| `STRIPE_SECRET_KEY` | la tua `sk_test_...` (o `sk_live_...` in produzione) |
| `STRIPE_WEBHOOK_SECRET` | per ora un valore qualsiasi, lo sistemiamo al punto 3.5 |
| `PRICE_PRO_MONTHLY` | `price_1TxQNsErElQlkh6NV92kDlH8` |
| `PRICE_PRO_ANNUAL` | `price_1TxQNsErElQlkh6NYFPywWZl` |
| `PRICE_PREMIUM_MONTHLY` | `price_1TxQKkErElQlkh6Nq73rqFH3` |
| `PRICE_PREMIUM_ANNUAL` | `price_1TxQSHErElQlkh6NtsTGvuxA` |
| `FIREBASE_SERVICE_ACCOUNT_KEY` | tutto il contenuto del file `.json` scaricato al punto 3.1, incollato come stringa |
| `APP_URL` | il dominio dove servirai l'app, es. `https://coachstats-2026.web.app` |
| `ADMIN_EMAILS` | `nico.webdevelop@gmail.com` |

Se incollare il JSON diretto ti dà problemi con gli "a capo" della chiave privata, convertilo in base64 (`base64 -i serviceAccountKey.json` da terminale, oppure con un tool online affidabile) e incolla quello: il codice riconosce automaticamente entrambi i formati.

### 3.4 Deploy delle funzioni
```bash
vercel --prod
```
Questo pubblica sia l'app che tutta la cartella `/api`. Prendi nota del dominio che ti assegna, es. `https://coach-stats-app.vercel.app` — ti servirà per il webhook.

Se invece vuoi **tenere l'app su Firebase Hosting** e usare Vercel *solo* per le API: va bene comunque, `vercel --prod` pubblica anche l'app (non fa danni, semplicemente non la userai), ma dovrai impostare `VITE_API_BASE_URL` (vedi punto 3.6) con il dominio Vercel prima di pubblicare l'app su Firebase Hosting.

### 3.5 Collega il webhook su Stripe
URL del webhook: `https://<il-tuo-dominio-vercel>/api/stripe-webhook`

**Stripe Dashboard → Sviluppatori → Webhook → Aggiungi endpoint** → incolla quell'URL → seleziona questi eventi:
- `checkout.session.completed`
- `customer.subscription.updated`
- `customer.subscription.created`
- `customer.subscription.deleted`

Stripe ti mostra un **Signing secret** (`whsec_...`): torna su Vercel → Environment Variables → aggiorna `STRIPE_WEBHOOK_SECRET` con il valore vero, poi rilancia `vercel --prod` per applicarlo.

### 3.6 Collega il frontend alle API (solo se app e API sono su domini diversi)
Se l'app resta su **Firebase Hosting** e le API sono su **Vercel** (domini diversi), crea un file `.env` nella root del progetto (accanto a `.env.example`, ma questo non va committato) con:
```
VITE_API_BASE_URL=https://<il-tuo-dominio-vercel>
```
poi ricostruisci: `npm run build`. Se invece pubblichi tutto su Vercel (app + API insieme, stesso dominio), lascia `VITE_API_BASE_URL` vuoto: le chiamate a `/api/...` funzionano da sole senza bisogno del dominio completo.

### 3.7 Testa
Con le chiavi `sk_test_...` (modalità test), paga con la carta di prova `4242 4242 4242 4242`, data futura qualsiasi, CVC qualsiasi. Dopo il pagamento il piano si aggiorna automaticamente nell'app (in tempo reale, senza dover ricaricare — questo pezzo resta identico a prima, perché il frontend ascolta comunque Firestore direttamente).

Quando sei pronto per il mondo reale, ripeti i punti 3.3–3.5 con le chiavi `sk_live_...` e i Price ID creati in modalità live (sono diversi da quelli di test).

### 3.8 Codici prepagati (pagamento in contanti)
Con l'email admin **nico.webdevelop@gmail.com**, nella schermata **Piani** trovi un pannello "⚙ Genera codici prepagati": scegli piano (Pro/Premium), durata (1 mese/1 anno), quantità e una nota facoltativa (es. nome del cliente), poi genera. Ogni codice è del tipo `CS-XXXX-XXXX` ed è **monouso**.

Consegna il codice a chi ha pagato in contanti: lo inserisce nella stessa schermata Piani, sezione "Hai un codice prepagato?", e il piano si attiva subito (in tempo reale). Se il coach ha già un abbonamento attivo, il codice **estende** la scadenza invece di sovrascriverla.

I codici sono generabili solo dalle email in `ADMIN_EMAILS` (controllato lato server nelle funzioni Vercel) e non sono mai accessibili/creabili dal client.

## 4. Pubblica l'app

### Opzione A — Firebase Hosting per l'app + Vercel per le API (setup attuale)
```bash
npm install -g firebase-tools   # una volta sola
firebase login
npm run build
firebase deploy --only hosting
```
Ricorda di aver impostato `VITE_API_BASE_URL` prima del build (punto 3.6), altrimenti il frontend cercherà le API sul dominio sbagliato.

### Opzione B — Tutto su Vercel (app + API, stesso dominio, più semplice)
```bash
vercel --prod
```
Poi aggiungi il dominio che Vercel ti assegna tra gli **Authorized domains** in Firebase Authentication (punto 5 sopra), altrimenti il login darà errore. Con questa opzione lascia `VITE_API_BASE_URL` vuoto.

## Struttura del progetto
- `src/firebase.js` — inizializzazione Firebase client (Auth + Firestore)
- `src/App.jsx` — tutta l'app (login, squadre, rose, partita, piani di abbonamento)
- `firestore.rules` — regole di sicurezza: ogni allenatore legge/scrive solo i propri dati; il campo `billing` (piano attivo) e la collezione `redemptionCodes` sono scrivibili solo dalle Vercel Serverless Functions
- `api/` — Vercel Serverless Functions: checkout Stripe, portale abbonamento, webhook, controllo limiti export/squadre, codici prepagati
  - `api/_lib/firebaseAdmin.js` — inizializzazione Firebase Admin SDK (usa `FIREBASE_SERVICE_ACCOUNT_KEY`)
  - `api/_lib/auth.js` — verifica il token Firebase inviato dal frontend
  - `api/_lib/plans.js` — costanti e logica dei piani (limiti, scadenze)
  - `api/_lib/withHandler.js` — wrapper comune (CORS, auth, gestione errori) per ogni endpoint
- `.env.example` — tutte le variabili d'ambiente da impostare su Vercel (e `VITE_API_BASE_URL` per il frontend)

