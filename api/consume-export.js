const { getDb } = require("./_lib/firebaseAdmin");
const { withHandler } = require("./_lib/withHandler");
const { EXPORTS_PER_MONTH, currentMonthKey, effectivePlan } = require("./_lib/plans");

module.exports = withHandler(async ({ user }) => {
  const db = getDb();
  const coachRef = db.collection("coaches").doc(user.uid);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(coachRef);
    const billing = snap.data()?.billing || {};
    const plan = effectivePlan(billing);
    const limit = EXPORTS_PER_MONTH[plan] ?? 0;
    if (limit === 0) {
      return { allowed: false, reason: "plan", remaining: 0 };
    }
    const monthKey = currentMonthKey();
    const sameMonth = billing.exportCountMonth === monthKey;
    const usedSoFar = sameMonth ? billing.exportCount || 0 : 0;
    if (limit !== Infinity && usedSoFar >= limit) {
      return { allowed: false, reason: "limit", remaining: 0 };
    }
    tx.set(coachRef, { billing: { exportCountMonth: monthKey, exportCount: usedSoFar + 1 } }, { merge: true });
    const remaining = limit === Infinity ? Infinity : limit - (usedSoFar + 1);
    return { allowed: true, remaining: remaining === Infinity ? null : remaining };
  });
});
