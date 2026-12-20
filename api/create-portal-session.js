const Stripe = require("stripe");
const { getDb } = require("./_lib/firebaseAdmin");
const { withHandler } = require("./_lib/withHandler");

module.exports = withHandler(async ({ user }) => {
  if (!process.env.STRIPE_SECRET_KEY) {
    const err = new Error("STRIPE_SECRET_KEY non configurata su Vercel.");
    err.statusCode = 500;
    throw err;
  }
  const stripe = Stripe(process.env.STRIPE_SECRET_KEY);
  const db = getDb();

  const snap = await db.collection("coaches").doc(user.uid).get();
  const customerId = snap.data()?.billing?.stripeCustomerId;
  if (!customerId) {
    const err = new Error("Nessun abbonamento associato a questo account.");
    err.statusCode = 400;
    throw err;
  }

  const appUrl = process.env.APP_URL || "http://localhost:5173";
  const portal = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: `${appUrl}/`,
  });
  return { url: portal.url };
});
