const Stripe = require("stripe");
const { getDb } = require("./_lib/firebaseAdmin");
const { withHandler } = require("./_lib/withHandler");
const { priceMap, appUrl, effectivePlan } = require("./_lib/plans");

module.exports = withHandler(async ({ user, body }) => {
  if (!process.env.STRIPE_SECRET_KEY) {
    const err = new Error("STRIPE_SECRET_KEY non configurata su Vercel.");
    err.statusCode = 500;
    throw err;
  }
  const stripe = Stripe(process.env.STRIPE_SECRET_KEY);
  const db = getDb();

  const priceId = body?.priceId;
  const map = priceMap();
  if (!priceId || !map[priceId]) {
    const err = new Error("Prezzo non valido.");
    err.statusCode = 400;
    throw err;
  }

  const coachRef = db.collection("coaches").doc(user.uid);
  const snap = await coachRef.get();
  const billing = snap.exists ? snap.data().billing || {} : {};
  let customerId = billing.stripeCustomerId || null;

  // già abbonato (Stripe attivo): niente secondo abbonamento, si gestisce dal portale
  const live = billing.stripeSubscriptionId && ["active", "trialing", "past_due"].includes(billing.subscriptionStatus);
  if (live && effectivePlan(billing) !== "base") {
    const err = new Error("Hai già un abbonamento attivo: cambialo o annullalo da \"Gestisci abbonamento\".");
    err.statusCode = 409;
    throw err;
  }

  if (!customerId) {
    const customer = await stripe.customers.create({ email: user.email, metadata: { uid: user.uid } });
    customerId = customer.id;
    await coachRef.set({ billing: { stripeCustomerId: customerId } }, { merge: true });
  }

  const base = appUrl();
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    locale: "it",
    success_url: `${base}/?checkout=success`,
    cancel_url: `${base}/?checkout=cancel`,
    metadata: { uid: user.uid },
    subscription_data: { metadata: { uid: user.uid } },
  });

  return { url: session.url };
});
