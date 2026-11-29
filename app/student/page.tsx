'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/Providers';
import { PortalLoginView } from '@/components/portal/PortalLoginView';
import { StudentDashboard } from '@/components/student/StudentDashboard';

export default function StudentPortalPage() {
  const { user, loading, signOut } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050914] text-slate-300 flex items-center justify-center text-sm">
        Loading Kinetic Tutorials Student Dashboard...
      </div>
    );
  }

  if (!user) {
    return <PortalLoginView defaultTab="otp" studentMode />;
  }

  if (user.role !== 'student') {
    return (
      <div className="min-h-screen bg-[#050914] text-slate-100 flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-2xl bg-[#0B1224] border border-slate-800 p-7 text-center space-y-4">
          <h1 className="font-display text-xl font-bold text-white">
            Signed in as {user.role.replace('_', ' ')}
          </h1>
          <p className="text-xs text-slate-400 leading-relaxed">
            The Student Dashboard is restricted to registered student accounts. Open your staff or
            parent portal, or sign out to sign in with a registered student mobile number.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/portal"
              className="px-4 py-2.5 rounded-xl bg-[#00D4FF] text-[#050914] text-xs font-bold"
            >
              Open Management Portal
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="px-4 py-2.5 rounded-xl border border-slate-700 text-xs font-semibold text-slate-200 hover:border-rose-500"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <StudentDashboard />;
}
