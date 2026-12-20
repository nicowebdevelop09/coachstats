const { getDb, getAdmin } = require("./_lib/firebaseAdmin");
const { withHandler } = require("./_lib/withHandler");
const { effectivePlan } = require("./_lib/plans");

module.exports = withHandler(async ({ user, body }) => {
  const db = getDb();
  const admin = getAdmin();

  const rawCode = (body?.code || "").toString().trim().toUpperCase();
  if (!rawCode) {
    const err = new Error("Inserisci un codice.");
    err.statusCode = 400;
    throw err;
  }

  const codeRef = db.collection("redemptionCodes").doc(rawCode);
  const coachRef = db.collection("coaches").doc(user.uid);

  return db.runTransaction(async (tx) => {
    const codeSnap = await tx.get(codeRef);
    if (!codeSnap.exists) return { ok: false, reason: "not_found" };
    const codeData = codeSnap.data();
    if (codeData.used) return { ok: false, reason: "already_used" };

    const coachSnap = await tx.get(coachRef);
    const billing = coachSnap.data()?.billing || {};
    const now = Date.now();
    // se il coach ha già un piano attivo non scaduto, il codice estende da lì; altrimenti parte da oggi
    const currentEndMs = billing.currentPeriodEnd?.toMillis ? billing.currentPeriodEnd.toMillis() : 0;
    const base = currentEndMs > now && effectivePlan(billing) !== "base" ? currentEndMs : now;
    const newEnd = base + codeData.days * 24 * 60 * 60 * 1000;

    tx.set(codeRef, { used: true, usedBy: user.uid, usedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
    tx.set(
      coachRef,
      {
        billing: {
          plan: codeData.plan,
          billingCycle: codeData.cycle,
          subscriptionStatus: "redeemed",
          currentPeriodEnd: admin.firestore.Timestamp.fromMillis(newEnd),
        },
      },
      { merge: true }
    );
    return { ok: true, plan: codeData.plan, until: newEnd };
  });
});
