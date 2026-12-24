const Stripe = require("stripe");
const { getDb, getAdmin } = require("./_lib/firebaseAdmin");
const { priceMap } = require("./_lib/plans");

// Legge il corpo grezzo della richiesta: necessario per verificare la firma
// del webhook Stripe, che richiede i byte esatti così come inviati.
async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

// current_period_end: nelle versioni recenti dell'API Stripe non è più sulla subscription ma sugli item.
// Se manca, si rilegge la subscription con la versione dell'API della libreria.
async function periodEndMs(stripe, subscription) {
  let end = subscription.current_period_end ?? subscription.items?.data?.[0]?.current_period_end;
  if (!end) {
    const fresh = await stripe.subscriptions.retrieve(subscription.id);
    end = fresh.current_period_end ?? fresh.items?.data?.[0]?.current_period_end;
  }
  return end ? end * 1000 : Date.now() + 31 * 24 * 60 * 60 * 1000;
}

async function applySubscription(stripe, subscription) {
  const db = getDb();
  const admin = getAdmin();
  const uid = subscription.metadata?.uid;
  if (!uid) return;
  // account già eliminato (l'annullamento dell'abbonamento genera questo evento): non ricreare i dati
  try {
    await admin.auth().getUser(uid);
  } catch (e) {
    if (e.code === "auth/user-not-found") return;
    throw e;
  }
  const map = priceMap();
  const priceId = subscription.items.data[0]?.price?.id;
  const info = map[priceId];
  const status = subscription.status; // active, trialing, past_due, canceled, unpaid...
  const isActive = status === "active" || status === "trialing";
  await db
    .collection("coaches")
    .doc(uid)
    .set(
      {
        billing: {
          plan: isActive && info ? info.plan : "base",
          billingCycle: isActive && info ? info.cycle : null,
          subscriptionStatus: status,
          stripeSubscriptionId: subscription.id,
          currentPeriodEnd: admin.firestore.Timestamp.fromMillis(await periodEndMs(stripe, subscription)),
        },
      },
      { merge: true }
    );
}

async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).send("Metodo non consentito.");
    return;
  }
  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) {
    console.error("STRIPE_SECRET_KEY o STRIPE_WEBHOOK_SECRET mancanti su Vercel.");
    res.status(500).send("Configurazione server incompleta.");
    return;
  }
  const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

  const rawBody = await readRawBody(req);
  let event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, req.headers["stripe-signature"], process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error("Firma webhook non valida", err.message);
    res.status(400).send(`Webhook Error: ${err.message}`);
    return;
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        if (session.mode === "subscription" && session.subscription) {
          const subscription = await stripe.subscriptions.retrieve(session.subscription);
          await applySubscription(stripe, subscription);
        }
        break;
      }
      case "customer.subscription.updated":
      case "customer.subscription.created": {
        await applySubscription(stripe, event.data.object);
        break;
      }
      case "customer.subscription.deleted": {
        const subscription = event.data.object;
        const uid = subscription.metadata?.uid;
        if (uid && (await getDb().collection("coaches").doc(uid).get()).exists) {
          await getDb()
            .collection("coaches")
            .doc(uid)
            .set({ billing: { plan: "base", billingCycle: null, subscriptionStatus: "canceled" } }, { merge: true });
        }
        break;
      }
      default:
        break;
    }
    res.status(200).json({ received: true });
  } catch (err) {
    console.error("Errore elaborazione webhook", err);
    res.status(500).send("Errore interno");
  }
}

module.exports = handler;
// Fondamentale: disabilita il body parsing automatico di Vercel, altrimenti
// il corpo arriverebbe già parsato/riserializzato e la firma non combacerebbe più.
module.exports.config = { api: { bodyParser: false } };
