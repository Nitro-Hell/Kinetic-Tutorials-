import { NextRequest, NextResponse } from 'next/server';
import { asc, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/src/db/index.ts';
import {
  doubtResponses,
  doubts,
  parents,
  parentStudents,
  students,
  teachers,
} from '@/src/db/schema.ts';
import { authenticateRequest, validateUploadedFile } from '@/src/lib/auth-server.ts';

const createDoubtSchema = z.object({
  subject: z.string().min(2).max(80),
  chapter: z.string().min(1).max(120),
  questionText: z.string().min(5).max(1500),
  assignedTeacherId: z.number().int().positive().optional().nullable(),
  attachmentName: z.string().optional().nullable(),
  attachmentMime: z.string().optional().nullable(),
  attachmentData: z.string().optional().nullable(),
});

const respondDoubtSchema = z.object({
  doubtId: z.number().int().positive(),
  message: z.string().min(2).max(1500),
  status: z.enum(['Open', 'In Progress', 'Resolved']).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let doubtRows: Array<typeof doubts.$inferSelect> = [];
    if (authUser.role === 'student') {
      const sRows = await db.select().from(students).where(eq(students.userId, authUser.id));
      const ids = sRows.map((s) => s.id);
      doubtRows =
        ids.length > 0
          ? await db.select().from(doubts).where(inArray(doubts.studentId, ids)).orderBy(desc(doubts.createdAt))
          : [];
    } else if (authUser.role === 'parent') {
      const pRows = await db.select().from(parents).where(eq(parents.userId, authUser.id)).limit(1);
      const links =
        pRows.length > 0
          ? await db.select().from(parentStudents).where(eq(parentStudents.parentId, pRows[0].id))
          : [];
      const ids = links.map((l) => l.studentId);
      doubtRows =
        ids.length > 0
          ? await db.select().from(doubts).where(inArray(doubts.studentId, ids)).orderBy(desc(doubts.createdAt))
          : [];
    } else if (authUser.role === 'teacher') {
      const tRows = await db.select().from(teachers).where(eq(teachers.userId, authUser.id)).limit(1);
      if (tRows.length > 0) {
        doubtRows = await db
          .select()
          .from(doubts)
          .where(eq(doubts.assignedTeacherId, tRows[0].id))
          .orderBy(desc(doubts.createdAt));
      }
      // Also include unassigned doubts so teachers can pick them up
      const allOpen = await db.select().from(doubts).orderBy(desc(doubts.createdAt)).limit(50);
      const existingIds = new Set(doubtRows.map((d) => d.id));
      for (const d of allOpen) {
        if (!d.assignedTeacherId && !existingIds.has(d.id)) {
          doubtRows.push(d);
        }
      }
    } else {
      doubtRows = await db.select().from(doubts).orderBy(desc(doubts.createdAt)).limit(100);
    }

    const doubtIds = doubtRows.map((d) => d.id);
    const [responses, studentList, teacherList] = await Promise.all([
      doubtIds.length > 0
        ? db.select().from(doubtResponses).where(inArray(doubtResponses.doubtId, doubtIds)).orderBy(asc(doubtResponses.createdAt))
        : Promise.resolve([]),
      db.select({ id: students.id, fullName: students.fullName, currentClass: students.currentClass }).from(students),
      db.select({ id: teachers.id, fullName: teachers.fullName, subjects: teachers.subjects }).from(teachers),
    ]);

    const sMap = new Map(studentList.map((s) => [s.id, s]));
    const tMap = new Map(teacherList.map((t) => [t.id, t]));

    return NextResponse.json({
      doubts: doubtRows.map((d) => ({
        ...d,
        studentName: sMap.get(d.studentId)?.fullName ?? 'Student',
        studentClass: sMap.get(d.studentId)?.currentClass ?? '',
        teacherName: d.assignedTeacherId ? tMap.get(d.assignedTeacherId)?.fullName ?? 'Faculty' : 'Unassigned',
        responses: responses.filter((r) => r.doubtId === d.id),
      })),
      teachers: teacherList,
    });
  } catch (error) {
    console.error('Doubts GET failed:', error);
    return NextResponse.json({ error: 'Unable to load doubts.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();

    // Teacher or Admin response to a doubt
    if (body.action === 'respond') {
      if (authUser.role !== 'teacher' && authUser.role !== 'super_admin' && authUser.role !== 'admin') {
        return NextResponse.json({ error: 'Only faculty or administrators can answer doubts.' }, { status: 403 });
      }
      const parsed = respondDoubtSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Please write a response.' }, { status: 400 });
      }
      const [resp] = await db
        .insert(doubtResponses)
        .values({
          doubtId: parsed.data.doubtId,
          responderUserId: authUser.id,
          responderName: authUser.fullName,
          responderRole: authUser.role,
          message: parsed.data.message.trim(),
        })
        .returning();

      await db
        .update(doubts)
        .set({
          status: parsed.data.status ?? 'Resolved',
          updatedAt: new Date(),
        })
        .where(eq(doubts.id, parsed.data.doubtId));

      return NextResponse.json({ response: resp }, { status: 201 });
    }

    // Student submits new academic doubt to faculty
    if (authUser.role !== 'student') {
      return NextResponse.json({ error: 'Only students can submit doubts.' }, { status: 403 });
    }
    const parsed = createDoubtSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Please describe your academic doubt clearly.' }, { status: 400 });
    }

    const sRows = await db.select().from(students).where(eq(students.userId, authUser.id)).limit(1);
    if (sRows.length === 0) {
      return NextResponse.json({ error: 'Student profile not found.' }, { status: 404 });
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
      .insert(doubts)
      .values({
        studentId: sRows[0].id,
        assignedTeacherId: parsed.data.assignedTeacherId ?? null,
        subject: parsed.data.subject.trim(),
        chapter: parsed.data.chapter.trim(),
        questionText: parsed.data.questionText.trim(),
        attachmentName: fileCheck.sanitizedName || null,
        attachmentData: parsed.data.attachmentData || null,
        status: 'Open',
      })
      .returning();

    return NextResponse.json({ doubt: created }, { status: 201 });
  } catch (error) {
    console.error('Doubt POST failed:', error);
    return NextResponse.json({ error: 'Unable to submit doubt.' }, { status: 500 });
  }
}
