import { and, desc, eq, gte, inArray, isNull, or } from 'drizzle-orm';
import { db } from '@/src/db/index.ts';
import {
  announcements,
  assignments,
  assignmentSubmissions,
  enrolments,
  examinations,
  studentNotifications,
  students,
  studyMaterials,
} from '@/src/db/schema.ts';
import { normalizeMaterialCategory, type AuthUser } from './auth-server.ts';

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits;
}

export function maskPhone(raw: string): string {
  const norm = normalizePhone(raw);
  if (norm.length < 4) return '******';
  return `******${norm.slice(-4)}`;
}

export async function getAuthenticatedStudent(authUser: AuthUser) {
  if (authUser.role !== 'student') return null;

  const byUserId = await db
    .select()
    .from(students)
    .where(eq(students.userId, authUser.id))
    .limit(1);

  if (byUserId.length > 0) {
    return byUserId[0].status === 'Active' ? byUserId[0] : null;
  }

  // Fallback link by email if student record was pre-registered with same email
  if (authUser.email) {
    const byEmail = await db
      .select()
      .from(students)
      .where(eq(students.email, authUser.email.toLowerCase()))
      .limit(1);
    if (byEmail.length > 0 && byEmail[0].status === 'Active') {
      if (!byEmail[0].userId) {
        await db
          .update(students)
          .set({ userId: authUser.id })
          .where(eq(students.id, byEmail[0].id));
      }
      return byEmail[0];
    }
  }

  return null;
}

function decodeBase64Clean(base64Data: string): { buffer: Buffer; cleanBase64: string } {
  const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
  const buffer = Buffer.from(cleanBase64, 'base64');
  return { buffer, cleanBase64 };
}

export function validateProfilePhoto(
  mime: string,
  base64Data: string,
  maxBytes = 2 * 1024 * 1024
): { ok: true; mime: string; dataUri: string; sizeBytes: number } | { ok: false; error: string } {
  const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedMimes.includes(mime)) {
    return { ok: false, error: 'Only JPG, PNG, or WEBP photographs are allowed.' };
  }

  const { buffer, cleanBase64 } = decodeBase64Clean(base64Data);
  if (buffer.length === 0) {
    return { ok: false, error: 'Uploaded image file is empty.' };
  }
  if (buffer.length > maxBytes) {
    return { ok: false, error: 'Profile photo must be 2 MB or smaller.' };
  }

  // Verify binary magic bytes to prevent disguised non-image uploads
  const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer.length >= 4 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (
    (mime === 'image/jpeg' && !isJpeg) ||
    (mime === 'image/png' && !isPng) ||
    (mime === 'image/webp' && !isWebp)
  ) {
    return { ok: false, error: 'File contents do not match the selected image format.' };
  }

  return {
    ok: true,
    mime,
    dataUri: `data:${mime};base64,${cleanBase64}`,
    sizeBytes: buffer.length,
  };
}

export function validateHomeworkAttachment(
  fileName: string,
  mime: string,
  base64Data: string,
  maxBytes = 4 * 1024 * 1024
):
  | { ok: true; sanitizedName: string; mime: string; dataUri: string; sizeBytes: number }
  | { ok: false; error: string } {
  const allowedMimes = [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];
  if (!allowedMimes.includes(mime)) {
    return {
      ok: false,
      error: 'Supported submission formats are PDF, JPG, PNG, WEBP, DOC, DOCX, and TXT.',
    };
  }

  const { buffer, cleanBase64 } = decodeBase64Clean(base64Data);
  if (buffer.length === 0) {
    return { ok: false, error: 'Uploaded file is empty.' };
  }
  if (buffer.length > maxBytes) {
    return { ok: false, error: 'Submission file exceeds the 4 MB limit.' };
  }

  // Magic-byte validation for PDF and images
  if (mime === 'application/pdf') {
    if (buffer.length < 4 || buffer.subarray(0, 4).toString('ascii') !== '%PDF') {
      return { ok: false, error: 'Invalid PDF file header.' };
    }
  } else if (mime === 'image/jpeg') {
    if (buffer.length < 3 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
      return { ok: false, error: 'Invalid JPEG file header.' };
    }
  } else if (mime === 'image/png') {
    if (
      buffer.length < 4 ||
      buffer[0] !== 0x89 ||
      buffer[1] !== 0x50 ||
      buffer[2] !== 0x4e ||
      buffer[3] !== 0x47
    ) {
      return { ok: false, error: 'Invalid PNG file header.' };
    }
  } else if (mime === 'image/webp') {
    if (
      buffer.length < 12 ||
      buffer.subarray(0, 4).toString('ascii') !== 'RIFF' ||
      buffer.subarray(8, 12).toString('ascii') !== 'WEBP'
    ) {
      return { ok: false, error: 'Invalid WEBP file header.' };
    }
  }

  const sanitizedName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'submission';
  return {
    ok: true,
    sanitizedName,
    mime,
    dataUri: `data:${mime};base64,${cleanBase64}`,
    sizeBytes: buffer.length,
  };
}

