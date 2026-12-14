'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  ClipboardList,
  Users,
  GraduationCap,
  BookOpen,
  IndianRupee,
  CalendarCheck,
  Clock,
  FileText,
  NotebookPen,
  Award,
  BarChart3,
  MessageCircleQuestion,
  Megaphone,
  Globe,
  Shield,
  ScrollText,
  LogOut,
  Menu,
  X,
  Languages,
  ArrowUpRight,
  ArrowRight,
  AlertTriangle,
  CalendarDays,
} from 'lucide-react';
import { KineticLogo } from '../KineticLogo';
import { useAuth, useLang } from '../Providers';
import { OfflineIndicator } from '../OfflineIndicator';
import { AdmissionsPanel, FeesPanel } from './FeesAndAdmissionsTab';
import {
  AttendancePanel,
  MaterialsAndHomeworkPanel,
  TimetablePanel,
} from './AcademicsTab';
import { ExamsAndAnalyticsPanel } from './ExamsAndAnalyticsTab';
import {
  CmsAndAnnouncementsPanel,
  DoubtsPanel,
  UsersAndAuditPanel,
} from './DoubtsAndCmsTab';
import { StudentsBatchesPanel } from './StudentsBatchesTab';

type TabId =
  | 'overview'
  | 'admissions'
  | 'students'
  | 'teachers'
  | 'courses'
  | 'fees'
  | 'attendance'
  | 'timetable'
  | 'materials'
  | 'homework'
  | 'exams'
  | 'analytics'
  | 'doubts'
  | 'announcements'
  | 'cms'
  | 'users'
  | 'audit';

type NavItem = {
  id: TabId;
  label: string;
  icon: React.ReactNode;
  group: string;
  badge?: number;
};

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const METRIC_CARD =
  'rounded-xl bg-[#0B1224] border border-slate-800 p-5 transition-colors hover:border-[#00D4FF]/40 hover:bg-[#0C1529]';

