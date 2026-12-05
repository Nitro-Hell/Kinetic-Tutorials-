'use client';

import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  FileUp,
  CheckCircle2,
  AlertCircle,
  Eye,
  Edit3,
  Trash2,
  ShieldCheck,
  Lock,
  Paperclip,
  X,
  Search,
  FileText,
  Clock,
} from 'lucide-react';
import { SessionUser } from '../Providers';
import { FormattedTeacherNotes, RichNotesEditor } from '../FormattedTeacherNotes';

interface BatchItem {
  id: number;
  name: string;
  courseId?: number;
  classroom: string;
  scheduleText: string;
  teacherId: number | null;
}

interface CourseItem {
  id: number;
  name: string;
  classOrExam: string;
}

interface MainContentTeacherInfo {
  id: number;
  fullName: string;
  email: string;
}

interface ContentAttachmentMeta {
  id: number;
  fileName: string;
  fileMime: string;
  fileSizeBytes: number;
  source: 'content_file' | 'legacy_material' | 'legacy_assignment';
}

interface QueuedFileUpload {
  localId: string;
  fileName: string;
  fileMime: string;
  fileSizeBytes: number;
  fileContentBase64: string;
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
  description?: string | null;
  teacherMessage?: string | null;
  courseId?: number | null;
  batchId?: number | null;
  batchName?: string | null;
  classLevel: string;
  subject: string;
  chapter: string;
  materialType: string;
  fileName: string;
  fileMime?: string;
  fileSizeBytes: number;
  attachments?: ContentAttachmentMeta[];
  uploadedByName?: string;
  updatedByName?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

interface AssignmentRow {
  id: number;
  title: string;
  classLevel?: string | null;
  instructions: string;
  teacherRemarks?: string | null;
  batchId: number;
  batchName?: string;
  subject: string;
  assignedDate?: string;
  dueDate: string;
  assignmentType: string;
  attachmentName?: string | null;
  attachments?: ContentAttachmentMeta[];
  createdByName?: string;
  updatedByName?: string | null;
  createdAt?: string;
  updatedAt?: string;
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

const DEFAULT_CLASSES = [
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
  'JEE',
  'NEET',
  'SSC CGL',
];

const MATERIAL_CATEGORIES = ['Teacher Notes', 'Institute PDFs', 'Worksheets'] as const;

const ALLOWED_FILE_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/jpg', 'image/png']);
const ALLOWED_FILE_EXTS = new Set(['pdf', 'jpg', 'jpeg', 'png']);

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateShort(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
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
  courses = [],
  mainContentTeacher = null,
  materials,
  assignments,
  submissions,
  apiFetch,
  onReload,
}: {
  mode: 'materials' | 'homework';
  user: SessionUser;
  batches: BatchItem[];
  courses?: CourseItem[];
  mainContentTeacher?: MainContentTeacherInfo | null;
  materials: MaterialRow[];
  assignments: AssignmentRow[];
  submissions: SubmissionRow[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const isAdminRole = user.role === 'super_admin' || user.role === 'admin';
  const isMainContentTeacher = user.role === 'teacher' && Boolean(user.isMainContentTeacher);
  const canManageContent = isAdminRole || isMainContentTeacher;

  const classOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_CLASSES);
    for (const c of courses) {
      if (c.classOrExam?.trim()) set.add(c.classOrExam.trim());
    }
    return Array.from(set);
  }, [courses]);

  // Shared feedback & busy state
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  // Preview modal state
  const [previewDoc, setPreviewDoc] = useState<{
    fileName: string;
    fileMime: string;
    dataUrl: string;
  } | null>(null);
  const [loadingFileKey, setLoadingFileKey] = useState<string | null>(null);

  // Study Material form state (Create + Edit)
  const [editingMaterialId, setEditingMaterialId] = useState<number | null>(null);
  const [matTitle, setMatTitle] = useState('');
  const [matClassLevel, setMatClassLevel] = useState('Class 11');
  const [matBatchId, setMatBatchId] = useState(batches[0]?.id ? String(batches[0].id) : '');
  const [matSubject, setMatSubject] = useState('Physics');
  const [matChapter, setMatChapter] = useState('');
  const [matCategory, setMatCategory] = useState<(typeof MATERIAL_CATEGORIES)[number]>('Teacher Notes');
  const [matDescription, setMatDescription] = useState('');
  const [matTeacherMessage, setMatTeacherMessage] = useState('');
  const [matQueuedFiles, setMatQueuedFiles] = useState<QueuedFileUpload[]>([]);
  const [matExistingFiles, setMatExistingFiles] = useState<ContentAttachmentMeta[]>([]);
  const [matRemoveFileIds, setMatRemoveFileIds] = useState<number[]>([]);
  const [matReplaceAll, setMatReplaceAll] = useState(false);

  // Study Material filter state
  const [matFilterCategory, setMatFilterCategory] = useState<'ALL' | (typeof MATERIAL_CATEGORIES)[number]>('ALL');
  const [matSearch, setMatSearch] = useState('');

