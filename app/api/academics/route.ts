import { NextRequest, NextResponse } from 'next/server';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/src/db/index.ts';
import {
  assignments,
  assignmentSubmissions,
  attendance,
  batches,
  enrolments,
  parents,
  parentStudents,
  students,
  studyMaterials,
  teachers,
  timetables,
} from '@/src/db/schema.ts';
import {
  authenticateRequest,
  hasAdminPermission,
  recordAuditLog,
  validateUploadedFile,
} from '@/src/lib/auth-server.ts';
import { createStudentNotification, notifyBatchStudents } from '@/src/lib/student-helpers.ts';

const markAttendanceSchema = z.object({
  batchId: z.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  subject: z.string().max(100).optional(),
  entries: z.array(
    z.object({
      studentId: z.number().int().positive(),
      status: z.enum(['Present', 'Absent', 'Late', 'Holiday']),
      subject: z.string().max(100).optional(),
      remarks: z.string().max(200).optional(),
    })
  ),
});

const timetableSchema = z.object({
  batchId: z.number().int().positive(),
  teacherId: z.number().int().positive().optional().nullable(),
  subject: z.string().min(2).max(100),
  dayOfWeek: z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  classroom: z.string().min(1).max(60),
  isHoliday: z.boolean().default(false),
  holidayNote: z.string().max(200).optional(),
});

const materialSchema = z.object({
  title: z.string().min(2).max(160),
  description: z.string().max(500).optional(),
  courseId: z.number().int().positive().optional().nullable(),
  batchId: z.number().int().positive().optional().nullable(),
  classLevel: z.string().min(1).max(60),
  subject: z.string().min(2).max(80),
  chapter: z.string().min(1).max(120),
  academicSession: z.string().default('2026-27'),
  materialType: z.enum(['PDF Notes', 'Worksheet', 'Question Paper', 'Reference', 'Revision']),
  fileName: z.string().min(1).max(160),
  fileMime: z.string().min(3).max(80),
  fileContentBase64: z.string().min(4),
});

const assignmentSchema = z.object({
  title: z.string().min(2).max(160),
  instructions: z.string().min(4).max(1200),
  batchId: z.number().int().positive(),
  subject: z.string().min(2).max(80),
  dueDate: z.string().min(4).max(30),
  assignmentType: z.enum(['Homework', 'Assignment']).default('Homework'),
  attachmentName: z.string().optional().nullable(),
  attachmentMime: z.string().optional().nullable(),
  attachmentData: z.string().optional().nullable(),
});

const submitAssignmentSchema = z.object({
  assignmentId: z.number().int().positive(),
  responseText: z.string().min(2).max(2000),
  attachmentName: z.string().max(160).optional(),
});

const reviewSubmissionSchema = z.object({
  submissionId: z.number().int().positive(),
  status: z.enum(['Reviewed', 'Completed']),
  teacherFeedback: z.string().max(600),
  marksAwarded: z.number().int().min(0).max(1000).optional().nullable(),
});

function timeOverlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export async function GET(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const materialDownloadId = req.nextUrl.searchParams.get('downloadMaterialId');
    if (materialDownloadId) {
      const id = Number(materialDownloadId);
      const rows = await db.select().from(studyMaterials).where(eq(studyMaterials.id, id)).limit(1);
      if (rows.length === 0) {
        return NextResponse.json({ error: 'Study material not found.' }, { status: 404 });
      }
      return NextResponse.json({ material: rows[0] });
    }

    let scopedStudentIds: number[] | null = null;
    let scopedBatchIds: number[] | null = null;

    if (authUser.role === 'student') {
      const sRows = await db.select().from(students).where(eq(students.userId, authUser.id));
      scopedStudentIds = sRows.map((s) => s.id);
      const enrols =
        scopedStudentIds.length > 0
          ? await db.select().from(enrolments).where(inArray(enrolments.studentId, scopedStudentIds))
          : [];
      scopedBatchIds = [...new Set(enrols.map((e) => e.batchId))];
    } else if (authUser.role === 'parent') {
      const pRows = await db.select().from(parents).where(eq(parents.userId, authUser.id)).limit(1);
      const links =
        pRows.length > 0
          ? await db.select().from(parentStudents).where(eq(parentStudents.parentId, pRows[0].id))
          : [];
      scopedStudentIds = links.map((l) => l.studentId);
      const enrols =
        scopedStudentIds.length > 0
          ? await db.select().from(enrolments).where(inArray(enrolments.studentId, scopedStudentIds))
          : [];
      scopedBatchIds = [...new Set(enrols.map((e) => e.batchId))];
    } else if (authUser.role === 'teacher') {
      const tRows = await db.select().from(teachers).where(eq(teachers.userId, authUser.id)).limit(1);
      const tBatches =
        tRows.length > 0 ? await db.select().from(batches).where(eq(batches.teacherId, tRows[0].id)) : [];
      scopedBatchIds = tBatches.map((b) => b.id);
    }

    const [attList, ttList, matList, assignList, subList] = await Promise.all([
      scopedStudentIds
        ? scopedStudentIds.length > 0
          ? db.select().from(attendance).where(inArray(attendance.studentId, scopedStudentIds)).orderBy(desc(attendance.date))
          : Promise.resolve([])
        : scopedBatchIds
          ? scopedBatchIds.length > 0
            ? db.select().from(attendance).where(inArray(attendance.batchId, scopedBatchIds)).orderBy(desc(attendance.date))
            : Promise.resolve([])
          : db.select().from(attendance).orderBy(desc(attendance.date)).limit(500),
      scopedBatchIds
        ? scopedBatchIds.length > 0
          ? db.select().from(timetables).where(inArray(timetables.batchId, scopedBatchIds))
          : Promise.resolve([])
        : db.select().from(timetables),
      db
        .select({
          id: studyMaterials.id,
          title: studyMaterials.title,
          description: studyMaterials.description,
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
          createdAt: studyMaterials.createdAt,
        })
        .from(studyMaterials)
        .orderBy(desc(studyMaterials.createdAt)),
      scopedBatchIds
        ? scopedBatchIds.length > 0
          ? db.select().from(assignments).where(inArray(assignments.batchId, scopedBatchIds)).orderBy(desc(assignments.createdAt))
          : Promise.resolve([])
        : db.select().from(assignments).orderBy(desc(assignments.createdAt)),
      scopedStudentIds
        ? scopedStudentIds.length > 0
          ? db.select().from(assignmentSubmissions).where(inArray(assignmentSubmissions.studentId, scopedStudentIds))
          : Promise.resolve([])
        : db.select().from(assignmentSubmissions),
    ]);

    return NextResponse.json({
      attendance: attList,
      timetables: ttList,
      materials: scopedBatchIds
        ? matList.filter((m) => !m.batchId || scopedBatchIds!.includes(m.batchId))
        : matList,
      assignments: assignList,
      submissions: subList,
    });
  } catch (error) {
    console.error('Fetch academics failed:', error);
    return NextResponse.json({ error: 'Unable to load academic records.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const resource = body.resource as string;

    // 1. Mark Attendance
    if (resource === 'attendance') {
      if (authUser.role !== 'teacher' && !hasAdminPermission(authUser, 'attendance')) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const parsed = markAttendanceSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid attendance payload.' }, { status: 400 });
      }

      for (const entry of parsed.data.entries) {
        const subjectVal = entry.subject?.trim() || parsed.data.subject?.trim() || null;
        await db
          .insert(attendance)
          .values({
            batchId: parsed.data.batchId,
            studentId: entry.studentId,
            date: parsed.data.date,
            status: entry.status,
            subject: subjectVal,
            remarks: entry.remarks || null,
            markedByUserId: authUser.id,
          })
          .onConflictDoUpdate({
            target: [attendance.batchId, attendance.studentId, attendance.date],
            set: {
              status: entry.status,
              ...(subjectVal ? { subject: subjectVal } : {}),
              remarks: entry.remarks || null,
              markedByUserId: authUser.id,
              updatedAt: new Date(),
            },
          });
      }

      await recordAuditLog(authUser, 'ATTENDANCE_MARKED', 'attendance', parsed.data.batchId, {
        date: parsed.data.date,
        count: parsed.data.entries.length,
      });
      return NextResponse.json({ success: true, count: parsed.data.entries.length });
    }

    // 2. Add Timetable Slot with Server-Side Teacher & Classroom Conflict Check
    if (resource === 'timetable') {
      if (
        authUser.role !== 'teacher' &&
        !hasAdminPermission(authUser, 'batches') &&
        authUser.role !== 'super_admin'
      ) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const parsed = timetableSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid timetable slot details.' }, { status: 400 });
      }
      if (parsed.data.startTime >= parsed.data.endTime) {
        return NextResponse.json({ error: 'End time must be after start time.' }, { status: 400 });
      }

      if (!parsed.data.isHoliday) {
        const daySlots = await db
          .select()
          .from(timetables)
          .where(and(eq(timetables.dayOfWeek, parsed.data.dayOfWeek), eq(timetables.isHoliday, false)));

        for (const slot of daySlots) {
          if (timeOverlaps(parsed.data.startTime, parsed.data.endTime, slot.startTime, slot.endTime)) {
            if (slot.classroom.toLowerCase() === parsed.data.classroom.toLowerCase()) {
              return NextResponse.json(
                {
                  error: `Classroom conflict: ${slot.classroom} is already booked on ${slot.dayOfWeek} (${slot.startTime}–${slot.endTime}).`,
                },
                { status: 409 }
              );
            }
            if (parsed.data.teacherId && slot.teacherId === parsed.data.teacherId) {
              return NextResponse.json(
                {
                  error: `Teacher conflict: Assigned faculty already has a class on ${slot.dayOfWeek} (${slot.startTime}–${slot.endTime}).`,
                },
                { status: 409 }
              );
            }
          }
        }
      }

      const [created] = await db.insert(timetables).values(parsed.data).returning();
      await recordAuditLog(authUser, 'TIMETABLE_CREATED', 'timetable', created.id, {
        dayOfWeek: created.dayOfWeek,
        classroom: created.classroom,
      });
      return NextResponse.json({ timetable: created }, { status: 201 });
    }

    // 3. Upload Study Material (PDF/Image validated)
    if (resource === 'material') {
      if (authUser.role !== 'teacher' && !hasAdminPermission(authUser, 'batches')) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const parsed = materialSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid study material payload.' }, { status: 400 });
      }

      const fileCheck = validateUploadedFile(
        parsed.data.fileName,
        parsed.data.fileMime,
        parsed.data.fileContentBase64
      );
      if (!fileCheck.ok) {
        return NextResponse.json({ error: fileCheck.error }, { status: 400 });
      }

      const [created] = await db
        .insert(studyMaterials)
        .values({
          title: parsed.data.title.trim(),
          description: parsed.data.description?.trim() || null,
          courseId: parsed.data.courseId ?? null,
          batchId: parsed.data.batchId ?? null,
          classLevel: parsed.data.classLevel.trim(),
          subject: parsed.data.subject.trim(),
          chapter: parsed.data.chapter.trim(),
          academicSession: parsed.data.academicSession,
          materialType: parsed.data.materialType,
          fileName: fileCheck.sanitizedName,
          fileMime: parsed.data.fileMime,
          fileSizeBytes: fileCheck.sizeBytes,
          fileContentBase64: parsed.data.fileContentBase64,
          uploadedByUserId: authUser.id,
        })
        .returning({
          id: studyMaterials.id,
          title: studyMaterials.title,
          subject: studyMaterials.subject,
          chapter: studyMaterials.chapter,
          fileName: studyMaterials.fileName,
          fileSizeBytes: studyMaterials.fileSizeBytes,
        });

      await recordAuditLog(authUser, 'MATERIAL_UPLOADED', 'study_material', created.id, {
        title: created.title,
      });
      return NextResponse.json({ material: created }, { status: 201 });
    }

    // 4. Create Homework / Assignment
    if (resource === 'assignment') {
      if (authUser.role !== 'teacher' && !hasAdminPermission(authUser, 'batches')) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const parsed = assignmentSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid assignment details.' }, { status: 400 });
      }
      const fileCheck = validateUploadedFile(
        parsed.data.attachmentName,
        parsed.data.attachmentMime,
        parsed.data.attachmentData
      );
      if (!fileCheck.ok) {
        return NextResponse.json({ error: fileCheck.error }, { status: 400 });
      }

      const [created] = await db
        .insert(assignments)
        .values({
          title: parsed.data.title.trim(),
          instructions: parsed.data.instructions.trim(),
          batchId: parsed.data.batchId,
          subject: parsed.data.subject.trim(),
          dueDate: parsed.data.dueDate,
          assignmentType: parsed.data.assignmentType,
          attachmentName: fileCheck.sanitizedName || null,
          attachmentData: parsed.data.attachmentData || null,
          createdByUserId: authUser.id,
        })
        .returning();

      await recordAuditLog(authUser, 'ASSIGNMENT_CREATED', 'assignment', created.id, {
        title: created.title,
      });
      await notifyBatchStudents(created.batchId, {
        dedupeKey: `homework:${created.id}`,
        type: 'homework',
        title: `New Homework: ${created.title}`,
        titleHi: `नया गृहकार्य: ${created.title}`,
        description: `${created.subject} — Due ${created.dueDate}`,
        descriptionHi: `${created.subject} — अंतिम तिथि ${created.dueDate}`,
        targetSection: 'homework',
      });
      return NextResponse.json({ assignment: created }, { status: 201 });
    }

    // 5. Student Submit Homework
    if (resource === 'submission') {
      if (authUser.role !== 'student') {
        return NextResponse.json({ error: 'Only students can submit homework responses.' }, { status: 403 });
      }
      const parsed = submitAssignmentSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Please write your response before submitting.' }, { status: 400 });
      }
      const sRows = await db.select().from(students).where(eq(students.userId, authUser.id)).limit(1);
      if (sRows.length === 0) {
        return NextResponse.json({ error: 'Student profile not linked.' }, { status: 404 });
      }

      const [sub] = await db
        .insert(assignmentSubmissions)
        .values({
          assignmentId: parsed.data.assignmentId,
          studentId: sRows[0].id,
          responseText: parsed.data.responseText.trim(),
          attachmentName: parsed.data.attachmentName || null,
          status: 'Submitted',
        })
        .onConflictDoUpdate({
          target: [assignmentSubmissions.assignmentId, assignmentSubmissions.studentId],
          set: {
            responseText: parsed.data.responseText.trim(),
            attachmentName: parsed.data.attachmentName || null,
            status: 'Submitted',
            submittedAt: new Date(),
          },
        })
        .returning();

      return NextResponse.json({ submission: sub }, { status: 201 });
    }

    return NextResponse.json({ error: 'Unknown academic resource.' }, { status: 400 });
  } catch (error) {
    console.error('Academics POST failed:', error);
    return NextResponse.json({ error: 'Unable to save academic record.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser || (authUser.role !== 'teacher' && !hasAdminPermission(authUser, 'batches'))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const parsed = reviewSubmissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid submission review.' }, { status: 400 });
    }

    const [updated] = await db
      .update(assignmentSubmissions)
      .set({
        status: parsed.data.status,
        teacherFeedback: parsed.data.teacherFeedback.trim(),
        marksAwarded: parsed.data.marksAwarded ?? null,
        reviewedAt: new Date(),
      })
      .where(eq(assignmentSubmissions.id, parsed.data.submissionId))
      .returning();

    if (updated) {
      await createStudentNotification(updated.studentId, {
        dedupeKey: `homework:reviewed:${updated.id}:${Date.now()}`,
        type: 'homework',
        title: 'Homework Reviewed',
        titleHi: 'गृहकार्य की समीक्षा पूर्ण',
        description:
          updated.marksAwarded !== null
            ? `Your submission was reviewed (${updated.marksAwarded} marks). Check teacher feedback.`
            : 'Your teacher reviewed your homework submission. Check feedback.',
        descriptionHi:
          updated.marksAwarded !== null
            ? `आपके गृहकार्य की समीक्षा हो गई है (${updated.marksAwarded} अंक)। शिक्षक की टिप्पणी देखें।`
            : 'आपके शिक्षक ने गृहकार्य की समीक्षा की है। टिप्पणी देखें।',
        targetSection: 'homework',
      });
    }

    return NextResponse.json({ submission: updated });
  } catch (error) {
    console.error('Review submission failed:', error);
    return NextResponse.json({ error: 'Unable to review submission.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (
      !authUser ||
      (authUser.role !== 'teacher' &&
        !hasAdminPermission(authUser, 'batches') &&
        authUser.role !== 'super_admin')
    ) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const resource = req.nextUrl.searchParams.get('resource');
    const id = Number(req.nextUrl.searchParams.get('id'));
    if (resource === 'timetable' && Number.isInteger(id) && id > 0) {
      await db.delete(timetables).where(eq(timetables.id, id));
      await recordAuditLog(authUser, 'TIMETABLE_DELETED', 'timetable', id);
      return NextResponse.json({ success: true });
    }
    return NextResponse.json({ error: 'Invalid delete parameters.' }, { status: 400 });
  } catch (error) {
    console.error('Academics DELETE failed:', error);
    return NextResponse.json({ error: 'Unable to delete record.' }, { status: 500 });
  }
}
