// The real Firebase SDK, loaded from Google's CDN (keeps the app small; nothing to build on the school's side).
// fb.js picks this, or the preview's sample database (demo-fb.js) when the page is opened with ?demo=…
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js';
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, sendEmailVerification, sendPasswordResetEmail, updatePassword,
  GoogleAuthProvider, OAuthProvider, signInWithPopup, signInWithRedirect
} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, getFirestore,
  doc, collection, setDoc, updateDoc, addDoc, deleteDoc, getDoc, getDocs, onSnapshot, query, where, or, and, orderBy, limit, serverTimestamp, increment, terminate, clearIndexedDbPersistence, writeBatch, getCountFromServer, getAggregateFromServer, count, average
} from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js';

import { getStorage, ref as sref, uploadBytes, getDownloadURL } from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-storage.js';

export function init(config) {
  const app = initializeApp(config);
  let fs;
  try { fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
  catch (e) { fs = getFirestore(app); }
  return { auth: getAuth(app), fs, st: getStorage(app) };
}

// Forget this browser's saved copy of the database (used at sign-out on shared devices).
export async function clearCache(fs) { await terminate(fs); await clearIndexedDbPersistence(fs); }

export {
  onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut,
  sendEmailVerification, sendPasswordResetEmail, updatePassword,
  GoogleAuthProvider, OAuthProvider, signInWithPopup, signInWithRedirect,
  doc, collection, setDoc, updateDoc, addDoc, deleteDoc, getDoc, getDocs, onSnapshot, query, where, or, and, orderBy, limit, serverTimestamp, increment, writeBatch, getCountFromServer, getAggregateFromServer, count, average, sref, uploadBytes, getDownloadURL
};
