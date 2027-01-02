import React, { useState, useEffect, useRef } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "./firebase";
import { deviceId, staffCall } from "./device";
import { StaffTeams, ControlBar } from "./Staff.jsx";

// Partita condivisa: una sola persona segna, gli altri seguono in sola lettura e possono prendere il controllo.
export function LiveMatch({ Match, ownerUid, data, persist, team, live, stamp, onBack, billing, onOpenPlans, myName }) {
  const holder = live?.[team.id];
  const mine = holder?.by === deviceId();
  const [error, setError] = useState("");
  const take = () => {
    setError("");
    staffCall({ action: "control", ownerUid, teamId: team.id, name: myName }).catch((e) => setError(e.message));
  };
  const asked = useRef(false);
  useEffect(() => {
    if (!holder && !asked.current) {
      asked.current = true;
      take();
    }
  }, [holder]);
  if (mine) return <Match key="mine" data={data} persist={persist} team={team} onBack={onBack} billing={billing} onOpenPlans={onOpenPlans} />;
  return (
    <>
      <ControlBar holder={holder?.name || "nessuno"} onTake={take} error={error} onBack={onBack} />
      <div style={{ pointerEvents: "none" }} inert="">
        <Match key={stamp} data={data} persist={() => {}} team={team} onBack={onBack} billing={billing} onOpenPlans={onOpenPlans} />
      </div>
    </>
  );
}

// Area del collaboratore: vede le squadre del mister, segna le partite, consulta lo storico. Non modifica rose e squadre.
export default function StaffArea({ owners, onBack, myName, Match, Setup, History, buildSetup }) {
  const [docs, setDocs] = useState({});
  const [view, setView] = useState(null); // { ownerUid, teamId, screen }
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const subs = owners.map((id) =>
      onSnapshot(
        doc(db, "coaches", id),
        (snap) => {
          const d = snap.data() || {};
          setDocs((all) => ({ ...all, [id]: { data: JSON.parse(d.payload || "{}"), live: d.live, billing: d.billing || {}, stamp: d.updatedAt?.toMillis?.() || 0 } }));
        },
        () => {
          setDocs(({ [id]: _, ...rest }) => rest);
          setView(null);
          setMsg("L'accesso a una squadra non è più disponibile.");
        }
      )
    );
    return () => subs.forEach((u) => u());
  }, [owners]);

  const queue = useRef(Promise.resolve()); // un salvataggio alla volta, nell'ordine giusto
  const save = (ownerUid, teamId, next) => {
    const body = { action: "save", ownerUid, teamId, match: next.matches[teamId], players: next.rosters[teamId], history: next.matchHistory?.[teamId] || [] };
    queue.current = queue.current.then(() => staffCall(body)).then(() => setMsg(""), (e) => setMsg(e.message));
    return queue.current;
  };

  const current = view && docs[view.ownerUid];
  const team = current?.data.teams?.find((t) => t.id === view.teamId);
  const back = () => setView(null);
  let body;
  if (!team) {
    const groups = Object.entries(docs).map(([ownerUid, d]) => ({ ownerUid, owner: d.data.profile?.firstName || "", teams: d.data.teams || [], matches: d.data.matches }));
    const go = (screen) => (ownerUid, teamId) => setView({ ownerUid, teamId, screen });
    body = <StaffTeams groups={groups} onBack={onBack} onMatch={go("match")} onNewMatch={go("setup")} onHistory={go("history")} />;
  } else if (view.screen === "setup") {
    body = (
      <Setup
        data={current.data}
        team={team}
        onBack={back}
        onConfirm={async (setup) => {
          try {
            await staffCall({ action: "control", ownerUid: view.ownerUid, teamId: team.id, name: myName });
            await save(view.ownerUid, team.id, buildSetup(current.data, team.id, setup));
            setView({ ...view, screen: "match" });
          } catch (e) {
            setMsg(e.message);
          }
        }}
      />
    );
  } else if (view.screen === "history") {
    body = <History data={current.data} team={team} onBack={back} billing={current.billing} onOpenPlans={back} />;
  } else {
    body = <LiveMatch Match={Match} ownerUid={view.ownerUid} data={current.data} persist={(next) => save(view.ownerUid, team.id, next)} team={team} live={current.live} stamp={current.stamp} onBack={back} billing={current.billing} onOpenPlans={back} myName={myName} />;
  }
  return (
    <>
      {msg && <div style={{ background: "#2a1e1e", color: "#e8867a", padding: "10px 16px", fontSize: 13.5 }}>{msg}</div>}
      {body}
    </>
  );
}
