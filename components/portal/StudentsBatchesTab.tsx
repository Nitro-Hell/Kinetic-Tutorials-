'use client';

import React, { useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import { SessionUser } from '../Providers';
import { MainContentTeacherCard } from './MainContentTeacherCard';

interface StudentRow {
  id: number;
  rollNumber: string;
  fullName: string;
  currentClass: string;
  guardianName: string;
  phone: string;
  academicSession: string;
  status: string;
  approvedPhotoData?: string | null;
  pendingPhotoData?: string | null;
  photoStatus?: string;
  photoRejectionReason?: string | null;
}

interface TeacherRow {
  id: number;
  fullName: string;
  qualification: string;
  experience: string;
  subjects: string[];
  classesTaught: string[];
  bio: string;
  isPublicVerified: boolean;
}

interface BatchRow {
  id: number;
  name: string;
  courseId: number;
  batchType: string;
  classroom: string;
  scheduleText: string;
  capacity: number;
  teacherId: number | null;
}

interface CourseRow {
  id: number;
  name: string;
  category: string;
  classOrExam: string;
  annualFee: number;
  batchInfo: string;
}

export function StudentsBatchesPanel({
  mode,
  user,
  students,
  teachers,
  batches,
  courses,
  apiFetch,
  onReload,
}: {
  mode: 'students' | 'teachers' | 'courses';
  user: SessionUser;
  students: StudentRow[];
  teachers: TeacherRow[];
  batches: BatchRow[];
  courses: CourseRow[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const canEdit = user.role === 'super_admin' || user.role === 'admin';
  const [msg, setMsg] = useState<string | null>(null);

  // Student form
  const [sName, setSName] = useState('');
  const [sClass, setSClass] = useState('Class 11');
  const [sGuardian, setSGuardian] = useState('');
  const [sPhone, setSPhone] = useState('');
  const [sBatchId, setSBatchId] = useState('');

  // Batch form
  const [bName, setBName] = useState('');
  const [bCourseId, setBCourseId] = useState(courses[0]?.id ? String(courses[0].id) : '');
  const [bTeacherId, setBTeacherId] = useState('');
  const [bRoom, setBRoom] = useState('Room A-1');
  const [bSchedule, setBSchedule] = useState('Mon, Wed, Fri · 4:00 PM – 5:30 PM');

  // Teacher form
  const [tName, setTName] = useState('');
  const [tQual, setTQual] = useState('');
  const [tExp, setTExp] = useState('');
  const [tSubjects, setTSubjects] = useState('Physics, Mathematics');
  const [tClasses, setTClasses] = useState('Class 11, Class 12, JEE');
  const [tBio, setTBio] = useState('');

  // Course fee quick edit
  const [feeEdits, setFeeEdits] = useState<Record<number, string>>({});
  // Student photo rejection reason
  const [rejectReasons, setRejectReasons] = useState<Record<number, string>>({});

  const handlePhotoReview = async (studentId: number, action: 'approve_photo' | 'reject_photo') => {
    const res = await apiFetch('/api/students', {
      method: 'PATCH',
      body: JSON.stringify({
        id: studentId,
        action,
        rejectionReason: rejectReasons[studentId] || undefined,
      }),
    });
    if (res.ok) {
      setMsg(action === 'approve_photo' ? 'Student profile photograph approved.' : 'Student profile photograph rejected.');
      await onReload();
    }
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const batchObj = batches.find((b) => String(b.id) === sBatchId);
    const res = await apiFetch('/api/students', {
      method: 'POST',
      body: JSON.stringify({
        fullName: sName,
        currentClass: sClass,
        guardianName: sGuardian,
        phone: sPhone,
        batchId: batchObj ? batchObj.id : undefined,
        courseId: batchObj ? batchObj.courseId : undefined,
      }),
    });
    if (res.ok) {
      setMsg('Student profile created.');
      setSName('');
      setSGuardian('');
      setSPhone('');
      await onReload();
    }
  };

  const handleAddBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/courses', {
      method: 'POST',
      body: JSON.stringify({
        resource: 'batch',
        name: bName,
        courseId: Number(bCourseId),
        teacherId: bTeacherId ? Number(bTeacherId) : null,
        classroom: bRoom,
        scheduleText: bSchedule,
      }),
    });
    if (res.ok) {
      setMsg('Offline classroom batch created.');
      setBName('');
      await onReload();
    }
  };

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/students', {
      method: 'POST',
      body: JSON.stringify({
        resource: 'teacher',
        fullName: tName,
        qualification: tQual,
        experience: tExp,
        subjects: tSubjects.split(',').map((s) => s.trim()).filter(Boolean),
        classesTaught: tClasses.split(',').map((s) => s.trim()).filter(Boolean),
        bio: tBio,
        isPublicVerified: true,
      }),
    });
    if (res.ok) {
      setMsg('Verified faculty profile published.');
      setTName('');
      setTQual('');
      setTExp('');
      setTBio('');
      await onReload();
    }
  };

  const handleToggleVerify = async (teacher: TeacherRow) => {
    const res = await apiFetch('/api/students', {
      method: 'PATCH',
      body: JSON.stringify({
        resource: 'teacher',
        id: teacher.id,
        isPublicVerified: !teacher.isPublicVerified,
      }),
    });
    if (res.ok) await onReload();
  };

  const handleUpdateCourseFee = async (courseId: number) => {
    const val = Number(feeEdits[courseId]);
    if (Number.isNaN(val) || val < 0) return;
    const res = await apiFetch('/api/courses', {
      method: 'PATCH',
      body: JSON.stringify({ id: courseId, annualFee: val }),
    });
    if (res.ok) {
      setMsg('Course fee structure updated.');
      await onReload();
    }
  };

  if (mode === 'teachers') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Faculty Directory &amp; Verification</h2>
          <p className="text-xs text-slate-400">
            Only profiles marked Verified appear on the public Kinetic Tutorials Faculty page.
          </p>
        </div>

        {msg && (
          <div className="rounded-lg bg-emerald-950/60 border border-emerald-700/60 px-4 py-2.5 text-xs text-emerald-200">
            {msg}
          </div>
        )}

        {canEdit && <MainContentTeacherCard apiFetch={apiFetch} onChanged={onReload} />}

        {canEdit && (
          <form
            onSubmit={handleAddTeacher}
            className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-3"
          >
            <h3 className="text-sm font-semibold text-white">Add Verified Faculty Profile</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input required value={tName} onChange={(e) => setTName(e.target.value)} placeholder="Teacher Full Name" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
              <input required value={tQual} onChange={(e) => setTQual(e.target.value)} placeholder="Qualification (e.g. M.Sc. Physics)" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
              <input required value={tExp} onChange={(e) => setTExp(e.target.value)} placeholder="Experience (e.g. 10 Years)" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
              <input required value={tSubjects} onChange={(e) => setTSubjects(e.target.value)} placeholder="Subjects (comma separated)" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
              <input required value={tClasses} onChange={(e) => setTClasses(e.target.value)} placeholder="Classes Taught (comma separated)" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white sm:col-span-2" />
            </div>
            <textarea required rows={2} value={tBio} onChange={(e) => setTBio(e.target.value)} placeholder="Short verified academic biography..." className="w-full rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
            <button type="submit" className="px-5 py-2 rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold">
              Add &amp; Verify Teacher
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {teachers.map((t) => (
            <div key={t.id} className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-white">{t.fullName}</h3>
                  <p className="text-xs text-[#39FF14]">{t.qualification} · {t.experience}</p>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => handleToggleVerify(t)}
                    className={`px-3 py-1 rounded-md text-xs font-semibold ${
                      t.isPublicVerified
                        ? 'bg-[#39FF14]/15 text-[#39FF14] border border-[#39FF14]/40'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {t.isPublicVerified ? 'Public Verified' : 'Hidden'}
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-400">
                Subjects: {t.subjects.join(', ')} · Classes: {t.classesTaught.join(', ')}
              </p>
              <p className="text-xs text-slate-300">{t.bio}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'courses') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Courses &amp; Fee Structure Manager</h2>
          <p className="text-xs text-slate-400">
            Update annual offline fees and manage Classes 6–12, JEE, NEET, SSC CGL &amp; Government Exam courses displayed publicly.
          </p>
        </div>

        {msg && (
          <div className="rounded-lg bg-emerald-950/60 border border-emerald-700/60 px-4 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#39FF14]" />
            <span>{msg}</span>
          </div>
        )}

        <div className="rounded-xl bg-[#0B1224] border border-slate-800 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-3 px-4 font-medium">Course</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium">Batch Info</th>
                <th className="py-3 px-4 font-medium text-right">Annual Fee (INR)</th>
                {canEdit && <th className="py-3 px-4 font-medium text-right">Update</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {courses.map((c) => (
                <tr key={c.id}>
                  <td className="py-3 px-4 font-semibold text-white">{c.name}</td>
                  <td className="py-3 px-4 text-slate-300">{c.classOrExam}</td>
                  <td className="py-3 px-4 text-slate-400">{c.batchInfo}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#39FF14]">
                    {canEdit ? (
                      <input
                        type="number"
                        defaultValue={c.annualFee}
                        onChange={(e) => setFeeEdits((p) => ({ ...p, [c.id]: e.target.value }))}
                        className="w-28 rounded bg-[#060B18] border border-slate-700 px-2 py-1 text-right font-mono text-white"
                      />
                    ) : (
                      `₹${c.annualFee.toLocaleString('en-IN')}`
                    )}
                  </td>
                  {canEdit && (
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleUpdateCourseFee(c.id)}
                        className="px-3 py-1 rounded-md bg-[#00D4FF] text-[#060B18] font-bold"
                      >
                        Save
                      </button>
                    </td>
                  )}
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
        <h2 className="font-display text-xl font-bold text-white">Students &amp; Offline Batches</h2>
        <p className="text-xs text-slate-400">
          Manage enrolled students, assign class/subject/competitive batches, and allocate physical classrooms.
        </p>
      </div>

      {msg && (
        <div className="rounded-lg bg-emerald-950/60 border border-emerald-700/60 px-4 py-2.5 text-xs text-emerald-200">
          {msg}
        </div>
      )}

      {/* Pending Student Profile Photo Approvals */}
      {canEdit && students.some((st) => st.photoStatus === 'Pending' && st.pendingPhotoData) && (
        <div className="rounded-xl bg-[#0B1224] border border-[#00D4FF]/40 p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#00D4FF]">
              Pending Student Profile Photo Approvals
            </h3>
            <p className="text-xs text-slate-400">
              Review student-uploaded photographs before they appear on the Student Dashboard.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {students
              .filter((st) => st.photoStatus === 'Pending' && st.pendingPhotoData)
              .map((st) => (
                <div
                  key={st.id}
                  className="rounded-xl bg-[#060B18] border border-slate-800 p-4 flex flex-col sm:flex-row gap-4 items-start"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={st.pendingPhotoData!}
                    alt={`${st.fullName} pending photo`}
                    className="w-20 h-20 rounded-xl object-cover border border-[#00D4FF]/40 shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-2.5 w-full">
                    <div>
                      <div className="text-sm font-bold text-white">{st.fullName}</div>
                      <div className="text-xs text-slate-400">
                        {st.currentClass} · {st.phone}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={rejectReasons[st.id] ?? ''}
                      onChange={(e) =>
                        setRejectReasons((prev) => ({ ...prev, [st.id]: e.target.value }))
                      }
                      placeholder="Optional rejection reason..."
                      className="w-full rounded-lg bg-[#0B1224] border border-slate-800 px-3 py-1.5 text-xs text-white"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handlePhotoReview(st.id, 'approve_photo')}
                        className="px-3.5 py-1.5 rounded-lg bg-[#39FF14] text-[#050914] text-xs font-bold"
                      >
                        Approve Photo
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePhotoReview(st.id, 'reject_photo')}
                        className="px-3.5 py-1.5 rounded-lg border border-rose-500/60 bg-rose-950/40 text-rose-300 text-xs font-semibold"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {canEdit && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleAddStudent} className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#00D4FF]" />
              Add Student Directly
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required value={sName} onChange={(e) => setSName(e.target.value)} placeholder="Student Full Name" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
              <input required value={sClass} onChange={(e) => setSClass(e.target.value)} placeholder="Class (e.g. Class 11)" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
              <input required value={sGuardian} onChange={(e) => setSGuardian(e.target.value)} placeholder="Parent / Guardian Name" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
              <input required value={sPhone} onChange={(e) => setSPhone(e.target.value)} placeholder="Contact Phone" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
              <select value={sBatchId} onChange={(e) => setSBatchId(e.target.value)} className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white sm:col-span-2">
                <option value="">Optional: Enrol in Batch Immediately</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold">
              Add Student
            </button>
          </form>

          <form onSubmit={handleAddBatch} className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#39FF14]" />
              Create Offline Batch
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required value={bName} onChange={(e) => setBName(e.target.value)} placeholder="Batch Name (e.g. Class 12 Physics A)" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
              <select required value={bCourseId} onChange={(e) => setBCourseId(e.target.value)} className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white">
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <select value={bTeacherId} onChange={(e) => setBTeacherId(e.target.value)} className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white">
                <option value="">Assign Teacher</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>{t.fullName}</option>
                ))}
              </select>
              <input required value={bRoom} onChange={(e) => setBRoom(e.target.value)} placeholder="Classroom" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white" />
              <input required value={bSchedule} onChange={(e) => setBSchedule(e.target.value)} placeholder="Schedule summary" className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white sm:col-span-2" />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#060B18] text-xs font-bold">
              Create Batch
            </button>
          </form>
        </div>
      )}

      {/* Active Batches */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {batches.map((b) => (
          <div key={b.id} className="rounded-xl bg-[#0B1224] border border-slate-800 p-4 space-y-1">
            <div className="text-xs text-[#39FF14]">{b.classroom} · Cap {b.capacity}</div>
            <h3 className="text-sm font-bold text-white">{b.name}</h3>
            <p className="text-xs text-slate-400">{b.scheduleText}</p>
          </div>
        ))}
      </div>

      {/* Students Table */}
      <div className="rounded-xl bg-[#0B1224] border border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-3 px-4 font-medium">Roll No.</th>
              <th className="py-3 px-4 font-medium">Student</th>
              <th className="py-3 px-4 font-medium">Class</th>
              <th className="py-3 px-4 font-medium">Guardian</th>
              <th className="py-3 px-4 font-medium">Phone</th>
              <th className="py-3 px-4 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {students.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 px-4 text-center text-slate-400">
                  No students enrolled yet.
                </td>
              </tr>
            ) : (
              students.map((st) => (
                <tr key={st.id}>
                  <td className="py-3 px-4 font-mono text-[#00D4FF]">{st.rollNumber}</td>
                  <td className="py-3 px-4 font-medium text-white">{st.fullName}</td>
                  <td className="py-3 px-4 text-slate-300">{st.currentClass}</td>
                  <td className="py-3 px-4 text-slate-300">{st.guardianName}</td>
                  <td className="py-3 px-4 font-mono text-slate-400">{st.phone}</td>
                  <td className="py-3 px-4 text-[#39FF14]">{st.status}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
