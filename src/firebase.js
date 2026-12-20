import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Config del progetto Firebase (chiave client pubblica: la sicurezza è
// garantita dalle regole di Firestore/Auth, non dalla segretezza di questa chiave)
const firebaseConfig = {
  apiKey: "AIzaSyCnECnXq9o7_hqX9VrRjW3JPzc0yKjLQYI",
  authDomain: "coachstats-2026.firebaseapp.com",
  projectId: "coachstats-2026",
  storageBucket: "coachstats-2026.firebasestorage.app",
  messagingSenderId: "273134695977",
  appId: "1:273134695977:web:f70849d29d833416cf4e38",
  measurementId: "G-TK4XXMFBT8",
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
