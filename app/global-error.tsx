'use client';

import React, { useEffect } from 'react';
import { RefreshCw, Home, Phone } from 'lucide-react';
import { INSTITUTE_INFO } from '@/src/lib/i18n';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Root application error:', error);
  }, [error]);

  return (
    <html lang="en" className="dark">
      <body className="bg-[#060B18] text-slate-100 antialiased min-h-screen flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-md rounded-2xl bg-[#0B1224] border border-slate-800 p-8 text-center space-y-6 shadow-2xl">
          <div className="space-y-2">
            <p className="font-mono text-xs uppercase tracking-widest text-[#00D4FF]">
              Kinetic Tutorials
            </p>
            <h1 className="text-2xl font-bold text-white">
              Unable to load page right now
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              A temporary server error occurred. Please retry or return to the homepage.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#00D4FF] text-[#060B18] text-sm font-bold hover:bg-[#3CE1FF] transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Try Again
            </button>
            <a
              href="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-700 bg-[#080E1E] text-sm font-semibold text-white hover:border-[#39FF14] hover:text-[#39FF14] transition-colors"
            >
              <Home className="w-4 h-4" />
              Return Home
            </a>
          </div>

          <div className="pt-4 border-t border-slate-800 text-xs text-slate-400">
            <a
              href={INSTITUTE_INFO.phoneHref}
              className="inline-flex items-center gap-1.5 font-mono text-slate-300 hover:text-[#39FF14]"
            >
              <Phone className="w-3.5 h-3.5 text-[#39FF14]" />
              {INSTITUTE_INFO.phone}
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