  // Homework form state (Create + Edit)
  const [editingHwId, setEditingHwId] = useState<number | null>(null);
  const [hwTitle, setHwTitle] = useState('');
  const [hwClassLevel, setHwClassLevel] = useState('Class 11');
  const [hwBatchId, setHwBatchId] = useState(batches[0]?.id ? String(batches[0].id) : '');
  const [hwSubject, setHwSubject] = useState('Physics');
  const [hwType, setHwType] = useState<'Homework' | 'Assignment'>('Homework');
  const [hwAssignedDate, setHwAssignedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [hwDueDate, setHwDueDate] = useState(() =>
    new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [hwInstructions, setHwInstructions] = useState('');
  const [hwRemarks, setHwRemarks] = useState('');
  const [hwQueuedFiles, setHwQueuedFiles] = useState<QueuedFileUpload[]>([]);
  const [hwExistingFiles, setHwExistingFiles] = useState<ContentAttachmentMeta[]>([]);
  const [hwRemoveFileIds, setHwRemoveFileIds] = useState<number[]>([]);
  const [hwReplaceAll, setHwReplaceAll] = useState(false);

  // Student submission state
  const [responseByHw, setResponseByHw] = useState<Record<number, string>>({});

  const readSelectedFiles = async (
    fileList: FileList | null,
    targetSetter: React.Dispatch<React.SetStateAction<QueuedFileUpload[]>>
  ) => {
    if (!fileList || fileList.length === 0) return;
    setFeedback(null);
    const files = Array.from(fileList);
    const parsed: QueuedFileUpload[] = [];

    for (const file of files) {
      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      const mimeOk = file.type ? ALLOWED_FILE_MIMES.has(file.type.toLowerCase()) : false;
      if (!ALLOWED_FILE_EXTS.has(ext) && !mimeOk) {
        setFeedback({
          type: 'err',
          text: `"${file.name}" is not supported. Allowed formats: PDF, JPG, JPEG, PNG.`,
        });
        continue;
      }
      if (file.size > 4 * 1024 * 1024) {
        setFeedback({
          type: 'err',
          text: `"${file.name}" exceeds the 4 MB per-file limit.`,
        });
        continue;
      }

      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });

      if (!dataUrl) continue;
      const inferredMime =
        file.type && ALLOWED_FILE_MIMES.has(file.type.toLowerCase())
          ? file.type.toLowerCase() === 'image/jpg'
            ? 'image/jpeg'
            : file.type.toLowerCase()
          : ext === 'pdf'
            ? 'application/pdf'
            : ext === 'png'
              ? 'image/png'
              : 'image/jpeg';

      parsed.push({
        localId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        fileName: file.name,
        fileMime: inferredMime,
        fileSizeBytes: file.size,
        fileContentBase64: dataUrl,
      });
    }

    if (parsed.length > 0) {
      targetSetter((prev) => [...prev, ...parsed].slice(0, 10));
    }
  };

