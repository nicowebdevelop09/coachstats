const Stripe = require("stripe");
const { getDb, getAdmin } = require("./_lib/firebaseAdmin");
const { withHandler } = require("./_lib/withHandler");

// Elimina l'account dell'utente loggato: annulla l'abbonamento Stripe (se c'è),
// cancella i dati su Firestore e poi l'utente in Firebase Authentication.
// Lo fa il server perché le regole Firestore vietano al client di cancellare
// il documento (contiene anche il campo "billing", scritto solo dal server).
module.exports = withHandler(async ({ user }) => {
  const db = getDb();
  const ref = db.collection("coaches").doc(user.uid);
  const billing = (await ref.get()).data()?.billing || {};

  // 1. annulla TUTTI gli abbonamenti del cliente; se fallisce non si cancella nulla
  if (billing.stripeCustomerId || billing.stripeSubscriptionId) {
    const fail = (msg) => Object.assign(new Error(msg), { statusCode: 502 });
    if (!process.env.STRIPE_SECRET_KEY) throw fail("Configurazione pagamenti mancante: abbonamento non annullabile.");
    const stripe = Stripe(process.env.STRIPE_SECRET_KEY);
    try {
      const ids = new Set(billing.stripeSubscriptionId ? [billing.stripeSubscriptionId] : []);
      if (billing.stripeCustomerId) {
        const list = await stripe.subscriptions.list({ customer: billing.stripeCustomerId, limit: 100 });
        list.data.forEach((s) => ids.add(s.id));
      }
      for (const id of ids) {
        await stripe.subscriptions.cancel(id).catch((e) => {
          if (e.code !== "resource_missing" && !/canceled subscription/i.test(e.message)) throw e;
        });
      }
    } catch (e) {
      if (e.code !== "resource_missing") throw fail(`Abbonamento non annullato (${e.code || e.type || "errore Stripe"}). Account non eliminato.`);
    }
  }

  // 2. scollega i codici riscattati, poi dati e utente
  const used = await db.collection("redemptionCodes").where("usedBy", "==", user.uid).get();
  await Promise.all(used.docs.map((d) => d.ref.update({ usedBy: null })));
  await ref.delete();
  try {
    await getAdmin().auth().deleteUser(user.uid);
  } catch (e) {
    if (e.code !== "auth/user-not-found") throw e;
  }
  return { deleted: true };
});
