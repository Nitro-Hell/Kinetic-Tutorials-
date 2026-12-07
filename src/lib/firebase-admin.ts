import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json';

let cachedAdminAuth: Auth | null = null;

export function getAdminAuth(): Auth {
  if (!cachedAdminAuth) {
    if (!getApps().length) {
      initializeApp({
        projectId: firebaseConfig.projectId,
      });
    }
    cachedAdminAuth = getAuth();
  }
  return cachedAdminAuth;
}
