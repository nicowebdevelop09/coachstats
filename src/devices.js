const { getDb, getAdmin } = require("./_lib/firebaseAdmin");
const { withHandler } = require("./_lib/withHandler");

const MAX_DEVICES = 2;
const EXPIRE_MS = 30 * 24 * 60 * 60 * 1000; // non usato da 30 giorni: il posto si libera

// action "link": registra questo dispositivo (se c'è posto) e rilascia un token che lo identifica.
// action "unlink": scollega un dispositivo; consentito per sé stessi o da un dispositivo già collegato.
module.exports = withHandler(async ({ user, body }) => {
  const id = String(body.deviceId || "");
  const bad = (m, s = 400) => Object.assign(new Error(m), { statusCode: s });
  if (!/^[A-Za-z0-9-]{8,64}$/.test(id)) throw bad("Dispositivo non valido.");
  const db = getDb();
  const ref = db.collection("coaches").doc(user.uid);

  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const now = Date.now();
    const devices = Object.fromEntries(
      Object.entries(snap.data()?.devices || {}).filter(([, d]) => now - (d.seen || 0) < EXPIRE_MS)
    );
    if (body.action === "link") {
      if (!devices[id] && Object.keys(devices).length >= MAX_DEVICES) return { ok: false, devices };
      devices[id] = { name: String(body.name || "Dispositivo").slice(0, 40), at: devices[id]?.at || now, seen: now };
    } else if (body.action === "unlink") {
      const target = String(body.target || id);
      const own = user.dev === id && target === id;
      if (!own && !devices[user.dev]) throw bad("Puoi scollegare solo da un dispositivo già collegato.", 403);
      delete devices[target];
    } else throw bad("Azione non valida.");
    if (snap.exists) tx.update(ref, { devices });
    else tx.set(ref, { devices });
    return { ok: true, devices };
  });

  if (result.ok && body.action === "link") {
    result.token = await getAdmin().auth().createCustomToken(user.uid, { dev: id });
  }
  return result;
});
