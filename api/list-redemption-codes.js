const { getDb } = require("./_lib/firebaseAdmin");
const { withHandler } = require("./_lib/withHandler");
const { ADMIN_EMAILS } = require("./_lib/plans");

module.exports = withHandler(async ({ user }) => {
  if (!ADMIN_EMAILS.includes(user.email)) {
    const err = new Error("Non autorizzato.");
    err.statusCode = 403;
    throw err;
  }
  const db = getDb();

  const snap = await db.collection("redemptionCodes").orderBy("createdAt", "desc").limit(200).get();
  const codes = snap.docs.map((d) => {
    const v = d.data();
    return {
      code: d.id,
      plan: v.plan,
      cycle: v.cycle,
      note: v.note || "",
      used: !!v.used,
      usedAt: v.usedAt ? v.usedAt.toMillis() : null,
      createdAt: v.createdAt ? v.createdAt.toMillis() : null,
    };
  });
  return { codes };
});
