import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/src/db/index.ts';
import { batches, courses, enrolments, teachers } from '@/src/db/schema.ts';
import {
  authenticateRequest,
  hasAdminPermission,
  recordAuditLog,
} from '@/src/lib/auth-server.ts';
import { ensureBaseSeeded } from '@/src/db/seed.ts';

const courseSchema = z.object({
  id: z.number().int().positive().optional(),
  slug: z.string().min(2).max(100).optional(),
  name: z.string().min(2).max(160),
  nameHi: z.string().min(2).max(180),
  category: z.enum(['school', 'competitive']),
  classOrExam: z.string().min(2).max(80),
  description: z.string().min(10).max(1200),
  descriptionHi: z.string().min(5).max(1200),
  subjects: z.array(z.string()).min(1),
  duration: z.string().min(2).max(120),
  eligibility: z.string().min(2).max(180),
  annualFee: z.number().int().min(0),
  batchInfo: z.string().min(2).max(200),
  isActive: z.boolean().optional(),
});

const batchSchema = z.object({
  name: z.string().min(2).max(140),
  courseId: z.number().int().positive(),
  batchType: z.enum(['class', 'subject', 'competitive']).default('class'),
  subjectName: z.string().max(100).optional(),
  teacherId: z.number().int().positive().optional().nullable(),
  classroom: z.string().min(1).max(80).default('Room A-1'),
  scheduleText: z.string().min(2).max(180),
  capacity: z.number().int().min(1).max(300).default(30),
  academicSession: z.string().default('2026-27'),
});

const enrolSchema = z.object({
  studentId: z.number().int().positive(),
  courseId: z.number().int().positive(),
  batchId: z.number().int().positive(),
  academicSession: z.string().default('2026-27'),
});

export async function GET(req: NextRequest) {
  try {
    await ensureBaseSeeded();
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const [courseList, batchList, teacherList, enrolmentList] = await Promise.all([
      db.select().from(courses).orderBy(asc(courses.displayOrder), asc(courses.id)),
      db.select().from(batches).orderBy(asc(batches.id)),
      db.select().from(teachers).orderBy(asc(teachers.fullName)),
      db.select().from(enrolments),
    ]);

    return NextResponse.json({
      courses: courseList,
      batches: batchList,
      teachers: teacherList,
      enrolments: enrolmentList,
    });
  } catch (error) {
    console.error('Fetch courses/batches failed:', error);
    return NextResponse.json({ error: 'Unable to load courses and batches.' }, { status: 500 });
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

    if (resource === 'batch') {
      if (!hasAdminPermission(authUser, 'batches')) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const parsed = batchSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid batch details.' }, { status: 400 });
      }
      const [created] = await db
        .insert(batches)
        .values({
          name: parsed.data.name.trim(),
          courseId: parsed.data.courseId,
          batchType: parsed.data.batchType,
          subjectName: parsed.data.subjectName?.trim() || null,
          teacherId: parsed.data.teacherId ?? null,
          classroom: parsed.data.classroom.trim(),
          scheduleText: parsed.data.scheduleText.trim(),
          capacity: parsed.data.capacity,
          academicSession: parsed.data.academicSession,
        })
        .returning();

      await recordAuditLog(authUser, 'BATCH_CREATED', 'batch', created.id, { name: created.name });
      return NextResponse.json({ batch: created }, { status: 201 });
    }

    if (resource === 'enrolment') {
      if (!hasAdminPermission(authUser, 'students') && !hasAdminPermission(authUser, 'batches')) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const parsed = enrolSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid enrolment details.' }, { status: 400 });
      }
      const [created] = await db
        .insert(enrolments)
        .values(parsed.data)
        .onConflictDoNothing()
        .returning();

      await recordAuditLog(authUser, 'STUDENT_ENROLLED', 'enrolment', created?.id ?? 0, parsed.data);
      return NextResponse.json({ enrolment: created ?? parsed.data }, { status: 201 });
    }

    // Create or update course
    if (!hasAdminPermission(authUser, 'batches') && authUser.role !== 'super_admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const parsed = courseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid course details.' }, { status: 400 });
    }

    const slug =
      parsed.data.slug?.trim() ||
      parsed.data.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

    const [created] = await db
      .insert(courses)
      .values({
        slug,
        name: parsed.data.name.trim(),
        nameHi: parsed.data.nameHi.trim(),
        category: parsed.data.category,
        classOrExam: parsed.data.classOrExam.trim(),
        description: parsed.data.description.trim(),
        descriptionHi: parsed.data.descriptionHi.trim(),
        subjects: parsed.data.subjects,
        duration: parsed.data.duration.trim(),
        eligibility: parsed.data.eligibility.trim(),
        annualFee: parsed.data.annualFee,
        batchInfo: parsed.data.batchInfo.trim(),
        isActive: parsed.data.isActive ?? true,
      })
      .returning();

    await recordAuditLog(authUser, 'COURSE_CREATED', 'course', created.id, { name: created.name });
    return NextResponse.json({ course: created }, { status: 201 });
  } catch (error) {
    console.error('Create course/batch failed:', error);
    return NextResponse.json({ error: 'Unable to save course or batch.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser || (!hasAdminPermission(authUser, 'batches') && authUser.role !== 'super_admin')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const body = await req.json();
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'Valid course ID required.' }, { status: 400 });
    }
    const parsed = courseSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid course update.' }, { status: 400 });
    }

    const [updated] = await db
      .update(courses)
      .set({
        ...(parsed.data.name ? { name: parsed.data.name } : {}),
        ...(parsed.data.nameHi ? { nameHi: parsed.data.nameHi } : {}),
        ...(parsed.data.description ? { description: parsed.data.description } : {}),
        ...(parsed.data.descriptionHi ? { descriptionHi: parsed.data.descriptionHi } : {}),
        ...(parsed.data.annualFee !== undefined ? { annualFee: parsed.data.annualFee } : {}),
        ...(parsed.data.batchInfo ? { batchInfo: parsed.data.batchInfo } : {}),
        ...(parsed.data.duration ? { duration: parsed.data.duration } : {}),
        ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
      })
      .where(eq(courses.id, id))
      .returning();

    await recordAuditLog(authUser, 'COURSE_UPDATED', 'course', id);
    return NextResponse.json({ course: updated });
  } catch (error) {
    console.error('Update course failed:', error);
    return NextResponse.json({ error: 'Unable to update course.' }, { status: 500 });
  }
}
