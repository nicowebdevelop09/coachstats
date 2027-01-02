const { getDb } = require("./_lib/firebaseAdmin");
const { withHandler } = require("./_lib/withHandler");
const { effectivePlan } = require("./_lib/plans");

const MAX_STAFF = 2;
// lo staff può cambiare solo le statistiche di partita: mai nomi, numeri, ruoli, né aggiungere o togliere giocatori
const STATS = ["onPitch", "secondsPlayed", "shots", "ballsLost", "ballsRecovered", "foulsCommitted", "foulsSuffered", "yellow", "red", "saves", "assists"];
const bad = (m, s = 400) => Object.assign(new Error(m), { statusCode: s });

module.exports = withHandler(async ({ user, body }) => {
  const db = getDb();
  const coaches = db.collection("coaches");
  const email = String(user.email || "").toLowerCase();

  const mine = (await coaches.doc(user.uid).get()).data() || {};
  if (!user.dev || !mine.devices?.[user.dev]) throw bad("Dispositivo non collegato.", 403);

  // il mister aggiunge o toglie un membro dello staff
  if (body.action === "add" || body.action === "remove") {
    const target = String(body.email || "").trim().toLowerCase();
    let list = mine.staffEmails || [];
    if (body.action === "add") {
      if (effectivePlan(mine.billing) !== "premium") throw bad("Lo staff è incluso solo nel piano Premium.", 403);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(target) || target === email) throw bad("Email non valida.");
      if (!list.includes(target)) {
        if (list.length >= MAX_STAFF) throw bad(`Puoi avere al massimo ${MAX_STAFF} persone nello staff.`);
        list = [...list, target];
      }
    } else list = list.filter((e) => e !== target);
    await coaches.doc(user.uid).update({ staffEmails: list });
    return { staffEmails: list };
  }

  // le squadre in cui sono staff
  if (body.action === "teams") {
    const found = await coaches.where("staffEmails", "array-contains", email).get();
    const owners = found.docs.filter((d) => effectivePlan(d.data().billing) === "premium").map((d) => d.id);
    if (owners.length && !user.emailVerified) return { owners: [], needsVerify: true };
    return { owners };
  }

  const ownerUid = String(body.ownerUid || user.uid);
  const teamId = String(body.teamId || "");
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(teamId) || ownerUid.includes("/")) throw bad("Squadra non valida.");
  const ref = coaches.doc(ownerUid);

  return db.runTransaction(async (tx) => {
    const doc = (await tx.get(ref)).data();
    const isOwner = ownerUid === user.uid;
    const isStaff = user.emailVerified && (doc?.staffEmails || []).includes(email) && effectivePlan(doc?.billing) === "premium";
    if (!doc || (!isOwner && !isStaff)) throw bad("Non fai parte di questo staff.", 403);

    if (body.action === "control") {
      const live = { ...(doc.live || {}), [teamId]: { by: user.dev, name: String(body.name || email).slice(0, 40), at: Date.now() } };
      tx.update(ref, { live });
      return { ok: true };
    }
    if (body.action === "save") {
      if (doc.live?.[teamId]?.by !== user.dev) throw bad("Il controllo della partita è passato a un'altra persona.", 409);
      const data = JSON.parse(doc.payload || "{}");
      if (!(data.teams || []).some((t) => t.id === teamId)) throw bad("Squadra non trovata.", 404);
      const incoming = new Map((body.players || []).map((p) => [p.id, p]));
      data.rosters = { ...data.rosters };
      data.rosters[teamId] = (data.rosters[teamId] || []).map((p) => {
        const n = incoming.get(p.id);
        return n ? { ...p, ...Object.fromEntries(STATS.filter((k) => k in n).map((k) => [k, n[k]])) } : p;
      });
      if (body.match) data.matches = { ...data.matches, [teamId]: body.match };
      const old = data.matchHistory?.[teamId] || [];
      const added = (body.history || []).filter((h) => !old.some((o) => o.id === h.id)); // solo aggiunte
      data.matchHistory = { ...data.matchHistory, [teamId]: [...old, ...added] };
      tx.update(ref, { payload: JSON.stringify(data), updatedAt: new Date() });
      return { ok: true };
    }
    throw bad("Azione non valida.");
  });
});
