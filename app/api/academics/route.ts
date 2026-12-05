import { NextRequest, NextResponse } from 'next/server';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/src/db/index.ts';
import {
  assignments,
  assignmentSubmissions,
  attendance,
  batches,
  contentFiles,
  enrolments,
  parents,
  parentStudents,
  students,
  studyMaterials,
  teachers,
  timetables,
  users,
} from '@/src/db/schema.ts';
import {
  authenticateRequest,
  canManageEducationalContent,
  hasAdminPermission,
  normalizeMaterialCategory,
  recordAuditLog,
  validateEducationalFile,
} from '@/src/lib/auth-server.ts';
import {
  createStudentNotification,
  notifyBatchStudents,
  notifyMaterialAudience,
} from '@/src/lib/student-helpers.ts';

const uploadedFileItemSchema = z.object({
  fileName: z.string().min(1).max(160),
  fileMime: z.string().min(3).max(80),
  fileContentBase64: z.string().min(4),
});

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

const createMaterialSchema = z.object({
  title: z.string().min(2).max(160),
  description: z.string().max(1000).optional().nullable(),
  teacherMessage: z.string().max(6000).optional().nullable(),
  courseId: z.number().int().positive().optional().nullable(),
  batchId: z.number().int().positive().optional().nullable(),
  classLevel: z.string().min(1).max(60),
  subject: z.string().min(2).max(80),
  chapter: z.string().max(120).optional().nullable(),
  academicSession: z.string().default('2026-27'),
  materialType: z.string().min(2).max(60).default('Teacher Notes'),
  files: z.array(uploadedFileItemSchema).max(10).optional(),
  // Legacy single-file payload compatibility
  fileName: z.string().min(1).max(160).optional(),
  fileMime: z.string().min(3).max(80).optional(),
  fileContentBase64: z.string().min(4).optional(),
});

const updateMaterialSchema = z.object({
  resource: z.literal('material'),
  id: z.number().int().positive(),
  title: z.string().min(2).max(160).optional(),
  description: z.string().max(1000).optional().nullable(),
  teacherMessage: z.string().max(6000).optional().nullable(),
  courseId: z.number().int().positive().optional().nullable(),
  batchId: z.number().int().positive().optional().nullable(),
  classLevel: z.string().min(1).max(60).optional(),
  subject: z.string().min(2).max(80).optional(),
  chapter: z.string().max(120).optional().nullable(),
  materialType: z.string().min(2).max(60).optional(),
  removeFileIds: z.array(z.number().int().positive()).optional(),
  replaceAllFiles: z.boolean().optional(),
  newFiles: z.array(uploadedFileItemSchema).max(10).optional(),
});

const createAssignmentSchema = z.object({
  title: z.string().min(2).max(160),
  classLevel: z.string().max(60).optional().nullable(),
  instructions: z.string().min(4).max(4000),
  teacherRemarks: z.string().max(4000).optional().nullable(),
  batchId: z.number().int().positive(),
  subject: z.string().min(2).max(80),
  assignedDate: z.string().min(4).max(30).optional().nullable(),
  dueDate: z.string().min(4).max(30),
  assignmentType: z.enum(['Homework', 'Assignment']).default('Homework'),
  files: z.array(uploadedFileItemSchema).max(10).optional(),
  // Legacy single-file compatibility
  attachmentName: z.string().optional().nullable(),
  attachmentMime: z.string().optional().nullable(),
  attachmentData: z.string().optional().nullable(),
});

