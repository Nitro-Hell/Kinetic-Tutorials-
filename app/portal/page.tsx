'use client';

import React from 'react';
import { useAuth } from '@/components/Providers';
import { PortalLoginView } from '@/components/portal/PortalLoginView';
import { PortalWorkspace } from '@/components/portal/PortalWorkspace';
import { StudentDashboard } from '@/components/student/StudentDashboard';

export default function PortalPage() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#060B18] text-slate-300 flex items-center justify-center text-sm">
        Verifying Kinetic Tutorials portal session...
      </div>
    );
  }

  if (!user) {
    return <PortalLoginView />;
  }

  if (user.role === 'student') {
    return <StudentDashboard />;
  }

  return <PortalWorkspace />;
}
