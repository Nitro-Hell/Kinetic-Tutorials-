'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Calendar, Clock, MapPin, User, BookOpenCheck, Sparkles } from 'lucide-react';
import { useLang } from '../Providers';
import { StudentTimetableData, UpcomingTestItem } from './types';

const ALL_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

const JS_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function StudentTimetableSection({ timetable }: { timetable: StudentTimetableData }) {
  const { lang, t } = useLang();
  const todayName = JS_WEEKDAYS[new Date().getDay()];
  const [selectedDay, setSelectedDay] = useState<string>('ALL');

  const daysToRender = selectedDay === 'ALL' ? ALL_DAYS : ALL_DAYS.filter((d) => d === selectedDay);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">{t('sdTimetableTitle')}</h1>
          <p className="text-xs text-slate-400 mt-1">
            {t('sdTodaySchedule')}: <span className="text-[#39FF14] font-semibold">{todayName}</span>
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setSelectedDay('ALL')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[38px] ${
              selectedDay === 'ALL'
                ? 'bg-[#00D4FF] text-[#050914]'
                : 'bg-[#0B1224] border border-slate-800 text-slate-300 hover:border-[#00D4FF]'
            }`}
          >
            {t('sdFilterAll')}
          </button>
          {ALL_DAYS.map((day) => (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[38px] ${
                selectedDay === day
                  ? 'bg-[#00D4FF] text-[#050914]'
                  : day === todayName
                    ? 'bg-[#39FF14]/15 border border-[#39FF14]/45 text-[#39FF14]'
                    : 'bg-[#0B1224] border border-slate-800 text-slate-300 hover:border-[#00D4FF]'
              }`}
            >
              {day.slice(0, 3)}
            </button>
          ))}
        </div>
      </div>

      {timetable.schedule.length === 0 ? (
        <div className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-10 text-center space-y-2">
          <Calendar className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-sm text-slate-300">{t('sdTimetableEmpty')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {daysToRender.map((day) => {
            const isToday = day === todayName;
            const slots = timetable.schedule.filter((s) => s.dayOfWeek === day && !s.isHoliday);
            const isSundayHoliday = day === 'Sunday' && timetable.sundaySetting.isHoliday && slots.length === 0;

            return (
              <motion.section
                key={day}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`rounded-2xl bg-[#0B1224]/85 backdrop-blur-xl border p-5 space-y-3.5 ${
                  isToday
                    ? 'border-[#39FF14]/60 shadow-[0_0_30px_rgba(57,255,20,0.12)]'
                    : 'border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
                  <h2 className="font-display text-base font-bold text-white">{day}</h2>
                  {isToday && (
                    <span className="text-xs font-bold text-[#39FF14] uppercase tracking-wider">
                      {t('sdTodayBadge')}
                    </span>
                  )}
                </div>

                {isSundayHoliday ? (
                  <div className="rounded-xl bg-[#060B18] border border-slate-800/80 p-4 text-xs text-slate-400">
                    <div className="font-semibold text-[#00D4FF] mb-1">{t('sdHoliday')}</div>
                    {lang === 'hi' ? timetable.sundaySetting.noteHi : timetable.sundaySetting.note}
                  </div>
                ) : slots.length === 0 ? (
                  <div className="rounded-xl bg-[#060B18] border border-slate-800/80 p-4 text-xs text-slate-500">
                    {t('sdNoClassesToday')}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {slots.map((slot) => (
                      <div
                        key={slot.id}
                        className="rounded-xl bg-[#060B18] border border-slate-800 hover:border-[#00D4FF]/45 p-3.5 space-y-2 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-white">{slot.subject}</span>
                          <span className="font-mono text-xs font-semibold text-[#39FF14] tabular-nums whitespace-nowrap">
                            {slot.startTime} – {slot.endTime}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <User className="w-3.5 h-3.5 text-[#00D4FF]" />
                            {slot.teacherName}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-500" />
                            {slot.classroom}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">{slot.batchName}</div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.section>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function StudentTestsSection({ tests }: { tests: UpcomingTestItem[] }) {
  const { t } = useLang();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">{t('sdTestsTitle')}</h1>
      </div>

      {tests.length === 0 ? (
        <div className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-10 text-center space-y-2">
          <BookOpenCheck className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-sm text-slate-300">{t('sdTestsEmpty')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {tests.map((test, idx) => (
            <motion.article
              key={test.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: idx * 0.05 }}
              className="rounded-2xl bg-[#0B1224]/85 backdrop-blur-xl border border-slate-800 hover:border-[#00D4FF]/50 p-5 sm:p-6 space-y-4 transition-colors"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-[#00D4FF]">
                    {test.subject} · {test.examType}
                  </div>
                  <h2 className="font-display text-lg font-bold text-white">{test.title}</h2>
                  <div className="text-xs text-slate-400">{test.batchName}</div>
                </div>
                <div className="rounded-xl bg-[#060B18] border border-[#39FF14]/40 px-3.5 py-2 text-right font-mono tabular-nums shrink-0">
                  <div className="text-xs font-bold text-[#39FF14]">{test.scheduledDate}</div>
                  <div className="text-[11px] text-slate-300 mt-0.5 flex items-center justify-end gap-1">
                    <Clock className="w-3 h-3 text-[#00D4FF]" />
                    {test.startTime}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-xl bg-[#060B18] border border-slate-800/80 p-3.5 text-center font-mono tabular-nums">
                <div>
                  <div className="text-[11px] font-sans text-slate-400">{t('sdTotalMarks')}</div>
                  <div className="text-sm font-bold text-white mt-0.5">{test.maxMarks}</div>
                </div>
                <div>
                  <div className="text-[11px] font-sans text-slate-400">{t('sdDuration')}</div>
                  <div className="text-sm font-bold text-[#00D4FF] mt-0.5">
                    {test.durationMinutes} {t('sdMinutes')}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-sans text-slate-400">Mode</div>
                  <div className="text-sm font-bold text-[#39FF14] mt-0.5">{test.mode}</div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#00D4FF]" />
                  {t('sdSyllabus')}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed rounded-xl bg-[#060B18]/70 border border-slate-800/60 p-3.5 whitespace-pre-wrap">
                  {test.syllabus || t('sdNoSyllabus')}
                </p>
              </div>
            </motion.article>
          ))}
        </div>
      )}
    </div>
  );
}
