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
  const snap = await ref.get();
  const subId = snap.data()?.billing?.stripeSubscriptionId;

  if (subId && process.env.STRIPE_SECRET_KEY) {
    const stripe = Stripe(process.env.STRIPE_SECRET_KEY);
    try {
      await stripe.subscriptions.cancel(subId);
    } catch (e) {
      // già annullato o inesistente: si può procedere; qualsiasi altro errore blocca la cancellazione
      if (e.code !== "resource_missing" && e.raw?.code !== "resource_missing") {
        const err = new Error("Non siamo riusciti ad annullare l'abbonamento. Riprova tra poco o scrivici.");
        err.statusCode = 502;
        throw err;
      }
    }
  }

  await ref.delete();
  try {
    await getAdmin().auth().deleteUser(user.uid);
  } catch (e) {
    if (e.code !== "auth/user-not-found") throw e;
  }
  return { deleted: true };
});
