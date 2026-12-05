'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '@/src/lib/firebase';
import { Lang, t as translate } from '@/src/lib/i18n';

export interface SessionUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: 'super_admin' | 'admin' | 'teacher' | 'student' | 'parent';
  permissions: string[];
  preferredLanguage?: 'en' | 'hi';
  isMainContentTeacher?: boolean;
}

export interface AuthState {
  user: SessionUser | null;
  token: string | null;
  loading: boolean;
  teacherProfile: Record<string, unknown> | null;
  studentProfile: Record<string, unknown> | null;
  parentProfile: Record<string, unknown> | null;
  linkedStudents: Array<Record<string, unknown>>;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signInWithOtpToken: (bearerToken: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  refreshProfile: () => Promise<void>;
}

interface LangContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: string) => string;
}

const LangContext = createContext<LangContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (k) => k,
});

const AuthContext = createContext<AuthState>({
  user: null,
  token: null,
  loading: true,
  teacherProfile: null,
  studentProfile: null,
  parentProfile: null,
  linkedStudents: [],
  signInWithGoogle: async () => {},
  signInWithEmail: async () => ({ ok: false }),
  signInWithOtpToken: async () => false,
  signOut: async () => {},
  apiFetch: async () => new Response(),
  refreshProfile: async () => {},
});

export function Providers({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');
  const [user, setUser] = useState<SessionUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [teacherProfile, setTeacherProfile] = useState<Record<string, unknown> | null>(null);
  const [studentProfile, setStudentProfile] = useState<Record<string, unknown> | null>(null);
  const [parentProfile, setParentProfile] = useState<Record<string, unknown> | null>(null);
  const [linkedStudents, setLinkedStudents] = useState<Array<Record<string, unknown>>>([]);

  // Register safe PWA service worker
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  const setLang = useCallback(
    (next: Lang) => {
      setLangState(next);
      if (typeof document !== 'undefined') {
        document.documentElement.lang = next;
      }
      if (token) {
        fetch('/api/student/preferences', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ preferredLanguage: next }),
        }).catch(() => {});
      }
    },
    [token]
  );

  const t = useCallback((key: string) => translate(lang, key), [lang]);

  const loadProfileWithToken = useCallback(async (bearerToken: string) => {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${bearerToken}` },
      });
      if (!res.ok) {
        setUser(null);
        setToken(null);
        return false;
      }
      const data = await res.json();
      setUser(data.user);
      setToken(bearerToken);
      setTeacherProfile(data.teacherProfile ?? null);
      setStudentProfile(data.studentProfile ?? null);
      setParentProfile(data.parentProfile ?? null);
      setLinkedStudents(data.linkedStudents ?? []);
      if (data.user?.preferredLanguage === 'hi' || data.user?.preferredLanguage === 'en') {
        setLangState(data.user.preferredLanguage);
        if (typeof document !== 'undefined') {
          document.documentElement.lang = data.user.preferredLanguage;
        }
      }
      return true;
    } catch {
      return false;
    }
  }, []);

  // Listen to Firebase Auth state (keeps ID token strictly in React memory, never localStorage)
  useEffect(() => {
    if (!auth) {
      const timer = setTimeout(() => setLoading(false), 0);
      return () => clearTimeout(timer);
    }
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const idToken = await firebaseUser.getIdToken();
          await loadProfileWithToken(idToken);
        } catch {
          setUser(null);
          setToken(null);
        }
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [loadProfileWithToken]);

  const signInWithGoogle = useCallback(async () => {
    if (!auth || !googleAuthProvider) {
      throw new Error('Google Sign-In is unavailable in this environment.');
    }
    const result = await signInWithPopup(auth, googleAuthProvider);
    const idToken = await result.user.getIdToken();
    await loadProfileWithToken(idToken);
  }, [loadProfileWithToken]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data.error || 'Invalid credentials.' };
        }
        await loadProfileWithToken(data.token);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error. Please check your connection.' };
      }
    },
    [loadProfileWithToken]
  );

  const signInWithOtpToken = useCallback(
    async (bearerToken: string): Promise<boolean> => {
      return loadProfileWithToken(bearerToken);
    },
    [loadProfileWithToken]
  );

  const signOut = useCallback(async () => {
    if (auth) {
      try {
        await firebaseSignOut(auth);
      } catch {
        // ignore if signed in via email/password only
      }
    }
    setUser(null);
    setToken(null);
    setTeacherProfile(null);
    setStudentProfile(null);
    setParentProfile(null);
    setLinkedStudents([]);
  }, []);

  const apiFetch = useCallback(
    async (url: string, init?: RequestInit) => {
      let activeToken = token;
      if (auth?.currentUser && (!activeToken || !activeToken.startsWith('kt.'))) {
        try {
          activeToken = await auth.currentUser.getIdToken();
        } catch {
          // fallback to existing token
        }
      }
      const headers = new Headers(init?.headers || {});
      if (activeToken) {
        headers.set('Authorization', `Bearer ${activeToken}`);
      }
      if (init?.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(url, { ...init, headers });
    },
    [token]
  );

  const refreshProfile = useCallback(async () => {
    if (token) {
      await loadProfileWithToken(token);
    }
  }, [token, loadProfileWithToken]);

  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      <AuthContext.Provider
        value={{
          user,
          token,
          loading,
          teacherProfile,
          studentProfile,
          parentProfile,
          linkedStudents,
          signInWithGoogle,
          signInWithEmail,
          signInWithOtpToken,
          signOut,
          apiFetch,
          refreshProfile,
        }}
      >
        {children}
      </AuthContext.Provider>
    </LangContext.Provider>
  );
}

export function useLang() {
  return useContext(LangContext);
}

export function useAuth() {
  return useContext(AuthContext);
}