function NavList({
  items,
  activeTab,
  onSelect,
  showGroups,
}: {
  items: NavItem[];
  activeTab: TabId;
  onSelect: (id: TabId) => void;
  showGroups: boolean;
}) {
  return (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
      {items.map((item, idx) => (
        <React.Fragment key={item.id}>
          {showGroups && item.group !== items[idx - 1]?.group && (
            <div className="px-3 pb-1.5 pt-4 text-[10px] font-mono uppercase tracking-[0.18em] text-slate-500">
              {item.group}
            </div>
          )}
          <button
            type="button"
            onClick={() => onSelect(item.id)}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors text-left ${
              activeTab === item.id
                ? 'bg-[#00D4FF]/15 text-[#00D4FF] border border-[#00D4FF]/30'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            {item.icon}
            <span className="truncate flex-1">{item.label}</span>
            {item.badge ? (
              <span className="min-w-5 h-5 px-1.5 rounded-md bg-[#00D4FF]/15 border border-[#00D4FF]/30 font-mono text-[10px] font-bold text-[#00D4FF] flex items-center justify-center tabular-nums">
                {item.badge}
              </span>
            ) : null}
          </button>
        </React.Fragment>
      ))}
    </nav>
  );
}

export function PortalWorkspace() {
  const { user, signOut, apiFetch, refreshProfile } = useAuth();
  const { lang, setLang, t } = useLang();
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // Live backend state
  const [overview, setOverview] = useState<Record<string, unknown>>({});
  const [admissions, setAdmissions] = useState<never[]>([]);
  const [students, setStudents] = useState<never[]>([]);
  const [teachers, setTeachers] = useState<never[]>([]);
  const [courses, setCourses] = useState<never[]>([]);
  const [batches, setBatches] = useState<never[]>([]);
  const [feeRecords, setFeeRecords] = useState<never[]>([]);
  const [feeTx, setFeeTx] = useState<never[]>([]);
  const [attendance, setAttendance] = useState<never[]>([]);
  const [timetables, setTimetables] = useState<never[]>([]);
  const [materials, setMaterials] = useState<never[]>([]);
  const [assignments, setAssignments] = useState<never[]>([]);
  const [submissions, setSubmissions] = useState<never[]>([]);
  const [mainContentTeacher, setMainContentTeacher] = useState<{
    id: number;
    fullName: string;
    email: string;
  } | null>(null);
  const [questions, setQuestions] = useState<never[]>([]);
  const [examinations, setExaminations] = useState<never[]>([]);
  const [results, setResults] = useState<never[]>([]);
  const [doubts, setDoubts] = useState<never[]>([]);
  const [doubtTeachers, setDoubtTeachers] = useState<never[]>([]);
  const [cmsItems, setCmsItems] = useState<never[]>([]);
  const [announcements, setAnnouncements] = useState<never[]>([]);
  const [usersList, setUsersList] = useState<never[]>([]);
  const [availablePerms, setAvailablePerms] = useState<string[]>([]);

  const fetchWorkspaceData = useCallback(async () => {
    if (!user) return;
    try {
      const safeJson = async (url: string) => {
        const res = await apiFetch(url);
        if (!res.ok) return null;
        return res.json();
      };

      const isAdminLike = user.role === 'super_admin' || user.role === 'admin';
      const isStaff = isAdminLike || user.role === 'teacher';

      const [
        ovData,
        coursesData,
        acadData,
        examData,
        doubtData,
        cmsData,
        feeData,
        stuData,
        admData,
        usrData,
      ] = await Promise.all([
        safeJson('/api/admin/overview'),
        safeJson('/api/courses'),
        safeJson('/api/academics'),
        safeJson('/api/exams'),
        safeJson('/api/doubts'),
        safeJson('/api/cms'),
        safeJson('/api/fees'),
        isStaff ? safeJson('/api/students') : Promise.resolve(null),
        isAdminLike ? safeJson('/api/admissions') : Promise.resolve(null),
        user.role === 'super_admin' ? safeJson('/api/admin/users') : Promise.resolve(null),
      ]);

      if (ovData) setOverview(ovData);
      if (coursesData) {
        setCourses(coursesData.courses ?? []);
        setBatches(coursesData.batches ?? []);
        if (!stuData?.teachers) setTeachers(coursesData.teachers ?? []);
      }
      if (stuData) {
        setStudents(stuData.students ?? []);
        setTeachers(stuData.teachers ?? []);
      }
      if (admData) setAdmissions(admData.admissions ?? []);
      if (feeData) {
        setFeeRecords(feeData.records ?? []);
        setFeeTx(feeData.transactions ?? []);
      }
      if (acadData) {
        setAttendance(acadData.attendance ?? []);
        setTimetables(acadData.timetables ?? []);
        setMaterials(acadData.materials ?? []);
        setAssignments(acadData.assignments ?? []);
        setSubmissions(acadData.submissions ?? []);
        setMainContentTeacher(acadData.mainContentTeacher ?? null);
      }
      if (examData) {
        setQuestions(examData.questions ?? []);
        setExaminations(examData.examinations ?? []);
        setResults(examData.results ?? []);
      }
      if (doubtData) {
        setDoubts(doubtData.doubts ?? []);
        setDoubtTeachers(doubtData.teachers ?? []);
      }
      if (cmsData) {
        setCmsItems(cmsData.content ?? []);
        setAnnouncements(cmsData.announcements ?? []);
      }
      if (usrData) {
        setUsersList(usrData.users ?? []);
        setAvailablePerms(usrData.availablePermissions ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [user, apiFetch]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchWorkspaceData(), refreshProfile()]);
  }, [fetchWorkspaceData, refreshProfile]);

  useEffect(() => {
    void fetchWorkspaceData();
  }, [fetchWorkspaceData]);

  if (!user) return null;

  const isOwner = user.role === 'super_admin';
  const isAdmin = user.role === 'admin';
  const isTeacher = user.role === 'teacher';
  const isStudent = user.role === 'student';
  const isParent = user.role === 'parent';

  const hasPerm = (p: string) => isOwner || (isAdmin && user.permissions.includes(p));

  const pendingAdmissionsCount = (admissions as Array<{ status?: string }>).filter(
    (a) => a.status === 'Submitted'
  ).length;
  const openDoubtsCount = (doubts as Array<{ status?: string }>).filter(
    (d) => d.status !== 'Resolved'
  ).length;

  const navItems: NavItem[] = [
    { id: 'overview', label: t('dashOverview'), icon: <LayoutDashboard className="w-4 h-4" />, group: 'Overview' },
    { id: 'attendance', label: t('dashAttendance'), icon: <CalendarCheck className="w-4 h-4" />, group: 'Academics' },
    { id: 'timetable', label: t('dashTimetable'), icon: <Clock className="w-4 h-4" />, group: 'Academics' },
    { id: 'materials', label: t('dashMaterials'), icon: <FileText className="w-4 h-4" />, group: 'Academics' },
    { id: 'homework', label: t('dashHomework'), icon: <NotebookPen className="w-4 h-4" />, group: 'Academics' },
    { id: 'exams', label: t('dashExams'), icon: <Award className="w-4 h-4" />, group: 'Academics' },
    { id: 'analytics', label: t('dashAnalytics'), icon: <BarChart3 className="w-4 h-4" />, group: 'Academics' },
    {
      id: 'doubts',
      label: t('dashDoubts'),
      icon: <MessageCircleQuestion className="w-4 h-4" />,
      group: 'Academics',
      badge: openDoubtsCount || undefined,
    },
    ...(hasPerm('admissions')
      ? [
          {
            id: 'admissions' as TabId,
            label: t('dashAdmissions'),
            icon: <ClipboardList className="w-4 h-4" />,
            group: 'People & Operations',
            badge: pendingAdmissionsCount || undefined,
          },
        ]
      : []),
    ...(hasPerm('students') || isTeacher
      ? [{ id: 'students' as TabId, label: t('dashStudents'), icon: <Users className="w-4 h-4" />, group: 'People & Operations' }]
      : []),
    ...(isOwner || hasPerm('students')
      ? [{ id: 'teachers' as TabId, label: t('dashTeachers'), icon: <GraduationCap className="w-4 h-4" />, group: 'People & Operations' }]
      : []),
    ...(isOwner || hasPerm('batches')
      ? [{ id: 'courses' as TabId, label: t('dashCourses'), icon: <BookOpen className="w-4 h-4" />, group: 'People & Operations' }]
      : []),
    ...(hasPerm('fees') || isStudent || isParent
      ? [{ id: 'fees' as TabId, label: t('dashFees'), icon: <IndianRupee className="w-4 h-4" />, group: 'People & Operations' }]
      : []),
    { id: 'announcements', label: t('dashAnnouncements'), icon: <Megaphone className="w-4 h-4" />, group: 'Communication' },
    ...(isOwner || hasPerm('website_content')
      ? [{ id: 'cms' as TabId, label: t('dashWebsiteCms'), icon: <Globe className="w-4 h-4" />, group: 'Communication' }]
      : []),
    ...(isOwner
      ? [
          { id: 'users' as TabId, label: t('dashUsers'), icon: <Shield className="w-4 h-4" />, group: 'System' },
          { id: 'audit' as TabId, label: t('dashAudit'), icon: <ScrollText className="w-4 h-4" />, group: 'System' },
        ]
      : []),
  ];

  const roleLabel =
    isOwner
      ? t('roleSuperAdmin')
      : isAdmin
        ? t('roleAdmin')
        : isTeacher
          ? user.isMainContentTeacher
            ? 'Main Content Teacher'
            : `${t('roleTeacher')} (Read-Only Content)`
          : isParent
            ? t('roleParent')
            : t('roleStudent');

  const metrics = (overview.metrics ?? {}) as Record<string, number | null>;

  const todayName = WEEKDAY_NAMES[new Date().getDay()];
  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const initials = user.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const teacherSlots = ((overview.timetable as Array<{
    id: number;
    dayOfWeek: string;
    subject: string;
    startTime: string;
    endTime: string;
    classroom?: string;
    isHoliday?: boolean;
  }>) ?? [])
    .filter((slot) => slot.dayOfWeek === todayName && !slot.isHoliday)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const attentionItems: Array<{
    id: TabId;
    title: string;
    detail: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [];
  if ((isOwner || isAdmin) && pendingAdmissionsCount > 0) {
    attentionItems.push({
      id: 'admissions',
      title: `${pendingAdmissionsCount} admission${pendingAdmissionsCount === 1 ? '' : 's'} waiting for review`,
      detail: 'Confirm seats and reply to new applicants.',
      icon: ClipboardList,
    });
  }
  if (openDoubtsCount > 0) {
    attentionItems.push({
      id: 'doubts',
      title: `${openDoubtsCount} student doubt${openDoubtsCount === 1 ? '' : 's'} open`,
      detail: 'Answer quickly so learning does not pause.',
      icon: MessageCircleQuestion,
    });
  }
  if ((isOwner || isAdmin) && Number(metrics.pendingFees ?? 0) > 0) {
    attentionItems.push({
      id: 'fees',
      title: `\u20b9${Number(metrics.pendingFees ?? 0).toLocaleString('en-IN')} in fees pending`,
      detail: 'Record offline receipts and follow up with students.',
      icon: IndianRupee,
    });
  }

  return (
    <div className="min-h-screen bg-[#060B18] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-[#080E1E] border-r border-slate-800/80 no-print">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-800/80">
          <KineticLogo size="sm" />
          <div className="min-w-0">
            <div className="font-display text-sm font-extrabold truncate">
              <span className="text-[#00D4FF]">KINETIC</span>{' '}
              <span className="text-[#39FF14]">PORTAL</span>
            </div>
            <div className="text-[11px] text-slate-400 truncate">{roleLabel}</div>
          </div>
        </div>

        <NavList
          items={navItems}
          activeTab={activeTab}
          onSelect={setActiveTab}
          showGroups
        />

        <div className="p-4 border-t border-slate-800/80 space-y-2">
          <Link
            href="/"
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-800/60"
          >
            <span>Public Website</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
          <button
            type="button"
            onClick={signOut}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-rose-300 hover:bg-rose-950/50"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('signOut')}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 bg-[#080E1E] border-r border-slate-800 flex flex-col">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800">
              <span className="font-display text-sm font-bold text-[#00D4FF]">KINETIC PORTAL</span>
              <button type="button" onClick={() => setSidebarOpen(false)} className="p-2 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <NavList
              items={navItems}
              activeTab={activeTab}
              onSelect={(id) => {
                setActiveTab(id);
                setSidebarOpen(false);
              }}
              showGroups={false}
            />
            <div className="p-3 border-t border-slate-800">
              <button
                type="button"
                onClick={signOut}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-rose-300"
              >
                <LogOut className="w-4 h-4" />
                <span>{t('signOut')}</span>
              </button>
            </div>
          </div>
          <div className="flex-1 bg-black/60" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 sm:px-6 border-b border-slate-800/80 bg-[#060B18]/95 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-800 text-slate-300"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="truncate text-xs text-slate-400">
                Portal /{' '}
                <span className="font-semibold text-white">
                  {navItems.find((item) => item.id === activeTab)?.label ?? activeTab}
                </span>
              </div>
              <div className="hidden truncate text-[10px] font-mono text-slate-500 sm:block">
                {todayLabel}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-800 bg-[#0B1224] text-xs font-medium text-slate-200"
            >
              <Languages className="w-3.5 h-3.5 text-[#00D4FF]" />
              {lang === 'en' ? 'हिन्दी' : 'English'}
            </button>
            <div className="hidden items-center gap-2.5 sm:flex">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#00D4FF] to-[#39FF14] font-display text-[11px] font-extrabold text-[#050914]">
                {initials}
              </div>
              <div className="max-w-[180px] text-right">
                <div className="truncate text-xs font-semibold text-white">{user.fullName}</div>
                <div className="truncate text-[11px] font-mono text-slate-400">{user.email}</div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {loading && activeTab === 'overview' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-28 rounded-xl bg-[#0B1224] border border-slate-800 animate-pulse" />
              ))}
            </div>
          ) : null}

          {!loading && activeTab === 'overview' && (
            <div className="space-y-8">
              <div className="relative overflow-hidden rounded-2xl border border-slate-800/80 bg-gradient-to-br from-[#0B1224] via-[#081022] to-[#060B18] p-5 sm:p-7">
                <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[#00D4FF]/10 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-28 -left-24 h-72 w-72 rounded-full bg-[#39FF14]/10 blur-3xl" />
                <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#00D4FF]/30 bg-[#00D4FF]/10 px-2.5 py-1 text-[10px] font-mono uppercase tracking-[0.18em] text-[#00D4FF]">
                      <CalendarDays className="w-3 h-3" />
                      {roleLabel}
                    </span>
                    <h1 className="mt-3 font-display text-2xl sm:text-3xl font-extrabold text-white">
                      Welcome back, {user.fullName.split(' ')[0]}
                    </h1>
                    <p className="mt-1.5 text-xs text-slate-400">
                      {todayLabel} · Live figures from PostgreSQL records.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {isOwner || isAdmin || isTeacher ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setActiveTab('attendance')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#00D4FF] px-3.5 py-2.5 text-xs font-bold text-[#050914] transition-colors hover:bg-[#3CE1FF] min-h-[42px]"
                        >
                          <CalendarCheck className="w-3.5 h-3.5" />
                          Take Attendance
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('doubts')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#39FF14]/40 bg-[#39FF14]/10 px-3.5 py-2.5 text-xs font-bold text-[#39FF14] transition-colors hover:bg-[#39FF14]/20 min-h-[42px]"
                        >
                          <MessageCircleQuestion className="w-3.5 h-3.5" />
                          Doubt Desk
                          {openDoubtsCount > 0 && (
                            <span className="rounded-md bg-[#39FF14] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#050914] tabular-nums">
                              {openDoubtsCount}
                            </span>
                          )}
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setActiveTab('homework')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#00D4FF] px-3.5 py-2.5 text-xs font-bold text-[#050914] transition-colors hover:bg-[#3CE1FF] min-h-[42px]"
                        >
                          <NotebookPen className="w-3.5 h-3.5" />
                          Homework
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('fees')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#060B18] px-3.5 py-2.5 text-xs font-bold text-slate-200 transition-colors hover:border-[#00D4FF] min-h-[42px]"
                        >
                          <IndianRupee className="w-3.5 h-3.5" />
                          Fees
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {attentionItems.length > 0 && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {attentionItems.slice(0, 2).map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveTab(item.id)}
                        className="group flex items-center gap-3 rounded-xl border border-amber-400/30 bg-amber-500/[0.07] px-4 py-3 text-left transition-colors hover:border-amber-300/60"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-400/30 bg-amber-400/15 text-amber-300">
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-bold text-amber-100">{item.title}</span>
                          <span className="block truncate text-[11px] text-amber-200/70">
                            {item.detail}
                          </span>
                        </span>
                        <ArrowRight className="w-4 h-4 shrink-0 text-amber-300 transition-transform group-hover:translate-x-0.5" />
                      </button>
                    );
                  })}
                </div>
              )}

              {(isOwner || isAdmin) && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className={METRIC_CARD}>
                      <div className="text-xs text-slate-400">Enrolled Students</div>
                      <div className="mt-1.5 font-mono text-2xl font-bold text-white tabular-nums">
                        {metrics.totalStudents ?? 0}
                      </div>
                    </div>
                    <div className={METRIC_CARD}>
                      <div className="text-xs text-slate-400">Faculty &amp; Active Batches</div>
                      <div className="mt-1.5 font-mono text-2xl font-bold text-[#00D4FF] tabular-nums">
                        {metrics.totalTeachers ?? 0} / {metrics.activeBatches ?? 0}
                      </div>
                    </div>
                    <div className={METRIC_CARD}>
                      <div className="text-xs text-slate-400">Pending Admissions</div>
                      <div className="mt-1.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                        {metrics.pendingAdmissions ?? 0}
                      </div>
                    </div>
                    <div className={METRIC_CARD}>
                      <div className="text-xs text-slate-400">Offline Fees Collected</div>
                      <div className="mt-1.5 font-mono text-2xl font-bold text-[#39FF14] tabular-nums">
                        ₹{Number(metrics.totalCollected ?? 0).toLocaleString('en-IN')}
                      </div>
                      <div className="mt-1 text-[11px] font-mono text-slate-400 tabular-nums">
                        Pending: ₹{Number(metrics.pendingFees ?? 0).toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-3">
                      <h2 className="text-sm font-semibold text-white">Quick Administration Actions</h2>
                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <button type="button" onClick={() => setActiveTab('admissions')} className="p-3 rounded-lg bg-[#060B18] border border-slate-800 text-left hover:border-[#00D4FF]">
                          Review Admissions
                        </button>
                        <button type="button" onClick={() => setActiveTab('fees')} className="p-3 rounded-lg bg-[#060B18] border border-slate-800 text-left hover:border-[#39FF14]">
                          Record Offline Fee
                        </button>
                        <button type="button" onClick={() => setActiveTab('students')} className="p-3 rounded-lg bg-[#060B18] border border-slate-800 text-left hover:border-[#00D4FF]">
                          Manage Students &amp; Batches
                        </button>
                        <button type="button" onClick={() => setActiveTab('cms')} className="p-3 rounded-lg bg-[#060B18] border border-slate-800 text-left hover:border-[#39FF14]">
                          Update Public Website
                        </button>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-2.5">
                      <h2 className="text-sm font-semibold text-white">Attendance &amp; Courses Snapshot</h2>
                      <p className="text-xs text-slate-300">
                        Active Courses: <span className="font-mono text-white">{metrics.activeCourses ?? courses.length}</span>
                      </p>
                      <p className="text-xs text-slate-300">
                        Overall Recorded Attendance:{' '}
                        <span className="font-mono text-[#39FF14]">
                          {metrics.attendanceRate !== null && metrics.attendanceRate !== undefined
                            ? `${metrics.attendanceRate}%`
                            : 'No attendance marked yet'}
                        </span>
                      </p>
                      {isOwner && (
                        <p className="text-xs text-slate-400 pt-2 border-t border-slate-800">
                          Need sample students, batches, exams, and receipts to test every portal? Open{' '}
                          <button type="button" onClick={() => setActiveTab('audit')} className="text-[#00D4FF] underline">
                            Audit Logs &amp; Settings
                          </button>{' '}
                          to load clearly labelled demonstration records.
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}

              {isTeacher && (
                <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className={METRIC_CARD}>
                    <div className="text-xs text-slate-400">Assigned Batches</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-[#00D4FF] tabular-nums">
                      {Array.isArray(overview.batches) ? overview.batches.length : 0}
                    </div>
                  </div>
                  <div className={METRIC_CARD}>
                    <div className="text-xs text-slate-400">Assigned Students</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                      {Number(overview.studentCount ?? 0)}
                    </div>
                  </div>
                  <div className={METRIC_CARD}>
                    <div className="text-xs text-slate-400">Open Student Doubts</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-[#39FF14] tabular-nums">
                      {Number(overview.openDoubtsCount ?? 0)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-3">
                    <h2 className="text-sm font-semibold text-white">Your Teaching Actions</h2>
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <button type="button" onClick={() => setActiveTab('attendance')} className="p-3 rounded-lg bg-[#060B18] border border-slate-800 text-left hover:border-[#00D4FF]">
                        Mark Attendance
                      </button>
                      <button type="button" onClick={() => setActiveTab('homework')} className="p-3 rounded-lg bg-[#060B18] border border-slate-800 text-left hover:border-[#39FF14]">
                        Post Homework
                      </button>
                      <button type="button" onClick={() => setActiveTab('materials')} className="p-3 rounded-lg bg-[#060B18] border border-slate-800 text-left hover:border-[#00D4FF]">
                        Upload Material
                      </button>
                      <button type="button" onClick={() => setActiveTab('doubts')} className="p-3 rounded-lg bg-[#060B18] border border-slate-800 text-left hover:border-[#39FF14]">
                        Answer Doubts
                        {openDoubtsCount > 0 && (
                          <span className="ml-1.5 font-mono text-[10px] font-bold text-[#39FF14]">
                            {openDoubtsCount}
                          </span>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-white">
                        Today&apos;s Classes · {todayName}
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('timetable')}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00D4FF] hover:text-[#3CE1FF] whitespace-nowrap"
                      >
                        Full timetable
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                    {teacherSlots.length === 0 ? (
                      <p className="rounded-lg bg-[#060B18] border border-slate-800/80 p-4 text-xs text-slate-400">
                        No classes scheduled for today. Open your timetable to check the full week.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {teacherSlots.map((slot) => (
                          <div
                            key={slot.id}
                            className="flex items-center justify-between gap-3 rounded-lg bg-[#060B18] border border-slate-800 p-3"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-bold text-white">{slot.subject}</div>
                              <div className="truncate text-[11px] text-slate-400">
                                {slot.classroom || 'Classroom'}
                              </div>
                            </div>
                            <div className="shrink-0 whitespace-nowrap font-mono text-[11px] font-semibold text-[#39FF14] tabular-nums">
                              {slot.startTime} – {slot.endTime}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                </>
              )}

              {(isStudent || isParent) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className={METRIC_CARD}>
                    <div className="text-xs text-slate-400">Attendance Rate</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-[#39FF14] tabular-nums">
                      {metrics.attendanceRate !== null && metrics.attendanceRate !== undefined
                        ? `${metrics.attendanceRate}%`
                        : '—'}
                    </div>
                  </div>
                  <div className={METRIC_CARD}>
                    <div className="text-xs text-slate-400">Enrolled Batches</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-[#00D4FF] tabular-nums">
                      {metrics.enrolledBatches ?? 0}
                    </div>
                  </div>
                  <div className={METRIC_CARD}>
                    <div className="text-xs text-slate-400">Published Exam Results</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                      {metrics.examsAttempted ?? 0}
                    </div>
                  </div>
                  <div className={METRIC_CARD}>
                    <div className="text-xs text-slate-400">Offline Fee Balance</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                      ₹{Number(metrics.balanceFee ?? 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'admissions' && (
            <AdmissionsPanel admissions={admissions} apiFetch={apiFetch} onReload={loadAll} />
          )}

          {activeTab === 'students' && (
            <StudentsBatchesPanel
              mode="students"
              user={user}
              students={students}
              teachers={teachers}
              batches={batches}
              courses={courses}
              apiFetch={apiFetch}
              onReload={loadAll}
            />
          )}

          {activeTab === 'teachers' && (
            <StudentsBatchesPanel
              mode="teachers"
              user={user}
              students={students}
              teachers={teachers}
              batches={batches}
              courses={courses}
              apiFetch={apiFetch}
              onReload={loadAll}
            />
          )}

          {activeTab === 'courses' && (
            <StudentsBatchesPanel
              mode="courses"
              user={user}
              students={students}
              teachers={teachers}
              batches={batches}
              courses={courses}
              apiFetch={apiFetch}
              onReload={loadAll}
            />
          )}

          {activeTab === 'fees' && (
            <FeesPanel
              user={user}
              records={feeRecords}
              transactions={feeTx}
              students={(students as Array<{ id: number; fullName: string }>).map((s) => ({
                id: s.id,
                name: s.fullName,
              }))}
              courses={(courses as Array<{ id: number; name: string }>).map((c) => ({
                id: c.id,
                name: c.name,
              }))}
              apiFetch={apiFetch}
              onReload={loadAll}
            />
          )}

          {activeTab === 'attendance' && (
            <AttendancePanel
              user={user}
              batches={batches}
              students={students}
              attendance={attendance}
              apiFetch={apiFetch}
              onReload={loadAll}
            />
          )}

          {activeTab === 'timetable' && (
            <TimetablePanel
              user={user}
              batches={batches}
              teachers={teachers}
              timetables={timetables}
              apiFetch={apiFetch}
              onReload={loadAll}
            />
          )}

          {activeTab === 'materials' && (
            <MaterialsAndHomeworkPanel
              mode="materials"
              user={user}
              batches={batches}
              courses={courses}
              mainContentTeacher={mainContentTeacher}
              materials={materials}
              assignments={assignments}
              submissions={submissions}
              apiFetch={apiFetch}
              onReload={loadAll}
            />
          )}

          {activeTab === 'homework' && (
            <MaterialsAndHomeworkPanel
              mode="homework"
              user={user}
              batches={batches}
              courses={courses}
              mainContentTeacher={mainContentTeacher}
              materials={materials}
              assignments={assignments}
              submissions={submissions}
              apiFetch={apiFetch}
              onReload={loadAll}
            />
          )}

          {activeTab === 'exams' && (
            <ExamsAndAnalyticsPanel
              mode="exams"
              user={user}
              batches={batches}
              students={students}
              questions={questions}
              examinations={examinations}
              results={results}
              apiFetch={apiFetch}
              onReload={loadAll}
            />
          )}

          {activeTab === 'analytics' && (
            <ExamsAndAnalyticsPanel
              mode="analytics"
              user={user}
              batches={batches}
              students={students}
              questions={questions}
              examinations={examinations}
              results={results}
              apiFetch={apiFetch}
              onReload={loadAll}
            />
          )}

          {activeTab === 'doubts' && (
            <DoubtsPanel
              user={user}
              doubts={doubts}
              teachers={doubtTeachers}
              apiFetch={apiFetch}
              onReload={loadAll}
            />
          )}

          {activeTab === 'announcements' && (
            <CmsAndAnnouncementsPanel
              mode="announcements"
              user={user}
              content={cmsItems}
              announcements={announcements}
              apiFetch={apiFetch}
              onReload={loadAll}
            />
          )}

          {activeTab === 'cms' && (
            <CmsAndAnnouncementsPanel
              mode="cms"
              user={user}
              content={cmsItems}
              announcements={announcements}
              apiFetch={apiFetch}
              onReload={loadAll}
            />
          )}

          {activeTab === 'users' && isOwner && (
            <UsersAndAuditPanel
              mode="users"
              users={usersList}
              availablePermissions={availablePerms}
              audits={(overview.recentAudits as never[]) ?? []}
              students={students}
              apiFetch={apiFetch}
              onReload={loadAll}
            />
          )}

          {activeTab === 'audit' && isOwner && (
            <UsersAndAuditPanel
              mode="audit"
              users={usersList}
              availablePermissions={availablePerms}
              audits={(overview.recentAudits as never[]) ?? []}
              students={students}
              apiFetch={apiFetch}
              onReload={loadAll}
            />
          )}
        </main>
      </div>

      <OfflineIndicator />
    </div>
  );
}
