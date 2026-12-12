'use client';

import React, { useState } from 'react';
import { Trash2, ShieldAlert, MessageSquare, CheckCircle2, Database } from 'lucide-react';
import { SessionUser } from '../Providers';
import { MainContentTeacherCard } from './MainContentTeacherCard';

interface DoubtRow {
  id: number;
  studentName: string;
  studentClass: string;
  teacherName: string;
  subject: string;
  chapter: string;
  questionText: string;
  status: string;
  createdAt: string;
  responses: Array<{
    id: number;
    responderName: string;
    responderRole: string;
    message: string;
    createdAt: string;
  }>;
}

interface CmsRow {
  id: number;
  sectionType: string;
  title: string;
  subtitle: string | null;
  body: string;
  isPublished: boolean;
}

interface AnnouncementRow {
  id: number;
  title: string;
  body: string;
  category: string;
  targetRole: string;
  createdAt: string;
}

interface UserRow {
  id: number;
  email: string;
  fullName: string;
  role: string;
  permissions: string[];
  isMainContentTeacher?: boolean;
  isActive: boolean;
}

interface AuditRow {
  id: number;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | null;
  createdAt: string;
}

export function DoubtsPanel({
  user,
  doubts,
  teachers,
  apiFetch,
  onReload,
}: {
  user: SessionUser;
  doubts: DoubtRow[];
  teachers: Array<{ id: number; fullName: string }>;
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const canReply = user.role === 'teacher' || user.role === 'super_admin' || user.role === 'admin';
  const [subject, setSubject] = useState('Physics');
  const [chapter, setChapter] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [teacherId, setTeacherId] = useState(teachers[0]?.id ? String(teachers[0].id) : '');
  const [replyText, setReplyText] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState<string | null>(null);

  const handleSubmitDoubt = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/doubts', {
      method: 'POST',
      body: JSON.stringify({
        subject,
        chapter,
        questionText,
        assignedTeacherId: teacherId ? Number(teacherId) : null,
      }),
    });
    if (res.ok) {
      setMsg('Academic doubt sent to assigned faculty.');
      setChapter('');
      setQuestionText('');
      await onReload();
    }
  };

  const handleReply = async (doubtId: number, status: 'In Progress' | 'Resolved') => {
    const message = replyText[doubtId];
    if (!message?.trim()) return;
    const res = await apiFetch('/api/doubts', {
      method: 'POST',
      body: JSON.stringify({
        action: 'respond',
        doubtId,
        message,
        status,
      }),
    });
    if (res.ok) {
      setMsg('Teacher response recorded.');
      setReplyText((p) => ({ ...p, [doubtId]: '' }));
      await onReload();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Teacher-Supported Doubt Desk</h2>
        <p className="text-xs text-slate-400">
          Direct student-to-faculty doubt resolution with full response history. Answered strictly by real classroom teachers (no AI doubt solver).
        </p>
      </div>

      {msg && (
        <div className="rounded-lg bg-emerald-950/60 border border-emerald-700/60 px-4 py-2.5 text-xs text-emerald-200">
          {msg}
        </div>
      )}

      {user.role === 'student' && (
        <form
          onSubmit={handleSubmitDoubt}
          className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-3"
        >
          <h3 className="text-sm font-semibold text-white">Submit Academic Doubt</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
            <input required value={chapter} onChange={(e) => setChapter(e.target.value)} placeholder="Chapter" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
            <select value={teacherId} onChange={(e) => setTeacherId(e.target.value)} className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white">
              <option value="">Any Subject Teacher</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName}
                </option>
              ))}
            </select>
          </div>
          <textarea
            required
            rows={3}
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            placeholder="Describe your concept or numerical doubt clearly..."
            className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
          />
          <button type="submit" className="px-5 py-2 rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold">
            Send Doubt to Teacher
          </button>
        </form>
      )}

      <div className="space-y-4">
        {doubts.length === 0 ? (
          <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-8 text-center text-sm text-slate-400">
            No doubts submitted yet.
          </div>
        ) : (
          doubts.map((d) => (
            <div key={d.id} className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-[#00D4FF]">
                  {d.subject} · {d.chapter} · {d.studentName} ({d.studentClass})
                </div>
                <span
                  className={
                    d.status === 'Resolved' ? 'text-[#39FF14] font-semibold' : 'text-amber-400 font-semibold'
                  }
                >
                  {d.status}
                </span>
              </div>
              <p className="text-sm text-white">{d.questionText}</p>

              {d.responses.length > 0 && (
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  {d.responses.map((r) => (
                    <div key={r.id} className="rounded-lg bg-[#060B18] border border-slate-800 p-3 text-xs">
                      <div className="flex items-center gap-2 text-[#39FF14] font-semibold">
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{r.responderName}</span>
                        <span className="text-slate-500 font-normal">({r.responderRole})</span>
                      </div>
                      <p className="mt-1 text-slate-200">{r.message}</p>
                    </div>
                  ))}
                </div>
              )}

              {canReply && (
                <div className="pt-3 border-t border-slate-800 flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={replyText[d.id] ?? ''}
                    onChange={(e) => setReplyText((p) => ({ ...p, [d.id]: e.target.value }))}
                    placeholder="Write faculty explanation..."
                    className="flex-1 min-w-[200px] rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleReply(d.id, 'Resolved')}
                    className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#060B18] text-xs font-bold"
                  >
                    Reply &amp; Resolve
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function CmsAndAnnouncementsPanel({
  mode,
  user,
  content,
  announcements,
  apiFetch,
  onReload,
}: {
  mode: 'cms' | 'announcements';
  user: SessionUser;
  content: CmsRow[];
  announcements: AnnouncementRow[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const [sectionType, setSectionType] = useState('results');
  const [title, setTitle] = useState('');
  const [titleHi, setTitleHi] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [body, setBody] = useState('');
  const [bodyHi, setBodyHi] = useState('');

  const [annCategory, setAnnCategory] = useState('General');
  const [annPriority, setAnnPriority] = useState<'Normal' | 'Important' | 'Urgent'>('Normal');
  const [annRole, setAnnRole] = useState('all');
  const [annFileName, setAnnFileName] = useState('');
  const [annFileMime, setAnnFileMime] = useState('');
  const [annFileData, setAnnFileData] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const handleAnnFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setMsg('Attachment exceeds 4 MB limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAnnFileName(file.name);
      setAnnFileMime(file.type || 'application/pdf');
      setAnnFileData(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCms = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/cms', {
      method: 'POST',
      body: JSON.stringify({
        sectionType,
        title,
        titleHi,
        subtitle,
        body,
        bodyHi,
        isPublished: true,
      }),
    });
    if (res.ok) {
      setMsg('Published to public website immediately.');
      setTitle('');
      setTitleHi('');
      setSubtitle('');
      setBody('');
      setBodyHi('');
      await onReload();
    }
  };

  const handleDeleteCms = async (id: number) => {
    const res = await apiFetch(`/api/cms?id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      await onReload();
    }
  };

  const handleSaveAnn = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/cms', {
      method: 'POST',
      body: JSON.stringify({
        resource: 'announcement',
        title,
        titleHi,
        body,
        bodyHi,
        category: annCategory,
        priority: annPriority,
        targetRole: annRole,
        attachmentName: annFileName || null,
        attachmentMime: annFileMime || null,
        attachmentData: annFileData || null,
      }),
    });
    if (res.ok) {
      setMsg('Internal announcement posted.');
      setTitle('');
      setBody('');
      setAnnFileName('');
      setAnnFileMime('');
      setAnnFileData('');
      await onReload();
    }
  };

  if (mode === 'announcements') {
    const canPost = user.role === 'super_admin' || user.role === 'admin' || user.role === 'teacher';
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Announcements &amp; Communication</h2>
          <p className="text-xs text-slate-400">
            Internal notices for batches, parents, students, and faculty. External WhatsApp/SMS/Email stay explicitly inactive until configured.
          </p>
        </div>

        {msg && (
          <div className="rounded-lg bg-emerald-950/60 border border-emerald-700/60 px-4 py-2.5 text-xs text-emerald-200">
            {msg}
          </div>
        )}

        {canPost && (
          <form
            onSubmit={handleSaveAnn}
            className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Announcement Title" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
              <select value={annCategory} onChange={(e) => setAnnCategory(e.target.value)} className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white">
                {['General', 'Class', 'Batch', 'Teacher', 'Examination', 'Timetable', 'Homework', 'Admission', 'Fee'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select value={annPriority} onChange={(e) => setAnnPriority(e.target.value as 'Normal' | 'Important' | 'Urgent')} className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white">
                <option value="Normal">Priority: Normal</option>
                <option value="Important">Priority: Important</option>
                <option value="Urgent">Priority: Urgent</option>
              </select>
              <select value={annRole} onChange={(e) => setAnnRole(e.target.value)} className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white">
                <option value="all">Public &amp; All Roles</option>
                <option value="student">Students Only</option>
                <option value="parent">Parents Only</option>
                <option value="teacher">Teachers Only</option>
              </select>
            </div>
            <textarea required rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Notice message..." className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 rounded-lg bg-[#060B18] border border-dashed border-slate-700 px-3 py-2 text-xs text-slate-300 cursor-pointer">
                <span className="truncate max-w-[240px]">
                  {annFileName || 'Optional PDF / Image Attachment (max 4 MB)'}
                </span>
                <input type="file" accept=".pdf,image/png,image/jpeg" onChange={handleAnnFile} className="hidden" />
              </label>
              <button type="submit" className="px-5 py-2 rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold">
                Post Announcement
              </button>
            </div>
          </form>
        )}

        <div className="space-y-3">
          {announcements.map((a) => (
            <div key={a.id} className="rounded-xl bg-[#0B1224] border border-slate-800 p-4">
              <div className="text-xs text-[#00D4FF]">
                {a.category} · Audience: {a.targetRole} · {new Date(a.createdAt).toLocaleDateString('en-IN')}
              </div>
              <h3 className="mt-1 text-sm font-bold text-white">{a.title}</h3>
              <p className="mt-1 text-xs text-slate-300">{a.body}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Website Content Management (CMS)</h2>
        <p className="text-xs text-slate-400">
          Publish verified Results, Achievements, Testimonials, Blog posts, Events, Scholarships, Careers, Gallery, and FAQs to the public website.
        </p>
      </div>

      {msg && (
        <div className="rounded-lg bg-emerald-950/60 border border-emerald-700/60 px-4 py-2.5 text-xs text-emerald-200">
          {msg}
        </div>
      )}

      <form
        onSubmit={handleSaveCms}
        className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select value={sectionType} onChange={(e) => setSectionType(e.target.value)} className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white">
            {['results', 'achievements', 'testimonials', 'blog', 'events', 'scholarships', 'careers', 'gallery', 'faq'].map((s) => (
              <option key={s} value={s}>{s.toUpperCase()}</option>
            ))}
          </select>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title (English)" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
          <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="Subtitle / Attribution" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <textarea required rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Content Body (English)" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
          <textarea rows={3} value={bodyHi} onChange={(e) => setBodyHi(e.target.value)} placeholder="Hindi Translation (Optional)" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
        </div>
        <button type="submit" className="px-5 py-2 rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold">
          Publish to Public Website
        </button>
      </form>

      <div className="space-y-2.5">
        {content.map((item) => (
          <div
            key={item.id}
            className="rounded-xl bg-[#0B1224] border border-slate-800 p-4 flex items-start justify-between gap-4"
          >
            <div>
              <div className="text-xs font-mono text-[#39FF14]">
                {item.sectionType.toUpperCase()} {item.subtitle ? `· ${item.subtitle}` : ''}
              </div>
              <h3 className="mt-1 text-sm font-bold text-white">{item.title}</h3>
              <p className="mt-1 text-xs text-slate-400 line-clamp-2">{item.body}</p>
            </div>
            <button
              type="button"
              onClick={() => handleDeleteCms(item.id)}
              className="p-2 text-slate-400 hover:text-rose-400 shrink-0"
              aria-label="Delete CMS item"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function UsersAndAuditPanel({
  mode,
  users,
  availablePermissions,
  audits,
  students,
  apiFetch,
  onReload,
}: {
  mode: 'users' | 'audit';
  users: UserRow[];
  availablePermissions: string[];
  audits: AuditRow[];
  students: Array<{ id: number; fullName: string; rollNumber: string }>;
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'teacher' | 'student' | 'parent'>('teacher');
  const [perms, setPerms] = useState<string[]>(['admissions', 'students', 'fees', 'attendance']);
  const [makeMainContentTeacher, setMakeMainContentTeacher] = useState(false);
  const [linkedStudentId, setLinkedStudentId] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [demoInfo, setDemoInfo] = useState<Record<string, string> | null>(null);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await apiFetch('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({
        fullName,
        email,
        phone,
        password,
        role,
        permissions: role === 'admin' ? perms : [],
        isMainContentTeacher: role === 'teacher' ? makeMainContentTeacher : false,
        linkedStudentId: role === 'parent' && linkedStudentId ? Number(linkedStudentId) : undefined,
        isPublicVerified: role === 'teacher',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || 'Could not create account.');
    } else {
      setMsg(
        `Account created for ${data.user.email} (${data.user.role}${data.user.isMainContentTeacher ? ' · Main Content Teacher' : ''}).`
      );
      setFullName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setMakeMainContentTeacher(false);
      await onReload();
    }
  };

  const handleSeedDemo = async () => {
    const res = await apiFetch('/api/cms', {
      method: 'POST',
      body: JSON.stringify({ resource: 'seed_demo_records' }),
    });
    const data = await res.json();
    if (res.ok) {
      setDemoInfo(data.demoCredentials);
      await onReload();
    }
  };

  if (mode === 'audit') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Audit Logs &amp; System Configuration</h2>
            <p className="text-xs text-slate-400">
              Immutable trail of administrative, financial, admission, and examination mutations, plus external provider readiness.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSeedDemo}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#39FF14]/60 bg-[#39FF14]/10 text-[#39FF14] text-xs font-semibold hover:bg-[#39FF14] hover:text-[#060B18] transition-colors"
          >
            <Database className="w-3.5 h-3.5" />
            Load Clearly Labelled Sample Records
          </button>
        </div>

        {demoInfo && (
          <div className="rounded-xl bg-[#0B1224] border border-[#39FF14]/50 p-5 text-xs space-y-2">
            <div className="font-semibold text-[#39FF14] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              Sample Demonstration Accounts Loaded (Password: {demoInfo.passwordForAllDemoAccounts})
            </div>
            <p className="font-mono text-slate-200">
              Teacher: {demoInfo.teacher} · Student: {demoInfo.student} · Parent: {demoInfo.parent}
            </p>
          </div>
        )}

        {/* External Provider Configuration Screen (Honest Readiness Status) */}
        <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldAlert className="w-4 h-4 text-[#00D4FF]" />
            External Communication Integrations (Configuration Required)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="rounded-lg bg-[#060B18] border border-slate-800 p-4 space-y-1">
              <div className="font-semibold text-white">WhatsApp Business API</div>
              <div className="text-amber-400">Not Configured</div>
              <p className="text-slate-400">Set WHATSAPP_API_TOKEN &amp; WHATSAPP_PHONE_NUMBER_ID in server secrets to activate.</p>
            </div>
            <div className="rounded-lg bg-[#060B18] border border-slate-800 p-4 space-y-1">
              <div className="font-semibold text-white">Transactional Email (SMTP)</div>
              <div className="text-amber-400">Not Configured</div>
              <p className="text-slate-400">Set SMTP_HOST, SMTP_USER &amp; SMTP_PASS to activate automated email alerts.</p>
            </div>
            <div className="rounded-lg bg-[#060B18] border border-slate-800 p-4 space-y-1">
              <div className="font-semibold text-white">SMS / DLT OTP Provider</div>
              <div className="text-amber-400">Not Configured</div>
              <p className="text-slate-400">
                Set SENT_API_KEY and SENT_TEMPLATE_ID in server secrets to send OTP codes by SMS.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-[#0B1224] border border-slate-800 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-3 px-4 font-medium">Timestamp</th>
                <th className="py-3 px-4 font-medium">Actor</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Action</th>
                <th className="py-3 px-4 font-medium">Entity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {audits.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 px-4 font-mono text-slate-400">
                    {new Date(log.createdAt).toLocaleString('en-IN')}
                  </td>
                  <td className="py-2.5 px-4 text-white">{log.actorEmail}</td>
                  <td className="py-2.5 px-4 text-[#00D4FF]">{log.actorRole}</td>
                  <td className="py-2.5 px-4 font-mono text-[#39FF14]">{log.action}</td>
                  <td className="py-2.5 px-4 text-slate-300">
                    {log.entityType} {log.entityId ? `#${log.entityId}` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Users, Roles &amp; Permissions</h2>
        <p className="text-xs text-slate-400">
          Issue Individual Administrator, Teacher, Student, and Parent login accounts with scrypt-hashed passwords and granular permission scopes.
        </p>
      </div>

      <MainContentTeacherCard apiFetch={apiFetch} onChanged={onReload} />

      {msg && (
        <div className="rounded-lg bg-emerald-950/60 border border-emerald-700/60 px-4 py-2.5 text-xs text-emerald-200">
          {msg}
        </div>
      )}

      <form
        onSubmit={handleCreateUser}
        className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-4"
      >
        <h3 className="text-sm font-semibold text-white">Create Portal Account</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email Address" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
          <input required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Initial Password (min 8)" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
          <select value={role} onChange={(e) => setRole(e.target.value as 'admin' | 'teacher' | 'student' | 'parent')} className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white">
            <option value="admin">Administrator</option>
            <option value="teacher">Teacher</option>
            <option value="student">Student</option>
            <option value="parent">Parent</option>
          </select>
        </div>

        {role === 'teacher' && (
          <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={makeMainContentTeacher}
              onChange={(e) => setMakeMainContentTeacher(e.target.checked)}
            />
            <span>
              Assign as designated <strong className="text-[#39FF14]">Main Content Teacher</strong>{' '}
              (replaces any previous holder)
            </span>
          </label>
        )}

        {role === 'admin' && (
          <div className="space-y-1.5">
            <div className="text-xs text-slate-400">Assign Administrator Permissions:</div>
            <div className="flex flex-wrap gap-3">
              {availablePermissions.map((p) => (
                <label key={p} className="flex items-center gap-1.5 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={perms.includes(p)}
                    onChange={(e) =>
                      setPerms((prev) => (e.target.checked ? [...prev, p] : prev.filter((x) => x !== p)))
                    }
                  />
                  <span>{p}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {role === 'parent' && (
          <div>
            <select value={linkedStudentId} onChange={(e) => setLinkedStudentId(e.target.value)} className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white">
              <option value="">Link to Student Child Profile</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.rollNumber})
                </option>
              ))}
            </select>
          </div>
        )}

        <button type="submit" className="px-5 py-2 rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold">
          Create Account
        </button>
      </form>

      <div className="rounded-xl bg-[#0B1224] border border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-3 px-4 font-medium">Name</th>
              <th className="py-3 px-4 font-medium">Email</th>
              <th className="py-3 px-4 font-medium">Role</th>
              <th className="py-3 px-4 font-medium">Permissions</th>
              <th className="py-3 px-4 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="py-3 px-4 font-medium text-white">
                  <span>{u.fullName}</span>
                  {u.isMainContentTeacher && (
                    <span className="ml-2 inline-block px-2 py-0.5 rounded bg-[#39FF14]/15 border border-[#39FF14]/40 text-[10px] font-bold text-[#39FF14]">
                      Main Content Teacher
                    </span>
                  )}
                </td>
                <td className="py-3 px-4 font-mono text-slate-300">{u.email}</td>
                <td className="py-3 px-4 text-[#00D4FF] font-semibold">{u.role}</td>
                <td className="py-3 px-4 text-slate-400">
                  {u.role === 'super_admin'
                    ? 'Full Control'
                    : u.isMainContentTeacher
                      ? 'Central Content Upload, Edit & Delete'
                      : u.role === 'teacher'
                        ? 'Read-Only Content Access'
                        : u.permissions.join(', ') || 'Role Default'}
                </td>
                <td className="py-3 px-4 text-[#39FF14]">{u.isActive ? 'Active' : 'Disabled'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
