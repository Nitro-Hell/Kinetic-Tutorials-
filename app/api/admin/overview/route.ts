import { NextRequest, NextResponse } from 'next/server';
import { count, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/src/db/index.ts';
import {
  admissions,
  announcements,
  assignments,
  attendance,
  auditLogs,
  batches,
  courses,
  doubts,
  enrolments,
  examinations,
  examResults,
  feeRecords,
  feeTransactions,
  parents,
  parentStudents,
  students,
  systemSettings,
  teachers,
  timetables,
} from '@/src/db/schema.ts';
import { authenticateRequest } from '@/src/lib/auth-server.ts';

export async function GET(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Super Admin & Administrator Overview
    if (authUser.role === 'super_admin' || authUser.role === 'admin') {
      const [
        [{ value: totalStudents }],
        [{ value: totalTeachers }],
        [{ value: activeCourses }],
        [{ value: activeBatches }],
        [{ value: pendingAdmissions }],
        [{ value: totalAdmissions }],
        feeTotals,
        txTotals,
        attendanceSummary,
        recentAudits,
        recentAnnouncements,
        settingsRows,
        upcomingExams,
      ] = await Promise.all([
        db.select({ value: count() }).from(students),
        db.select({ value: count() }).from(teachers),
        db.select({ value: count() }).from(courses).where(eq(courses.isActive, true)),
        db.select({ value: count() }).from(batches).where(eq(batches.isActive, true)),
        db.select({ value: count() }).from(admissions).where(eq(admissions.status, 'Submitted')),
        db.select({ value: count() }).from(admissions),
        db
          .select({
            totalBilled: sql<number>`COALESCE(SUM(${feeRecords.totalFee} - ${feeRecords.discount}), 0)::int`,
          })
          .from(feeRecords),
        db
          .select({
            totalCollected: sql<number>`COALESCE(SUM(CASE WHEN ${feeTransactions.isVoided} = false THEN ${feeTransactions.amountPaid} ELSE 0 END), 0)::int`,
          })
          .from(feeTransactions),
        db
          .select({
            total: count(),
            present: sql<number>`COALESCE(SUM(CASE WHEN ${attendance.status} = 'Present' THEN 1 ELSE 0 END), 0)::int`,
          })
          .from(attendance),
        authUser.role === 'super_admin'
          ? db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(25)
          : Promise.resolve([]),
        db.select().from(announcements).orderBy(desc(announcements.createdAt)).limit(8),
        db.select().from(systemSettings),
        db.select().from(examinations).orderBy(desc(examinations.createdAt)).limit(5),
      ]);

      const totalBilled = Number(feeTotals[0]?.totalBilled ?? 0);
      const totalCollected = Number(txTotals[0]?.totalCollected ?? 0);
      const pendingFees = Math.max(0, totalBilled - totalCollected);
      const attTotal = Number(attendanceSummary[0]?.total ?? 0);
      const attPresent = Number(attendanceSummary[0]?.present ?? 0);
      const attendanceRate = attTotal > 0 ? Math.round((attPresent / attTotal) * 100) : null;

      return NextResponse.json({
        role: authUser.role,
        metrics: {
          totalStudents,
          totalTeachers,
          activeCourses,
          activeBatches,
          pendingAdmissions,
          totalAdmissions,
          totalBilled,
          totalCollected,
          pendingFees,
          attendanceRate,
          attendanceRecordsCount: attTotal,
        },
        recentAudits,
        recentAnnouncements,
        upcomingExams,
        settings: settingsRows,
      });
    }

    // Teacher Overview (strictly scoped to assigned batches/doubts)
    if (authUser.role === 'teacher') {
      const tRows = await db.select().from(teachers).where(eq(teachers.userId, authUser.id)).limit(1);
      const teacher = tRows[0] ?? null;
      const teacherBatches = teacher
        ? await db.select().from(batches).where(eq(batches.teacherId, teacher.id))
        : [];
      const batchIds = teacherBatches.map((b) => b.id);

      const [assignedTimetable, assignedHomework, openDoubts, recentAnnouncements, batchEnrolments] =
        await Promise.all([
          teacher
            ? db.select().from(timetables).where(eq(timetables.teacherId, teacher.id))
            : Promise.resolve([]),
          batchIds.length > 0
            ? db.select().from(assignments).where(inArray(assignments.batchId, batchIds)).orderBy(desc(assignments.createdAt)).limit(10)
            : Promise.resolve([]),
          teacher
            ? db.select().from(doubts).where(eq(doubts.assignedTeacherId, teacher.id)).orderBy(desc(doubts.createdAt))
            : Promise.resolve([]),
          db.select().from(announcements).orderBy(desc(announcements.createdAt)).limit(8),
          batchIds.length > 0
            ? db.select().from(enrolments).where(inArray(enrolments.batchId, batchIds))
            : Promise.resolve([]),
        ]);

      return NextResponse.json({
        role: 'teacher',
        teacher,
        batches: teacherBatches,
        studentCount: new Set(batchEnrolments.map((e) => e.studentId)).size,
        timetable: assignedTimetable,
        homework: assignedHomework,
        openDoubtsCount: openDoubts.filter((d) => d.status !== 'Resolved').length,
        recentAnnouncements,
      });
    }

    // Student & Parent Overview (strictly ownership-scoped)
    let scopedStudentIds: number[] = [];
    let scopedStudents: Array<typeof students.$inferSelect> = [];

    if (authUser.role === 'student') {
      scopedStudents = await db.select().from(students).where(eq(students.userId, authUser.id));
      scopedStudentIds = scopedStudents.map((s) => s.id);
    } else if (authUser.role === 'parent') {
      const pRows = await db.select().from(parents).where(eq(parents.userId, authUser.id)).limit(1);
      if (pRows.length > 0) {
        const links = await db
          .select()
          .from(parentStudents)
          .where(eq(parentStudents.parentId, pRows[0].id));
        const ids = links.map((l) => l.studentId);
        if (ids.length > 0) {
          scopedStudents = await db.select().from(students).where(inArray(students.id, ids));
          scopedStudentIds = ids;
        }
      }
    }

    const studentEnrolments =
      scopedStudentIds.length > 0
        ? await db.select().from(enrolments).where(inArray(enrolments.studentId, scopedStudentIds))
        : [];
    const batchIds = [...new Set(studentEnrolments.map((e) => e.batchId))];

    const [
      studentAttendance,
      studentFees,
      studentFeeTx,
      studentResults,
      studentTimetable,
      studentHomework,
      recentAnnouncements,
    ] = await Promise.all([
      scopedStudentIds.length > 0
        ? db.select().from(attendance).where(inArray(attendance.studentId, scopedStudentIds))
        : Promise.resolve([]),
      scopedStudentIds.length > 0
        ? db.select().from(feeRecords).where(inArray(feeRecords.studentId, scopedStudentIds))
        : Promise.resolve([]),
      scopedStudentIds.length > 0
        ? db.select().from(feeTransactions).where(inArray(feeTransactions.studentId, scopedStudentIds))
        : Promise.resolve([]),
      scopedStudentIds.length > 0
        ? db.select().from(examResults).where(inArray(examResults.studentId, scopedStudentIds)).orderBy(desc(examResults.publishedAt))
        : Promise.resolve([]),
      batchIds.length > 0
        ? db.select().from(timetables).where(inArray(timetables.batchId, batchIds))
        : Promise.resolve([]),
      batchIds.length > 0
        ? db.select().from(assignments).where(inArray(assignments.batchId, batchIds)).orderBy(desc(assignments.createdAt))
        : Promise.resolve([]),
      db.select().from(announcements).orderBy(desc(announcements.createdAt)).limit(8),
    ]);

    const totalFee = studentFees.reduce((sum, r) => sum + (r.totalFee - r.discount), 0);
    const totalPaid = studentFeeTx
      .filter((tx) => !tx.isVoided)
      .reduce((sum, tx) => sum + tx.amountPaid, 0);
    const attPresent = studentAttendance.filter((a) => a.status === 'Present').length;
    const attRate =
      studentAttendance.length > 0 ? Math.round((attPresent / studentAttendance.length) * 100) : null;

    return NextResponse.json({
      role: authUser.role,
      students: scopedStudents,
      metrics: {
        enrolledBatches: batchIds.length,
        attendanceRate: attRate,
        attendanceCount: studentAttendance.length,
        examsAttempted: studentResults.length,
        totalFee,
        totalPaid,
        balanceFee: Math.max(0, totalFee - totalPaid),
        homeworkCount: studentHomework.length,
      },
      timetable: studentTimetable,
      results: studentResults,
      recentAnnouncements,
    });
  } catch (error) {
    console.error('Overview API failed:', error);
    return NextResponse.json({ error: 'Unable to load dashboard overview.' }, { status: 500 });
  }
}
