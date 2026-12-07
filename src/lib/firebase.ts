import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import defaultFirebaseConfig from '../../firebase-applet-config.json';

const resolvedFirebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() || defaultFirebaseConfig.apiKey,
  authDomain:
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() || defaultFirebaseConfig.authDomain,
  projectId:
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || defaultFirebaseConfig.projectId,
  storageBucket:
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || defaultFirebaseConfig.storageBucket,
  messagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() ||
    defaultFirebaseConfig.messagingSenderId,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim() || defaultFirebaseConfig.appId,
};

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let googleProviderInstance: GoogleAuthProvider | null = null;

// Initialize Firebase client SDK strictly in browser environments so Next.js SSR
// never throws on missing browser APIs or invalid serverless runtime state.
if (typeof window !== 'undefined') {
  try {
    if (resolvedFirebaseConfig.apiKey && resolvedFirebaseConfig.projectId) {
      app = getApps().length ? getApps()[0] : initializeApp(resolvedFirebaseConfig);
      authInstance = getAuth(app);
      googleProviderInstance = new GoogleAuthProvider();
      googleProviderInstance.setCustomParameters({ prompt: 'select_account' });
    }
  } catch (error) {
    console.warn('Firebase client initialization skipped:', error);
  }
}

export const auth = authInstance;
export const googleAuthProvider = googleProviderInstance;
