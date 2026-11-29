import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let googleProviderInstance: GoogleAuthProvider | null = null;

// Initialize Firebase client SDK strictly in browser environments so Next.js SSR
// never throws on missing browser APIs or invalid serverless runtime state.
if (typeof window !== 'undefined') {
  try {
    if (firebaseConfig?.apiKey && firebaseConfig?.projectId) {
      app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
      authInstance = getAuth(app);
      googleProviderInstance = new GoogleAuthProvider();
    }
  } catch (error) {
    console.warn('Firebase client initialization skipped:', error);
  }
}

export const auth = authInstance;
export const googleAuthProvider = googleProviderInstance;
