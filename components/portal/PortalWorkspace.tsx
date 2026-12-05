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

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: t('dashOverview'), icon: <LayoutDashboard className="w-4 h-4" /> },
    ...(hasPerm('admissions')
      ? [{ id: 'admissions' as TabId, label: t('dashAdmissions'), icon: <ClipboardList className="w-4 h-4" /> }]
      : []),
    ...(hasPerm('students') || isTeacher
      ? [{ id: 'students' as TabId, label: t('dashStudents'), icon: <Users className="w-4 h-4" /> }]
      : []),
    ...(isOwner || hasPerm('students')
      ? [{ id: 'teachers' as TabId, label: t('dashTeachers'), icon: <GraduationCap className="w-4 h-4" /> }]
      : []),
    ...(isOwner || hasPerm('batches')
      ? [{ id: 'courses' as TabId, label: t('dashCourses'), icon: <BookOpen className="w-4 h-4" /> }]
      : []),
    ...(hasPerm('fees') || isStudent || isParent
      ? [{ id: 'fees' as TabId, label: t('dashFees'), icon: <IndianRupee className="w-4 h-4" /> }]
      : []),
    { id: 'attendance', label: t('dashAttendance'), icon: <CalendarCheck className="w-4 h-4" /> },
    { id: 'timetable', label: t('dashTimetable'), icon: <Clock className="w-4 h-4" /> },
    { id: 'materials', label: t('dashMaterials'), icon: <FileText className="w-4 h-4" /> },
    { id: 'homework', label: t('dashHomework'), icon: <NotebookPen className="w-4 h-4" /> },
    { id: 'exams', label: t('dashExams'), icon: <Award className="w-4 h-4" /> },
    { id: 'analytics', label: t('dashAnalytics'), icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'doubts', label: t('dashDoubts'), icon: <MessageCircleQuestion className="w-4 h-4" /> },
    { id: 'announcements', label: t('dashAnnouncements'), icon: <Megaphone className="w-4 h-4" /> },
    ...(isOwner || hasPerm('website_content')
      ? [{ id: 'cms' as TabId, label: t('dashWebsiteCms'), icon: <Globe className="w-4 h-4" /> }]
      : []),
    ...(isOwner
      ? [
          { id: 'users' as TabId, label: t('dashUsers'), icon: <Shield className="w-4 h-4" /> },
          { id: 'audit' as TabId, label: t('dashAudit'), icon: <ScrollText className="w-4 h-4" /> },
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

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors text-left ${
                activeTab === item.id
                  ? 'bg-[#00D4FF]/15 text-[#00D4FF] border border-[#00D4FF]/30'
                  : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </nav>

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
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium ${
                    activeTab === item.id ? 'bg-[#00D4FF]/15 text-[#00D4FF]' : 'text-slate-300'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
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
            <div className="text-xs text-slate-400 truncate">
              Portal / <span className="text-white font-semibold capitalize">{activeTab}</span>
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
            <div className="hidden sm:block text-right">
              <div className="text-xs font-semibold text-white">{user.fullName}</div>
              <div className="text-[11px] font-mono text-slate-400">{user.email}</div>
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
              <div>
                <p className="text-xs font-mono text-[#00D4FF]">{roleLabel}</p>
                <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
                  Welcome, {user.fullName}
                </h1>
                <p className="mt-1 text-xs text-slate-400">
                  All figures below are computed in real time from PostgreSQL records.
                </p>
              </div>

              {(isOwner || isAdmin) && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
                      <div className="text-xs text-slate-400">Enrolled Students</div>
                      <div className="mt-1.5 font-mono text-2xl font-bold text-white tabular-nums">
                        {metrics.totalStudents ?? 0}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
                      <div className="text-xs text-slate-400">Faculty &amp; Active Batches</div>
                      <div className="mt-1.5 font-mono text-2xl font-bold text-[#00D4FF] tabular-nums">
                        {metrics.totalTeachers ?? 0} / {metrics.activeBatches ?? 0}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
                      <div className="text-xs text-slate-400">Pending Admissions</div>
                      <div className="mt-1.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                        {metrics.pendingAdmissions ?? 0}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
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
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
                    <div className="text-xs text-slate-400">Assigned Batches</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-[#00D4FF] tabular-nums">
                      {Array.isArray(overview.batches) ? overview.batches.length : 0}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
                    <div className="text-xs text-slate-400">Assigned Students</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                      {Number(overview.studentCount ?? 0)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
                    <div className="text-xs text-slate-400">Open Student Doubts</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-[#39FF14] tabular-nums">
                      {Number(overview.openDoubtsCount ?? 0)}
                    </div>
                  </div>
                </div>
              )}

              {(isStudent || isParent) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
                    <div className="text-xs text-slate-400">Attendance Rate</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-[#39FF14] tabular-nums">
                      {metrics.attendanceRate !== null && metrics.attendanceRate !== undefined
                        ? `${metrics.attendanceRate}%`
                        : '—'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
                    <div className="text-xs text-slate-400">Enrolled Batches</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-[#00D4FF] tabular-nums">
                      {metrics.enrolledBatches ?? 0}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
                    <div className="text-xs text-slate-400">Published Exam Results</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                      {metrics.examsAttempted ?? 0}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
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
