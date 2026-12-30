import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeFirestore, serverTimestamp, deleteField, doc, setDoc, onSnapshot, getDoc, collection, deleteDoc, writeBatch, getDocs, getDocsFromServer, arrayUnion, runTransaction, query, where } from 'firebase/firestore';
import { getFunctions, httpsCallable, connectFunctionsEmulator } from 'firebase/functions';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, onIdTokenChanged,
  signInWithEmailAndPassword, sendPasswordResetEmail, sendEmailVerification,
  createUserWithEmailAndPassword, updateProfile
} from 'firebase/auth';

// Firebase configuration using environment variables with actual project fallbacks
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyCDBRzKkcrlvHp5Hkf9zautKWVc_pZuG-U",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "healthcareecommerce.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "healthcareecommerce",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "healthcareecommerce.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "75076647381",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:75076647381:web:ba870772ef37678eaae55c",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-WK0N92BLVT"
};

// Initialize Firebase
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// App Check: proves requests come from this website (reCAPTCHA Enterprise), so bots can't
// call placeOrder directly. Must start before any other Firebase service is used.
// Local development: set VITE_APPCHECK_DEBUG_TOKEN (register it in Firebase Console -> App Check).
const recaptchaSiteKey = import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY;
if (import.meta.env.DEV && import.meta.env.VITE_APPCHECK_DEBUG_TOKEN) {
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN === 'true'
    ? true // the SDK prints a new debug token in the console to register
    : import.meta.env.VITE_APPCHECK_DEBUG_TOKEN;
}
export const appCheck = recaptchaSiteKey
  ? initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(recaptchaSiteKey),
      isTokenAutoRefreshEnabled: true
    })
  : null;
if (!appCheck) {
  console.warn('App Check is not configured (VITE_RECAPTCHA_ENTERPRISE_SITE_KEY missing): checkout will be refused once enforcement is on.');
}
// Without this, one empty field (a product with no reviews) makes Firestore refuse the whole save
export const db = initializeFirestore(app, { ignoreUndefinedProperties: true });
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// Cloud Functions (checkout, payment verification, refunds) run in Mumbai
export const functions = getFunctions(app, 'asia-south1');
if (import.meta.env.VITE_USE_FUNCTIONS_EMULATOR === 'true') {
  connectFunctionsEmulator(functions, 'localhost', 5001);
}

// Call a Cloud Function and return its data; errors carry a readable message
// limitedUse: send a single-use App Check token (for functions with replay protection, e.g. placeOrder)
export const callFunction = async (name, data, { limitedUse = false } = {}) => {
  const callable = httpsCallable(functions, name, limitedUse ? { limitedUseAppCheckTokens: true } : undefined);
  const result = await callable(data);
  return result.data;
};

export {
  serverTimestamp, deleteField, doc, setDoc, onSnapshot, getDoc, collection, deleteDoc, writeBatch, getDocs, getDocsFromServer, arrayUnion, runTransaction, query, where,
  signInWithPopup, signOut, onAuthStateChanged, onIdTokenChanged,
  signInWithEmailAndPassword, sendPasswordResetEmail, sendEmailVerification,
  createUserWithEmailAndPassword, updateProfile
};

