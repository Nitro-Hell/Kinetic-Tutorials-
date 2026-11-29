'use client';

import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Award, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { useLang } from '../Providers';
import { StudentPerformanceData } from './types';

interface Props {
  performance: StudentPerformanceData;
}

export function StudentPerformanceSection({ performance }: Props) {
  const { t } = useLang();

  const trendData = performance.results.map((r) => ({
    label: r.testName.length > 18 ? `${r.testName.slice(0, 18)}…` : r.testName,
    fullTitle: r.testName,
    percentage: r.percentage,
    marks: `${r.marksObtained}/${r.maxMarks}`,
    date: r.scheduledDate,
  }));

  const subjectChartData = performance.subjectBreakdown.map((s) => ({
    subject: s.subject,
    average: s.averagePercentage,
    tests: s.testsCount,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">{t('sdPerformanceTitle')}</h1>
      </div>

      {performance.results.length === 0 ? (
        <div className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-10 text-center space-y-3">
          <Award className="w-9 h-9 text-[#00D4FF]/60 mx-auto" />
          <p className="text-sm text-slate-300 max-w-lg mx-auto leading-relaxed">
            {t('sdPerformanceEmpty')}
          </p>
        </div>
      ) : (
        <>
          {/* Summary KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-5">
              <div className="text-xs text-slate-400">{t('sdAverageScore')}</div>
              <div className="mt-2 font-mono text-3xl font-extrabold text-[#00D4FF] tabular-nums">
                {performance.averagePercentage !== null ? `${performance.averagePercentage}%` : '—'}
              </div>
            </div>
            <div className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-5">
              <div className="text-xs text-slate-400">{t('sdTestsEvaluated')}</div>
              <div className="mt-2 font-mono text-3xl font-extrabold text-white tabular-nums">
                {performance.totalTests}
              </div>
            </div>
            <div className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-5">
              <div className="text-xs text-slate-400">{t('sdLatestResult')}</div>
              {performance.latestTest ? (
                <div className="mt-2 flex items-baseline gap-2.5">
                  <span className="font-mono text-3xl font-extrabold text-[#39FF14] tabular-nums">
                    {performance.latestTest.percentage}%
                  </span>
                  <span className="text-xs text-slate-400 truncate">
                    {performance.latestTest.marksObtained}/{performance.latestTest.maxMarks} ·{' '}
                    {performance.latestTest.subject}
                  </span>
                </div>
              ) : (
                <div className="mt-2 font-mono text-3xl font-extrabold text-slate-500">—</div>
              )}
            </div>
          </div>

          {/* Animated Recharts Visualisations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-5 sm:p-6">
              <h2 className="font-display text-sm font-bold text-white mb-4">
                {t('sdPerformanceTrend')}
              </h2>
              <div className="h-64 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="kineticGreenGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#39FF14" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#39FF14" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                    <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                    <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#050914',
                        borderColor: '#1E293B',
                        borderRadius: '10px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="percentage"
                      stroke="#39FF14"
                      strokeWidth={2.5}
                      fill="url(#kineticGreenGrad)"
                      dot={{ fill: '#39FF14', strokeWidth: 0, r: 4 }}
                      activeDot={{ r: 6, fill: '#00D4FF' }}
                      isAnimationActive
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-5 sm:p-6">
              <h2 className="font-display text-sm font-bold text-white mb-4">
                {t('sdSubjectPerformance')}
              </h2>
              <div className="h-64 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={subjectChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                    <XAxis dataKey="subject" stroke="#94A3B8" fontSize={11} />
                    <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#050914',
                        borderColor: '#1E293B',
                        borderRadius: '10px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="average" fill="#00D4FF" radius={[6, 6, 0, 0]} isAnimationActive />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Subject-wise Breakdown Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {performance.subjectBreakdown.map((sub) => (
              <div
                key={sub.subject}
                className="rounded-xl bg-[#0B1224]/85 border border-slate-800 p-4 space-y-1.5"
              >
                <div className="text-xs font-semibold text-[#00D4FF]">{sub.subject}</div>
                <div className="font-mono text-2xl font-extrabold text-white tabular-nums">
                  {sub.averagePercentage}%
                </div>
                <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                  {sub.totalObtained}/{sub.totalMax} ({sub.testsCount} test
                  {sub.testsCount === 1 ? '' : 's'})
                </div>
              </div>
            ))}
          </div>

          {/* Detailed Test-by-Test Table with Previous Test Comparison */}
          <section className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800">
              <h2 className="font-display text-base font-bold text-white">
                {t('sdPreviousComparison')}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 bg-[#060B18]/60">
                    <th className="py-3 px-4 font-medium">Test Name</th>
                    <th className="py-3 px-4 font-medium">Subject</th>
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium text-right">{t('sdMarksObtained')}</th>
                    <th className="py-3 px-4 font-medium text-right">{t('sdPercentage')}</th>
                    <th className="py-3 px-4 font-medium">{t('sdGrade')}</th>
                    <th className="py-3 px-4 font-medium text-right">{t('sdChange')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {[...performance.results].reverse().map((r) => (
                    <tr key={r.id} className="hover:bg-[#060B18]/50">
                      <td className="py-3 px-4 font-semibold text-white">
                        <div>{r.testName}</div>
                        {r.remarks && (
                          <div className="text-[11px] font-normal text-slate-400 mt-0.5">
                            {r.remarks}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-300">{r.subject}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                        {r.scheduledDate}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-white whitespace-nowrap">
                        {r.marksObtained} / {r.maxMarks}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#00D4FF] whitespace-nowrap">
                        {r.percentage}%
                      </td>
                      <td className="py-3 px-4 font-bold text-[#39FF14]">{r.grade}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {r.previousDelta === null ? (
                          <span className="text-slate-500 inline-flex items-center gap-1">
                            <Minus className="w-3 h-3" />
                            Base
                          </span>
                        ) : r.previousDelta >= 0 ? (
                          <span className="text-[#39FF14] inline-flex items-center gap-1 font-semibold">
                            <TrendingUp className="w-3.5 h-3.5" />+{r.previousDelta}%
                          </span>
                        ) : (
                          <span className="text-rose-400 inline-flex items-center gap-1 font-semibold">
                            <TrendingDown className="w-3.5 h-3.5" />
                            {r.previousDelta}%
                          </span>
                        )}
                      </td>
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
