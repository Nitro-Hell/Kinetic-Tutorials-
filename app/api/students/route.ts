import { NextRequest, NextResponse } from 'next/server';
import { asc, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/src/db/index.ts';
import {
  batches,
  enrolments,
  parents,
  parentStudents,
  students,
  teachers,
} from '@/src/db/schema.ts';
import {
  authenticateRequest,
  hasAdminPermission,
  recordAuditLog,
} from '@/src/lib/auth-server.ts';
import { createStudentNotification } from '@/src/lib/student-helpers.ts';

const createStudentSchema = z.object({
  fullName: z.string().min(2).max(120),
  dateOfBirth: z.string().optional(),
  gender: z.string().optional(),
  currentClass: z.string().min(1).max(60),
  previousSchool: z.string().optional(),
  guardianName: z.string().min(2).max(120),
  phone: z.string().min(8).max(20),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().optional(),
  academicSession: z.string().default('2026-27'),
  batchId: z.number().int().positive().optional(),
  courseId: z.number().int().positive().optional(),
});

const createTeacherSchema = z.object({
  fullName: z.string().min(2).max(120),
  qualification: z.string().min(2).max(160),
  experience: z.string().min(2).max(120),
  subjects: z.array(z.string()).min(1),
  classesTaught: z.array(z.string()).min(1),
  bio: z.string().min(5).max(800),
  isPublicVerified: z.boolean().default(true),
});

const createParentSchema = z.object({
  fullName: z.string().min(2).max(120),
  phone: z.string().min(8).max(20),
  email: z.string().email().optional().or(z.literal('')),
  relation: z.string().default('Parent/Guardian'),
  studentId: z.number().int().positive(),
});

export async function GET(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Admin / Owner: full directory
    if (authUser.role === 'super_admin' || authUser.role === 'admin') {
      const [studentList, teacherList, parentList, linkList, enrolmentList] = await Promise.all([
        db.select().from(students).orderBy(desc(students.createdAt)),
        db.select().from(teachers).orderBy(asc(teachers.fullName)),
        db.select().from(parents).orderBy(desc(parents.createdAt)),
        db.select().from(parentStudents),
        db.select().from(enrolments),
      ]);
      return NextResponse.json({
        students: studentList,
        teachers: teacherList,
        parents: parentList,
        parentLinks: linkList,
        enrolments: enrolmentList,
      });
    }

    // Teacher: strictly scoped to students in their assigned batches
    if (authUser.role === 'teacher') {
      const tRows = await db.select().from(teachers).where(eq(teachers.userId, authUser.id)).limit(1);
      const teacher = tRows[0];
      if (!teacher) {
        return NextResponse.json({ students: [], teachers: [], parents: [], parentLinks: [], enrolments: [] });
      }
      const tBatches = await db.select().from(batches).where(eq(batches.teacherId, teacher.id));
      const batchIds = tBatches.map((b) => b.id);
      const batchEnrols =
        batchIds.length > 0
          ? await db.select().from(enrolments).where(inArray(enrolments.batchId, batchIds))
          : [];
      const studentIds = [...new Set(batchEnrols.map((e) => e.studentId))];
      const studentList =
        studentIds.length > 0
          ? await db.select().from(students).where(inArray(students.id, studentIds))
          : [];
      return NextResponse.json({
        students: studentList,
        teachers: [teacher],
        parents: [],
        parentLinks: [],
        enrolments: batchEnrols,
      });
    }

    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  } catch (error) {
    console.error('Students directory fetch failed:', error);
    return NextResponse.json({ error: 'Unable to load directory.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const resource = body.resource as string | undefined;

    if (resource === 'teacher') {
      if (authUser.role !== 'super_admin' && !hasAdminPermission(authUser, 'students')) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const parsed = createTeacherSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid teacher profile data.' }, { status: 400 });
      }
      const [created] = await db.insert(teachers).values(parsed.data).returning();
      await recordAuditLog(authUser, 'TEACHER_CREATED', 'teacher', created.id, {
        fullName: created.fullName,
      });
      return NextResponse.json({ teacher: created }, { status: 201 });
    }

    if (resource === 'parent') {
      if (authUser.role !== 'super_admin' && !hasAdminPermission(authUser, 'students')) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const parsed = createParentSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid parent details.' }, { status: 400 });
      }
      const [created] = await db
        .insert(parents)
        .values({
          fullName: parsed.data.fullName.trim(),
          phone: parsed.data.phone.trim(),
          email: parsed.data.email?.trim() || null,
          relation: parsed.data.relation,
        })
        .returning();
      await db
        .insert(parentStudents)
        .values({ parentId: created.id, studentId: parsed.data.studentId })
        .onConflictDoNothing();

      await recordAuditLog(authUser, 'PARENT_LINKED', 'parent', created.id, {
        studentId: parsed.data.studentId,
      });
      return NextResponse.json({ parent: created }, { status: 201 });
    }

    // Create student
    if (!hasAdminPermission(authUser, 'students')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const parsed = createStudentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid student information.' }, { status: 400 });
    }

    const rollNumber = `KT26-${Date.now().toString().slice(-5)}`;
    const [created] = await db
      .insert(students)
      .values({
        rollNumber,
        fullName: parsed.data.fullName.trim(),
        dateOfBirth: parsed.data.dateOfBirth || null,
        gender: parsed.data.gender || null,
        currentClass: parsed.data.currentClass.trim(),
        previousSchool: parsed.data.previousSchool || null,
        guardianName: parsed.data.guardianName.trim(),
        phone: parsed.data.phone.trim(),
        email: parsed.data.email?.trim() || null,
        address: parsed.data.address || null,
        academicSession: parsed.data.academicSession,
        status: 'Active',
      })
      .returning();

    if (parsed.data.batchId && parsed.data.courseId) {
      await db
        .insert(enrolments)
        .values({
          studentId: created.id,
          courseId: parsed.data.courseId,
          batchId: parsed.data.batchId,
          academicSession: parsed.data.academicSession,
        })
        .onConflictDoNothing();
    }

    await recordAuditLog(authUser, 'STUDENT_CREATED', 'student', created.id, {
      rollNumber: created.rollNumber,
      fullName: created.fullName,
    });
    return NextResponse.json({ student: created }, { status: 201 });
  } catch (error) {
    console.error('Create student/teacher failed:', error);
    return NextResponse.json({ error: 'Unable to save record.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser || (!hasAdminPermission(authUser, 'students') && authUser.role !== 'super_admin')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const body = await req.json();
    if (body.resource === 'teacher') {
      const id = Number(body.id);
      const [updated] = await db
        .update(teachers)
        .set({
          ...(body.isPublicVerified !== undefined ? { isPublicVerified: Boolean(body.isPublicVerified) } : {}),
          ...(body.bio ? { bio: String(body.bio) } : {}),
          ...(body.qualification ? { qualification: String(body.qualification) } : {}),
          ...(body.experience ? { experience: String(body.experience) } : {}),
        })
        .where(eq(teachers.id, id))
        .returning();
      await recordAuditLog(authUser, 'TEACHER_UPDATED', 'teacher', id);
      return NextResponse.json({ teacher: updated });
    }

    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'Valid student ID required.' }, { status: 400 });
    }

    // Profile Photograph Approval / Rejection Workflow
    if (body.action === 'approve_photo') {
      const existingRows = await db.select().from(students).where(eq(students.id, id)).limit(1);
      if (existingRows.length === 0) {
        return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
      }
      const st = existingRows[0];
      if (!st.pendingPhotoData || !st.pendingPhotoMime) {
        return NextResponse.json({ error: 'No pending photograph to approve.' }, { status: 400 });
      }
      const now = new Date();
      const [updated] = await db
        .update(students)
        .set({
          approvedPhotoData: st.pendingPhotoData,
          approvedPhotoMime: st.pendingPhotoMime,
          pendingPhotoData: null,
          pendingPhotoMime: null,
          photoStatus: 'Approved',
          photoRejectionReason: null,
          photoReviewedAt: now,
        })
        .where(eq(students.id, id))
        .returning();

      await recordAuditLog(authUser, 'STUDENT_PHOTO_APPROVED', 'student', id);
      await createStudentNotification(id, {
        dedupeKey: `photo:approved:${now.getTime()}`,
        type: 'photo',
        title: 'Profile Photo Approved',
        titleHi: 'प्रोफ़ाइल फ़ोटो स्वीकृत',
        description: 'Your uploaded profile photograph has been approved and is now live on your dashboard.',
        descriptionHi: 'आपका अपलोड किया गया प्रोफ़ाइल फ़ोटो स्वीकृत हो गया है और अब आपके डैशबोर्ड पर दिखाई दे रहा है।',
        targetSection: 'profile',
      });
      return NextResponse.json({ student: updated });
    }

    if (body.action === 'reject_photo') {
      const reason = String(body.rejectionReason || 'Please upload a clear front-facing student photograph.').trim().slice(0, 240);
      const now = new Date();
      const [updated] = await db
        .update(students)
        .set({
          pendingPhotoData: null,
          pendingPhotoMime: null,
          photoStatus: 'Rejected',
          photoRejectionReason: reason,
          photoReviewedAt: now,
        })
        .where(eq(students.id, id))
        .returning();

      await recordAuditLog(authUser, 'STUDENT_PHOTO_REJECTED', 'student', id, { reason });
      await createStudentNotification(id, {
        dedupeKey: `photo:rejected:${now.getTime()}`,
        type: 'photo',
        title: 'Profile Photo Needs Re-upload',
        titleHi: 'प्रोफ़ाइल फ़ोटो पुनः अपलोड करें',
        description: `Admin feedback: ${reason}`,
        descriptionHi: `प्रशासन टिप्पणी: ${reason}`,
        targetSection: 'profile',
      });
      return NextResponse.json({ student: updated });
    }

    const [updated] = await db
      .update(students)
      .set({
        ...(body.status ? { status: String(body.status) } : {}),
        ...(body.currentClass ? { currentClass: String(body.currentClass) } : {}),
        ...(body.phone ? { phone: String(body.phone) } : {}),
      })
      .where(eq(students.id, id))
      .returning();
    await recordAuditLog(authUser, 'STUDENT_UPDATED', 'student', id);
    return NextResponse.json({ student: updated });
  } catch (error) {
    console.error('Patch student/teacher failed:', error);
    return NextResponse.json({ error: 'Unable to update record.' }, { status: 500 });
  }
}
