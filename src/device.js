// Identifica il dispositivo e lo collega all'account (massimo 2, controllato dal server e dalle regole Firestore).
import { signInWithCustomToken } from "firebase/auth";
import { Capacitor } from "@capacitor/core";
import { auth } from "./firebase";
import { apiBases, postJson } from "./api";

let memoryId = "";
export function deviceId() {
  try {
    memoryId = localStorage.getItem("cs_device") || memoryId || crypto.randomUUID();
    localStorage.setItem("cs_device", memoryId);
  } catch (e) {
    memoryId = memoryId || crypto.randomUUID();
  }
  return memoryId;
}

function deviceName() {
  const ua = navigator.userAgent;
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "PC Windows" : /Mac/.test(ua) ? "Mac" : "Dispositivo";
  return Capacitor.isNativePlatform() ? `App ${os}` : `Browser ${os}`;
}

const call = async (body) =>
  postJson(apiBases(import.meta.env.VITE_API_BASE_URL), "devices", { deviceId: deviceId(), ...body }, await auth.currentUser.getIdToken());

export async function linkDevice() {
  const claim = await auth.currentUser.getIdTokenResult().then((r) => r.claims.dev, () => null);
  const linked = claim === deviceId();
  try {
    const res = await call({ action: "link", name: deviceName() });
    if (!res.ok) return { ok: false, devices: res.devices };
    if (!linked) await signInWithCustomToken(auth, res.token);
    return { ok: true };
  } catch (e) {
    // senza rete un dispositivo già collegato continua a funzionare
    return linked ? { ok: true } : { ok: false, error: e.message };
  }
}

export const staffCall = async (body) =>
  postJson(apiBases(import.meta.env.VITE_API_BASE_URL), "staff", body, await auth.currentUser.getIdToken());

export const unlinkDevice = (target) => call({ action: "unlink", target });
