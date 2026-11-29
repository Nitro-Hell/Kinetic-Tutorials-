'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight, CalendarCheck, ShieldCheck } from 'lucide-react';
import { useLang } from '../Providers';
import { StudentAttendanceData } from './types';

interface Props {
  attendance: StudentAttendanceData;
}

const DAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function StudentAttendanceSection({ attendance }: Props) {
  const { t } = useLang();

  // Default calendar to the month of the most recent attendance record, or current month
  const initialDate = useMemo(() => {
    if (attendance.records.length > 0) {
      const [y, m] = attendance.records[0].date.split('-').map(Number);
      if (y && m) return new Date(y, m - 1, 1);
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }, [attendance.records]);

  const [viewMonth, setViewMonth] = useState<Date>(initialDate);

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const recordByDate = useMemo(() => {
    const map = new Map<string, (typeof attendance.records)[number]>();
    for (const r of attendance.records) {
      if (!map.has(r.date)) {
        map.set(r.date, r);
      }
    }
    return map;
  }, [attendance.records]);

  const calendarCells = useMemo(() => {
    const cells: Array<{ day: number | null; dateStr?: string }> = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ day: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(month + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ day: d, dateStr: `${year}-${mm}-${dd}` });
    }
    return cells;
  }, [firstDayOfWeek, daysInMonth, year, month]);

  const monthLabel = viewMonth.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const shiftMonth = (delta: number) => {
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">{t('sdNavAttendance')}</h1>
          <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#00D4FF] shrink-0" />
            <span>{t('sdAttendanceReadOnly')}</span>
          </p>
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-5">
          <div className="text-xs text-slate-400">{t('sdOverallAttendance')}</div>
          <div className="mt-2 font-mono text-3xl font-extrabold text-[#39FF14] tabular-nums">
            {attendance.overallPercentage !== null ? `${attendance.overallPercentage}%` : '—'}
          </div>
          {attendance.overallPercentage !== null && (
            <div className="mt-3 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, attendance.overallPercentage)}%` }}
                transition={{ duration: 0.6 }}
                className="h-full bg-gradient-to-r from-[#00D4FF] to-[#39FF14]"
              />
            </div>
          )}
        </div>
        <div className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-5">
          <div className="text-xs text-slate-400">{t('sdClassesConducted')}</div>
          <div className="mt-2 font-mono text-3xl font-extrabold text-white tabular-nums">
            {attendance.totalConducted}
          </div>
        </div>
        <div className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-5">
          <div className="text-xs text-slate-400">{t('sdClassesAttended')}</div>
          <div className="mt-2 font-mono text-3xl font-extrabold text-[#00D4FF] tabular-nums">
            {attendance.totalAttended}
          </div>
        </div>
        <div className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-5">
          <div className="text-xs text-slate-400">{t('sdTotalAbsences')}</div>
          <div className="mt-2 font-mono text-3xl font-extrabold text-rose-400 tabular-nums">
            {attendance.totalAbsent}
          </div>
          {attendance.totalHolidays > 0 && (
            <div className="mt-1 text-[11px] text-slate-400 font-mono">
              {t('sdTotalHolidays')}: {attendance.totalHolidays}
            </div>
          )}
        </div>
      </div>

      {attendance.records.length === 0 ? (
        <div className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-10 text-center space-y-2">
          <CalendarCheck className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-sm font-medium text-slate-300">{t('sdAttendanceEmpty')}</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Monthly Calendar */}
            <section className="lg:col-span-7 rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-base font-bold text-white">
                  {t('sdMonthlyCalendar')}
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => shiftMonth(-1)}
                    className="p-2 rounded-lg bg-[#060B18] border border-slate-800 text-slate-300 hover:border-[#00D4FF] min-w-[38px] min-h-[38px] flex items-center justify-center"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-semibold text-white min-w-[120px] text-center">
                    {monthLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => shiftMonth(1)}
                    className="p-2 rounded-lg bg-[#060B18] border border-slate-800 text-slate-300 hover:border-[#00D4FF] min-w-[38px] min-h-[38px] flex items-center justify-center"
                    aria-label="Next month"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center">
                {DAY_HEADERS.map((d) => (
                  <div key={d} className="text-[11px] font-semibold text-slate-500 py-1.5">
                    {d}
                  </div>
                ))}
                {calendarCells.map((cell, idx) => {
                  if (!cell.day || !cell.dateStr) {
                    return <div key={`empty-${idx}`} className="aspect-square" />;
                  }
                  const rec = recordByDate.get(cell.dateStr);
                  let cellStyle = 'bg-[#060B18] border-slate-800/70 text-slate-400';
                  let statusMark = '';
                  if (rec?.status === 'Present') {
                    cellStyle = 'bg-[#39FF14]/15 border-[#39FF14]/50 text-[#39FF14] font-bold';
                    statusMark = 'P';
                  } else if (rec?.status === 'Absent') {
                    cellStyle = 'bg-rose-500/15 border-rose-500/50 text-rose-300 font-bold';
                    statusMark = 'A';
                  } else if (rec?.status === 'Late') {
                    cellStyle = 'bg-amber-400/15 border-amber-400/50 text-amber-300 font-bold';
                    statusMark = 'L';
                  } else if (rec?.status === 'Holiday') {
                    cellStyle = 'bg-[#00D4FF]/15 border-[#00D4FF]/50 text-[#00D4FF] font-bold';
                    statusMark = 'H';
                  }

                  return (
                    <div
                      key={cell.dateStr}
                      title={rec ? `${cell.dateStr}: ${rec.status} (${rec.subject})` : cell.dateStr}
                      className={`aspect-square rounded-lg border flex flex-col items-center justify-center text-xs font-mono tabular-nums transition-colors ${cellStyle}`}
                    >
                      <span>{cell.day}</span>
                      {statusMark && <span className="text-[10px] leading-none mt-0.5">{statusMark}</span>}
                    </div>
                  );
                })}
              </div>

              {/* Accessible Legend */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 border-t border-slate-800/80 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#39FF14]/30 border border-[#39FF14]" />
                  {t('sdPresent')} (P)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-rose-500/30 border border-rose-500" />
                  {t('sdAbsent')} (A)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-amber-400/30 border border-amber-400" />
                  {t('sdLate')} (L)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-[#00D4FF]/30 border border-[#00D4FF]" />
                  {t('sdHoliday')} (H)
                </span>
              </div>
            </section>

            {/* Subject-Wise Attendance */}
            <section className="lg:col-span-5 rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-white">
                {t('sdSubjectAttendance')}
              </h2>

              <div className="space-y-4">
                {attendance.subjectBreakdown.map((sub, i) => (
                  <div key={sub.subject} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-white truncate">{sub.subject}</span>
                      <span
                        className={`font-mono font-bold tabular-nums shrink-0 ${
                          sub.percentage < 75 ? 'text-rose-400' : 'text-[#39FF14]'
                        }`}
                      >
                        {sub.percentage}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#060B18] border border-slate-800 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, sub.percentage)}%` }}
                        transition={{ duration: 0.55, delay: i * 0.06 }}
                        className={
                          sub.percentage < 75
                            ? 'h-full bg-rose-500'
                            : 'h-full bg-gradient-to-r from-[#00D4FF] to-[#39FF14]'
                        }
                      />
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                      {sub.attended}/{sub.conducted} {t('sdPresent').toLowerCase()} · {sub.absent}{' '}
                      {t('sdAbsent').toLowerCase()}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Historical Attendance Records Table */}
          <section className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800">
              <h2 className="font-display text-base font-bold text-white">
                {t('sdAttendanceHistory')}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 bg-[#060B18]/60">
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium">Subject</th>
                    <th className="py-3 px-4 font-medium">Batch</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {attendance.records.map((rec) => (
                    <tr key={rec.id} className="hover:bg-[#060B18]/50">
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-200 whitespace-nowrap">
                        {rec.date}
                      </td>
                      <td className="py-3 px-4 font-medium text-white">{rec.subject}</td>
                      <td className="py-3 px-4 text-slate-400">{rec.batchName}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={
                            rec.status === 'Present'
                              ? 'text-[#39FF14] font-semibold'
                              : rec.status === 'Absent'
                                ? 'text-rose-400 font-semibold'
                                : rec.status === 'Holiday'
                                  ? 'text-[#00D4FF] font-semibold'
                                  : 'text-amber-400 font-semibold'
                          }
                        >
                          {rec.status === 'Present'
                            ? t('sdPresent')
                            : rec.status === 'Absent'
                              ? t('sdAbsent')
                              : rec.status === 'Holiday'
                                ? t('sdHoliday')
                                : t('sdLate')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-400">{rec.remarks || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