  const openAttachment = async (
    att: ContentAttachmentMeta,
    action: 'preview' | 'download'
  ) => {
    const type =
      att.source === 'content_file'
        ? 'content_file'
        : att.source === 'legacy_material'
          ? 'material'
          : 'assignment';
    const key = `${type}:${att.id}:${action}`;
    setLoadingFileKey(key);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/student/files?type=${type}&id=${att.id}`);
      const data = await res.json();
      const dataUri = data.dataUri || data.file?.dataUrl;
      const resolvedName = data.fileName || data.file?.fileName || att.fileName || 'kinetic-file';
      const resolvedMime = data.fileMime || data.file?.fileMime || att.fileMime || 'application/pdf';
      if (!res.ok || !dataUri) {
        setFeedback({
          type: 'err',
          text: data.error || 'Unable to load attachment.',
        });
        return;
      }
      if (action === 'download') {
        const a = document.createElement('a');
        a.href = dataUri;
        a.download = resolvedName;
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else {
        setPreviewDoc({
          fileName: resolvedName,
          fileMime: resolvedMime,
          dataUrl: dataUri,
        });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Network error while opening file.' });
    } finally {
      setLoadingFileKey(null);
    }
  };

  const resetMaterialForm = () => {
    setEditingMaterialId(null);
    setMatTitle('');
    setMatChapter('');
    setMatDescription('');
    setMatTeacherMessage('');
    setMatQueuedFiles([]);
    setMatExistingFiles([]);
    setMatRemoveFileIds([]);
    setMatReplaceAll(false);
  };

  const startEditMaterial = (m: MaterialRow) => {
    setFeedback(null);
    setEditingMaterialId(m.id);
    setMatTitle(m.title);
    setMatClassLevel(m.classLevel || 'Class 11');
    setMatBatchId(m.batchId ? String(m.batchId) : '');
    setMatSubject(m.subject || 'Physics');
    setMatChapter(m.chapter === 'General' ? '' : m.chapter || '');
    const cat = MATERIAL_CATEGORIES.includes(m.materialType as (typeof MATERIAL_CATEGORIES)[number])
      ? (m.materialType as (typeof MATERIAL_CATEGORIES)[number])
      : 'Teacher Notes';
    setMatCategory(cat);
    setMatDescription(m.description || '');
    setMatTeacherMessage(m.teacherMessage || '');
    setMatExistingFiles(m.attachments ?? []);
    setMatRemoveFileIds([]);
    setMatQueuedFiles([]);
    setMatReplaceAll(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageContent) return;
    setFeedback(null);

    if (!editingMaterialId && matQueuedFiles.length === 0) {
      setFeedback({
        type: 'err',
        text: 'Please attach at least one PDF, JPG, JPEG, or PNG file before publishing.',
      });
      return;
    }

    setSaving(true);
    try {
      const selectedBatch = batches.find((b) => String(b.id) === matBatchId);
      const filesPayload = matQueuedFiles.map((f) => ({
        fileName: f.fileName,
        fileMime: f.fileMime,
        fileContentBase64: f.fileContentBase64,
      }));

      const res = editingMaterialId
        ? await apiFetch('/api/academics', {
            method: 'PATCH',
            body: JSON.stringify({
              resource: 'material',
              id: editingMaterialId,
              title: matTitle,
              classLevel: matClassLevel,
              batchId: matBatchId ? Number(matBatchId) : null,
              courseId: selectedBatch?.courseId ?? null,
              subject: matSubject,
              chapter: matChapter.trim() || 'General',
              materialType: matCategory,
              description: matDescription.trim() || null,
              teacherMessage: matTeacherMessage.trim() || null,
              removeFileIds: matRemoveFileIds,
              replaceAllFiles: matReplaceAll,
              newFiles: filesPayload,
            }),
          })
        : await apiFetch('/api/academics', {
            method: 'POST',
            body: JSON.stringify({
              resource: 'material',
              title: matTitle,
              classLevel: matClassLevel,
              batchId: matBatchId ? Number(matBatchId) : null,
              courseId: selectedBatch?.courseId ?? null,
              subject: matSubject,
              chapter: matChapter.trim() || 'General',
              materialType: matCategory,
              description: matDescription.trim() || null,
              teacherMessage: matTeacherMessage.trim() || null,
              files: filesPayload,
            }),
          });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'Could not save study material.' });
      } else {
        const notified = typeof data.notifiedStudents === 'number' ? data.notifiedStudents : 0;
        setFeedback({
          type: 'ok',
          text: editingMaterialId
            ? 'Study material updated successfully.'
            : `Study material published under ${matCategory}. ${notified} student(s) in the selected class/batch notified automatically.`,
        });
        resetMaterialForm();
        await onReload();
      }
    } catch {
      setFeedback({ type: 'err', text: 'Network error while saving study material.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMaterial = async (id: number) => {
    setFeedback(null);
    const res = await apiFetch(`/api/academics?resource=material&id=${id}`, {
      method: 'DELETE',
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: 'err', text: data.error || 'Could not delete material.' });
    } else {
      if (editingMaterialId === id) resetMaterialForm();
      setConfirmDeleteKey(null);
      setFeedback({ type: 'ok', text: 'Study material deleted permanently.' });
      await onReload();
    }
  };

  const resetHomeworkForm = () => {
    setEditingHwId(null);
    setHwTitle('');
    setHwInstructions('');
    setHwRemarks('');
    setHwQueuedFiles([]);
    setHwExistingFiles([]);
    setHwRemoveFileIds([]);
    setHwReplaceAll(false);
  };

  const startEditHomework = (hw: AssignmentRow) => {
    setFeedback(null);
    setEditingHwId(hw.id);
    setHwTitle(hw.title);
    setHwClassLevel(hw.classLevel || 'Class 11');
    setHwBatchId(String(hw.batchId));
    setHwSubject(hw.subject);
    setHwType(hw.assignmentType === 'Assignment' ? 'Assignment' : 'Homework');
    setHwAssignedDate(hw.assignedDate || new Date().toISOString().slice(0, 10));
    setHwDueDate(hw.dueDate);
    setHwInstructions(hw.instructions);
    setHwRemarks(hw.teacherRemarks || '');
    setHwExistingFiles(hw.attachments ?? []);
    setHwRemoveFileIds([]);
    setHwQueuedFiles([]);
    setHwReplaceAll(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageContent) return;
    setFeedback(null);
    setSaving(true);
    try {
      const filesPayload = hwQueuedFiles.map((f) => ({
        fileName: f.fileName,
        fileMime: f.fileMime,
        fileContentBase64: f.fileContentBase64,
      }));

      const res = editingHwId
        ? await apiFetch('/api/academics', {
            method: 'PATCH',
            body: JSON.stringify({
              resource: 'assignment',
              id: editingHwId,
              title: hwTitle,
              classLevel: hwClassLevel,
              batchId: Number(hwBatchId),
              subject: hwSubject,
              assignmentType: hwType,
              assignedDate: hwAssignedDate,
              dueDate: hwDueDate,
              instructions: hwInstructions,
              teacherRemarks: hwRemarks.trim() || null,
              removeFileIds: hwRemoveFileIds,
              replaceAllFiles: hwReplaceAll,
              newFiles: filesPayload,
            }),
          })
        : await apiFetch('/api/academics', {
            method: 'POST',
            body: JSON.stringify({
              resource: 'assignment',
              title: hwTitle,
              classLevel: hwClassLevel,
              batchId: Number(hwBatchId),
              subject: hwSubject,
              assignmentType: hwType,
              assignedDate: hwAssignedDate,
              dueDate: hwDueDate,
              instructions: hwInstructions,
              teacherRemarks: hwRemarks.trim() || null,
              files: filesPayload,
            }),
          });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'Could not save homework.' });
      } else {
        const notified = typeof data.notifiedStudents === 'number' ? data.notifiedStudents : 0;
        setFeedback({
          type: 'ok',
          text: editingHwId
            ? notified > 0
              ? `Homework updated and ${notified} batch student(s) notified of instruction/deadline changes.`
              : 'Homework updated successfully.'
            : `Homework published. ${notified} student(s) in the batch notified automatically.`,
        });
        resetHomeworkForm();
        await onReload();
      }
    } catch {
      setFeedback({ type: 'err', text: 'Network error while saving homework.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteHomework = async (id: number) => {
    setFeedback(null);
    const res = await apiFetch(`/api/academics?resource=assignment&id=${id}`, {
      method: 'DELETE',
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: 'err', text: data.error || 'Could not delete homework.' });
    } else {
      if (editingHwId === id) resetHomeworkForm();
      setConfirmDeleteKey(null);
      setFeedback({ type: 'ok', text: 'Homework deleted permanently.' });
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
      setFeedback({ type: 'ok', text: 'Homework response submitted to teacher.' });
      setResponseByHw((prev) => ({ ...prev, [assignmentId]: '' }));
      await onReload();
    }
  };

  const handleApproveSubmission = async (submissionId: number) => {
    const res = await apiFetch('/api/academics', {
      method: 'PATCH',
      body: JSON.stringify({
        submissionId,
        status: 'Completed',
        teacherFeedback: 'Verified and completed in classroom review.',
      }),
    });
    if (res.ok) {
      setFeedback({ type: 'ok', text: 'Submission marked Completed.' });
      await onReload();
    }
  };

  const filteredMaterials = useMemo(() => {
    const q = matSearch.trim().toLowerCase();
    return materials.filter((m) => {
      if (matFilterCategory !== 'ALL' && m.materialType !== matFilterCategory) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.subject.toLowerCase().includes(q) ||
        m.classLevel.toLowerCase().includes(q) ||
        (m.batchName ?? '').toLowerCase().includes(q) ||
        (m.chapter ?? '').toLowerCase().includes(q)
      );
    });
  }, [materials, matFilterCategory, matSearch]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: materials.length };
    for (const cat of MATERIAL_CATEGORIES) {
      counts[cat] = materials.filter((m) => m.materialType === cat).length;
    }
    return counts;
  }, [materials]);

  const governanceBannerNode = isMainContentTeacher ? (
    <div className="rounded-xl bg-[#0B1224] border border-[#39FF14]/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 text-xs">
        <ShieldCheck className="w-4 h-4 text-[#39FF14] shrink-0" />
        <div>
          <span className="font-bold text-[#39FF14]">Main Content Teacher Mode Active</span>
          <span className="text-slate-300">
            {' '}
            — You hold centralized upload, publish, edit, replace, and delete permissions across all classes and batches.
          </span>
        </div>
      </div>
    </div>
  ) : isAdminRole ? (
    <div className="rounded-xl bg-[#0B1224] border border-[#00D4FF]/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
      <div className="flex items-center gap-2.5">
        <ShieldCheck className="w-4 h-4 text-[#00D4FF] shrink-0" />
        <div className="text-slate-300">
          <span className="font-bold text-[#00D4FF]">Admin Content Moderation Access</span> — Designated Main Content Teacher:{' '}
          {mainContentTeacher ? (
            <span className="font-semibold text-white">
              {mainContentTeacher.fullName} ({mainContentTeacher.email})
            </span>
          ) : (
            <span className="text-amber-300">Not assigned yet (assign in Teachers or Users tab)</span>
          )}
        </div>
      </div>
    </div>
  ) : user.role === 'teacher' ? (
    <div className="rounded-xl bg-[#0B1224] border border-amber-500/40 px-4 py-3 flex items-start gap-2.5 text-xs">
      <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
      <div className="space-y-0.5 text-slate-300">
        <div className="font-bold text-amber-300">Read-Only Faculty View</div>
        <p>
          Educational uploads, edits, and deletions are centralized under the designated Main Content Teacher
          {mainContentTeacher ? ` (${mainContentTeacher.fullName} · ${mainContentTeacher.email})` : ''} and Institute Admin. You can preview and download all published materials and homework below.
        </p>
      </div>
    </div>
  ) : null;

  const previewModalNode = previewDoc ? (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl bg-[#0B1224] border border-slate-700 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold text-white truncate">{previewDoc.fileName}</div>
            <div className="text-[11px] font-mono text-slate-400">{previewDoc.fileMime}</div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={previewDoc.dataUrl}
              download={previewDoc.fileName}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00D4FF] text-[#050914] text-xs font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </a>
            <button
              type="button"
              onClick={() => setPreviewDoc(null)}
              className="p-1.5 rounded-lg border border-slate-700 text-slate-300 hover:text-white"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-auto bg-[#060B18] p-4 flex items-center justify-center">
          {previewDoc.fileMime.startsWith('image/') ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewDoc.dataUrl}
              alt={previewDoc.fileName}
              className="max-w-full max-h-[75vh] rounded-lg object-contain"
            />
          ) : (
            <iframe
              src={previewDoc.dataUrl}
              title={previewDoc.fileName}
              className="w-full h-[72vh] rounded-lg border border-slate-800 bg-white"
            />
          )}
        </div>
      </div>
    </div>
  ) : null;

  if (mode === 'materials') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-xl font-bold text-white">
            Centralized Study Material Library
          </h2>
          <p className="text-xs text-slate-400">
            Class &amp; batch-wise Teacher Notes, Institute PDFs, and Worksheets with multi-file attachments and written teacher instructions.
          </p>
        </div>

        {governanceBannerNode}

        {feedback && (
          <div
            className={`rounded-lg border px-4 py-2.5 text-xs flex items-center gap-2 ${
              feedback.type === 'ok'
                ? 'bg-emerald-950/60 border-[#39FF14]/45 text-emerald-200'
                : 'bg-rose-950/60 border-rose-700/60 text-rose-200'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-[#39FF14] shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {canManageContent && (
          <form
            onSubmit={handleSaveMaterial}
            className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">
                {editingMaterialId
                  ? `Edit Study Material #${editingMaterialId}`
                  : 'Upload Study Material'}
              </h3>
              {editingMaterialId && (
                <button
                  type="button"
                  onClick={resetMaterialForm}
                  className="text-xs text-slate-400 hover:text-white underline"
                >
                  Cancel Editing
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-400">1. Class *</label>
                <select
                  required
                  value={matClassLevel}
                  onChange={(e) => setMatClassLevel(e.target.value)}
                  className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
                >
                  {classOptions.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-400">2. Batch</label>
                <select
                  value={matBatchId}
                  onChange={(e) => setMatBatchId(e.target.value)}
                  className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
                >
                  <option value="">All Batches of {matClassLevel}</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-400">3. Subject *</label>
                <input
                  type="text"
                  required
                  value={matSubject}
                  onChange={(e) => setMatSubject(e.target.value)}
                  placeholder="e.g. Physics, Mathematics, Biology"
                  className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-400">
                  4. Material Category *
                </label>
                <select
                  value={matCategory}
                  onChange={(e) =>
                    setMatCategory(e.target.value as (typeof MATERIAL_CATEGORIES)[number])
                  }
                  className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
                >
                  {MATERIAL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-400">
                  5. Material Title *
                </label>
                <input
                  type="text"
                  required
                  value={matTitle}
                  onChange={(e) => setMatTitle(e.target.value)}
                  placeholder="e.g. Laws of Motion Complete Notes"
                  className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-400">
                  Chapter / Unit (Optional)
                </label>
                <input
                  type="text"
                  value={matChapter}
                  onChange={(e) => setMatChapter(e.target.value)}
                  placeholder="e.g. Chapter 4 (Optional)"
                  className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-400">
                6. Short Description (Optional)
              </label>
              <input
                type="text"
                value={matDescription}
                onChange={(e) => setMatDescription(e.target.value)}
                placeholder="Brief summary of what this PDF/worksheet covers..."
                className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-semibold text-slate-400">
                7. File Attachments (PDF, JPG, JPEG, PNG — Multiple Files Supported, max 4 MB each)
                {!editingMaterialId ? ' *' : ''}
              </label>
              <label className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#060B18] border border-dashed border-slate-700 hover:border-[#00D4FF] px-4 py-3 text-xs text-slate-300 cursor-pointer">
                <span className="inline-flex items-center gap-2">
                  <FileUp className="w-4 h-4 text-[#00D4FF]" />
                  <span>Click to select one or more PDF / JPG / JPEG / PNG files</span>
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  {matQueuedFiles.length} file(s) ready to upload
                </span>
                <input
                  type="file"
                  multiple
                  accept=".pdf,image/jpeg,image/png"
                  onChange={(e) => {
                    void readSelectedFiles(e.target.files, setMatQueuedFiles);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>

              {matQueuedFiles.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {matQueuedFiles.map((f) => (
                    <div
                      key={f.localId}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#060B18] border border-[#00D4FF]/40 px-3 py-1.5 text-xs text-slate-200"
                    >
                      <Paperclip className="w-3.5 h-3.5 text-[#00D4FF]" />
                      <span className="max-w-[200px] truncate">{f.fileName}</span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {formatBytes(f.fileSizeBytes)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setMatQueuedFiles((prev) => prev.filter((x) => x.localId !== f.localId))
                        }
                        className="text-slate-400 hover:text-rose-400"
                        aria-label={`Remove ${f.fileName}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {editingMaterialId && matExistingFiles.length > 0 && (
                <div className="rounded-lg bg-[#060B18] border border-slate-800 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-slate-300">Currently Attached Files:</span>
                    <label className="inline-flex items-center gap-1.5 text-amber-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={matReplaceAll}
                        onChange={(e) => setMatReplaceAll(e.target.checked)}
                      />
                      <span>Replace all existing files with newly attached files</span>
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {matExistingFiles.map((f) => {
                      const markedRemove = matRemoveFileIds.includes(f.id);
                      return (
                        <div
                          key={`${f.source}-${f.id}`}
                          className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs ${
                            markedRemove || matReplaceAll
                              ? 'border-rose-500/50 bg-rose-950/30 text-rose-300 line-through'
                              : 'border-slate-700 bg-[#0B1224] text-slate-200'
                          }`}
                        >
                          <span className="max-w-[180px] truncate">{f.fileName}</span>
                          {f.source === 'content_file' && !matReplaceAll && (
                            <button
                              type="button"
                              onClick={() =>
                                setMatRemoveFileIds((prev) =>
                                  prev.includes(f.id)
                                    ? prev.filter((id) => id !== f.id)
                                    : [...prev, f.id]
                                )
                              }
                              className="text-[11px] font-semibold text-rose-400 hover:text-rose-200"
                            >
                              {markedRemove ? 'Keep' : 'Remove'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <RichNotesEditor
              value={matTeacherMessage}
              onChange={setMatTeacherMessage}
              label="Teacher's Message / Instructions (Optional — appears directly below the material in Student Dashboard)"
              rows={4}
            />

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-lg bg-[#00D4FF] text-[#050914] text-xs font-bold hover:bg-[#3CE1FF] disabled:opacity-60"
              >
                {saving
                  ? 'Saving...'
                  : editingMaterialId
                    ? 'Save Material Changes'
                    : 'Publish Study Material & Notify Students'}
              </button>
              {editingMaterialId && (
                <button
                  type="button"
                  onClick={resetMaterialForm}
                  className="px-4 py-2.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', ...MATERIAL_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setMatFilterCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  matFilterCategory === cat
                    ? 'bg-[#00D4FF]/15 text-[#00D4FF] border-[#00D4FF]/50'
                    : 'bg-[#0B1224] text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                {cat === 'ALL' ? 'All Categories' : cat} ({categoryCounts[cat] ?? 0})
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={matSearch}
              onChange={(e) => setMatSearch(e.target.value)}
              placeholder="Search title, subject, class..."
              className="w-full rounded-lg bg-[#0B1224] border border-slate-800 pl-8 pr-3 py-1.5 text-xs text-white focus:border-[#00D4FF] focus:outline-none"
            />
          </div>
        </div>

        {/* Published Materials List */}
        <div className="space-y-4">
          {filteredMaterials.length === 0 ? (
            <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-8 text-center text-sm text-slate-400">
              No study materials match the current filter.
            </div>
          ) : (
            filteredMaterials.map((m) => {
              const attachments = m.attachments ?? [];
              const deleteKey = `mat:${m.id}`;
              return (
                <div
                  key={m.id}
                  className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-[#39FF14]">{m.materialType}</span>
                        <span className="text-slate-600">·</span>
                        <span className="font-semibold text-[#00D4FF]">{m.subject}</span>
                        <span className="text-slate-600">·</span>
                        <span className="text-slate-300">
                          {m.classLevel}
                          {m.batchName ? ` · ${m.batchName}` : ' · All Class Batches'}
                        </span>
                        {m.chapter && m.chapter !== 'General' && (
                          <>
                            <span className="text-slate-600">·</span>
                            <span className="text-slate-400">Ch: {m.chapter}</span>
                          </>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-white">{m.title}</h3>
                      {m.description && (
                        <p className="text-xs text-slate-300">{m.description}</p>
                      )}
                      <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>Uploaded {formatDateShort(m.createdAt)}</span>
                        {m.uploadedByName && <span>By: {m.uploadedByName}</span>}
                        {m.updatedByName && (
                          <span>
                            Last edited by {m.updatedByName}
                            {m.updatedAt ? ` (${formatDateShort(m.updatedAt)})` : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    {canManageContent && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditMaterial(m)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#060B18] text-xs font-semibold text-slate-200 hover:border-[#00D4FF] hover:text-[#00D4FF]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        {confirmDeleteKey === deleteKey ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteMaterial(m.id)}
                              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(null)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(deleteKey)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-500/40 bg-rose-950/30 text-xs font-semibold text-rose-300 hover:bg-rose-950/60"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Attached Files */}
                  {attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {attachments.map((att) => (
                        <div
                          key={`${att.source}-${att.id}`}
                          className="inline-flex flex-wrap items-center gap-2 rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs"
                        >
                          <FileText className="w-3.5 h-3.5 text-[#00D4FF] shrink-0" />
                          <span className="text-slate-200 font-medium max-w-[200px] truncate">
                            {att.fileName}
                          </span>
                          {att.fileSizeBytes > 0 && (
                            <span className="font-mono text-[10px] text-slate-500">
                              {formatBytes(att.fileSizeBytes)}
                            </span>
                          )}
                          <button
                            type="button"
                            disabled={loadingFileKey !== null}
                            onClick={() => void openAttachment(att, 'preview')}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#00D4FF]/15 text-[#00D4FF] font-semibold hover:bg-[#00D4FF]/25"
                          >
                            <Eye className="w-3 h-3" />
                            Preview
                          </button>
                          <button
                            type="button"
                            disabled={loadingFileKey !== null}
                            onClick={() => void openAttachment(att, 'download')}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-700 text-slate-200 hover:border-[#39FF14] hover:text-[#39FF14]"
                          >
                            <Download className="w-3 h-3" />
                            Download
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Teacher's Written Notes directly below the material */}
                  {m.teacherMessage && (
                    <FormattedTeacherNotes
                      content={m.teacherMessage}
                      label="Teacher's Message & Instructions"
                    />
                  )}
                </div>
              );
            })
          )}
        </div>

        {previewModalNode}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-white">
          Centralized Homework &amp; Assignments
        </h2>
        <p className="text-xs text-slate-400">
          Batch-scoped homework with detailed instructions, attachments, deadlines, teacher remarks, and student submissions.
        </p>
      </div>

      {governanceBannerNode}

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-950/60 border-[#39FF14]/45 text-emerald-200'
              : 'bg-rose-950/60 border-rose-700/60 text-rose-200'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-[#39FF14] shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {canManageContent && (
        <form
          onSubmit={handleSaveHomework}
          className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">
              {editingHwId ? `Edit Homework #${editingHwId}` : 'Create & Publish Homework'}
            </h3>
            {editingHwId && (
              <button
                type="button"
                onClick={resetHomeworkForm}
                className="text-xs text-slate-400 hover:text-white underline"
              >
                Cancel Editing
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1 sm:col-span-2">
              <label className="text-[11px] font-semibold text-slate-400">Homework Title *</label>
              <input
                type="text"
                required
                value={hwTitle}
                onChange={(e) => setHwTitle(e.target.value)}
                placeholder="e.g. Exercise 3.4 Numerical Practice"
                className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-400">Class *</label>
              <select
                value={hwClassLevel}
                onChange={(e) => setHwClassLevel(e.target.value)}
                className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
              >
                {classOptions.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-400">Batch *</label>
              <select
                required
                value={hwBatchId}
                onChange={(e) => setHwBatchId(e.target.value)}
                className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
              >
                <option value="">Select Batch</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-400">Subject *</label>
              <input
                type="text"
                required
                value={hwSubject}
                onChange={(e) => setHwSubject(e.target.value)}
                placeholder="Subject"
                className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-400">Type</label>
              <select
                value={hwType}
                onChange={(e) => setHwType(e.target.value as 'Homework' | 'Assignment')}
                className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
              >
                <option value="Homework">Homework</option>
                <option value="Assignment">Assignment</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-400">Assigned Date *</label>
              <input
                type="date"
                required
                value={hwAssignedDate}
                onChange={(e) => setHwAssignedDate(e.target.value)}
                className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs font-mono text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-400">
                Submission Deadline *
              </label>
              <input
                type="date"
                required
                value={hwDueDate}
                onChange={(e) => setHwDueDate(e.target.value)}
                className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs font-mono text-white"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-400">
              Detailed Instructions *
            </label>
            <textarea
              required
              rows={3}
              value={hwInstructions}
              onChange={(e) => setHwInstructions(e.target.value)}
              placeholder="Write complete homework questions, page numbers, and submission instructions..."
              className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="space-y-2">
            <label className="text-[11px] font-semibold text-slate-400">
              Attachments (Optional — PDF, JPG, JPEG, PNG, Multiple Files Supported)
            </label>
            <label className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#060B18] border border-dashed border-slate-700 hover:border-[#00D4FF] px-4 py-2.5 text-xs text-slate-300 cursor-pointer">
              <span className="inline-flex items-center gap-2">
                <FileUp className="w-4 h-4 text-[#00D4FF]" />
                <span>Attach Homework Worksheet / Reference PDFs or Images</span>
              </span>
              <span className="font-mono text-[11px] text-slate-500">
                {hwQueuedFiles.length} file(s) queued
              </span>
              <input
                type="file"
                multiple
                accept=".pdf,image/jpeg,image/png"
                onChange={(e) => {
                  void readSelectedFiles(e.target.files, setHwQueuedFiles);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>

            {hwQueuedFiles.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {hwQueuedFiles.map((f) => (
                  <div
                    key={f.localId}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#060B18] border border-[#00D4FF]/40 px-3 py-1.5 text-xs text-slate-200"
                  >
                    <Paperclip className="w-3.5 h-3.5 text-[#00D4FF]" />
                    <span className="max-w-[200px] truncate">{f.fileName}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setHwQueuedFiles((prev) => prev.filter((x) => x.localId !== f.localId))
                      }
                      className="text-slate-400 hover:text-rose-400"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {editingHwId && hwExistingFiles.length > 0 && (
              <div className="rounded-lg bg-[#060B18] border border-slate-800 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-slate-300">Existing Attachments:</span>
                  <label className="inline-flex items-center gap-1.5 text-amber-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hwReplaceAll}
                      onChange={(e) => setHwReplaceAll(e.target.checked)}
                    />
                    <span>Replace all existing attachments</span>
                  </label>
                </div>
                <div className="flex flex-wrap gap-2">
                  {hwExistingFiles.map((f) => {
                    const markedRemove = hwRemoveFileIds.includes(f.id);
                    return (
                      <div
                        key={`${f.source}-${f.id}`}
                        className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs ${
                          markedRemove || hwReplaceAll
                            ? 'border-rose-500/50 bg-rose-950/30 text-rose-300 line-through'
                            : 'border-slate-700 bg-[#0B1224] text-slate-200'
                        }`}
                      >
                        <span className="max-w-[180px] truncate">{f.fileName}</span>
                        {f.source === 'content_file' && !hwReplaceAll && (
                          <button
                            type="button"
                            onClick={() =>
                              setHwRemoveFileIds((prev) =>
                                prev.includes(f.id)
                                  ? prev.filter((id) => id !== f.id)
                                  : [...prev, f.id]
                              )
                            }
                            className="text-[11px] font-semibold text-rose-400 hover:text-rose-200"
                          >
                            {markedRemove ? 'Keep' : 'Remove'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <RichNotesEditor
            value={hwRemarks}
            onChange={setHwRemarks}
            label="Additional Teacher Remarks (Optional)"
            placeholder="Write additional guidance, marking tips, or exam relevance..."
            rows={3}
          />

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg bg-[#00D4FF] text-[#050914] text-xs font-bold hover:bg-[#3CE1FF] disabled:opacity-60"
            >
              {saving
                ? 'Saving...'
                : editingHwId
                  ? 'Save Homework Changes'
                  : 'Publish Homework & Notify Batch'}
            </button>
            {editingHwId && (
              <button
                type="button"
                onClick={resetHomeworkForm}
                className="px-4 py-2.5 rounded-lg border border-slate-700 text-xs text-slate-300"
              >
                Cancel
              </button>
            )}
          </div>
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
            const attachments = hw.attachments ?? [];
            const deleteKey = `hw:${hw.id}`;
            return (
              <div
                key={hw.id}
                className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-[#00D4FF]">{hw.assignmentType}</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-[#39FF14] font-semibold">{hw.subject}</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-300">
                        {hw.classLevel ? `${hw.classLevel} · ` : ''}
                        {hw.batchName || batches.find((b) => b.id === hw.batchId)?.name || `Batch #${hw.batchId}`}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-white">{hw.title}</h3>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 font-mono">
                      <span>Assigned: {hw.assignedDate || formatDateShort(hw.createdAt)}</span>
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Clock className="w-3 h-3" />
                        Deadline: {hw.dueDate}
                      </span>
                      <span>{hwSubs.length} submission(s)</span>
                    </div>
                    {(hw.createdByName || hw.updatedByName) && (
                      <div className="text-[11px] text-slate-500">
                        {hw.createdByName ? `Published by ${hw.createdByName}` : ''}
                        {hw.updatedByName ? ` · Last updated by ${hw.updatedByName}` : ''}
                      </div>
                    )}
                  </div>

                  {canManageContent && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditHomework(hw)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#060B18] text-xs font-semibold text-slate-200 hover:border-[#00D4FF] hover:text-[#00D4FF]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      {confirmDeleteKey === deleteKey ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteHomework(hw.id)}
                            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(deleteKey)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-500/40 bg-rose-950/30 text-xs font-semibold text-rose-300 hover:bg-rose-950/60"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <p className="text-sm text-slate-200 whitespace-pre-line">{hw.instructions}</p>

                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {attachments.map((att) => (
                      <div
                        key={`${att.source}-${att.id}`}
                        className="inline-flex flex-wrap items-center gap-2 rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs"
                      >
                        <Paperclip className="w-3.5 h-3.5 text-[#00D4FF]" />
                        <span className="text-slate-200 max-w-[200px] truncate">{att.fileName}</span>
                        <button
                          type="button"
                          disabled={loadingFileKey !== null}
                          onClick={() => void openAttachment(att, 'preview')}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#00D4FF]/15 text-[#00D4FF] font-semibold"
                        >
                          <Eye className="w-3 h-3" />
                          Preview
                        </button>
                        <button
                          type="button"
                          disabled={loadingFileKey !== null}
                          onClick={() => void openAttachment(att, 'download')}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-700 text-slate-200 hover:border-[#39FF14] hover:text-[#39FF14]"
                        >
                          <Download className="w-3 h-3" />
                          Download
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {hw.teacherRemarks && (
                  <FormattedTeacherNotes
                    content={hw.teacherRemarks}
                    label="Additional Teacher Remarks"
                  />
                )}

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
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Student Submissions
                    </div>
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
                          {canManageContent && sub.status !== 'Completed' && (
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

      {previewModalNode}
    </div>
  );
}
