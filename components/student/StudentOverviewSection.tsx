'use client';

import React from 'react';
import { motion } from 'motion/react';
import {
  CalendarCheck,
  TrendingUp,
  Clock,
  ClipboardList,
  BookOpen,
  Megaphone,
  FileText,
  Eye,
  Download,
  ArrowRight,
  Phone,
  GraduationCap,
  Layers,
  Calendar,
  AlertTriangle,
} from 'lucide-react';
import { useLang } from '../Providers';
import {
  FileResourceType,
  StudentDashboardPayload,
  StudentSectionId,
  formatFileSize,
  getInitials,
} from './types';

interface OverviewProps {
  data: StudentDashboardPayload;
  onNavigate: (section: StudentSectionId) => void;
  onOpenFile: (type: FileResourceType, id: number, mode: 'preview' | 'download') => void;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function StudentOverviewSection({ data, onNavigate, onOpenFile }: OverviewProps) {
  const { lang, t } = useLang();
  const { profile, attendance, performance, timetable, upcomingTests, homework, announcements, materials } =
    data;

  const todayName = WEEKDAYS[new Date().getDay()];
  const todayClasses = timetable.schedule.filter((s) => s.dayOfWeek === todayName && !s.isHoliday);
  const pendingHomeworkCount = homework.filter((h) => h.status === 'Pending').length;

  const primaryCourse = profile.courses[0]
    ? lang === 'hi'
      ? profile.courses[0].nameHi || profile.courses[0].name
      : profile.courses[0].name
    : profile.currentClass;

  const primaryBatch = profile.batches[0]?.name ?? 'Assigned by Institute';

  const todayStr = new Date().toISOString().slice(0, 10);
  const overdueHomeworkCount = homework.filter(
    (h) => h.status === 'Pending' && h.dueDate && h.dueDate < todayStr
  ).length;
  const lowAttendance = attendance.overallPercentage !== null && attendance.overallPercentage < 75;

  const kpis = [
    {
      id: 'attendance' as StudentSectionId,
      label: t('sdOverallAttendance'),
      value: attendance.overallPercentage !== null ? `${attendance.overallPercentage}%` : '—',
      sub:
        attendance.totalConducted > 0
          ? `${attendance.totalAttended}/${attendance.totalConducted} ${t('sdClassesConducted').toLowerCase()}`
          : t('sdAttendanceEmpty'),
      accent: 'text-[#39FF14]',
      border: 'hover:border-[#39FF14]/50',
      icon: CalendarCheck,
    },
    {
      id: 'performance' as StudentSectionId,
      label: t('sdAverageScore'),
      value: performance.averagePercentage !== null ? `${performance.averagePercentage}%` : '—',
      sub:
        performance.totalTests > 0
          ? `${performance.totalTests} ${t('sdTestsEvaluated').toLowerCase()}`
          : lang === 'hi'
            ? 'परिणाम प्रतीक्षित'
            : 'Awaiting published results',
      accent: 'text-[#00D4FF]',
      border: 'hover:border-[#00D4FF]/50',
      icon: TrendingUp,
    },
    {
      id: 'tests' as StudentSectionId,
      label: t('sdNavTests'),
      value: String(upcomingTests.length),
      sub: upcomingTests[0]
        ? `${upcomingTests[0].subject} · ${upcomingTests[0].scheduledDate}`
        : t('sdTestsEmpty'),
      accent: 'text-[#00D4FF]',
      border: 'hover:border-[#00D4FF]/50',
      icon: Calendar,
    },
    {
      id: 'homework' as StudentSectionId,
      label: t('sdNavHomework'),
      value: String(pendingHomeworkCount),
      sub:
        pendingHomeworkCount > 0
          ? `${pendingHomeworkCount} ${t('sdStatusPending').toLowerCase()}`
          : homework.length > 0
            ? lang === 'hi'
              ? 'सभी कार्य जमा'
              : 'All assigned tasks submitted'
            : t('sdHomeworkEmpty'),
      accent: pendingHomeworkCount > 0 ? 'text-amber-400' : 'text-[#39FF14]',
      border: pendingHomeworkCount > 0 ? 'hover:border-amber-400/50' : 'hover:border-[#39FF14]/50',
      icon: ClipboardList,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome & Student Profile Hero Card (strictly NO Kinetic ID) */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="rounded-2xl bg-[#0B1224]/90 backdrop-blur-xl border border-[#00D4FF]/25 p-5 sm:p-7 relative overflow-hidden shadow-[0_16px_48px_rgba(0,0,0,0.45)]"
      >
        <div
          className="pointer-events-none absolute -right-16 -top-16 w-72 h-72 rounded-full opacity-20 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(0,212,255,0.5) 0%, rgba(57,255,20,0.2) 60%, transparent 80%)',
          }}
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4 sm:gap-5 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border border-[#00D4FF]/40 bg-[#060B18] overflow-hidden flex items-center justify-center shrink-0 hover:border-[#39FF14] transition-colors shadow-[0_0_24px_rgba(0,212,255,0.18)]"
              title={t('sdProfilePhotoTitle')}
            >
              {profile.approvedPhotoData ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={profile.approvedPhotoData}
                  alt={profile.fullName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-display text-xl sm:text-2xl font-extrabold text-[#00D4FF]">
                  {getInitials(profile.fullName)}
                </span>
              )}
            </button>

            <div className="min-w-0 space-y-1.5">
              <div className="text-xs font-medium text-[#00D4FF] tracking-wide uppercase">
                {t('sdWelcomeBack')} · {t('sdAcademicSession')} {profile.academicSession}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight truncate">
                {profile.fullName}
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5 text-[#39FF14] shrink-0" />
                  <span>
                    {profile.currentClass} — {primaryCourse}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#00D4FF] shrink-0" />
                  <span>{primaryBatch}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-slate-400">
                  <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span>{profile.phone}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="px-4 py-2.5 rounded-xl border border-slate-700 bg-[#060B18] text-xs font-semibold text-slate-200 hover:border-[#00D4FF] hover:text-white transition-colors min-h-[44px] whitespace-nowrap"
            >
              {t('sdNavProfile')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('homework')}
              className="px-4 py-2.5 rounded-xl bg-[#00D4FF] text-[#050914] text-xs font-bold hover:bg-[#3CE1FF] transition-colors shadow-[0_0_20px_rgba(0,212,255,0.28)] min-h-[44px] whitespace-nowrap"
            >
              {t('sdNavHomework')}
            </button>
          </div>
        </div>
      </motion.section>

      {(lowAttendance || overdueHomeworkCount > 0) && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.08 }}
          className="rounded-2xl border border-amber-400/35 bg-amber-500/[0.08] p-4 sm:p-5"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-400/35 bg-amber-400/15 text-amber-300">
              <AlertTriangle className="w-4 h-4" />
            </span>
            <div className="min-w-0 flex-1 space-y-2">
              <h2 className="text-sm font-bold text-amber-200">{t('sdAttentionTitle')}</h2>
              <div className="flex flex-wrap gap-2">
                {lowAttendance && (
                  <button
                    type="button"
                    onClick={() => onNavigate('attendance')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-[#0B1224] px-3 py-2 text-xs font-semibold text-amber-200 transition-colors hover:border-amber-300"
                  >
                    {t('sdLowAttendance')}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                {overdueHomeworkCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onNavigate('homework')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/30 bg-[#0B1224] px-3 py-2 text-xs font-semibold text-rose-200 transition-colors hover:border-rose-300"
                  >
                    <span className="font-mono tabular-nums">{overdueHomeworkCount}</span>
                    {t('sdOverdueHomework')}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </motion.section>
      )}

      {/* 4 Animated KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <motion.button
              key={kpi.id}
              type="button"
              onClick={() => onNavigate(kpi.id)}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: idx * 0.05 }}
              whileHover={{ y: -2 }}
              className={`text-left rounded-2xl bg-[#0B1224]/85 backdrop-blur-xl border border-slate-800 ${kpi.border} p-5 transition-all group`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400">{kpi.label}</span>
                <Icon className={`w-4 h-4 ${kpi.accent}`} />
              </div>
              <div className={`mt-2.5 font-mono text-3xl font-extrabold tabular-nums ${kpi.accent}`}>
                {kpi.value}
              </div>
              <p className="mt-1.5 text-xs text-slate-400 truncate group-hover:text-slate-300">
                {kpi.sub}
              </p>
            </motion.button>
          );
        })}
      </div>

      {/* Main Split Grid: Today's Schedule + Upcoming Tests */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Timetable */}
        <section className="rounded-2xl bg-[#0B1224]/85 backdrop-blur-xl border border-slate-800 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#00D4FF]" />
                {t('sdTodaySchedule')} ({todayName})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('timetable')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#00D4FF] hover:text-[#3CE1FF] whitespace-nowrap"
            >
              <span>{t('sdNavTimetable')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {todayClasses.length === 0 ? (
            <div className="rounded-xl bg-[#060B18] border border-slate-800/80 p-5 text-xs text-slate-400">
              {todayName === 'Sunday' && timetable.sundaySetting.isHoliday
                ? lang === 'hi'
                  ? timetable.sundaySetting.noteHi
                  : timetable.sundaySetting.note
                : t('sdNoClassesToday')}
            </div>
          ) : (
            <div className="space-y-2.5">
              {todayClasses.map((slot) => (
                <div
                  key={slot.id}
                  className="rounded-xl bg-[#060B18] border border-slate-800 hover:border-[#00D4FF]/40 p-4 flex items-center justify-between gap-4 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">{slot.subject}</div>
                    <div className="text-xs text-slate-400 mt-0.5 truncate">
                      {slot.teacherName} · {slot.classroom}
                    </div>
                  </div>
                  <div className="font-mono text-xs font-semibold text-[#39FF14] tabular-nums whitespace-nowrap shrink-0">
                    {slot.startTime} – {slot.endTime}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Upcoming Tests Snapshot */}
        <section className="rounded-2xl bg-[#0B1224]/85 backdrop-blur-xl border border-slate-800 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#39FF14]" />
              {t('sdTestsTitle')}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('tests')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#00D4FF] hover:text-[#3CE1FF] whitespace-nowrap"
            >
              <span>{t('sdNavTests')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {upcomingTests.length === 0 ? (
            <div className="rounded-xl bg-[#060B18] border border-slate-800/80 p-5 text-xs text-slate-400">
              {t('sdTestsEmpty')}
            </div>
          ) : (
            <div className="space-y-2.5">
              {upcomingTests.slice(0, 3).map((test) => (
                <div
                  key={test.id}
                  className="rounded-xl bg-[#060B18] border border-slate-800 hover:border-[#39FF14]/40 p-4 flex items-center justify-between gap-4 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#00D4FF]">{test.subject}</div>
                    <div className="text-sm font-bold text-white truncate mt-0.5">{test.title}</div>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <div className="text-xs font-semibold text-[#39FF14]">{test.scheduledDate}</div>
                    <div className="text-[11px] text-slate-400">
                      {test.startTime} · {test.maxMarks} {t('sdMarksUnit')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Study Materials — Latest 4 Uploaded Directly on Overview */}
      <section className="rounded-2xl bg-[#0B1224]/85 backdrop-blur-xl border border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#00D4FF]" />
              {t('sdRecentMaterials')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">{t('sdLatestUploads')}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('materials')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-[#060B18] text-xs font-semibold text-[#00D4FF] hover:border-[#00D4FF] transition-colors whitespace-nowrap"
          >
            <span>{t('sdViewAllMaterials')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {materials.recent.length === 0 ? (
          <div className="rounded-xl bg-[#060B18] border border-slate-800/80 p-6 text-center text-xs text-slate-400">
            {t('sdMaterialsEmpty')}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {materials.recent.map((m) => {
              const primaryFile = m.attachments?.[0];
              const fileType: FileResourceType = primaryFile ? primaryFile.source : 'material';
              const fileId = primaryFile ? primaryFile.id : m.id;
              return (
                <div
                  key={m.id}
                  className="rounded-xl bg-[#060B18] border border-slate-800 hover:border-[#00D4FF]/45 p-4 flex flex-col justify-between gap-3 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#39FF14] truncate">{m.subject}</span>
                      <span className="font-mono text-slate-500 shrink-0">
                        {formatFileSize(m.fileSizeBytes)}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-white line-clamp-2">{m.title}</h3>
                    <p className="text-xs text-slate-400 truncate">
                      {m.classLevel}
                      {m.batchName ? ` · ${m.batchName}` : ''}
                    </p>
                    <div className="text-[11px] text-slate-500 flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1 truncate">
                        <FileText className="w-3 h-3 text-[#00D4FF] shrink-0" />
                        <span className="truncate">{m.materialType}</span>
                      </span>
                      {m.attachments && m.attachments.length > 1 && (
                        <span className="font-mono text-[10px] text-[#00D4FF] shrink-0">
                          {m.attachments.length} files
                        </span>
                      )}
                    </div>
                    {m.teacherMessage && (
                      <div className="text-[11px] text-[#39FF14] truncate">
                        + Includes Teacher&apos;s Instructions
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => onOpenFile(fileType, fileId, 'preview')}
                      className="inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-[#0B1224] border border-slate-800 text-xs font-medium text-slate-200 hover:border-[#00D4FF] hover:text-[#00D4FF] transition-colors min-h-[38px]"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {t('sdPreviewFile')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenFile(fileType, fileId, 'download')}
                      className="inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-[#00D4FF]/15 border border-[#00D4FF]/35 text-xs font-semibold text-[#00D4FF] hover:bg-[#00D4FF] hover:text-[#050914] transition-colors min-h-[38px]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {t('sdDownloadFile')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Latest Announcements Snapshot */}
      <section className="rounded-2xl bg-[#0B1224]/85 backdrop-blur-xl border border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#39FF14]" />
            {t('sdAnnouncementsTitle')}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('announcements')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#00D4FF] hover:text-[#3CE1FF] whitespace-nowrap"
          >
            <span>{t('sdNavAnnouncements')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {announcements.length === 0 ? (
          <div className="rounded-xl bg-[#060B18] border border-slate-800/80 p-5 text-xs text-slate-400">
            {t('sdAnnouncementsEmpty')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {announcements.slice(0, 2).map((ann) => {
              const titleText = lang === 'hi' && ann.titleHi ? ann.titleHi : ann.title;
              const bodyText = lang === 'hi' && ann.bodyHi ? ann.bodyHi : ann.body;
              return (
                <div
                  key={ann.id}
                  className="rounded-xl bg-[#060B18] border border-slate-800 p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={
                        ann.priority === 'Urgent'
                          ? 'font-bold text-rose-400'
                          : ann.priority === 'Important'
                            ? 'font-bold text-amber-400'
                            : 'font-semibold text-[#00D4FF]'
                      }
                    >
                      {ann.priority === 'Urgent'
                        ? t('sdPriorityUrgent')
                        : ann.priority === 'Important'
                          ? t('sdPriorityImportant')
                          : t('sdPriorityNormal')}{' '}
                      · {ann.category}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {new Date(ann.createdAt).toLocaleDateString('en-IN')}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white">{titleText}</h3>
                  <p className="text-xs text-slate-400 line-clamp-2">{bodyText}</p>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
