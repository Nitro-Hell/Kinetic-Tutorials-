'use client';

import React, { useState } from 'react';
import { Calendar, Download, FileUp, CheckCircle2, AlertCircle } from 'lucide-react';
import { SessionUser } from '../Providers';

interface BatchItem {
  id: number;
  name: string;
  classroom: string;
  scheduleText: string;
  teacherId: number | null;
}

interface StudentItem {
  id: number;
  fullName: string;
  rollNumber: string;
  currentClass: string;
}

interface TeacherItem {
  id: number;
  fullName: string;
}

interface AttendanceRow {
  id: number;
  batchId: number;
  studentId: number;
  date: string;
  status: string;
}

interface TimetableRow {
  id: number;
  batchId: number;
  teacherId: number | null;
  subject: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  classroom: string;
  isHoliday: boolean;
  holidayNote: string | null;
}

interface MaterialRow {
  id: number;
  title: string;
  classLevel: string;
  subject: string;
  chapter: string;
  materialType: string;
  fileName: string;
  fileSizeBytes: number;
}

interface AssignmentRow {
  id: number;
  title: string;
  instructions: string;
  batchId: number;
  subject: string;
  dueDate: string;
  assignmentType: string;
}

interface SubmissionRow {
  id: number;
  assignmentId: number;
  studentId: number;
  responseText: string;
  status: string;
  teacherFeedback: string | null;
  marksAwarded: number | null;
}

