'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Lock, Mail, Smartphone, AlertCircle, ShieldCheck, ArrowLeft } from 'lucide-react';
import { KineticLogo } from '../KineticLogo';
import { useAuth, useLang } from '../Providers';
import { INSTITUTE_INFO } from '@/src/lib/i18n';

export function PortalLoginView() {
  const { signInWithGoogle, signInWithEmail } = useAuth();
  const { lang, setLang } = useLang();
  const [tab, setTab] = useState<'google' | 'email' | 'otp'>('google');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogle = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In was canceled or failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await signInWithEmail(email, password);
    if (!res.ok) {
      setError(res.error || 'Invalid email or password.');
    }
    setBusy(false);
  };

  return (
    <div className="min-h-screen bg-[#060B18] text-slate-100 flex flex-col justify-between px-4 py-8">
      <div className="max-w-7xl w-full mx-auto flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-[#00D4FF] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Kinetic Tutorials
        </Link>
        <button
          type="button"
          onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
          className="px-3 py-1.5 rounded-lg border border-slate-800 bg-[#0B1224] text-xs font-medium text-slate-200 hover:border-[#00D4FF]"
        >
          {lang === 'en' ? 'हिन्दी' : 'English'}
        </button>
      </div>

      <div className="max-w-md w-full mx-auto my-8 rounded-xl bg-[#0B1224] border border-slate-800 p-6 sm:p-8 shadow-2xl">
        <div className="flex flex-col items-center text-center mb-6">
          <KineticLogo size="md" />
          <h1 className="mt-4 font-display text-2xl font-bold text-white">
            Academic Management Portal
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Owner · Administrator · Teacher · Student · Parent Access
          </p>
        </div>

        {/* Auth Method Selector */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#060B18] border border-slate-800 mb-6">
          <button
            type="button"
            onClick={() => {
              setTab('google');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold rounded-md transition-colors ${
              tab === 'google' ? 'bg-[#00D4FF] text-[#060B18]' : 'text-slate-300 hover:text-white'
            }`}
          >
            Google
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('email');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold rounded-md transition-colors ${
              tab === 'email' ? 'bg-[#00D4FF] text-[#060B18]' : 'text-slate-300 hover:text-white'
            }`}
          >
            Email &amp; Pass
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('otp');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold rounded-md transition-colors ${
              tab === 'otp' ? 'bg-[#00D4FF] text-[#060B18]' : 'text-slate-300 hover:text-white'
            }`}
          >
            Mobile OTP
          </button>
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-lg bg-red-950/60 border border-red-700/60 p-3 text-xs text-red-200">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {tab === 'google' && (
          <div className="space-y-4">
            <p className="text-xs text-slate-300 leading-relaxed">
              Sign in securely with your Google account verified via Firebase Authentication. The
              registered institute owner account receives Super Admin privileges automatically.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="w-full py-3 px-4 rounded-lg bg-[#00D4FF] text-[#060B18] text-sm font-bold hover:bg-[#3CE1FF] disabled:opacity-60 transition-colors"
            >
              {busy ? 'Signing in...' : 'Continue with Google Sign-In'}
            </button>
          </div>
        )}

        {tab === 'email' && (
          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Registered Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="account@kinetic.local"
                  className="w-full rounded-lg bg-[#060B18] border border-slate-800 pl-10 pr-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#00D4FF]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full rounded-lg bg-[#060B18] border border-slate-800 pl-10 pr-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#00D4FF]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 px-4 rounded-lg bg-[#00D4FF] text-[#060B18] text-sm font-bold hover:bg-[#3CE1FF] disabled:opacity-60 transition-colors"
            >
              {busy ? 'Verifying...' : 'Sign In to Portal'}
            </button>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Staff, teacher, student, and parent credentials are issued by the Institute Owner from
              the Roles &amp; Permissions panel.
            </p>
          </form>
        )}

        {tab === 'otp' && (
          <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
            <div className="flex items-start gap-3 rounded-lg bg-[#060B18] border border-slate-800 p-4">
              <Smartphone className="w-5 h-5 text-[#39FF14] shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <p className="font-semibold text-white">Mobile Number &amp; OTP Provider Setup</p>
                <p>
                  Mobile OTP authentication requires enabling <strong>Phone Sign-In</strong> in the
                  Firebase Console (and Indian DLT SMS registration for production SMS delivery).
                </p>
                <p className="text-slate-400">
                  Until an SMS/Phone Auth provider is configured, please sign in using{' '}
                  <strong>Google Sign-In</strong> or <strong>Email &amp; Password</strong>. Kinetic
                  Tutorials never simulates fake OTP codes.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 pt-5 border-t border-slate-800 flex items-start gap-2.5 text-[11px] text-slate-400">
          <ShieldCheck className="w-4 h-4 text-[#39FF14] shrink-0 mt-0.5" />
          <span>
            Role-based access control enforced server-side. Parents can view only their linked
            child’s records.
          </span>
        </div>
      </div>

      <p className="text-center text-xs text-slate-500">
        {INSTITUTE_INFO.name} · {INSTITUTE_INFO.addressLine1} · {INSTITUTE_INFO.phone}
      </p>
    </div>
  );
}
