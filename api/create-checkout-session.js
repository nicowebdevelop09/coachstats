const Stripe = require("stripe");
const { getDb } = require("./_lib/firebaseAdmin");
const { withHandler } = require("./_lib/withHandler");
const { priceMap } = require("./_lib/plans");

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
  let customerId = snap.exists ? snap.data().billing?.stripeCustomerId : null;

  if (!customerId) {
    const customer = await stripe.customers.create({ email: user.email, metadata: { uid: user.uid } });
    customerId = customer.id;
    await coachRef.set({ billing: { stripeCustomerId: customerId } }, { merge: true });
  }

  const appUrl = process.env.APP_URL || "http://localhost:5173";
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${appUrl}/?checkout=success`,
    cancel_url: `${appUrl}/?checkout=cancel`,
    metadata: { uid: user.uid },
    subscription_data: { metadata: { uid: user.uid } },
  });

  return { url: session.url };
});
