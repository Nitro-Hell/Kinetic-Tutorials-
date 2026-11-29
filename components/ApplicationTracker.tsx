'use client';

import React, { useState } from 'react';
import { Search, ShieldCheck, AlertCircle, Clock } from 'lucide-react';

interface TrackedApplication {
  referenceCode: string;
  applicantMasked: string;
  desiredCourse: string;
  currentClass: string;
  status: string;
  submittedAt: string;
  updatedAt: string;
  reviewHistory: Array<{ date: string; status: string; note: string }>;
}

export function ApplicationTracker() {
  const [referenceCode, setReferenceCode] = useState('');
  const [verificationValue, setVerificationValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackedApplication | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch('/api/admissions/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ referenceCode, verificationValue }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Application not found or verification failed.');
      } else {
        setResult(data.application);
      }
    } catch {
      setError('Unable to reach server. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleTrack} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Application Reference Code
            </label>
            <input
              type="text"
              required
              value={referenceCode}
              onChange={(e) => setReferenceCode(e.target.value)}
              placeholder="e.g. KT-2026-A1B2C3D4"
              className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3.5 py-2.5 text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00D4FF]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              6-Digit Security PIN (or Last 4 Phone Digits)
            </label>
            <input
              type="password"
              required
              value={verificationValue}
              onChange={(e) => setVerificationValue(e.target.value)}
              placeholder="PIN or last 4 digits"
              className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3.5 py-2.5 text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00D4FF]"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-[#39FF14] shrink-0" />
            <span>Dual verification protects private student information.</span>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#00D4FF] text-[#060B18] text-sm font-bold hover:bg-[#3CE1FF] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <Search className="w-4 h-4" />
            {loading ? 'Checking...' : 'Check Status'}
          </button>
        </div>
      </form>

      {error && (
        <div className="flex items-start gap-2.5 rounded-lg bg-red-950/60 border border-red-700/60 p-3.5 text-xs text-red-200">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="rounded-xl bg-[#060B18] border border-slate-800 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <div className="font-mono text-xs text-slate-400">{result.referenceCode}</div>
              <h4 className="mt-1 text-base font-semibold text-white">{result.desiredCourse}</h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Applicant: {result.applicantMasked} · {result.currentClass}
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-400">Current Status</div>
              <div className="mt-0.5 text-sm font-semibold text-[#39FF14]">{result.status}</div>
            </div>
          </div>

          <div>
            <h5 className="text-xs font-semibold text-slate-300 mb-3">Review History</h5>
            <div className="space-y-3">
              {result.reviewHistory.map((item, idx) => (
                <div key={idx} className="flex items-start gap-3 text-xs">
                  <Clock className="w-3.5 h-3.5 text-[#00D4FF] mt-0.5 shrink-0" />
                  <div>
                    <div className="text-white font-medium">
                      {item.status}{' '}
                      <span className="text-slate-500 font-mono font-normal">
                        · {new Date(item.date).toLocaleDateString('en-IN')}
                      </span>
                    </div>
                    <p className="text-slate-400 mt-0.5">{item.note}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
