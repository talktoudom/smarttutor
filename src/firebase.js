// src/firebase.js

// Firebase SDK imports
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth, signInAnonymously } from "firebase/auth";
import { getStorage } from "firebase/storage"; // ✅ Added for Storage

// ✅ Your Firebase configuration
// (Consider moving these to environment variables for security in production)
const firebaseConfig = {
  apiKey: "AIzaSyDSEDIuoDyUrdS3U3HvSbyRqE8Jq9VSNuM",
  authDomain: "smarttutor-9ec31.firebaseapp.com",
  projectId: "smarttutor-9ec31",
  storageBucket: "smarttutor-9ec31.appspot.com",
  messagingSenderId: "873870852015",
  appId: "1:873870852015:web:301ed0157123ff1363795a",
  measurementId: "G-6PZRFQQSVY"
};

// ✅ Initialize Firebase
export const app = initializeApp(firebaseConfig);

// ✅ Export Firestore, Auth, and Storage for use in other files
export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);

// ✅ Ensure we always have a Firebase user (anonymous if needed)
export async function ensureAnonAuth() {
  try {
    if (!auth.currentUser) {
      await signInAnonymously(auth);
      console.log("Signed in anonymously");
    }
  } catch (err) {
    console.error("Anon auth failed", err);
  }
}