const updateAssignmentSchema = z.object({
  resource: z.literal('assignment'),
  id: z.number().int().positive(),
  title: z.string().min(2).max(160).optional(),
  classLevel: z.string().max(60).optional().nullable(),
  instructions: z.string().min(4).max(4000).optional(),
  teacherRemarks: z.string().max(4000).optional().nullable(),
  batchId: z.number().int().positive().optional(),
  subject: z.string().min(2).max(80).optional(),
  assignedDate: z.string().min(4).max(30).optional().nullable(),
  dueDate: z.string().min(4).max(30).optional(),
  assignmentType: z.enum(['Homework', 'Assignment']).optional(),
  removeFileIds: z.array(z.number().int().positive()).optional(),
  replaceAllFiles: z.boolean().optional(),
  newFiles: z.array(uploadedFileItemSchema).max(10).optional(),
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

function getCategoryNotificationText(category: string, title: string, subject: string, classLevel: string) {
  if (category === 'Worksheets') {
    return {
      title: `New Worksheet: ${title}`,
      titleHi: `नई वर्कशीट: ${title}`,
      description: `${subject} (${classLevel}) — Practice worksheet uploaded to Study Material Library.`,
      descriptionHi: `${subject} (${classLevel}) — नई अभ्यास वर्कशीट अध्ययन सामग्री लाइब्रेरी में अपलोड की गई है।`,
    };
  }
  if (category === 'Institute PDFs') {
    return {
      title: `New Institute PDF: ${title}`,
      titleHi: `नया संस्थान PDF: ${title}`,
      description: `${subject} (${classLevel}) — Institute PDF published in Study Material Library.`,
      descriptionHi: `${subject} (${classLevel}) — नया संस्थान PDF अध्ययन सामग्री लाइब्रेरी में प्रकाशित किया गया है।`,
    };
  }
  return {
    title: `New Teacher Notes: ${title}`,
    titleHi: `नए शिक्षक नोट्स: ${title}`,
    description: `${subject} (${classLevel}) — Study notes published in Study Material Library.`,
    descriptionHi: `${subject} (${classLevel}) — नए अध्ययन नोट्स लाइब्रेरी में प्रकाशित किए गए हैं।`,
  };
}

export async function GET(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Secure downloadMaterialId check (strictly enforces student class/batch scope)
    const materialDownloadId = req.nextUrl.searchParams.get('downloadMaterialId');
    if (materialDownloadId) {
      const id = Number(materialDownloadId);
      if (!Number.isInteger(id) || id <= 0) {
        return NextResponse.json({ error: 'Valid material ID required.' }, { status: 400 });
      }
      const rows = await db.select().from(studyMaterials).where(eq(studyMaterials.id, id)).limit(1);
      if (rows.length === 0) {
        return NextResponse.json({ error: 'Study material not found.' }, { status: 404 });
      }
      const m = rows[0];

      if (authUser.role === 'student') {
        const sRows = await db.select().from(students).where(eq(students.userId, authUser.id)).limit(1);
        const st = sRows[0];
        if (!st || st.status !== 'Active') {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
        const enrols = await db
          .select()
          .from(enrolments)
          .where(and(eq(enrolments.studentId, st.id), eq(enrolments.status, 'Active')));
        const sBatchIds = enrols.map((e) => e.batchId);
        const sCourseIds = enrols.map((e) => e.courseId);
        const ok =
          Boolean(m.batchId && sBatchIds.includes(m.batchId)) ||
          Boolean(!m.batchId && m.courseId && sCourseIds.includes(m.courseId)) ||
          Boolean(
            !m.batchId &&
              !m.courseId &&
              m.classLevel.trim().toLowerCase() === st.currentClass.trim().toLowerCase()
          );
        if (!ok) {
          return NextResponse.json({ error: 'You are not authorized to download this material.' }, { status: 403 });
        }
      } else if (authUser.role === 'parent') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }

      if (m.fileContentBase64) {
        return NextResponse.json({ material: m });
      }

      const attached = await db
        .select()
        .from(contentFiles)
        .where(and(eq(contentFiles.entityType, 'material'), eq(contentFiles.entityId, m.id)))
        .orderBy(asc(contentFiles.id))
        .limit(1);

      if (attached.length === 0) {
        return NextResponse.json({ error: 'No file attached to this material.' }, { status: 404 });
      }

      return NextResponse.json({
        material: {
          ...m,
          fileName: attached[0].fileName,
          fileMime: attached[0].fileMime,
          fileSizeBytes: attached[0].fileSizeBytes,
          fileContentBase64: attached[0].fileContentBase64,
        },
      });
    }

    let scopedStudentIds: number[] | null = null;
    let scopedBatchIds: number[] | null = null;
    let studentCourseIds: number[] = [];
    let studentClassNormalized = '';
    let teacherBatchIds: number[] | null = null;

    if (authUser.role === 'student') {
      const sRows = await db.select().from(students).where(eq(students.userId, authUser.id));
      scopedStudentIds = sRows.map((s) => s.id);
      studentClassNormalized = (sRows[0]?.currentClass ?? '').trim().toLowerCase();
      const enrols =
        scopedStudentIds.length > 0
          ? await db
              .select()
              .from(enrolments)
              .where(and(inArray(enrolments.studentId, scopedStudentIds), eq(enrolments.status, 'Active')))
          : [];
      scopedBatchIds = [...new Set(enrols.map((e) => e.batchId))];
      studentCourseIds = [...new Set(enrols.map((e) => e.courseId))];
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
      studentCourseIds = [...new Set(enrols.map((e) => e.courseId))];
    } else if (authUser.role === 'teacher') {
      const tRows = await db.select().from(teachers).where(eq(teachers.userId, authUser.id)).limit(1);
      const tBatches =
        tRows.length > 0 ? await db.select().from(batches).where(eq(batches.teacherId, tRows[0].id)) : [];
      teacherBatchIds = tBatches.map((b) => b.id);
    }

    // All teachers (Main Content Teacher + read-only faculty) can view all published materials & homework
    const attBatchScope = authUser.role === 'teacher' ? teacherBatchIds : scopedBatchIds;
    const contentBatchScope =
      authUser.role === 'student' || authUser.role === 'parent' ? scopedBatchIds : null;

    const [
      attList,
      ttList,
      matList,
      assignList,
      subList,
      allContentFilesMeta,
      allBatches,
      allUsersBasic,
      mainContentTeacherRows,
    ] = await Promise.all([
      scopedStudentIds
        ? scopedStudentIds.length > 0
          ? db.select().from(attendance).where(inArray(attendance.studentId, scopedStudentIds)).orderBy(desc(attendance.date))
          : Promise.resolve([])
        : attBatchScope
          ? attBatchScope.length > 0
            ? db.select().from(attendance).where(inArray(attendance.batchId, attBatchScope)).orderBy(desc(attendance.date))
            : Promise.resolve([])
          : db.select().from(attendance).orderBy(desc(attendance.date)).limit(500),
      attBatchScope
        ? attBatchScope.length > 0
          ? db.select().from(timetables).where(inArray(timetables.batchId, attBatchScope))
          : Promise.resolve([])
        : db.select().from(timetables),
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
          updatedByUserId: studyMaterials.updatedByUserId,
          createdAt: studyMaterials.createdAt,
          updatedAt: studyMaterials.updatedAt,
        })
        .from(studyMaterials)
        .orderBy(desc(studyMaterials.createdAt)),
      contentBatchScope
        ? contentBatchScope.length > 0
          ? db
              .select({
                id: assignments.id,
                title: assignments.title,
                classLevel: assignments.classLevel,
                instructions: assignments.instructions,
                teacherRemarks: assignments.teacherRemarks,
                batchId: assignments.batchId,
                subject: assignments.subject,
                assignedDate: assignments.assignedDate,
                dueDate: assignments.dueDate,
                assignmentType: assignments.assignmentType,
                attachmentName: assignments.attachmentName,
                hasLegacyAttachment: assignments.attachmentData,
                createdByUserId: assignments.createdByUserId,
                updatedByUserId: assignments.updatedByUserId,
                createdAt: assignments.createdAt,
                updatedAt: assignments.updatedAt,
              })
              .from(assignments)
              .where(inArray(assignments.batchId, contentBatchScope))
              .orderBy(desc(assignments.createdAt))
          : Promise.resolve([])
        : db
            .select({
              id: assignments.id,
              title: assignments.title,
              classLevel: assignments.classLevel,
              instructions: assignments.instructions,
              teacherRemarks: assignments.teacherRemarks,
              batchId: assignments.batchId,
              subject: assignments.subject,
              assignedDate: assignments.assignedDate,
              dueDate: assignments.dueDate,
              assignmentType: assignments.assignmentType,
              attachmentName: assignments.attachmentName,
              hasLegacyAttachment: assignments.attachmentData,
              createdByUserId: assignments.createdByUserId,
              updatedByUserId: assignments.updatedByUserId,
              createdAt: assignments.createdAt,
              updatedAt: assignments.updatedAt,
            })
            .from(assignments)
            .orderBy(desc(assignments.createdAt)),
      scopedStudentIds
        ? scopedStudentIds.length > 0
          ? db.select().from(assignmentSubmissions).where(inArray(assignmentSubmissions.studentId, scopedStudentIds))
          : Promise.resolve([])
        : db.select().from(assignmentSubmissions),
      db
        .select({
          id: contentFiles.id,
          entityType: contentFiles.entityType,
          entityId: contentFiles.entityId,
          fileName: contentFiles.fileName,
          fileMime: contentFiles.fileMime,
          fileSizeBytes: contentFiles.fileSizeBytes,
          createdAt: contentFiles.createdAt,
        })
        .from(contentFiles)
        .orderBy(asc(contentFiles.id)),
      db.select({ id: batches.id, name: batches.name, courseId: batches.courseId }).from(batches),
      db.select({ id: users.id, fullName: users.fullName, role: users.role }).from(users),
      db
        .select({ id: users.id, fullName: users.fullName, email: users.email })
        .from(users)
        .where(
          and(
            eq(users.role, 'teacher'),
            eq(users.isMainContentTeacher, true),
            eq(users.isActive, true)
          )
        )
        .limit(1),
    ]);

    const batchNameById = new Map(allBatches.map((b) => [b.id, b.name]));
    const userNameById = new Map(allUsersBasic.map((u) => [u.id, u.fullName]));

    const filesByEntity = new Map<
      string,
      Array<{
        id: number;
        fileName: string;
        fileMime: string;
        fileSizeBytes: number;
        source: 'content_file' | 'legacy_material' | 'legacy_assignment';
      }>
    >();

    for (const f of allContentFilesMeta) {
      const key = `${f.entityType}:${f.entityId}`;
      const list = filesByEntity.get(key) ?? [];
      list.push({
        id: f.id,
        fileName: f.fileName,
        fileMime: f.fileMime,
        fileSizeBytes: f.fileSizeBytes,
        source: 'content_file',
      });
      filesByEntity.set(key, list);
    }

    const filteredMaterials = (
      contentBatchScope
        ? matList.filter((m) => {
            if (m.batchId && contentBatchScope.includes(m.batchId)) return true;
            if (!m.batchId && m.courseId && studentCourseIds.includes(m.courseId)) return true;
            if (
              !m.batchId &&
              !m.courseId &&
              studentClassNormalized &&
              m.classLevel.trim().toLowerCase() === studentClassNormalized
            ) {
              return true;
            }
            return false;
          })
        : matList
    ).map((m) => {
      const attached = [...(filesByEntity.get(`material:${m.id}`) ?? [])];
      if (attached.length === 0 && m.hasLegacyContent) {
        attached.push({
          id: m.id,
          fileName: m.fileName,
          fileMime: m.fileMime,
          fileSizeBytes: m.fileSizeBytes,
          source: 'legacy_material',
        });
      }
      return {
        id: m.id,
        title: m.title,
        description: m.description,
        teacherMessage: m.teacherMessage,
        courseId: m.courseId,
        batchId: m.batchId,
        batchName: m.batchId ? (batchNameById.get(m.batchId) ?? null) : null,
        classLevel: m.classLevel,
        subject: m.subject,
        chapter: m.chapter,
        academicSession: m.academicSession,
        materialType: normalizeMaterialCategory(m.materialType),
        fileName: attached[0]?.fileName ?? m.fileName,
        fileMime: attached[0]?.fileMime ?? m.fileMime,
        fileSizeBytes: attached.reduce((sum, f) => sum + (f.fileSizeBytes || 0), 0) || m.fileSizeBytes,
        attachments: attached,
        uploadedByUserId: m.uploadedByUserId,
        uploadedByName: m.uploadedByUserId ? (userNameById.get(m.uploadedByUserId) ?? 'Faculty') : 'Institute',
        updatedByName: m.updatedByUserId ? (userNameById.get(m.updatedByUserId) ?? null) : null,
        createdAt: m.createdAt,
        updatedAt: m.updatedAt,
      };
    });

    const formattedAssignments = assignList.map((hw) => {
      const attached = [...(filesByEntity.get(`assignment:${hw.id}`) ?? [])];
      if (attached.length === 0 && hw.hasLegacyAttachment && hw.attachmentName) {
        attached.push({
          id: hw.id,
          fileName: hw.attachmentName,
          fileMime: 'application/pdf',
          fileSizeBytes: 0,
          source: 'legacy_assignment',
        });
      }
      return {
        id: hw.id,
        title: hw.title,
        classLevel: hw.classLevel,
        instructions: hw.instructions,
        teacherRemarks: hw.teacherRemarks,
        batchId: hw.batchId,
        batchName: batchNameById.get(hw.batchId) ?? `Batch #${hw.batchId}`,
        subject: hw.subject,
        assignedDate: hw.assignedDate || hw.createdAt.toISOString().slice(0, 10),
        dueDate: hw.dueDate,
        assignmentType: hw.assignmentType,
        attachmentName: attached[0]?.fileName ?? hw.attachmentName,
        attachments: attached,
        createdByUserId: hw.createdByUserId,
        createdByName: hw.createdByUserId ? (userNameById.get(hw.createdByUserId) ?? 'Faculty') : 'Institute',
        updatedByName: hw.updatedByUserId ? (userNameById.get(hw.updatedByUserId) ?? null) : null,
        createdAt: hw.createdAt,
        updatedAt: hw.updatedAt,
      };
    });

    return NextResponse.json({
      attendance: attList,
      timetables: ttList,
      materials: filteredMaterials,
      assignments: formattedAssignments,
      submissions: subList,
      canManageContent: canManageEducationalContent(authUser),
      mainContentTeacher: mainContentTeacherRows[0] ?? null,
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

    // 3. Upload Study Material (Centralized CMS — STRICT Main Content Teacher & Admin ONLY)
    if (resource === 'material') {
      if (!canManageEducationalContent(authUser)) {
        return NextResponse.json(
          {
            error:
              'Only the designated Main Content Teacher or Admin can upload and publish study materials.',
          },
          { status: 403 }
        );
      }
      const parsed = createMaterialSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid study material details provided.' }, { status: 400 });
      }

      // Collect multi-file array (or legacy single file)
      const incomingFiles =
        parsed.data.files && parsed.data.files.length > 0
          ? parsed.data.files
          : parsed.data.fileName && parsed.data.fileMime && parsed.data.fileContentBase64
            ? [
                {
                  fileName: parsed.data.fileName,
                  fileMime: parsed.data.fileMime,
                  fileContentBase64: parsed.data.fileContentBase64,
                },
              ]
            : [];

      if (incomingFiles.length === 0) {
        return NextResponse.json(
          { error: 'Please attach at least one PDF, JPG, JPEG, or PNG file.' },
          { status: 400 }
        );
      }

      const validatedFiles: Array<{
        sanitizedName: string;
        mime: string;
        dataUri: string;
        sizeBytes: number;
      }> = [];

      for (const f of incomingFiles) {
        const check = validateEducationalFile(f.fileName, f.fileMime, f.fileContentBase64);
        if (!check.ok) {
          return NextResponse.json({ error: check.error }, { status: 400 });
        }
        validatedFiles.push(check);
      }

      const category = normalizeMaterialCategory(parsed.data.materialType);
      let resolvedCourseId = parsed.data.courseId ?? null;
      if (parsed.data.batchId && !resolvedCourseId) {
        const bRows = await db
          .select({ courseId: batches.courseId })
          .from(batches)
          .where(eq(batches.id, parsed.data.batchId))
          .limit(1);
        if (bRows.length > 0) {
          resolvedCourseId = bRows[0].courseId;
        }
      }

      const totalSize = validatedFiles.reduce((acc, f) => acc + f.sizeBytes, 0);
      const primary = validatedFiles[0];
      const now = new Date();

      const [created] = await db
        .insert(studyMaterials)
        .values({
          title: parsed.data.title.trim(),
          description: parsed.data.description?.trim() || null,
          teacherMessage: parsed.data.teacherMessage?.trim() || null,
          courseId: resolvedCourseId,
          batchId: parsed.data.batchId ?? null,
          classLevel: parsed.data.classLevel.trim(),
          subject: parsed.data.subject.trim(),
          chapter: parsed.data.chapter?.trim() || 'General',
          academicSession: parsed.data.academicSession,
          materialType: category,
          fileName: primary.sanitizedName,
          fileMime: primary.mime,
          fileSizeBytes: totalSize,
          fileContentBase64: null,
          uploadedByUserId: authUser.id,
          updatedByUserId: authUser.id,
          updatedAt: now,
        })
        .returning({
          id: studyMaterials.id,
          title: studyMaterials.title,
          materialType: studyMaterials.materialType,
          classLevel: studyMaterials.classLevel,
          subject: studyMaterials.subject,
          chapter: studyMaterials.chapter,
          batchId: studyMaterials.batchId,
          courseId: studyMaterials.courseId,
          fileName: studyMaterials.fileName,
          fileSizeBytes: studyMaterials.fileSizeBytes,
          teacherMessage: studyMaterials.teacherMessage,
        });

      const insertedFiles = await db
        .insert(contentFiles)
        .values(
          validatedFiles.map((f) => ({
            entityType: 'material',
            entityId: created.id,
            fileName: f.sanitizedName,
            fileMime: f.mime,
            fileSizeBytes: f.sizeBytes,
            fileContentBase64: f.dataUri,
            uploadedByUserId: authUser.id,
          }))
        )
        .returning({
          id: contentFiles.id,
          fileName: contentFiles.fileName,
          fileMime: contentFiles.fileMime,
          fileSizeBytes: contentFiles.fileSizeBytes,
        });

      await recordAuditLog(authUser, 'MATERIAL_UPLOADED', 'study_material', created.id, {
        title: created.title,
        category,
        classLevel: created.classLevel,
        batchId: created.batchId,
        fileCount: insertedFiles.length,
        hasTeacherMessage: Boolean(created.teacherMessage),
      });

      const notifText = getCategoryNotificationText(
        category,
        created.title,
        created.subject,
        created.classLevel
      );
      const notifiedCount = await notifyMaterialAudience(
        {
          batchId: created.batchId,
          courseId: created.courseId,
          classLevel: created.classLevel,
        },
        {
          dedupeKey: `material:${created.id}`,
          type: 'material',
          title: notifText.title,
          titleHi: notifText.titleHi,
          description: notifText.description,
          descriptionHi: notifText.descriptionHi,
          targetSection: 'materials',
        }
      );

      return NextResponse.json(
        {
          material: {
            ...created,
            attachments: insertedFiles.map((f) => ({ ...f, source: 'content_file' as const })),
          },
          notifiedStudents: notifiedCount,
        },
        { status: 201 }
      );
    }

    // 4. Create Homework / Assignment (STRICT Main Content Teacher & Admin ONLY)
    if (resource === 'assignment') {
      if (!canManageEducationalContent(authUser)) {
        return NextResponse.json(
          {
            error:
              'Only the designated Main Content Teacher or Admin can create and publish homework.',
          },
          { status: 403 }
        );
      }
      const parsed = createAssignmentSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid homework details provided.' }, { status: 400 });
      }

      const incomingFiles =
        parsed.data.files && parsed.data.files.length > 0
          ? parsed.data.files
          : parsed.data.attachmentName && parsed.data.attachmentData
            ? [
                {
                  fileName: parsed.data.attachmentName,
                  fileMime: parsed.data.attachmentMime || 'application/pdf',
                  fileContentBase64: parsed.data.attachmentData,
                },
              ]
            : [];

      const validatedFiles: Array<{
        sanitizedName: string;
        mime: string;
        dataUri: string;
        sizeBytes: number;
      }> = [];

      for (const f of incomingFiles) {
        const check = validateEducationalFile(f.fileName, f.fileMime, f.fileContentBase64);
        if (!check.ok) {
          return NextResponse.json({ error: check.error }, { status: 400 });
        }
        validatedFiles.push(check);
      }

      const assignedDate = parsed.data.assignedDate?.trim() || new Date().toISOString().slice(0, 10);
      const now = new Date();

      const [created] = await db
        .insert(assignments)
        .values({
          title: parsed.data.title.trim(),
          classLevel: parsed.data.classLevel?.trim() || null,
          instructions: parsed.data.instructions.trim(),
          teacherRemarks: parsed.data.teacherRemarks?.trim() || null,
          batchId: parsed.data.batchId,
          subject: parsed.data.subject.trim(),
          assignedDate,
          dueDate: parsed.data.dueDate,
          assignmentType: parsed.data.assignmentType,
          attachmentName: validatedFiles[0]?.sanitizedName || null,
          attachmentData: null,
          createdByUserId: authUser.id,
          updatedByUserId: authUser.id,
          updatedAt: now,
        })
        .returning();

      let insertedFiles: Array<{
        id: number;
        fileName: string;
        fileMime: string;
        fileSizeBytes: number;
      }> = [];
      if (validatedFiles.length > 0) {
        insertedFiles = await db
          .insert(contentFiles)
          .values(
            validatedFiles.map((f) => ({
              entityType: 'assignment',
              entityId: created.id,
              fileName: f.sanitizedName,
              fileMime: f.mime,
              fileSizeBytes: f.sizeBytes,
              fileContentBase64: f.dataUri,
              uploadedByUserId: authUser.id,
            }))
          )
          .returning({
            id: contentFiles.id,
            fileName: contentFiles.fileName,
            fileMime: contentFiles.fileMime,
            fileSizeBytes: contentFiles.fileSizeBytes,
          });
      }

      await recordAuditLog(authUser, 'ASSIGNMENT_CREATED', 'assignment', created.id, {
        title: created.title,
        batchId: created.batchId,
        dueDate: created.dueDate,
        fileCount: insertedFiles.length,
      });

      const notifiedCount = await notifyBatchStudents(created.batchId, {
        dedupeKey: `homework:${created.id}`,
        type: 'homework',
        title: `New Homework: ${created.title}`,
        titleHi: `नया गृहकार्य: ${created.title}`,
        description: `${created.subject} — Due ${created.dueDate}`,
        descriptionHi: `${created.subject} — अंतिम तिथि ${created.dueDate}`,
        targetSection: 'homework',
      });

      return NextResponse.json(
        {
          assignment: {
            ...created,
            attachments: insertedFiles.map((f) => ({ ...f, source: 'content_file' as const })),
          },
          notifiedStudents: notifiedCount,
        },
        { status: 201 }
      );
    }

    // 5. Student Submit Homework (STRICTLY Students ONLY)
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

      // Verify student belongs to assignment's batch
      const hwRows = await db
        .select()
        .from(assignments)
        .where(eq(assignments.id, parsed.data.assignmentId))
        .limit(1);
      if (hwRows.length === 0) {
        return NextResponse.json({ error: 'Homework not found.' }, { status: 404 });
      }
      const enrolRows = await db
        .select()
        .from(enrolments)
        .where(
          and(
            eq(enrolments.studentId, sRows[0].id),
            eq(enrolments.batchId, hwRows[0].batchId),
            eq(enrolments.status, 'Active')
          )
        )
        .limit(1);
      if (enrolRows.length === 0) {
        return NextResponse.json(
          { error: 'You are not enrolled in the batch assigned to this homework.' },
          { status: 403 }
        );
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
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();

    // 1. Edit / Replace Study Material (STRICT Main Content Teacher & Admin ONLY)
    if (body.resource === 'material') {
      if (!canManageEducationalContent(authUser)) {
        return NextResponse.json(
          { error: 'Only the designated Main Content Teacher or Admin can edit study materials.' },
          { status: 403 }
        );
      }
      const parsed = updateMaterialSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid study material update payload.' }, { status: 400 });
      }

      const existingRows = await db
        .select()
        .from(studyMaterials)
        .where(eq(studyMaterials.id, parsed.data.id))
        .limit(1);
      if (existingRows.length === 0) {
        return NextResponse.json({ error: 'Study material not found.' }, { status: 404 });
      }
      const existing = existingRows[0];

      const validatedNewFiles: Array<{
        sanitizedName: string;
        mime: string;
        dataUri: string;
        sizeBytes: number;
      }> = [];
      for (const f of parsed.data.newFiles ?? []) {
        const check = validateEducationalFile(f.fileName, f.fileMime, f.fileContentBase64);
        if (!check.ok) {
          return NextResponse.json({ error: check.error }, { status: 400 });
        }
        validatedNewFiles.push(check);
      }

      if (parsed.data.replaceAllFiles) {
        if (validatedNewFiles.length === 0) {
          return NextResponse.json(
            { error: 'Provide at least one replacement PDF/JPG/PNG file when replacing files.' },
            { status: 400 }
          );
        }
        await db
          .delete(contentFiles)
          .where(and(eq(contentFiles.entityType, 'material'), eq(contentFiles.entityId, existing.id)));
      } else if (parsed.data.removeFileIds && parsed.data.removeFileIds.length > 0) {
        await db
          .delete(contentFiles)
          .where(
            and(
              eq(contentFiles.entityType, 'material'),
              eq(contentFiles.entityId, existing.id),
              inArray(contentFiles.id, parsed.data.removeFileIds)
            )
          );
      }

      if (validatedNewFiles.length > 0) {
        await db.insert(contentFiles).values(
          validatedNewFiles.map((f) => ({
            entityType: 'material',
            entityId: existing.id,
            fileName: f.sanitizedName,
            fileMime: f.mime,
            fileSizeBytes: f.sizeBytes,
            fileContentBase64: f.dataUri,
            uploadedByUserId: authUser.id,
          }))
        );
      }

      const remainingFiles = await db
        .select({
          id: contentFiles.id,
          fileName: contentFiles.fileName,
          fileMime: contentFiles.fileMime,
          fileSizeBytes: contentFiles.fileSizeBytes,
        })
        .from(contentFiles)
        .where(and(eq(contentFiles.entityType, 'material'), eq(contentFiles.entityId, existing.id)))
        .orderBy(asc(contentFiles.id));

      const clearLegacy = Boolean(parsed.data.replaceAllFiles || remainingFiles.length > 0);
      const nextPrimaryFileName = remainingFiles[0]?.fileName ?? existing.fileName;
      const nextPrimaryFileMime = remainingFiles[0]?.fileMime ?? existing.fileMime;
      const nextTotalSize =
        remainingFiles.length > 0
          ? remainingFiles.reduce((s, f) => s + f.fileSizeBytes, 0)
          : existing.fileSizeBytes;

      let resolvedCourseId =
        parsed.data.courseId !== undefined ? parsed.data.courseId : existing.courseId;
      const nextBatchId = parsed.data.batchId !== undefined ? parsed.data.batchId : existing.batchId;
      if (parsed.data.batchId) {
        const bRows = await db
          .select({ courseId: batches.courseId })
          .from(batches)
          .where(eq(batches.id, parsed.data.batchId))
          .limit(1);
        if (bRows.length > 0) resolvedCourseId = bRows[0].courseId;
      }

      const [updated] = await db
        .update(studyMaterials)
        .set({
          title: parsed.data.title ? parsed.data.title.trim() : existing.title,
          description:
            parsed.data.description !== undefined
              ? parsed.data.description?.trim() || null
              : existing.description,
          teacherMessage:
            parsed.data.teacherMessage !== undefined
              ? parsed.data.teacherMessage?.trim() || null
              : existing.teacherMessage,
          classLevel: parsed.data.classLevel ? parsed.data.classLevel.trim() : existing.classLevel,
          batchId: nextBatchId,
          courseId: resolvedCourseId,
          subject: parsed.data.subject ? parsed.data.subject.trim() : existing.subject,
          chapter:
            parsed.data.chapter !== undefined
              ? parsed.data.chapter?.trim() || 'General'
              : existing.chapter,
          materialType: parsed.data.materialType
            ? normalizeMaterialCategory(parsed.data.materialType)
            : existing.materialType,
          fileName: nextPrimaryFileName,
          fileMime: nextPrimaryFileMime,
          fileSizeBytes: nextTotalSize,
          ...(clearLegacy ? { fileContentBase64: null } : {}),
          updatedByUserId: authUser.id,
          updatedAt: new Date(),
        })
        .where(eq(studyMaterials.id, existing.id))
        .returning({
          id: studyMaterials.id,
          title: studyMaterials.title,
          materialType: studyMaterials.materialType,
          classLevel: studyMaterials.classLevel,
          subject: studyMaterials.subject,
          teacherMessage: studyMaterials.teacherMessage,
          updatedAt: studyMaterials.updatedAt,
        });

      await recordAuditLog(authUser, 'MATERIAL_UPDATED', 'study_material', existing.id, {
        title: updated.title,
        filesReplaced: Boolean(parsed.data.replaceAllFiles),
        newFilesAdded: validatedNewFiles.length,
        removedFileCount: parsed.data.removeFileIds?.length ?? 0,
      });

      return NextResponse.json({
        material: {
          ...updated,
          attachments: remainingFiles.map((f) => ({ ...f, source: 'content_file' as const })),
        },
      });
    }

    // 2. Edit / Replace Homework (STRICT Main Content Teacher & Admin ONLY)
    if (body.resource === 'assignment') {
      if (!canManageEducationalContent(authUser)) {
        return NextResponse.json(
          { error: 'Only the designated Main Content Teacher or Admin can edit homework.' },
          { status: 403 }
        );
      }
      const parsed = updateAssignmentSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid homework update payload.' }, { status: 400 });
      }

      const existingRows = await db
        .select()
        .from(assignments)
        .where(eq(assignments.id, parsed.data.id))
        .limit(1);
      if (existingRows.length === 0) {
        return NextResponse.json({ error: 'Homework not found.' }, { status: 404 });
      }
      const existing = existingRows[0];

      const validatedNewFiles: Array<{
        sanitizedName: string;
        mime: string;
        dataUri: string;
        sizeBytes: number;
      }> = [];
      for (const f of parsed.data.newFiles ?? []) {
        const check = validateEducationalFile(f.fileName, f.fileMime, f.fileContentBase64);
        if (!check.ok) {
          return NextResponse.json({ error: check.error }, { status: 400 });
        }
        validatedNewFiles.push(check);
      }

      if (parsed.data.replaceAllFiles) {
        await db
          .delete(contentFiles)
          .where(and(eq(contentFiles.entityType, 'assignment'), eq(contentFiles.entityId, existing.id)));
      } else if (parsed.data.removeFileIds && parsed.data.removeFileIds.length > 0) {
        await db
          .delete(contentFiles)
          .where(
            and(
              eq(contentFiles.entityType, 'assignment'),
              eq(contentFiles.entityId, existing.id),
              inArray(contentFiles.id, parsed.data.removeFileIds)
            )
          );
      }

      if (validatedNewFiles.length > 0) {
        await db.insert(contentFiles).values(
          validatedNewFiles.map((f) => ({
            entityType: 'assignment',
            entityId: existing.id,
            fileName: f.sanitizedName,
            fileMime: f.mime,
            fileSizeBytes: f.sizeBytes,
            fileContentBase64: f.dataUri,
            uploadedByUserId: authUser.id,
          }))
        );
      }

      const remainingFiles = await db
        .select({
          id: contentFiles.id,
          fileName: contentFiles.fileName,
          fileMime: contentFiles.fileMime,
          fileSizeBytes: contentFiles.fileSizeBytes,
        })
        .from(contentFiles)
        .where(and(eq(contentFiles.entityType, 'assignment'), eq(contentFiles.entityId, existing.id)))
        .orderBy(asc(contentFiles.id));

      const nextInstructions = parsed.data.instructions
        ? parsed.data.instructions.trim()
        : existing.instructions;
      const nextDueDate = parsed.data.dueDate ?? existing.dueDate;
      const nextRemarks =
        parsed.data.teacherRemarks !== undefined
          ? parsed.data.teacherRemarks?.trim() || null
          : existing.teacherRemarks;
      const nextBatchId = parsed.data.batchId ?? existing.batchId;

      const instructionsOrDeadlineChanged =
        nextInstructions !== existing.instructions ||
        nextDueDate !== existing.dueDate ||
        nextRemarks !== existing.teacherRemarks;

      const clearLegacy = Boolean(parsed.data.replaceAllFiles || remainingFiles.length > 0);

      const [updated] = await db
        .update(assignments)
        .set({
          title: parsed.data.title ? parsed.data.title.trim() : existing.title,
          classLevel:
            parsed.data.classLevel !== undefined
              ? parsed.data.classLevel?.trim() || null
              : existing.classLevel,
          instructions: nextInstructions,
          teacherRemarks: nextRemarks,
          batchId: nextBatchId,
          subject: parsed.data.subject ? parsed.data.subject.trim() : existing.subject,
          assignedDate:
            parsed.data.assignedDate !== undefined
              ? parsed.data.assignedDate?.trim() || existing.assignedDate
              : existing.assignedDate,
          dueDate: nextDueDate,
          assignmentType: parsed.data.assignmentType ?? existing.assignmentType,
          attachmentName: remainingFiles[0]?.fileName ?? (clearLegacy ? null : existing.attachmentName),
          ...(clearLegacy ? { attachmentData: null } : {}),
          updatedByUserId: authUser.id,
          updatedAt: new Date(),
        })
        .where(eq(assignments.id, existing.id))
        .returning();

      await recordAuditLog(authUser, 'ASSIGNMENT_UPDATED', 'assignment', existing.id, {
        title: updated.title,
        dueDate: updated.dueDate,
        instructionsOrDeadlineChanged,
      });

      let notifiedCount = 0;
      if (instructionsOrDeadlineChanged) {
        notifiedCount = await notifyBatchStudents(updated.batchId, {
          dedupeKey: `homework:updated:${updated.id}:${Date.now()}`,
          type: 'homework',
          title: `Homework Updated: ${updated.title}`,
          titleHi: `गृहकार्य अपडेट: ${updated.title}`,
          description: `${updated.subject} — Updated instructions/deadline (Due ${updated.dueDate}).`,
          descriptionHi: `${updated.subject} — निर्देश/अंतिम तिथि अपडेट की गई (अंतिम तिथि ${updated.dueDate})।`,
          targetSection: 'homework',
        });
      }

      return NextResponse.json({
        assignment: {
          ...updated,
          attachments: remainingFiles.map((f) => ({ ...f, source: 'content_file' as const })),
        },
        notifiedStudents: notifiedCount,
      });
    }

    // 3. Review Student Homework Submission (Main Content Teacher or Admin)
    if (!canManageEducationalContent(authUser)) {
      return NextResponse.json(
        { error: 'Only the designated Main Content Teacher or Admin can review homework submissions.' },
        { status: 403 }
      );
    }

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
    console.error('Academics PATCH failed:', error);
    return NextResponse.json({ error: 'Unable to update academic record.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const resource = req.nextUrl.searchParams.get('resource');
    const id = Number(req.nextUrl.searchParams.get('id'));
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'Valid record ID required.' }, { status: 400 });
    }

    if (resource === 'material') {
      if (!canManageEducationalContent(authUser)) {
        return NextResponse.json(
          { error: 'Only the designated Main Content Teacher or Admin can delete study materials.' },
          { status: 403 }
        );
      }
      const existing = await db
        .select({ id: studyMaterials.id, title: studyMaterials.title })
        .from(studyMaterials)
        .where(eq(studyMaterials.id, id))
        .limit(1);
      if (existing.length === 0) {
        return NextResponse.json({ error: 'Study material not found.' }, { status: 404 });
      }
      await db
        .delete(contentFiles)
        .where(and(eq(contentFiles.entityType, 'material'), eq(contentFiles.entityId, id)));
      await db.delete(studyMaterials).where(eq(studyMaterials.id, id));
      await recordAuditLog(authUser, 'MATERIAL_DELETED', 'study_material', id, {
        title: existing[0].title,
      });
      return NextResponse.json({ success: true });
    }

    if (resource === 'assignment') {
      if (!canManageEducationalContent(authUser)) {
        return NextResponse.json(
          { error: 'Only the designated Main Content Teacher or Admin can delete homework.' },
          { status: 403 }
        );
      }
      const existing = await db
        .select({ id: assignments.id, title: assignments.title })
        .from(assignments)
        .where(eq(assignments.id, id))
        .limit(1);
      if (existing.length === 0) {
        return NextResponse.json({ error: 'Homework not found.' }, { status: 404 });
      }
      await db
        .delete(contentFiles)
        .where(and(eq(contentFiles.entityType, 'assignment'), eq(contentFiles.entityId, id)));
      await db.delete(assignments).where(eq(assignments.id, id));
      await recordAuditLog(authUser, 'ASSIGNMENT_DELETED', 'assignment', id, {
        title: existing[0].title,
      });
      return NextResponse.json({ success: true });
    }

    if (resource === 'timetable') {
      if (
        authUser.role !== 'teacher' &&
        !hasAdminPermission(authUser, 'batches') &&
        authUser.role !== 'super_admin'
      ) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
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
