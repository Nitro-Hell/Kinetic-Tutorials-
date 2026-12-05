'use client';

import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
} from 'recharts';
import { Printer, CheckCircle2, Play } from 'lucide-react';
import { SessionUser } from '../Providers';
import { INSTITUTE_INFO } from '@/src/lib/i18n';

interface QuestionItem {
  id: number;
  questionText: string;
  subject: string;
  chapter: string;
  topic: string;
  difficulty: string;
  questionType: string;
  options: string[];
  correctAnswer?: string;
  marks: number;
  negativeMarks: number;
}

interface ExamItem {
  id: number;
  title: string;
  examType: string;
  mode: string;
  batchId: number;
  subject: string;
  scheduledDate: string;
  durationMinutes: number;
  maxMarks: number;
  negativeMarkingEnabled: boolean;
  questionIds: number[];
  status: string;
}

interface ResultItem {
  id: number;
  examinationId: number;
  studentId: number;
  studentName: string;
  rollNumber: string;
  currentClass: string;
  examTitle: string;
  subject: string;
  scheduledDate: string;
  marksObtained: number;
  maxMarks: number;
  percentageFloat: number;
  grade: string;
  batchRank: number;
  remarks: string | null;
  isRechecked: boolean;
}

export function ExamsAndAnalyticsPanel({
  mode,
  user,
  batches,
  students,
  questions,
  examinations,
  results,
  apiFetch,
  onReload,
}: {
  mode: 'exams' | 'analytics';
  user: SessionUser;
  batches: Array<{ id: number; name: string }>;
  students: Array<{ id: number; fullName: string; rollNumber: string }>;
  questions: QuestionItem[];
  examinations: ExamItem[];
  results: ResultItem[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const canAuthor = user.role === 'super_admin' || user.role === 'admin' || user.role === 'teacher';
  const canManageQuestionBank =
    user.role === 'super_admin' ||
    user.role === 'admin' ||
    (user.role === 'teacher' && Boolean(user.isMainContentTeacher));
  const [subTab, setSubTab] = useState<'exams' | 'bank' | 'marks' | 'results'>('exams');
  const [msg, setMsg] = useState<string | null>(null);

  // Question Bank form
  const [qText, setQText] = useState('');
  const [qSubject, setQSubject] = useState('Physics');
  const [qChapter, setQChapter] = useState('Mechanics');
  const [qTopic, setQTopic] = useState('Kinematics');
  const [qDiff, setQDiff] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [qType, setQType] = useState<'MCQ' | 'Subjective'>('MCQ');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [qMarks, setQMarks] = useState('4');
  const [qNeg, setQNeg] = useState('1');

  // Exam form
  const [eTitle, setETitle] = useState('');
  const [eType, setEType] = useState('Weekly Test');
  const [eMode, setEMode] = useState<'MCQ' | 'Subjective' | 'Mixed'>('MCQ');
  const [eBatchId, setEBatchId] = useState(batches[0]?.id ? String(batches[0].id) : '');
  const [eSubject, setESubject] = useState('Physics');
  const [eDate, setEDate] = useState(new Date().toISOString().slice(0, 10));
  const [eStartTime, setEStartTime] = useState('10:00');
  const [eSyllabus, setESyllabus] = useState('');
  const [eDuration, setEDuration] = useState('60');
  const [eMaxMarks, setEMaxMarks] = useState('40');
  const [eNeg, setENeg] = useState(true);
  const [selectedQIds, setSelectedQIds] = useState<number[]>([]);

  // Manual marks entry form
  const [mExamId, setMExamId] = useState(examinations[0]?.id ? String(examinations[0].id) : '');
  const [mStudentId, setMStudentId] = useState(students[0]?.id ? String(students[0].id) : '');
  const [mMarks, setMMarks] = useState('');
  const [mRemarks, setMRemarks] = useState('');
  const [mRechecked, setMRechecked] = useState(false);

  // Live MCQ attempt state for students
  const [attemptExam, setAttemptExam] = useState<ExamItem | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  // Printable Report Card selection
  const [reportCard, setReportCard] = useState<ResultItem | null>(null);

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const options = qType === 'MCQ' ? [optA, optB, optC, optD].filter(Boolean) : [];
    const res = await apiFetch('/api/exams', {
      method: 'POST',
      body: JSON.stringify({
        resource: 'question',
        questionText: qText,
        subject: qSubject,
        chapter: qChapter,
        topic: qTopic,
        difficulty: qDiff,
        questionType: qType,
        options,
        correctAnswer: correctAnswer || options[0] || 'Answer key',
        marks: Number(qMarks) || 4,
        negativeMarks: Number(qNeg) || 0,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setMsg('Question added to central Question Bank.');
      setQText('');
      setOptA('');
      setOptB('');
      setOptC('');
      setOptD('');
      setCorrectAnswer('');
      await onReload();
    } else {
      setMsg(data.error || 'Only the designated Main Content Teacher or Admin can add practice questions.');
    }
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/exams', {
      method: 'POST',
      body: JSON.stringify({
        resource: 'examination',
        title: eTitle,
        examType: eType,
        mode: eMode,
        batchId: Number(eBatchId),
        subject: eSubject,
        scheduledDate: eDate,
        startTime: eStartTime,
        syllabus: eSyllabus,
        durationMinutes: Number(eDuration) || 60,
        maxMarks: Number(eMaxMarks) || 100,
        negativeMarkingEnabled: eNeg,
        questionIds: selectedQIds,
        status: 'Published',
      }),
    });
    if (res.ok) {
      setMsg('Examination scheduled and published to batch.');
      setETitle('');
      setESyllabus('');
      setSelectedQIds([]);
      await onReload();
    }
  };

  const handleManualMarks = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/exams', {
      method: 'POST',
      body: JSON.stringify({
        resource: 'manual_result',
        examinationId: Number(mExamId),
        studentId: Number(mStudentId),
        marksObtained: Number(mMarks),
        remarks: mRemarks,
        isRechecked: mRechecked,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setMsg('Marks recorded and tie-aware batch rankings recalculated.');
      setMMarks('');
      setMRemarks('');
      await onReload();
    } else {
      setMsg(data.error || 'Could not record marks.');
    }
  };

  const handleSubmitMcq = async () => {
    if (!attemptExam) return;
    const res = await apiFetch('/api/exams', {
      method: 'POST',
      body: JSON.stringify({
        resource: 'attempt_mcq',
        examinationId: attemptExam.id,
        answers,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setMsg(
        `MCQ Test Evaluated: ${data.result.marksObtained}/${data.result.maxMarks} (${data.result.percentageFloat}% · Grade ${data.result.grade}).`
      );
      setAttemptExam(null);
      setAnswers({});
      await onReload();
    }
  };

  // Real DB-calculated Analytics (never fabricated)
  const subjectAverages = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    for (const r of results) {
      const key = r.subject || 'General';
      const cur = map.get(key) ?? { sum: 0, count: 0 };
      cur.sum += r.percentageFloat;
      cur.count += 1;
      map.set(key, cur);
    }
    return Array.from(map.entries()).map(([subject, val]) => ({
      subject,
      average: Number((val.sum / val.count).toFixed(1)),
      tests: val.count,
    }));
  }, [results]);

  const progressionData = useMemo(
    () =>
      [...results]
        .reverse()
        .map((r) => ({
          label: r.examTitle.slice(0, 18),
          percentage: r.percentageFloat,
          marks: r.marksObtained,
        })),
    [results]
  );

  if (mode === 'analytics') {
    const strongest = subjectAverages.length
      ? [...subjectAverages].sort((a, b) => b.average - a.average)[0]
      : null;
    const weakest = subjectAverages.length
      ? [...subjectAverages].sort((a, b) => a.average - b.average)[0]
      : null;

    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Academic Performance Analytics</h2>
          <p className="text-xs text-slate-400">
            Calculated exclusively from actual published examination results in PostgreSQL. No fabricated performance metrics.
          </p>
        </div>

        {results.length === 0 ? (
          <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-8 text-center text-sm text-slate-400">
            No published test results recorded yet. Analytics charts populate automatically as soon as examinations are graded.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
                <div className="text-xs text-slate-400">Published Results Analyzed</div>
                <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                  {results.length}
                </div>
              </div>
              <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
                <div className="text-xs text-slate-400">Strongest Subject</div>
                <div className="mt-1 text-lg font-bold text-[#39FF14]">
                  {strongest ? `${strongest.subject} (${strongest.average}%)` : '—'}
                </div>
              </div>
              <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
                <div className="text-xs text-slate-400">Focus / Improvement Area</div>
                <div className="mt-1 text-lg font-bold text-[#00D4FF]">
                  {weakest ? `${weakest.subject} (${weakest.average}%)` : '—'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
                <h3 className="text-sm font-semibold text-white mb-4">Subject-Wise Average (%)</h3>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={subjectAverages}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                      <XAxis dataKey="subject" stroke="#94A3B8" fontSize={11} />
                      <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#060B18',
                          borderColor: '#334155',
                          color: '#F8FAFC',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="average" fill="#00D4FF" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
                <h3 className="text-sm font-semibold text-white mb-4">Marks Progression (%)</h3>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={progressionData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                      <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                      <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#060B18',
                          borderColor: '#334155',
                          color: '#F8FAFC',
                          fontSize: '12px',
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="percentage"
                        stroke="#39FF14"
                        strokeWidth={2}
                        dot={{ fill: '#39FF14', r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Examinations, Question Bank &amp; Report Cards</h2>
          <p className="text-xs text-slate-400">
            MCQ auto-evaluation, subjective marks entry, rechecking, and tie-aware batch rankings.
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-lg bg-[#0B1224] border border-slate-800">
          {(
            [
              { id: 'exams', label: 'Examinations' },
              ...(canAuthor ? [{ id: 'bank', label: `Question Bank (${questions.length})` }] : []),
              ...(canAuthor ? [{ id: 'marks', label: 'Marks Entry' }] : []),
              { id: 'results', label: `Results (${results.length})` },
            ] as Array<{ id: 'exams' | 'bank' | 'marks' | 'results'; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                subTab === tab.id ? 'bg-[#00D4FF] text-[#060B18]' : 'text-slate-300 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div className="rounded-lg bg-emerald-950/60 border border-emerald-700/60 px-4 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#39FF14]" />
          <span>{msg}</span>
        </div>
      )}

      {/* Live Student MCQ Attempt View */}
      {attemptExam && (
        <div className="rounded-xl bg-[#0B1224] border border-[#00D4FF]/60 p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-base font-bold text-white">{attemptExam.title}</h3>
              <p className="text-xs text-slate-400">
                {attemptExam.subject} · {attemptExam.durationMinutes} min · Max Marks: {attemptExam.maxMarks}
                {attemptExam.negativeMarkingEnabled ? ' · Negative Marking Active' : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAttemptExam(null)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Cancel
            </button>
          </div>
          <div className="space-y-4">
            {questions
              .filter((q) => attemptExam.questionIds.includes(q.id))
              .map((q, idx) => (
                <div key={q.id} className="rounded-lg bg-[#060B18] border border-slate-800 p-4 space-y-2.5">
                  <div className="text-sm font-medium text-white">
                    {idx + 1}. {q.questionText}{' '}
                    <span className="font-mono text-xs text-slate-400">
                      (+{q.marks} / -{q.negativeMarks})
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt) => (
                      <label
                        key={opt}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer ${
                          answers[String(q.id)] === opt
                            ? 'border-[#00D4FF] bg-[#00D4FF]/10 text-white'
                            : 'border-slate-800 text-slate-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`q_${q.id}`}
                          value={opt}
                          checked={answers[String(q.id)] === opt}
                          onChange={() => setAnswers((p) => ({ ...p, [String(q.id)]: opt }))}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
          </div>
          <button
            type="button"
            onClick={handleSubmitMcq}
            className="px-5 py-2.5 rounded-lg bg-[#39FF14] text-[#060B18] text-xs font-bold"
          >
            Submit Answers for Auto-Evaluation
          </button>
        </div>
      )}

      {subTab === 'exams' && (
        <div className="space-y-6">
          {canAuthor && (
            <form
              onSubmit={handleCreateExam}
              className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-4"
            >
              <h3 className="text-sm font-semibold text-white">Create Examination</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={eTitle}
                  onChange={(e) => setETitle(e.target.value)}
                  placeholder="Exam Title (e.g. Monthly Physics Test)"
                  className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white sm:col-span-2"
                />
                <select
                  value={eType}
                  onChange={(e) => setEType(e.target.value)}
                  className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
                >
                  {[
                    'Class Test',
                    'Weekly Test',
                    'Monthly Test',
                    'Unit Test',
                    'Mock Exam',
                    'Full-Length',
                    'Competitive Practice',
                  ].map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <select
                  value={eMode}
                  onChange={(e) => setEMode(e.target.value as 'MCQ' | 'Subjective' | 'Mixed')}
                  className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
                >
                  <option value="MCQ">MCQ (Auto-Evaluated)</option>
                  <option value="Subjective">Subjective (Manual Grading)</option>
                  <option value="Mixed">Mixed</option>
                </select>
                <select
                  required
                  value={eBatchId}
                  onChange={(e) => setEBatchId(e.target.value)}
                  className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
                >
                  <option value="">Select Batch</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={eSubject}
                  onChange={(e) => setESubject(e.target.value)}
                  placeholder="Subject"
                  className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
                />
                <div className="flex gap-2">
                  <input
                    type="date"
                    required
                    value={eDate}
                    onChange={(e) => setEDate(e.target.value)}
                    className="w-3/5 rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="time"
                    required
                    value={eStartTime}
                    onChange={(e) => setEStartTime(e.target.value)}
                    className="w-2/5 rounded-lg bg-[#060B18] border border-slate-800 px-2 py-2 text-xs font-mono text-white"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={eDuration}
                    onChange={(e) => setEDuration(e.target.value)}
                    placeholder="Mins"
                    className="w-1/2 rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs font-mono text-white"
                  />
                  <input
                    type="number"
                    value={eMaxMarks}
                    onChange={(e) => setEMaxMarks(e.target.value)}
                    placeholder="Max Marks"
                    className="w-1/2 rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
                <textarea
                  rows={2}
                  value={eSyllabus}
                  onChange={(e) => setESyllabus(e.target.value)}
                  placeholder="Complete test syllabus (chapters, topics, NCERT exercises)..."
                  className="sm:col-span-2 lg:col-span-4 rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
                />
              </div>

              {questions.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs text-slate-400">Select Questions from Question Bank (optional for MCQ):</div>
                  <div className="max-h-32 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {questions.map((q) => (
                      <label
                        key={q.id}
                        className="flex items-center gap-2 text-xs text-slate-300 bg-[#060B18] border border-slate-800 rounded px-2.5 py-1.5"
                      >
                        <input
                          type="checkbox"
                          checked={selectedQIds.includes(q.id)}
                          onChange={(e) =>
                            setSelectedQIds((prev) =>
                              e.target.checked ? [...prev, q.id] : prev.filter((id) => id !== q.id)
                            )
                          }
                        />
                        <span className="truncate">
                          [{q.subject}] {q.questionText}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={eNeg}
                    onChange={(e) => setENeg(e.target.checked)}
                  />
                  Enable negative marking for MCQ evaluation
                </label>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold"
                >
                  Schedule Examination
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {examinations.map((ex) => (
              <div
                key={ex.id}
                className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="text-[#00D4FF]">
                      {ex.examType} · {ex.mode}
                    </span>
                    <span className="font-mono">{ex.scheduledDate}</span>
                  </div>
                  <h3 className="mt-1.5 text-base font-bold text-white">{ex.title}</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    {ex.subject} · {ex.durationMinutes} min · Max Marks: {ex.maxMarks} · Status:{' '}
                    <span className="text-[#39FF14]">{ex.status}</span>
                  </p>
                </div>
                {user.role === 'student' && ex.mode === 'MCQ' && ex.questionIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAttemptExam(ex)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold self-start"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Attempt MCQ Test
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'bank' && canAuthor && (
        <div className="space-y-6">
          {canManageQuestionBank ? (
            <form
              onSubmit={handleAddQuestion}
              className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-3"
            >
              <h3 className="text-sm font-semibold text-white">Add Question to Central Bank</h3>
              <textarea
                required
                rows={2}
                value={qText}
                onChange={(e) => setQText(e.target.value)}
                placeholder="Enter question text..."
                className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
              />
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <input value={qSubject} onChange={(e) => setQSubject(e.target.value)} placeholder="Subject" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
                <input value={qChapter} onChange={(e) => setQChapter(e.target.value)} placeholder="Chapter" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
                <input value={qTopic} onChange={(e) => setQTopic(e.target.value)} placeholder="Topic" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
                <select value={qDiff} onChange={(e) => setQDiff(e.target.value as 'Easy' | 'Medium' | 'Hard')} className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white">
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
                <select value={qType} onChange={(e) => setQType(e.target.value as 'MCQ' | 'Subjective')} className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white">
                  <option value="MCQ">MCQ</option>
                  <option value="Subjective">Subjective</option>
                </select>
              </div>
              {qType === 'MCQ' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input value={optA} onChange={(e) => setOptA(e.target.value)} placeholder="Option A" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
                  <input value={optB} onChange={(e) => setOptB(e.target.value)} placeholder="Option B" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
                  <input value={optC} onChange={(e) => setOptC(e.target.value)} placeholder="Option C" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
                  <input value={optD} onChange={(e) => setOptD(e.target.value)} placeholder="Option D" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input required value={correctAnswer} onChange={(e) => setCorrectAnswer(e.target.value)} placeholder="Exact Correct Answer / Key" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
                <input type="number" value={qMarks} onChange={(e) => setQMarks(e.target.value)} placeholder="Marks (+)" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs font-mono text-white" />
                <input type="number" value={qNeg} onChange={(e) => setQNeg(e.target.value)} placeholder="Negative Marks (-)" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs font-mono text-white" />
              </div>
              <button type="submit" className="px-5 py-2 rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold">
                Save to Question Bank
              </button>
            </form>
          ) : (
            <div className="rounded-xl bg-[#0B1224] border border-amber-500/40 px-4 py-3 text-xs text-amber-200">
              <strong>Read-Only Question Bank:</strong> Only the designated Main Content Teacher or Admin can add or delete central practice questions.
            </div>
          )}

          <div className="space-y-2.5">
            {questions.map((q) => (
              <div key={q.id} className="rounded-xl bg-[#0B1224] border border-slate-800 p-4 text-xs">
                <div className="text-[#00D4FF]">
                  {q.subject} · {q.chapter} · {q.difficulty} · {q.questionType} (+{q.marks}/-{q.negativeMarks})
                </div>
                <p className="mt-1 text-sm text-white">{q.questionText}</p>
                {q.correctAnswer && (
                  <p className="mt-1 text-[#39FF14]">Answer Key: {q.correctAnswer}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'marks' && canAuthor && (
        <form
          onSubmit={handleManualMarks}
          className="rounded-xl bg-[#0B1224] border border-slate-800 p-6 space-y-4 max-w-2xl"
        >
          <h3 className="text-sm font-semibold text-white">Subjective Evaluation, Marks Entry &amp; Rechecking</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select required value={mExamId} onChange={(e) => setMExamId(e.target.value)} className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white">
              <option value="">Select Examination</option>
              {examinations.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title} (Max {ex.maxMarks})
                </option>
              ))}
            </select>
            <select required value={mStudentId} onChange={(e) => setMStudentId(e.target.value)} className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white">
              <option value="">Select Student</option>
              {students.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.fullName} ({st.rollNumber})
                </option>
              ))}
            </select>
            <input type="number" required min={0} value={mMarks} onChange={(e) => setMMarks(e.target.value)} placeholder="Marks Obtained" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs font-mono text-white" />
            <input type="text" value={mRemarks} onChange={(e) => setMRemarks(e.target.value)} placeholder="Teacher remarks" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input type="checkbox" checked={mRechecked} onChange={(e) => setMRechecked(e.target.checked)} />
            Mark as Rechecked Result
          </label>
          <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#39FF14] text-[#060B18] text-xs font-bold">
            Save &amp; Publish Result
          </button>
        </form>
      )}

      {subTab === 'results' && (
        <div className="rounded-xl bg-[#0B1224] border border-slate-800 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-3 px-4 font-medium">Exam</th>
                <th className="py-3 px-4 font-medium">Student</th>
                <th className="py-3 px-4 font-medium text-right">Marks</th>
                <th className="py-3 px-4 font-medium text-right">%</th>
                <th className="py-3 px-4 font-medium">Grade</th>
                <th className="py-3 px-4 font-medium text-right">Batch Rank</th>
                <th className="py-3 px-4 font-medium text-right">Report Card</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {results.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 px-4 text-center text-slate-400">
                    No published results yet.
                  </td>
                </tr>
              ) : (
                results.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4 text-white font-medium">
                      {r.examTitle}
                      <span className="block text-[11px] text-slate-400">{r.subject}</span>
                    </td>
                    <td className="py-3 px-4 text-slate-200">{r.studentName}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                      {r.marksObtained} / {r.maxMarks}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#00D4FF]">
                      {r.percentageFloat}%
                    </td>
                    <td className="py-3 px-4 font-bold text-[#39FF14]">{r.grade}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                      #{r.batchRank}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setReportCard(r)}
                        className="inline-flex items-center gap-1 text-[#00D4FF] hover:underline"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Report Card
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Printable Student Report Card Modal */}
      {reportCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white text-slate-900 p-7 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 no-print">
              <span className="text-xs font-semibold text-slate-500">Student Report Card</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => setReportCard(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                >
                  Close
                </button>
              </div>
            </div>
            <div className="border-b-2 border-slate-900 pb-3">
              <h3 className="text-lg font-extrabold">KINETIC TUTORIALS — REPORT CARD</h3>
              <p className="text-xs text-slate-600">{INSTITUTE_INFO.fullAddress} · {INSTITUTE_INFO.phone}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <div className="text-xs text-slate-500">Student</div>
                <div className="font-bold">{reportCard.studentName}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Roll No. / Class</div>
                <div className="font-mono font-semibold">
                  {reportCard.rollNumber} · {reportCard.currentClass}
                </div>
              </div>
              <div className="col-span-2">
                <div className="text-xs text-slate-500">Examination</div>
                <div className="font-semibold">
                  {reportCard.examTitle} ({reportCard.subject})
                </div>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-3 rounded-lg bg-slate-50 border border-slate-200 p-4 text-center">
              <div>
                <div className="text-[11px] text-slate-500">Marks</div>
                <div className="font-mono font-bold text-base">
                  {reportCard.marksObtained}/{reportCard.maxMarks}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Percentage</div>
                <div className="font-mono font-bold text-base">{reportCard.percentageFloat}%</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Grade</div>
                <div className="font-bold text-base">{reportCard.grade}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Batch Rank</div>
                <div className="font-mono font-bold text-base">#{reportCard.batchRank}</div>
              </div>
            </div>
            {reportCard.remarks && (
              <p className="text-xs text-slate-700">
                <strong>Faculty Remarks:</strong> {reportCard.remarks}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
