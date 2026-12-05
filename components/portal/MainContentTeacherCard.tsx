'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, UserCheck, AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';

interface TeacherAccountRow {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  isMainContentTeacher: boolean;
  subjects: string[];
  classesTaught: string[];
}

interface CurrentMainTeacher {
  id: number;
  fullName: string;
  email: string;
  phone?: string | null;
}

export function MainContentTeacherCard({
  apiFetch,
  onChanged,
}: {
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onChanged?: () => Promise<void>;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [current, setCurrent] = useState<CurrentMainTeacher | null>(null);
  const [teachers, setTeachers] = useState<TeacherAccountRow[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const fetchConfig = useCallback(async () => {
    try {
      const res = await apiFetch('/api/admin/main-content-teacher');
      if (!res.ok) return;
      const data = await res.json();
      setCurrent(data.mainContentTeacher ?? null);
      setTeachers(data.teacherAccounts ?? []);
      setSelectedId(data.mainContentTeacher ? String(data.mainContentTeacher.id) : '');
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    await fetchConfig();
  }, [fetchConfig]);

  useEffect(() => {
    void fetchConfig();
  }, [fetchConfig]);

  const handleAssign = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const teacherUserId = selectedId ? Number(selectedId) : null;
      const res = await apiFetch('/api/admin/main-content-teacher', {
        method: 'POST',
        body: JSON.stringify({ teacherUserId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({
          type: 'err',
          text: data.error || 'Could not update Main Content Teacher.',
        });
      } else {
        setCurrent(data.mainContentTeacher ?? null);
        setStatusMsg({
          type: 'ok',
          text: data.mainContentTeacher
            ? `${data.mainContentTeacher.fullName} is now the designated Main Content Teacher. All other teachers have read-only access.`
            : 'Main Content Teacher designation cleared. Only Admin can upload content until reassigned.',
        });
        await loadConfig();
        if (onChanged) await onChanged();
      }
    } catch {
      setStatusMsg({ type: 'err', text: 'Network error while updating designation.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl bg-[#0B1224] border border-[#00D4FF]/35 p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#00D4FF]">
            <ShieldCheck className="w-4 h-4" />
            <span>Centralized Content Governance</span>
          </div>
          <h3 className="font-display text-base font-bold text-white">
            Designated Main Content Teacher
          </h3>
          <p className="text-xs text-slate-400 max-w-2xl">
            Only this ONE designated teacher (and Admin for emergency moderation) can upload,
            publish, edit, replace, or delete Teacher Notes, Institute PDFs, Worksheets, Homework,
            and Practice Questions. All other faculty accounts have read-only access.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadConfig()}
          disabled={loading}
          className="p-2 rounded-lg border border-slate-800 bg-[#060B18] text-slate-400 hover:text-[#00D4FF] hover:border-[#00D4FF]"
          title="Refresh teacher accounts"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="rounded-lg bg-[#060B18] border border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <UserCheck
            className={`w-5 h-5 shrink-0 ${current ? 'text-[#39FF14]' : 'text-amber-400'}`}
          />
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-wider text-slate-500">
              Currently Assigned
            </div>
            {current ? (
              <div className="text-sm font-bold text-white truncate">
                {current.fullName}{' '}
                <span className="font-mono text-xs font-normal text-[#39FF14]">
                  ({current.email})
                </span>
              </div>
            ) : (
              <div className="text-xs font-semibold text-amber-300">
                No Main Content Teacher assigned yet — select a teacher account below.
              </div>
            )}
          </div>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`rounded-lg border px-3.5 py-2.5 text-xs flex items-center gap-2 ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-950/60 border-[#39FF14]/45 text-emerald-200'
              : 'bg-rose-950/60 border-rose-700/60 text-rose-200'
          }`}
        >
          {statusMsg.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-[#39FF14] shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          disabled={loading || saving}
          className="flex-1 rounded-lg bg-[#060B18] border border-slate-800 px-3.5 py-2.5 text-xs text-white focus:border-[#00D4FF] focus:outline-none min-h-[42px]"
        >
          <option value="">— None (Admin-only upload mode) —</option>
          {teachers
            .filter((t) => t.isActive)
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName} ({t.email})
                {t.subjects.length > 0 ? ` · ${t.subjects.join(', ')}` : ''}
                {t.isMainContentTeacher ? ' [Current]' : ''}
              </option>
            ))}
        </select>

        <button
          type="button"
          disabled={loading || saving}
          onClick={handleAssign}
          className="px-5 py-2.5 rounded-lg bg-[#00D4FF] text-[#050914] text-xs font-bold hover:bg-[#3CE1FF] disabled:opacity-60 min-h-[42px] whitespace-nowrap"
        >
          {saving ? 'Updating...' : 'Assign Main Content Teacher'}
        </button>
      </div>

      {!loading && teachers.filter((t) => t.isActive).length === 0 && (
        <p className="text-[11px] text-amber-300">
          No active Teacher login accounts exist yet. Create a Teacher account in Users &amp; Roles
          first, then assign them here.
        </p>
      )}
    </div>
  );
}