export interface StudentNotificationInput {
  dedupeKey: string;
  type: 'announcement' | 'test' | 'homework' | 'deadline' | 'photo' | 'material';
  title: string;
  titleHi?: string | null;
  description: string;
  descriptionHi?: string | null;
  targetSection:
    | 'dashboard'
    | 'attendance'
    | 'performance'
    | 'timetable'
    | 'tests'
    | 'homework'
    | 'announcements'
    | 'materials'
    | 'profile';
}

export async function createStudentNotification(
  studentId: number,
  input: StudentNotificationInput
) {
  try {
    await db
      .insert(studentNotifications)
      .values({
        studentId,
        dedupeKey: input.dedupeKey,
        type: input.type,
        title: input.title,
        titleHi: input.titleHi ?? null,
        description: input.description,
        descriptionHi: input.descriptionHi ?? null,
        targetSection: input.targetSection,
      })
      .onConflictDoNothing({
        target: [studentNotifications.studentId, studentNotifications.dedupeKey],
      });
  } catch (error) {
    console.error('Failed to insert student notification:', error);
  }
}

export async function notifyBatchStudents(
  batchId: number,
  input: StudentNotificationInput
) {
  try {
    const batchEnrols = await db
      .select({ studentId: enrolments.studentId })
      .from(enrolments)
      .where(and(eq(enrolments.batchId, batchId), eq(enrolments.status, 'Active')));
    const studentIds = [...new Set(batchEnrols.map((e) => e.studentId))];
    if (studentIds.length === 0) return 0;

    await db
      .insert(studentNotifications)
      .values(
        studentIds.map((studentId) => ({
          studentId,
          dedupeKey: input.dedupeKey,
          type: input.type,
          title: input.title,
          titleHi: input.titleHi ?? null,
          description: input.description,
          descriptionHi: input.descriptionHi ?? null,
          targetSection: input.targetSection,
        }))
      )
      .onConflictDoNothing({
        target: [studentNotifications.studentId, studentNotifications.dedupeKey],
      });
    return studentIds.length;
  } catch (error) {
    console.error('Failed to notify batch students:', error);
    return 0;
  }
}

export async function notifyAllActiveStudents(input: StudentNotificationInput) {
  try {
    const activeStudents = await db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.status, 'Active'));
    if (activeStudents.length === 0) return;

    await db
      .insert(studentNotifications)
      .values(
        activeStudents.map((s) => ({
          studentId: s.id,
          dedupeKey: input.dedupeKey,
          type: input.type,
          title: input.title,
          titleHi: input.titleHi ?? null,
          description: input.description,
          descriptionHi: input.descriptionHi ?? null,
          targetSection: input.targetSection,
        }))
      )
      .onConflictDoNothing({
        target: [studentNotifications.studentId, studentNotifications.dedupeKey],
      });
  } catch (error) {
    console.error('Failed to notify all active students:', error);
  }
}

