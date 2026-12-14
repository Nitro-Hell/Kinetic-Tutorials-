'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Lock,
  Mail,
  Smartphone,
  AlertCircle,
  ShieldCheck,
  ArrowLeft,
  CheckCircle2,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { KineticLogo } from '../KineticLogo';
import { useAuth, useLang } from '../Providers';
import { INSTITUTE_INFO } from '@/src/lib/i18n';

interface PortalLoginViewProps {
  defaultTab?: 'otp' | 'google' | 'email';
  studentMode?: boolean;
}

export function PortalLoginView({ defaultTab = 'otp', studentMode = false }: PortalLoginViewProps) {
  const { signInWithGoogle, signInWithEmail, signInWithOtpToken } = useAuth();
  const { lang, setLang, t } = useLang();
  const [tab, setTab] = useState<'otp' | 'google' | 'email'>(defaultTab);

  // Email/Password state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Student Mobile OTP state
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [maskedPhone, setMaskedPhone] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [smsIssue, setSmsIssue] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Countdown timer for OTP resend cooldown
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleGoogle = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
      const rawMessage = err instanceof Error ? err.message : '';
      if (code === 'auth/unauthorized-domain' || rawMessage.includes('auth/unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setError(
          `Google Sign-In is blocked for "${host}". Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (code === 'auth/popup-blocked' || rawMessage.includes('auth/popup-blocked')) {
        setError('Google Sign-In popup was blocked by your browser. Allow popups for this site and try again.');
      } else if (code === 'auth/popup-closed-by-user' || rawMessage.includes('auth/popup-closed-by-user')) {
        setError('Google Sign-In popup was closed before finishing. Please try again.');
      } else {
        setError(rawMessage || 'Google Sign-In was canceled or failed.');
      }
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

  const parseJsonResponse = async (res: Response) => {
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return null;
    }
    try {
      return await res.json();
    } catch {
      return null;
    }
  };

  const handleRequestOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setBusy(true);
    setError(null);
    setInfoMsg(null);
    setSmsIssue(null);
    try {
      const res = await fetch('/api/auth/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phone.trim() }),
      });
      const data = await parseJsonResponse(res);
      if (!res.ok) {
        if (typeof data?.retryAfterSeconds === 'number') {
          setCooldown(data.retryAfterSeconds);
        }
        setSmsIssue(
          data?.smsError
            ? `SMS provider ${data.provider || ''} rejected the send: ${data.smsError}`.trim()
            : null
        );
        setError(
          data?.error ||
            (res.status === 503
              ? 'Database is not configured on this deployment.'
              : `Unable to send OTP (HTTP ${res.status}).`)
        );
      } else if (data) {
        setOtpSent(true);
        setMaskedPhone(data.maskedPhone || phone);
        setCooldown(data.cooldownSeconds ?? 60);
        setPreviewOtp(data.deliveryMode === 'preview' && data.previewOtp ? data.previewOtp : null);
        setSmsIssue(data.smsConfigIssue || null);
        setInfoMsg(
          lang === 'hi'
            ? `सत्यापन कोड ${data.maskedPhone} पर जारी किया गया है।`
            : `Verification code issued for ${data.maskedPhone}.`
        );
      } else {
        setError('Unexpected response from OTP service. Please try again.');
      }
    } catch {
      setError('Could not reach the OTP service. Please check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phone.trim(), otp: otp.trim() }),
      });
      const data = await parseJsonResponse(res);
      if (!res.ok) {
        setError(
          data?.error ||
            (res.status === 503
              ? 'Database is not configured on this deployment.'
              : `OTP verification failed (HTTP ${res.status}).`)
        );
      } else if (data?.token) {
        const ok = await signInWithOtpToken(data.token);
        if (!ok) {
          setError('Session initialization failed. Please try again.');
        }
      } else {
        setError('Unexpected response from OTP verification service.');
      }
    } catch {
      setError('Could not reach the OTP verification service. Please check your connection.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050914] text-slate-100 flex flex-col justify-between px-4 py-8 relative overflow-hidden">
      <div
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[540px] h-[340px] rounded-full opacity-20 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(0,212,255,0.45) 0%, rgba(57,255,20,0.18) 55%, transparent 75%)',
        }}
      />

      <div className="max-w-7xl w-full mx-auto flex items-center justify-between relative z-10">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-[#00D4FF] transition-colors min-h-[40px]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Kinetic Tutorials
        </Link>
        <button
          type="button"
          onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
          className="px-3.5 py-2 rounded-lg border border-slate-800 bg-[#0B1224] text-xs font-medium text-slate-200 hover:border-[#00D4FF] min-h-[40px]"
        >
          {lang === 'en' ? 'हिन्दी' : 'English'}
        </button>
      </div>

      <div className="max-w-md w-full mx-auto my-8 rounded-2xl bg-[#0B1224]/95 backdrop-blur-xl border border-[#00D4FF]/25 p-6 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.65)] relative z-10">
        <div className="flex flex-col items-center text-center mb-6">
          <KineticLogo size="md" />
          <h1 className="mt-4 font-display text-2xl font-bold text-white">
            {studentMode ? t('sdPortalTitle') : 'Academic Management Portal'}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {studentMode
              ? t('sdOtpSub')
              : 'Student Mobile OTP · Owner · Admin · Teacher · Parent Access'}
          </p>
        </div>

        {/* Auth Method Selector */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#060B18] border border-slate-800 mb-6">
          <button
            type="button"
            onClick={() => {
              setTab('otp');
              setError(null);
            }}
            className={`py-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              tab === 'otp'
                ? 'bg-[#00D4FF] text-[#050914] shadow-[0_0_16px_rgba(0,212,255,0.4)]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Mobile OTP
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('email');
              setError(null);
            }}
            className={`py-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              tab === 'email'
                ? 'bg-[#00D4FF] text-[#050914] shadow-[0_0_16px_rgba(0,212,255,0.4)]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Email &amp; Pass
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('google');
              setError(null);
            }}
            className={`py-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              tab === 'google'
                ? 'bg-[#00D4FF] text-[#050914] shadow-[0_0_16px_rgba(0,212,255,0.4)]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Google
          </button>
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-rose-950/60 border border-rose-700/60 p-3.5 text-xs text-rose-200">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {infoMsg && !error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-emerald-950/50 border border-[#39FF14]/40 p-3.5 text-xs text-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-[#39FF14] shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {smsIssue && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-amber-950/50 border border-amber-600/50 p-3.5 text-xs text-amber-200">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              <span className="font-semibold">SMS not delivered:</span> {smsIssue}
            </span>
          </div>
        )}

        {tab === 'otp' && (
          <div className="space-y-4">
            {!otpSent ? (
              <form onSubmit={handleRequestOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {t('sdOtpPhoneLabel')}
                  </label>
                  <div className="relative">
                    <Smartphone className="w-4 h-4 text-[#00D4FF] absolute left-3.5 top-3.5" />
                    <input
                      type="tel"
                      inputMode="numeric"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 98684 95689"
                      className="w-full rounded-xl bg-[#060B18] border border-slate-800 pl-10 pr-3.5 py-3 text-sm font-mono text-white focus:outline-none focus:border-[#00D4FF] min-h-[46px]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy || cooldown > 0}
                  className="w-full py-3 px-4 rounded-xl bg-[#00D4FF] text-[#050914] text-sm font-bold hover:bg-[#3CE1FF] disabled:opacity-60 transition-all shadow-[0_0_20px_rgba(0,212,255,0.3)] min-h-[46px]"
                >
                  {busy
                    ? 'Sending OTP...'
                    : cooldown > 0
                      ? `${t('sdOtpResendIn')} ${cooldown}s`
                      : t('sdOtpSendBtn')}
                </button>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Use the mobile number saved on your Kinetic Tutorials account: students get their
                  own dashboard, and owner, admin, teacher and parent numbers open the portal for
                  that role. Ask the institute office if your number needs to be added.
                </p>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                {previewOtp && (
                  <div className="rounded-xl bg-[#060B18] border border-[#39FF14]/40 p-3.5 text-xs space-y-1">
                    <div className="text-[#39FF14] font-semibold">
                      Verification Code (SMS Gateway Not Configured)
                    </div>
                    <p className="text-slate-300">
                      Use this server-issued OTP to verify:{' '}
                      <span className="font-mono text-base font-bold text-white tracking-widest ml-1">
                        {previewOtp}
                      </span>
                    </p>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-slate-300">
                      {t('sdOtpCodeLabel')} ({maskedPhone})
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setOtpSent(false);
                        setOtp('');
                        setPreviewOtp(null);
                        setInfoMsg(null);
                        setError(null);
                        setSmsIssue(null);
                      }}
                      className="text-[11px] text-[#00D4FF] hover:underline"
                    >
                      {t('sdOtpChangePhone')}
                    </button>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••••"
                    className="w-full rounded-xl bg-[#060B18] border border-slate-800 px-4 py-3 text-center text-xl font-mono tracking-[0.45em] text-white focus:outline-none focus:border-[#39FF14] min-h-[50px]"
                  />
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#00D4FF]" />
                      {t('sdOtpExpiresNotice')}
                    </span>
                    <button
                      type="button"
                      disabled={busy || cooldown > 0}
                      onClick={() => handleRequestOtp()}
                      className="inline-flex items-center gap-1 text-[#00D4FF] hover:text-[#3CE1FF] disabled:text-slate-500 font-medium"
                    >
                      <RefreshCw className="w-3 h-3" />
                      {cooldown > 0 ? `${t('sdOtpResendIn')} ${cooldown}s` : t('sdOtpResendNow')}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy || otp.length !== 6}
                  className="w-full py-3 px-4 rounded-xl bg-[#39FF14] text-[#050914] text-sm font-bold hover:bg-[#5CFF3E] disabled:opacity-60 transition-all shadow-[0_0_20px_rgba(57,255,20,0.3)] min-h-[46px]"
                >
                  {busy ? 'Verifying...' : t('sdOtpVerifyBtn')}
                </button>
              </form>
            )}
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
              className="w-full py-3 px-4 rounded-xl bg-[#00D4FF] text-[#060B18] text-sm font-bold hover:bg-[#3CE1FF] disabled:opacity-60 transition-colors min-h-[46px]"
            >
              {busy ? 'Signing in...' : 'Continue with Google Sign-In'}
            </button>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              On mobile, open this site directly in Chrome or Safari (not inside an in-app preview
              browser), or sign in using the <strong className="text-slate-200">Email &amp; Pass</strong>{' '}
              tab instead.
            </p>
          </div>
        )}

        {tab === 'email' && (
          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Registered Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="account@kinetic.local"
                  className="w-full rounded-xl bg-[#060B18] border border-slate-800 pl-10 pr-3.5 py-3 text-sm text-white focus:outline-none focus:border-[#00D4FF] min-h-[46px]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full rounded-xl bg-[#060B18] border border-slate-800 pl-10 pr-3.5 py-3 text-sm text-white focus:outline-none focus:border-[#00D4FF] min-h-[46px]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 px-4 rounded-xl bg-[#00D4FF] text-[#060B18] text-sm font-bold hover:bg-[#3CE1FF] disabled:opacity-60 transition-colors min-h-[46px]"
            >
              {busy ? 'Verifying...' : 'Sign In to Portal'}
            </button>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Staff, teacher, student, and parent credentials are issued by the Institute Owner from
              the Roles &amp; Permissions panel.
            </p>
          </form>
        )}

        <div className="mt-6 pt-5 border-t border-slate-800 flex items-start gap-2.5 text-[11px] text-slate-400">
          <ShieldCheck className="w-4 h-4 text-[#39FF14] shrink-0 mt-0.5" />
          <span>
            Role-based access control &amp; rate-limited OTP verification enforced server-side.
            Students can access only their own academic records.
          </span>
        </div>
      </div>

      <p className="text-center text-xs text-slate-500 relative z-10">
        {INSTITUTE_INFO.name} · {INSTITUTE_INFO.addressLine1} · {INSTITUTE_INFO.phone}
      </p>
    </div>
  );
}
