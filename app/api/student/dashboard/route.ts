import { NextRequest, NextResponse } from 'next/server';
import { and, asc, desc, eq, inArray, isNull, or } from 'drizzle-orm';
import { db } from '@/src/db/index.ts';
import {
  announcements,
  assignments,
  assignmentSubmissions,
  attendance,
  batches,
  contentFiles,
  courses,
  enrolments,
  examinations,
  examResults,
  studentNotifications,
  studyMaterials,
  systemSettings,
  teachers,
  timetables,
  users,
} from '@/src/db/schema.ts';
import { authenticateRequest, normalizeMaterialCategory } from '@/src/lib/auth-server.ts';
import { getAuthenticatedStudent, syncStudentNotifications } from '@/src/lib/student-helpers.ts';

const DAY_ORDER: Record<string, number> = {
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
  Sunday: 7,
};

export async function GET(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Session expired or unauthorized.' }, { status: 401 });
    }
    if (authUser.role !== 'student') {
      return NextResponse.json(
        { error: 'Student Dashboard is restricted to registered student accounts.' },
        { status: 403 }
      );
    }

    const student = await getAuthenticatedStudent(authUser);
    if (!student) {
      return NextResponse.json(
        {
          error:
            'No active student enrolment profile is linked to this account. Please contact Kinetic Tutorials administration.',
        },
        { status: 404 }
      );
    }

    // 1. Load student's active enrolments, courses, batches, and teachers
    const studentEnrols = await db
      .select()
      .from(enrolments)
      .where(and(eq(enrolments.studentId, student.id), eq(enrolments.status, 'Active')));

    const batchIds = [...new Set(studentEnrols.map((e) => e.batchId))];
    const courseIds = [...new Set(studentEnrols.map((e) => e.courseId))];

    const [
      enrolledBatches,
      enrolledCourses,
      allTeachers,
      allUsersBasic,
      sundaySettingRows,
    ] = await Promise.all([
      batchIds.length > 0 ? db.select().from(batches).where(inArray(batches.id, batchIds)) : Promise.resolve([]),
      courseIds.length > 0 ? db.select().from(courses).where(inArray(courses.id, courseIds)) : Promise.resolve([]),
      db.select({ id: teachers.id, fullName: teachers.fullName, userId: teachers.userId }).from(teachers),
      db.select({ id: users.id, fullName: users.fullName, role: users.role }).from(users),
      db.select().from(systemSettings).where(eq(systemSettings.key, 'sunday_schedule')).limit(1),
    ]);

    const teacherById = new Map(allTeachers.map((t) => [t.id, t]));
    const userById = new Map(allUsersBasic.map((u) => [u.id, u]));
    const batchById = new Map(enrolledBatches.map((b) => [b.id, b]));
    const courseById = new Map(enrolledCourses.map((c) => [c.id, c]));

    // Sync deduplicated notifications before reading them
    await syncStudentNotifications(student.id, batchIds, courseIds, student.currentClass);

    // 2. Parallel load all student-scoped academic datasets
    const annCondition =
      batchIds.length > 0
        ? and(
            or(eq(announcements.targetRole, 'all'), eq(announcements.targetRole, 'student')),
            or(isNull(announcements.batchId), inArray(announcements.batchId, batchIds))
          )
        : and(
            or(eq(announcements.targetRole, 'all'), eq(announcements.targetRole, 'student')),
            isNull(announcements.batchId)
          );

    const [
      attRows,
      rawExamResults,
      batchExams,
      ttRows,
      batchAssignments,
      studentSubs,
      annRows,
      allMaterialsMeta,
      notifRows,
      allContentFilesMeta,
    ] = await Promise.all([
      db
        .select()
        .from(attendance)
        .where(eq(attendance.studentId, student.id))
        .orderBy(desc(attendance.date)),
      db
        .select()
        .from(examResults)
        .where(eq(examResults.studentId, student.id))
        .orderBy(asc(examResults.publishedAt)),
      batchIds.length > 0
        ? db
            .select()
            .from(examinations)
            .where(inArray(examinations.batchId, batchIds))
            .orderBy(asc(examinations.scheduledDate), asc(examinations.startTime))
        : Promise.resolve([]),
      batchIds.length > 0
        ? db.select().from(timetables).where(inArray(timetables.batchId, batchIds))
        : Promise.resolve([]),
      batchIds.length > 0
        ? db
            .select()
            .from(assignments)
            .where(inArray(assignments.batchId, batchIds))
            .orderBy(asc(assignments.dueDate), desc(assignments.createdAt))
        : Promise.resolve([]),
      db
        .select({
          id: assignmentSubmissions.id,
          assignmentId: assignmentSubmissions.assignmentId,
          responseText: assignmentSubmissions.responseText,
          attachmentName: assignmentSubmissions.attachmentName,
          attachmentMime: assignmentSubmissions.attachmentMime,
          attachmentSizeBytes: assignmentSubmissions.attachmentSizeBytes,
          status: assignmentSubmissions.status,
          teacherFeedback: assignmentSubmissions.teacherFeedback,
          marksAwarded: assignmentSubmissions.marksAwarded,
          submittedAt: assignmentSubmissions.submittedAt,
          reviewedAt: assignmentSubmissions.reviewedAt,
        })
        .from(assignmentSubmissions)
        .where(eq(assignmentSubmissions.studentId, student.id)),
      db
        .select({
          id: announcements.id,
          title: announcements.title,
          titleHi: announcements.titleHi,
          body: announcements.body,
          bodyHi: announcements.bodyHi,
          category: announcements.category,
          priority: announcements.priority,
          batchId: announcements.batchId,
          attachmentName: announcements.attachmentName,
          attachmentMime: announcements.attachmentMime,
          createdAt: announcements.createdAt,
        })
        .from(announcements)
        .where(annCondition)
        .orderBy(desc(announcements.createdAt))
        .limit(50),
      db
        .select({
          id: studyMaterials.id,
          title: studyMaterials.title,
          description: studyMaterials.description,
          teacherMessage: studyMaterials.teacherMessage,
          courseId: studyMaterials.courseId,
          batchId: studyMaterials.batchId,
          classLevel: studyMaterials.classLevel,
          subject: studyMaterials.subject,
          chapter: studyMaterials.chapter,
          academicSession: studyMaterials.academicSession,
          materialType: studyMaterials.materialType,
          fileName: studyMaterials.fileName,
          fileMime: studyMaterials.fileMime,
          fileSizeBytes: studyMaterials.fileSizeBytes,
          hasLegacyContent: studyMaterials.fileContentBase64,
          uploadedByUserId: studyMaterials.uploadedByUserId,
          createdAt: studyMaterials.createdAt,
          updatedAt: studyMaterials.updatedAt,
        })
        .from(studyMaterials)
        .orderBy(desc(studyMaterials.createdAt)),
      db
        .select()
        .from(studentNotifications)
        .where(eq(studentNotifications.studentId, student.id))
        .orderBy(desc(studentNotifications.createdAt))
        .limit(40),
      db
        .select({
          id: contentFiles.id,
          entityType: contentFiles.entityType,
          entityId: contentFiles.entityId,
          fileName: contentFiles.fileName,
          fileMime: contentFiles.fileMime,
          fileSizeBytes: contentFiles.fileSizeBytes,
        })
        .from(contentFiles)
        .orderBy(asc(contentFiles.id)),
    ]);

    // 3. Attendance aggregation (Holiday excluded from conducted denominator)
    let totalAttended = 0;
    let totalAbsent = 0;
    let totalLate = 0;
    let totalHolidays = 0;

    const subjectAttMap = new Map<string, { conducted: number; attended: number; absent: number }>();

    const formattedAttendanceRecords = attRows.map((rec) => {
      const batch = batchById.get(rec.batchId);
      const subjectName = rec.subject || batch?.subjectName || batch?.name || 'General';

      if (rec.status === 'Holiday') {
        totalHolidays += 1;
      } else {
        const entry = subjectAttMap.get(subjectName) ?? { conducted: 0, attended: 0, absent: 0 };
        entry.conducted += 1;
        if (rec.status === 'Present') {
          totalAttended += 1;
          entry.attended += 1;
        } else if (rec.status === 'Late') {
          totalAttended += 1;
          totalLate += 1;
          entry.attended += 1;
        } else {
          totalAbsent += 1;
          entry.absent += 1;
        }
        subjectAttMap.set(subjectName, entry);
      }

      return {
        id: rec.id,
        date: rec.date,
        status: rec.status as 'Present' | 'Absent' | 'Late' | 'Holiday',
        subject: subjectName,
        batchName: batch?.name ?? 'Enrolled Batch',
        remarks: rec.remarks,
      };
    });

    const totalConducted = totalAttended + totalAbsent;
    const overallPercentage =
      totalConducted > 0 ? Number(((totalAttended / totalConducted) * 100).toFixed(1)) : null;

    const attendanceSubjectBreakdown = Array.from(subjectAttMap.entries())
      .map(([subject, stats]) => ({
        subject,
        conducted: stats.conducted,
        attended: stats.attended,
        absent: stats.absent,
        percentage:
          stats.conducted > 0 ? Number(((stats.attended / stats.conducted) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => a.subject.localeCompare(b.subject));

    // 4. Academic Performance (Real published results only — never fabricate marks)
    const examIdsFromResults = [...new Set(rawExamResults.map((r) => r.examinationId))];
    const missingExamIds = examIdsFromResults.filter(
      (id) => !batchExams.some((e) => e.id === id)
    );
    const extraExams =
      missingExamIds.length > 0
        ? await db.select().from(examinations).where(inArray(examinations.id, missingExamIds))
        : [];
    const examById = new Map([...batchExams, ...extraExams].map((e) => [e.id, e]));

    const sortedResults = [...rawExamResults]
      .map((r) => {
        const ex = examById.get(r.examinationId);
        return {
          id: r.id,
          examinationId: r.examinationId,
          testName: ex?.title ?? `Test #${r.examinationId}`,
          examType: ex?.examType ?? 'Test',
          subject: ex?.subject ?? 'General',
          scheduledDate: ex?.scheduledDate ?? r.publishedAt.toISOString().slice(0, 10),
          marksObtained: r.marksObtained,
          maxMarks: r.maxMarks,
          percentage: Number((r.percentage / 100).toFixed(2)),
          grade: r.grade,
          remarks: r.remarks,
          publishedAt: r.publishedAt.toISOString(),
        };
      })
      .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));

    const resultsWithDelta = sortedResults.map((res, idx) => {
      const prev = idx > 0 ? sortedResults[idx - 1] : null;
      const previousDelta = prev
        ? Number((res.percentage - prev.percentage).toFixed(2))
        : null;
      return { ...res, previousDelta };
    });

    const subjectPerfMap = new Map<
      string,
      { totalObtained: number; totalMax: number; count: number; pctSum: number }
    >();
    for (const r of resultsWithDelta) {
      const entry = subjectPerfMap.get(r.subject) ?? {
        totalObtained: 0,
        totalMax: 0,
        count: 0,
        pctSum: 0,
      };
      entry.totalObtained += r.marksObtained;
      entry.totalMax += r.maxMarks;
      entry.count += 1;
      entry.pctSum += r.percentage;
      subjectPerfMap.set(r.subject, entry);
    }

    const performanceSubjectBreakdown = Array.from(subjectPerfMap.entries())
      .map(([subject, stats]) => ({
        subject,
        testsCount: stats.count,
        totalObtained: stats.totalObtained,
        totalMax: stats.totalMax,
        averagePercentage: Number((stats.pctSum / stats.count).toFixed(1)),
      }))
      .sort((a, b) => a.subject.localeCompare(b.subject));

    const averagePercentage =
      resultsWithDelta.length > 0
        ? Number(
            (
              resultsWithDelta.reduce((acc, r) => acc + r.percentage, 0) /
              resultsWithDelta.length
            ).toFixed(1)
          )
        : null;

    // 5. Timetable (Mon–Sat + Sunday setting/schedule)
    const schedule = ttRows
      .map((slot) => {
        const batch = batchById.get(slot.batchId);
        const teacher = slot.teacherId ? teacherById.get(slot.teacherId) : null;
        return {
          id: slot.id,
          dayOfWeek: slot.dayOfWeek,
          subject: slot.subject,
          teacherName: teacher?.fullName ?? 'Kinetic Faculty',
          startTime: slot.startTime,
          endTime: slot.endTime,
          classroom: slot.classroom,
          batchName: batch?.name ?? 'Enrolled Batch',
          isHoliday: slot.isHoliday,
          holidayNote: slot.holidayNote,
        };
      })
      .sort((a, b) => {
        const dayDiff = (DAY_ORDER[a.dayOfWeek] ?? 9) - (DAY_ORDER[b.dayOfWeek] ?? 9);
        if (dayDiff !== 0) return dayDiff;
        return a.startTime.localeCompare(b.startTime);
      });

    const sundayClasses = schedule.filter((s) => s.dayOfWeek === 'Sunday' && !s.isHoliday);
    const sundayHolidaySlot = schedule.find((s) => s.dayOfWeek === 'Sunday' && s.isHoliday);
    const configuredSunday = sundaySettingRows[0]?.value as
      | { isHoliday?: boolean; note?: string; noteHi?: string }
      | undefined;

    const sundaySetting = {
      isHoliday:
        sundayClasses.length > 0
          ? false
          : configuredSunday?.isHoliday ?? (sundayHolidaySlot ? true : true),
      note:
        sundayHolidaySlot?.holidayNote ||
        configuredSunday?.note ||
        'Weekly Holiday — Self-study & Revision Day',
      noteHi:
        configuredSunday?.noteHi || 'साप्ताहिक अवकाश — स्वाध्याय और पुनरावृत्ति दिवस',
      hasScheduledClasses: sundayClasses.length > 0,
    };

    // 6. Upcoming Tests (chronological)
    const todayStr = new Date().toISOString().slice(0, 10);
    const upcomingTests = batchExams
      .filter((ex) => ex.scheduledDate >= todayStr && ex.status !== 'Results Published')
      .map((ex) => {
        const batch = batchById.get(ex.batchId);
        return {
          id: ex.id,
          title: ex.title,
          examType: ex.examType,
          subject: ex.subject,
          scheduledDate: ex.scheduledDate,
          startTime: ex.startTime || '10:00',
          durationMinutes: ex.durationMinutes,
          maxMarks: ex.maxMarks,
          syllabus: ex.syllabus || null,
          batchName: batch?.name ?? 'Enrolled Batch',
          mode: ex.mode,
        };
      })
      .sort((a, b) => {
        const d = a.scheduledDate.localeCompare(b.scheduledDate);
        if (d !== 0) return d;
        return a.startTime.localeCompare(b.startTime);
      });

    // Group multi-file attachments by entity
    const filesByEntity = new Map<
      string,
      Array<{
        id: number;
        fileName: string;
        fileMime: string;
        fileSizeBytes: number;
        source: 'content_file' | 'material' | 'assignment';
      }>
    >();
    for (const f of allContentFilesMeta) {
      const key = `${f.entityType}:${f.entityId}`;
      const arr = filesByEntity.get(key) ?? [];
      arr.push({
        id: f.id,
        fileName: f.fileName,
        fileMime: f.fileMime,
        fileSizeBytes: f.fileSizeBytes,
        source: 'content_file',
      });
      filesByEntity.set(key, arr);
    }

    // 7. Homework & Student's Own Submissions
    const subByAssignmentId = new Map(studentSubs.map((s) => [s.assignmentId, s]));
    const homework = batchAssignments.map((hw) => {
      const batch = batchById.get(hw.batchId);
      const batchTeacher = batch?.teacherId ? teacherById.get(batch.teacherId) : null;
      const creatorUser = hw.createdByUserId ? userById.get(hw.createdByUserId) : null;
      const sub = subByAssignmentId.get(hw.id) ?? null;

      let status: 'Pending' | 'Submitted' | 'Reviewed' = 'Pending';
      if (sub) {
        status = sub.status === 'Reviewed' || sub.status === 'Completed' ? 'Reviewed' : 'Submitted';
      }

      const isPastDeadline = Boolean(hw.dueDate && hw.dueDate < todayStr);
      const hwAttachments = [...(filesByEntity.get(`assignment:${hw.id}`) ?? [])];
      if (hwAttachments.length === 0 && hw.attachmentName && hw.attachmentData) {
        hwAttachments.push({
          id: hw.id,
          fileName: hw.attachmentName,
          fileMime: 'application/pdf',
          fileSizeBytes: 0,
          source: 'assignment',
        });
      }

      return {
        id: hw.id,
        title: hw.title,
        classLevel: hw.classLevel || student.currentClass,
        instructions: hw.instructions,
        teacherRemarks: hw.teacherRemarks || null,
        subject: hw.subject,
        assignedDate: hw.assignedDate || hw.createdAt.toISOString().slice(0, 10),
        dueDate: hw.dueDate,
        assignmentType: hw.assignmentType,
        batchName: batch?.name ?? 'Enrolled Batch',
        teacherName: creatorUser?.fullName || batchTeacher?.fullName || 'Kinetic Faculty',
        hasAttachment: hwAttachments.length > 0,
        attachmentName: hwAttachments[0]?.fileName ?? hw.attachmentName,
        attachments: hwAttachments,
        createdAt: hw.createdAt.toISOString(),
        status,
        isPastDeadline,
        submission: sub
          ? {
              id: sub.id,
              responseText: sub.responseText,
              attachmentName: sub.attachmentName,
              attachmentMime: sub.attachmentMime,
              attachmentSizeBytes: sub.attachmentSizeBytes,
              status: sub.status,
              teacherFeedback: sub.teacherFeedback,
              marksAwarded: sub.marksAwarded,
              submittedAt: sub.submittedAt.toISOString(),
              reviewedAt: sub.reviewedAt ? sub.reviewedAt.toISOString() : null,
            }
          : null,
      };
    });

    // 8. Study Materials strictly scoped to enrolled batch / course / class
    const normalizedStudentClass = student.currentClass.trim().toLowerCase();
    const authorizedMaterials = allMaterialsMeta
      .filter((m) => {
        if (m.batchId && batchIds.includes(m.batchId)) return true;
        if (!m.batchId && m.courseId && courseIds.includes(m.courseId)) return true;
        if (
          !m.batchId &&
          !m.courseId &&
          m.classLevel.trim().toLowerCase() === normalizedStudentClass
        ) {
          return true;
        }
        return false;
      })
      .map((m) => {
        const matAttachments = [...(filesByEntity.get(`material:${m.id}`) ?? [])];
        if (matAttachments.length === 0 && m.hasLegacyContent) {
          matAttachments.push({
            id: m.id,
            fileName: m.fileName,
            fileMime: m.fileMime,
            fileSizeBytes: m.fileSizeBytes,
            source: 'material',
          });
        }
        const batchObj = m.batchId ? batchById.get(m.batchId) : null;
        const uploader = m.uploadedByUserId ? userById.get(m.uploadedByUserId) : null;
        return {
          id: m.id,
          title: m.title,
          description: m.description,
          teacherMessage: m.teacherMessage || null,
          subject: m.subject,
          chapter: m.chapter,
          classLevel: m.classLevel,
          batchName: batchObj?.name ?? null,
          materialType: normalizeMaterialCategory(m.materialType),
          fileName: matAttachments[0]?.fileName ?? m.fileName,
          fileMime: matAttachments[0]?.fileMime ?? m.fileMime,
          fileSizeBytes:
            matAttachments.reduce((acc, f) => acc + (f.fileSizeBytes || 0), 0) || m.fileSizeBytes,
          attachments: matAttachments,
          uploadedByName: uploader?.fullName ?? 'Main Content Teacher',
          createdAt: m.createdAt.toISOString(),
          updatedAt: m.updatedAt.toISOString(),
        };
      });

    // 9. Announcements
    const formattedAnnouncements = annRows.map((a) => ({
      id: a.id,
      title: a.title,
      titleHi: a.titleHi,
      body: a.body,
      bodyHi: a.bodyHi,
      category: a.category,
      priority: (a.priority as 'Normal' | 'Important' | 'Urgent') || 'Normal',
      hasAttachment: Boolean(a.attachmentName),
      attachmentName: a.attachmentName,
      attachmentMime: a.attachmentMime,
      createdAt: a.createdAt.toISOString(),
    }));

    // 10. Notifications
    const formattedNotifications = notifRows.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      titleHi: n.titleHi,
      description: n.description,
      descriptionHi: n.descriptionHi,
      targetSection: n.targetSection,
      isRead: n.isRead,
      createdAt: n.createdAt.toISOString(),
    }));

    // Strictly omit rollNumber / Kinetic ID from student dashboard profile payload
    const profile = {
      id: student.id,
      fullName: student.fullName,
      currentClass: student.currentClass,
      academicSession: student.academicSession,
      phone: student.phone,
      email: student.email,
      guardianName: student.guardianName,
      status: student.status,
      approvedPhotoData: student.approvedPhotoData,
      approvedPhotoMime: student.approvedPhotoMime,
      pendingPhotoData: student.pendingPhotoData,
      pendingPhotoMime: student.pendingPhotoMime,
      photoStatus: student.photoStatus as 'None' | 'Pending' | 'Approved' | 'Rejected',
      photoRejectionReason: student.photoRejectionReason,
      photoSubmittedAt: student.photoSubmittedAt ? student.photoSubmittedAt.toISOString() : null,
      photoReviewedAt: student.photoReviewedAt ? student.photoReviewedAt.toISOString() : null,
      courses: enrolledCourses.map((c) => ({
        id: c.id,
        name: c.name,
        nameHi: c.nameHi,
        classOrExam: c.classOrExam,
        subjects: c.subjects,
      })),
      batches: enrolledBatches.map((b) => ({
        id: b.id,
        name: b.name,
        subjectName: b.subjectName,
        classroom: b.classroom,
        scheduleText: b.scheduleText,
        courseName: courseById.get(b.courseId)?.name ?? student.currentClass,
        teacherName: b.teacherId ? teacherById.get(b.teacherId)?.fullName ?? 'Kinetic Faculty' : 'Kinetic Faculty',
      })),
    };

    return NextResponse.json({
      profile,
      preferredLanguage: authUser.preferredLanguage,
      attendance: {
        overallPercentage,
        totalConducted,
        totalAttended,
        totalAbsent,
        totalLate,
        totalHolidays,
        subjectBreakdown: attendanceSubjectBreakdown,
        records: formattedAttendanceRecords,
      },
      performance: {
        averagePercentage,
        totalTests: resultsWithDelta.length,
        latestTest: resultsWithDelta.length > 0 ? resultsWithDelta[resultsWithDelta.length - 1] : null,
        results: resultsWithDelta,
        subjectBreakdown: performanceSubjectBreakdown,
      },
      timetable: {
        schedule,
        sundaySetting,
      },
      upcomingTests,
      homework,
      announcements: formattedAnnouncements,
      materials: {
        recent: authorizedMaterials.slice(0, 4),
        all: authorizedMaterials,
      },
      notifications: {
        items: formattedNotifications,
        unreadCount: formattedNotifications.filter((n) => !n.isRead).length,
      },
    });
  } catch (error) {
    console.error('Student dashboard GET failed:', error);
    return NextResponse.json(
      { error: 'Unable to load your student dashboard right now. Please retry.' },
      { status: 500 }
    );
  }
}