export async function notifyMaterialAudience(
  scope: {
    batchId?: number | null;
    courseId?: number | null;
    classLevel?: string | null;
  },
  input: StudentNotificationInput
): Promise<number> {
  try {
    let targetStudentIds: number[] = [];

    if (scope.batchId) {
      const batchEnrols = await db
        .select({ studentId: enrolments.studentId })
        .from(enrolments)
        .where(and(eq(enrolments.batchId, scope.batchId), eq(enrolments.status, 'Active')));
      targetStudentIds = [...new Set(batchEnrols.map((e) => e.studentId))];
    } else if (scope.courseId) {
      const courseEnrols = await db
        .select({ studentId: enrolments.studentId })
        .from(enrolments)
        .where(and(eq(enrolments.courseId, scope.courseId), eq(enrolments.status, 'Active')));
      targetStudentIds = [...new Set(courseEnrols.map((e) => e.studentId))];
    } else if (scope.classLevel && scope.classLevel.trim().length > 0) {
      const targetClass = scope.classLevel.trim().toLowerCase();
      const activeStudents = await db
        .select({ id: students.id, currentClass: students.currentClass })
        .from(students)
        .where(eq(students.status, 'Active'));
      targetStudentIds = activeStudents
        .filter((s) => s.currentClass.trim().toLowerCase() === targetClass)
        .map((s) => s.id);
    }

    if (targetStudentIds.length === 0) return 0;

    await db
      .insert(studentNotifications)
      .values(
        targetStudentIds.map((studentId) => ({
          studentId,
          dedupeKey: input.dedupeKey,
          type: input.type,
          title: input.title,
          titleHi: input.titleHi ?? null,
          description: input.description,
          descriptionHi: input.descriptionHi ?? null,
          targetSection: input.targetSection,
        }))
      )
      .onConflictDoNothing({
        target: [studentNotifications.studentId, studentNotifications.dedupeKey],
      });

    return targetStudentIds.length;
  } catch (error) {
    console.error('Failed to notify study material audience:', error);
    return 0;
  }
}

