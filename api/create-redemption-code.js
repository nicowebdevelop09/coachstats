const { getDb, getAdmin } = require("./_lib/firebaseAdmin");
const { withHandler } = require("./_lib/withHandler");
const { ADMIN_EMAILS, CYCLE_DAYS, randomCode } = require("./_lib/plans");

module.exports = withHandler(async ({ user, body }) => {
  if (!ADMIN_EMAILS.includes(user.email)) {
    const err = new Error("Non autorizzato.");
    err.statusCode = 403;
    throw err;
  }
  const db = getDb();
  const admin = getAdmin();

  const plan = body?.plan;
  const cycle = body?.cycle;
  const quantity = Math.min(Math.max(parseInt(body?.quantity, 10) || 1, 1), 50);
  const note = (body?.note || "").toString().slice(0, 200);
  if (!["pro", "premium"].includes(plan)) {
    const err = new Error("Piano non valido.");
    err.statusCode = 400;
    throw err;
  }
  if (!CYCLE_DAYS[cycle]) {
    const err = new Error("Durata non valida.");
    err.statusCode = 400;
    throw err;
  }

  const batch = db.batch();
  const codes = [];
  for (let i = 0; i < quantity; i++) {
    const code = randomCode();
    codes.push(code);
    const ref = db.collection("redemptionCodes").doc(code);
    batch.set(ref, {
      plan,
      cycle,
      days: CYCLE_DAYS[cycle],
      note,
      used: false,
      usedBy: null,
      usedAt: null,
      createdBy: user.email,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  }
  await batch.commit();
  return { codes };
});
