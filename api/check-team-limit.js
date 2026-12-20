const { getDb } = require("./_lib/firebaseAdmin");
const { withHandler } = require("./_lib/withHandler");
const { TEAM_LIMIT, effectivePlan } = require("./_lib/plans");

module.exports = withHandler(async ({ user }) => {
  const db = getDb();
  const snap = await db.collection("coaches").doc(user.uid).get();
  const billing = snap.data()?.billing || {};
  const plan = effectivePlan(billing);
  const limit = TEAM_LIMIT[plan] ?? 1;
  const payload = snap.data()?.payload;
  let teamCount = 0;
  try {
    teamCount = payload ? (JSON.parse(payload).teams || []).length : 0;
  } catch (e) {
    teamCount = 0;
  }
  return { allowed: limit === Infinity || teamCount < limit, limit: limit === Infinity ? null : limit, current: teamCount };
});