export async function syncStudentNotifications(
  studentId: number,
  batchIds: number[],
  courseIds: number[] = [],
  studentClass?: string
) {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const in72Hours = new Date(now.getTime() + 72 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const pendingInserts: Array<{
    studentId: number;
    dedupeKey: string;
    type: string;
    title: string;
    titleHi: string | null;
    description: string;
    descriptionHi: string | null;
    targetSection: string;
  }> = [];

  try {
    // 1. Recent announcements eligible for this student
    const annFilter =
      batchIds.length > 0
        ? and(
            or(eq(announcements.targetRole, 'all'), eq(announcements.targetRole, 'student')),
            or(isNull(announcements.batchId), inArray(announcements.batchId, batchIds)),
            gte(announcements.createdAt, thirtyDaysAgo)
          )
        : and(
            or(eq(announcements.targetRole, 'all'), eq(announcements.targetRole, 'student')),
            isNull(announcements.batchId),
            gte(announcements.createdAt, thirtyDaysAgo)
          );

    const recentAnns = await db
      .select()
      .from(announcements)
      .where(annFilter)
      .orderBy(desc(announcements.createdAt))
      .limit(10);

    for (const a of recentAnns) {
      pendingInserts.push({
        studentId,
        dedupeKey: `announcement:${a.id}`,
        type: 'announcement',
        title: a.title,
        titleHi: a.titleHi || a.title,
        description: a.body.slice(0, 140),
        descriptionHi: (a.bodyHi || a.body).slice(0, 140),
        targetSection: 'announcements',
      });
    }

    if (batchIds.length > 0) {
      // 2. Upcoming tests for enrolled batches
      const upcomingTests = await db
        .select()
        .from(examinations)
        .where(
          and(
            inArray(examinations.batchId, batchIds),
            gte(examinations.scheduledDate, todayStr)
          )
        )
        .limit(10);

      for (const ex of upcomingTests) {
        pendingInserts.push({
          studentId,
          dedupeKey: `test:${ex.id}`,
          type: 'test',
          title: `Upcoming Test: ${ex.title}`,
          titleHi: `आगामी परीक्षा: ${ex.title}`,
          description: `${ex.subject} on ${ex.scheduledDate} at ${ex.startTime} (${ex.maxMarks} marks)`,
          descriptionHi: `${ex.subject} — ${ex.scheduledDate}, समय ${ex.startTime} (${ex.maxMarks} अंक)`,
          targetSection: 'tests',
        });
      }

      // 3. Assigned homework + 72-hour deadline reminders
      const batchAssignments = await db
        .select()
        .from(assignments)
        .where(inArray(assignments.batchId, batchIds))
        .orderBy(desc(assignments.createdAt))
        .limit(15);

      const studentSubs = await db
        .select()
        .from(assignmentSubmissions)
        .where(eq(assignmentSubmissions.studentId, studentId));
      const submittedAssignmentIds = new Set(studentSubs.map((s) => s.assignmentId));

      for (const hw of batchAssignments) {
        pendingInserts.push({
          studentId,
          dedupeKey: `homework:${hw.id}`,
          type: 'homework',
          title: `New Homework: ${hw.title}`,
          titleHi: `नया गृहकार्य: ${hw.title}`,
          description: `${hw.subject} — Due ${hw.dueDate}`,
          descriptionHi: `${hw.subject} — अंतिम तिथि ${hw.dueDate}`,
          targetSection: 'homework',
        });

        if (
          !submittedAssignmentIds.has(hw.id) &&
          hw.dueDate >= todayStr &&
          hw.dueDate <= in72Hours
        ) {
          pendingInserts.push({
            studentId,
            dedupeKey: `deadline:${hw.id}:${hw.dueDate}`,
            type: 'deadline',
            title: `Homework Due Soon: ${hw.title}`,
            titleHi: `गृहकार्य की अंतिम तिथि निकट है: ${hw.title}`,
            description: `Submit your ${hw.subject} assignment before ${hw.dueDate}.`,
            descriptionHi: `अपना ${hw.subject} कार्य ${hw.dueDate} से पहले जमा करें।`,
            targetSection: 'homework',
          });
        }
      }
    }

    // 4. Recent Study Materials scoped strictly to this student's batch/course/class
    const recentMaterials = await db
      .select({
        id: studyMaterials.id,
        title: studyMaterials.title,
        subject: studyMaterials.subject,
        materialType: studyMaterials.materialType,
        batchId: studyMaterials.batchId,
        courseId: studyMaterials.courseId,
        classLevel: studyMaterials.classLevel,
      })
      .from(studyMaterials)
      .where(gte(studyMaterials.createdAt, thirtyDaysAgo))
      .orderBy(desc(studyMaterials.createdAt))
      .limit(20);

    const normalizedClass = (studentClass ?? '').trim().toLowerCase();
    for (const m of recentMaterials) {
      const matchesBatch = Boolean(m.batchId && batchIds.includes(m.batchId));
      const matchesCourse = Boolean(!m.batchId && m.courseId && courseIds.includes(m.courseId));
      const matchesClass = Boolean(
        !m.batchId &&
          !m.courseId &&
          normalizedClass &&
          m.classLevel.trim().toLowerCase() === normalizedClass
      );
      if (!matchesBatch && !matchesCourse && !matchesClass) continue;
      const cat = normalizeMaterialCategory(m.materialType);
      const hiCat =
        cat === 'Worksheets'
          ? 'नई वर्कशीट'
          : cat === 'Institute PDFs'
            ? 'नया संस्थान PDF'
            : 'नए शिक्षक नोट्स';
      pendingInserts.push({
        studentId,
        dedupeKey: `material:${m.id}`,
        type: 'material',
        title: `New ${cat}: ${m.title}`,
        titleHi: `${hiCat}: ${m.title}`,
        description: `${m.subject} (${m.classLevel}) — Available in Study Material Library`,
        descriptionHi: `${m.subject} (${m.classLevel}) — अध्ययन सामग्री लाइब्रेरी में उपलब्ध`,
        targetSection: 'materials',
      });
    }

    if (pendingInserts.length > 0) {
      await db
        .insert(studentNotifications)
        .values(pendingInserts)
        .onConflictDoNothing({
          target: [studentNotifications.studentId, studentNotifications.dedupeKey],
        });
    }
  } catch (error) {
    console.error('syncStudentNotifications failed:', error);
  }
}