export function AttendancePanel({
  user,
  batches,
  students,
  attendance,
  apiFetch,
  onReload,
}: {
  user: SessionUser;
  batches: BatchItem[];
  students: StudentItem[];
  attendance: AttendanceRow[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const canMark = user.role === 'super_admin' || user.role === 'admin' || user.role === 'teacher';
  const [selectedBatch, setSelectedBatch] = useState(batches[0]?.id ? String(batches[0].id) : '');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [attSubject, setAttSubject] = useState('');
  const [marks, setMarks] = useState<Record<number, 'Present' | 'Absent' | 'Late' | 'Holiday'>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleSave = async () => {
    if (!selectedBatch || students.length === 0) return;
    const entries = students.map((s) => ({
      studentId: s.id,
      status: marks[s.id] ?? 'Present',
    }));
    const res = await apiFetch('/api/academics', {
      method: 'POST',
      body: JSON.stringify({
        resource: 'attendance',
        batchId: Number(selectedBatch),
        date,
        subject: attSubject.trim() || undefined,
        entries,
      }),
    });
    if (res.ok) {
      setFeedback(`Attendance saved for ${entries.length} student(s) on ${date}.`);
      await onReload();
    }
  };

  // Student-wise attendance shortage calculation (< 75%)
  const statsByStudent = new Map<number, { present: number; total: number }>();
  for (const row of attendance) {
    const cur = statsByStudent.get(row.studentId) ?? { present: 0, total: 0 };
    cur.total += 1;
    if (row.status === 'Present') cur.present += 1;
    statsByStudent.set(row.studentId, cur);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Offline Classroom Attendance</h2>
        <p className="text-xs text-slate-400">
          Mark daily batch attendance, review history, and identify students below 75% attendance.
        </p>
      </div>

      {feedback && (
        <div className="rounded-lg bg-emerald-950/60 border border-emerald-700/60 px-4 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#39FF14]" />
          <span>{feedback}</span>
        </div>
      )}

      {canMark && (
        <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedBatch}
              onChange={(e) => setSelectedBatch(e.target.value)}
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
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={attSubject}
              onChange={(e) => setAttSubject(e.target.value)}
              placeholder="Subject (optional, e.g. Physics)"
              className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
            />
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold"
            >
              Save Attendance Register
            </button>
          </div>

          <div className="divide-y divide-slate-800/70">
            {students.length === 0 ? (
              <p className="py-4 text-xs text-slate-400">
                No students enrolled yet. Enroll students via Admissions or Students &amp; Batches.
              </p>
            ) : (
              students.map((st) => {
                const current = marks[st.id] ?? 'Present';
                return (
                  <div key={st.id} className="py-2.5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <span className="text-sm font-medium text-white">{st.fullName}</span>
                      <span className="ml-2 font-mono text-xs text-slate-500">
                        {st.rollNumber} · {st.currentClass}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {(['Present', 'Absent', 'Late', 'Holiday'] as const).map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => setMarks((prev) => ({ ...prev, [st.id]: status }))}
                          className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                            current === status
                              ? status === 'Present'
                                ? 'bg-[#39FF14] text-[#060B18]'
                                : status === 'Absent'
                                  ? 'bg-rose-500 text-white'
                                  : status === 'Holiday'
                                    ? 'bg-[#00D4FF] text-[#060B18]'
                                    : 'bg-amber-400 text-[#060B18]'
                              : 'bg-[#060B18] border border-slate-800 text-slate-400'
                          }`}
                        >
                          {status}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Attendance History & Shortage Summary */}
      <div className="rounded-xl bg-[#0B1224] border border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-3 px-4 font-medium">Date</th>
              <th className="py-3 px-4 font-medium">Student ID</th>
              <th className="py-3 px-4 font-medium">Batch ID</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Overall %</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {attendance.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 px-4 text-center text-slate-400">
                  No attendance entries recorded yet.
                </td>
              </tr>
            ) : (
              attendance.slice(0, 40).map((row) => {
                const st = statsByStudent.get(row.studentId);
                const pct = st && st.total > 0 ? Math.round((st.present / st.total) * 100) : 100;
                const studentObj = students.find((s) => s.id === row.studentId);
                return (
                  <tr key={row.id}>
                    <td className="py-2.5 px-4 font-mono text-slate-300">{row.date}</td>
                    <td className="py-2.5 px-4 text-white">
                      {studentObj ? studentObj.fullName : `Student #${row.studentId}`}
                    </td>
                    <td className="py-2.5 px-4 text-slate-400">
                      {batches.find((b) => b.id === row.batchId)?.name ?? `Batch #${row.batchId}`}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={
                          row.status === 'Present'
                            ? 'text-[#39FF14] font-semibold'
                            : row.status === 'Absent'
                              ? 'text-rose-400 font-semibold'
                              : 'text-amber-400 font-semibold'
                        }
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      <span className={pct < 75 ? 'text-rose-400 font-semibold' : 'text-slate-200'}>
                        {pct}% {pct < 75 ? '(Shortage)' : ''}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TimetablePanel({
  user,
  batches,
  teachers,
  timetables,
  apiFetch,
  onReload,
}: {
  user: SessionUser;
  batches: BatchItem[];
  teachers: TeacherItem[];
  timetables: TimetableRow[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const canEdit = user.role === 'super_admin' || user.role === 'admin' || user.role === 'teacher';
  const [batchId, setBatchId] = useState(batches[0]?.id ? String(batches[0].id) : '');
  const [teacherId, setTeacherId] = useState(teachers[0]?.id ? String(teachers[0].id) : '');
  const [subject, setSubject] = useState('Physics');
  const [dayOfWeek, setDayOfWeek] = useState('Monday');
  const [startTime, setStartTime] = useState('16:00');
  const [endTime, setEndTime] = useState('17:30');
  const [classroom, setClassroom] = useState('Room A-1');
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMsg(null);
    const res = await apiFetch('/api/academics', {
      method: 'POST',
      body: JSON.stringify({
        resource: 'timetable',
        batchId: Number(batchId),
        teacherId: teacherId ? Number(teacherId) : null,
        subject,
        dayOfWeek,
        startTime,
        endTime,
        classroom,
        isHoliday: false,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not schedule class.');
    } else {
      setMsg('Offline classroom slot scheduled (verified free of teacher/room conflicts).');
      await onReload();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Offline Classroom Timetable</h2>
        <p className="text-xs text-slate-400">
          Physical room allocation and batch schedules with automatic teacher and classroom conflict prevention.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-950/60 border border-red-700/60 px-4 py-2.5 text-xs text-red-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-400" />
          <span>{error}</span>
        </div>
      )}
      {msg && (
        <div className="rounded-lg bg-emerald-950/60 border border-emerald-700/60 px-4 py-2.5 text-xs text-emerald-200">
          {msg}
        </div>
      )}

      {canEdit && (
        <form
          onSubmit={handleAdd}
          className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          <select
            required
            value={batchId}
            onChange={(e) => setBatchId(e.target.value)}
            className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
          >
            <option value="">Select Batch</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <select
            value={teacherId}
            onChange={(e) => setTeacherId(e.target.value)}
            className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
          >
            <option value="">Assign Teacher</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
            className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
          />
          <select
            value={dayOfWeek}
            onChange={(e) => setDayOfWeek(e.target.value)}
            className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
          >
            {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <input
            type="time"
            required
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs font-mono text-white"
          />
          <input
            type="time"
            required
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs font-mono text-white"
          />
          <input
            type="text"
            required
            value={classroom}
            onChange={(e) => setClassroom(e.target.value)}
            placeholder="Classroom (e.g. Room A-1)"
            className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold py-2 px-4"
          >
            Add Classroom Slot
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {timetables.length === 0 ? (
          <div className="col-span-full rounded-xl bg-[#0B1224] border border-slate-800 p-8 text-center text-sm text-slate-400">
            No timetable slots scheduled yet.
          </div>
        ) : (
          timetables.map((slot) => (
            <div key={slot.id} className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#00D4FF] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  {slot.dayOfWeek}
                </span>
                <span className="font-mono text-[#39FF14]">
                  {slot.startTime} – {slot.endTime}
                </span>
              </div>
              <h3 className="text-base font-bold text-white">{slot.subject}</h3>
              <p className="text-xs text-slate-400">
                Classroom: {slot.classroom} ·{' '}
                {batches.find((b) => b.id === slot.batchId)?.name ?? `Batch #${slot.batchId}`}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function MaterialsAndHomeworkPanel({
  mode,
  user,
  batches,
  materials,
  assignments,
  submissions,
  apiFetch,
  onReload,
}: {
  mode: 'materials' | 'homework';
  user: SessionUser;
  batches: BatchItem[];
  materials: MaterialRow[];
  assignments: AssignmentRow[];
  submissions: SubmissionRow[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const canCreate = user.role === 'super_admin' || user.role === 'admin' || user.role === 'teacher';
  // Material form state
  const [title, setTitle] = useState('');
  const [classLevel, setClassLevel] = useState('Class 11');
  const [subject, setSubject] = useState('Physics');
  const [chapter, setChapter] = useState('');
  const [materialType, setMaterialType] = useState('PDF Notes');
  const [batchId, setBatchId] = useState(batches[0]?.id ? String(batches[0].id) : '');
  const [fileName, setFileName] = useState('');
  const [fileMime, setFileMime] = useState('application/pdf');
  const [fileData, setFileData] = useState('');

  // Assignment form state
  const [hwInstructions, setHwInstructions] = useState('');
  const [hwDueDate, setHwDueDate] = useState('2026-12-10');
  const [hwType, setHwType] = useState<'Homework' | 'Assignment'>('Homework');

  // Student submission state
  const [responseByHw, setResponseByHw] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState<string | null>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setMsg('File exceeds 4 MB limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFileName(file.name);
      setFileMime(file.type || 'application/pdf');
      setFileData(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleUploadMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/academics', {
      method: 'POST',
      body: JSON.stringify({
        resource: 'material',
        title,
        classLevel,
        subject,
        chapter,
        materialType,
        batchId: batchId ? Number(batchId) : null,
        fileName: fileName || 'notes.txt',
        fileMime: fileMime || 'text/plain',
        fileContentBase64: fileData || btoa('Kinetic Tutorials Study Material'),
      }),
    });
    if (res.ok) {
      setMsg('Study material uploaded.');
      setTitle('');
      setChapter('');
      setFileName('');
      setFileData('');
      await onReload();
    }
  };

  const handleDownloadMaterial = async (id: number) => {
    const res = await apiFetch(`/api/academics?downloadMaterialId=${id}`);
    if (!res.ok) return;
    const data = await res.json();
    const mat = data.material;
    if (!mat?.fileContentBase64) return;
    const href = mat.fileContentBase64.startsWith('data:')
      ? mat.fileContentBase64
      : `data:${mat.fileMime};base64,${mat.fileContentBase64}`;
    const a = document.createElement('a');
    a.href = href;
    a.download = mat.fileName || 'kinetic-material';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleCreateHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/academics', {
      method: 'POST',
      body: JSON.stringify({
        resource: 'assignment',
        title,
        instructions: hwInstructions,
        batchId: Number(batchId),
        subject,
        dueDate: hwDueDate,
        assignmentType: hwType,
      }),
    });
    if (res.ok) {
      setMsg('Homework / Assignment assigned to batch.');
      setTitle('');
      setHwInstructions('');
      await onReload();
    }
  };

  const handleSubmitHomework = async (assignmentId: number) => {
    const text = responseByHw[assignmentId];
    if (!text?.trim()) return;
    const res = await apiFetch('/api/academics', {
      method: 'POST',
      body: JSON.stringify({
        resource: 'submission',
        assignmentId,
        responseText: text,
      }),
    });
    if (res.ok) {
      setMsg('Homework response submitted to teacher.');
      await onReload();
    }
  };

  const handleApproveSubmission = async (submissionId: number) => {
    const res = await apiFetch('/api/academics', {
      method: 'PATCH',
      body: JSON.stringify({
        submissionId,
        status: 'Completed',
        teacherFeedback: 'Verified and completed in offline classroom review.',
      }),
    });
    if (res.ok) {
      setMsg('Submission marked Completed.');
      await onReload();
    }
  };

  if (mode === 'materials') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Study Materials &amp; PDF Notes</h2>
          <p className="text-xs text-slate-400">
            Organised chapter-wise PDF notes, practice worksheets, question papers, and revision sheets.
          </p>
        </div>

        {msg && (
          <div className="rounded-lg bg-emerald-950/60 border border-emerald-700/60 px-4 py-2.5 text-xs text-emerald-200">
            {msg}
          </div>
        )}

        {canCreate && (
          <form
            onSubmit={handleUploadMaterial}
            className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
          >
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Material Title (e.g. Kinematics Notes Ch. 3)"
              className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
              placeholder="Chapter"
              className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              value={classLevel}
              onChange={(e) => setClassLevel(e.target.value)}
              placeholder="Class / Exam"
              className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
            />
            <select
              value={materialType}
              onChange={(e) => setMaterialType(e.target.value)}
              className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
            >
              {['PDF Notes', 'Worksheet', 'Question Paper', 'Reference', 'Revision'].map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 rounded-lg bg-[#060B18] border border-dashed border-slate-700 px-3 py-2 text-xs text-slate-300 cursor-pointer">
              <FileUp className="w-3.5 h-3.5 text-[#00D4FF]" />
              <span className="truncate">{fileName || 'Attach PDF/Image (max 4 MB)'}</span>
              <input type="file" accept=".pdf,image/png,image/jpeg,.txt" onChange={handleFile} className="hidden" />
            </label>
            <button
              type="submit"
              className="sm:col-span-2 lg:col-span-3 justify-self-start px-5 py-2 rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold"
            >
              Upload Study Material
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {materials.length === 0 ? (
            <div className="col-span-full rounded-xl bg-[#0B1224] border border-slate-800 p-8 text-center text-sm text-slate-400">
              No study materials uploaded yet.
            </div>
          ) : (
            materials.map((m) => (
              <div
                key={m.id}
                className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="text-xs text-[#39FF14]">
                    {m.materialType} · {m.subject} · {m.classLevel}
                  </div>
                  <h3 className="mt-1 text-sm font-bold text-white">{m.title}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Chapter: {m.chapter} · {m.fileName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadMaterial(m.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 text-xs font-semibold text-[#00D4FF] hover:border-[#00D4FF] shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Homework &amp; Assignments</h2>
        <p className="text-xs text-slate-400">
          Batch-assigned homework with deadlines, student submissions, and teacher completion reviews.
        </p>
      </div>

      {msg && (
        <div className="rounded-lg bg-emerald-950/60 border border-emerald-700/60 px-4 py-2.5 text-xs text-emerald-200">
          {msg}
        </div>
      )}

      {canCreate && (
        <form
          onSubmit={handleCreateHomework}
          className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Homework Title"
              className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white sm:col-span-2"
            />
            <select
              required
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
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
              type="date"
              required
              value={hwDueDate}
              onChange={(e) => setHwDueDate(e.target.value)}
              className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
            />
            <select
              value={hwType}
              onChange={(e) => setHwType(e.target.value as 'Homework' | 'Assignment')}
              className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
            >
              <option value="Homework">Homework</option>
              <option value="Assignment">Assignment</option>
            </select>
            <input
              type="text"
              required
              value={hwInstructions}
              onChange={(e) => setHwInstructions(e.target.value)}
              placeholder="Instructions & chapter questions..."
              className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white sm:col-span-2"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2 rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold"
          >
            Publish Homework
          </button>
        </form>
      )}

      <div className="space-y-4">
        {assignments.length === 0 ? (
          <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-8 text-center text-sm text-slate-400">
            No homework or assignments posted yet.
          </div>
        ) : (
          assignments.map((hw) => {
            const hwSubs = submissions.filter((s) => s.assignmentId === hw.id);
            return (
              <div key={hw.id} className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs text-[#00D4FF]">
                      {hw.assignmentType} · {hw.subject} · Due {hw.dueDate}
                    </div>
                    <h3 className="mt-1 text-base font-bold text-white">{hw.title}</h3>
                  </div>
                  <span className="text-xs font-mono text-slate-400">
                    {hwSubs.length} submission(s)
                  </span>
                </div>
                <p className="text-sm text-slate-300">{hw.instructions}</p>

                {user.role === 'student' && (
                  <div className="pt-3 border-t border-slate-800 flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={responseByHw[hw.id] ?? ''}
                      onChange={(e) =>
                        setResponseByHw((prev) => ({ ...prev, [hw.id]: e.target.value }))
                      }
                      placeholder="Write your response or notebook completion note..."
                      className="flex-1 min-w-[200px] rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => handleSubmitHomework(hw.id)}
                      className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#060B18] text-xs font-bold"
                    >
                      Submit Response
                    </button>
                  </div>
                )}

                {hwSubs.length > 0 && (
                  <div className="pt-3 border-t border-slate-800 space-y-2">
                    {hwSubs.map((sub) => (
                      <div
                        key={sub.id}
                        className="rounded-lg bg-[#060B18] border border-slate-800 p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <span className="text-slate-200">{sub.responseText}</span>
                          {sub.teacherFeedback && (
                            <p className="text-[#39FF14] mt-1">Feedback: {sub.teacherFeedback}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-slate-400">{sub.status}</span>
                          {canCreate && sub.status !== 'Completed' && (
                            <button
                              type="button"
                              onClick={() => handleApproveSubmission(sub.id)}
                              className="px-3 py-1 rounded-md bg-[#00D4FF] text-[#060B18] font-semibold"
                            >
                              Mark Completed
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
