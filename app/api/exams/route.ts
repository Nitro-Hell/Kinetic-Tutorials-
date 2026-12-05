import { NextRequest, NextResponse } from 'next/server';
import { desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/src/db/index.ts';
import {
  enrolments,
  examinations,
  examResults,
  parents,
  parentStudents,
  questions,
  students,
} from '@/src/db/schema.ts';
import {
  authenticateRequest,
  canManageEducationalContent,
  computeGrade,
  hasAdminPermission,
  recordAuditLog,
} from '@/src/lib/auth-server.ts';
import { notifyBatchStudents } from '@/src/lib/student-helpers.ts';

const questionSchema = z.object({
  questionText: z.string().min(5).max(1200),
  subject: z.string().min(2).max(80),
  chapter: z.string().min(1).max(120),
  topic: z.string().min(1).max(120),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']),
  questionType: z.enum(['MCQ', 'Subjective']),
  options: z.array(z.string()).default([]),
  correctAnswer: z.string().min(1).max(400),
  explanation: z.string().max(800).optional(),
  marks: z.number().int().min(1).max(100).default(4),
  negativeMarks: z.number().int().min(0).max(20).default(0),
});

const examSchema = z.object({
  title: z.string().min(3).max(160),
  examType: z.enum([
    'Class Test',
    'Weekly Test',
    'Monthly Test',
    'Unit Test',
    'Mock Exam',
    'Full-Length',
    'Competitive Practice',
  ]),
  mode: z.enum(['MCQ', 'Subjective', 'Mixed']),
  batchId: z.number().int().positive(),
  subject: z.string().min(2).max(80),
  scheduledDate: z.string().min(4).max(30),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).default('10:00'),
  syllabus: z.string().max(1500).optional().nullable(),
  durationMinutes: z.number().int().min(5).max(360),
  maxMarks: z.number().int().min(1).max(1000),
  negativeMarkingEnabled: z.boolean().default(false),
  questionIds: z.array(z.number().int().positive()).default([]),
  status: z.enum(['Scheduled', 'Published', 'Results Published']).default('Published'),
});

const manualResultSchema = z.object({
  examinationId: z.number().int().positive(),
  studentId: z.number().int().positive(),
  marksObtained: z.number().int().min(0).max(1000),
  remarks: z.string().max(400).optional(),
  isRechecked: z.boolean().optional(),
});

const mcqAttemptSchema = z.object({
  examinationId: z.number().int().positive(),
  answers: z.record(z.string(), z.string()),
});

// Competition ranking (1, 1, 3...) handles ties consistently
function attachTieAwareRanks<T extends { examinationId: number; marksObtained: number }>(rows: T[]) {
  const byExam = new Map<number, T[]>();
  for (const r of rows) {
    const arr = byExam.get(r.examinationId) ?? [];
    arr.push(r);
    byExam.set(r.examinationId, arr);
  }
  const rankMap = new Map<T, number>();
  for (const [, list] of byExam) {
    const sorted = [...list].sort((a, b) => b.marksObtained - a.marksObtained);
    let currentRank = 1;
    for (let i = 0; i < sorted.length; i++) {
      if (i > 0 && sorted[i].marksObtained < sorted[i - 1].marksObtained) {
        currentRank = i + 1;
      }
      rankMap.set(sorted[i], currentRank);
    }
  }
  return rows.map((r) => ({ ...r, batchRank: rankMap.get(r) ?? 1 }));
}

export async function GET(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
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
    }

    const [questionList, examList, allResults, studentList] = await Promise.all([
      authUser.role === 'student' || authUser.role === 'parent'
        ? db
            .select({
              id: questions.id,
              questionText: questions.questionText,
              subject: questions.subject,
              chapter: questions.chapter,
              topic: questions.topic,
              difficulty: questions.difficulty,
              questionType: questions.questionType,
              options: questions.options,
              marks: questions.marks,
              negativeMarks: questions.negativeMarks,
            })
            .from(questions)
            .orderBy(desc(questions.createdAt))
        : db.select().from(questions).orderBy(desc(questions.createdAt)),
      scopedBatchIds
        ? scopedBatchIds.length > 0
          ? db.select().from(examinations).where(inArray(examinations.batchId, scopedBatchIds)).orderBy(desc(examinations.scheduledDate))
          : Promise.resolve([])
        : db.select().from(examinations).orderBy(desc(examinations.scheduledDate)),
      db.select().from(examResults).orderBy(desc(examResults.publishedAt)),
      db.select({ id: students.id, fullName: students.fullName, rollNumber: students.rollNumber, currentClass: students.currentClass }).from(students),
    ]);

    const rankedAll = attachTieAwareRanks(allResults);
    const studentMap = new Map(studentList.map((s) => [s.id, s]));
    const examMap = new Map(examList.map((e) => [e.id, e]));

    const visibleResults = rankedAll
      .filter((r) => !scopedStudentIds || scopedStudentIds.includes(r.studentId))
      .map((r) => {
        const st = studentMap.get(r.studentId);
        const ex = examMap.get(r.examinationId);
        return {
          ...r,
          percentageFloat: Number((r.percentage / 100).toFixed(2)),
          studentName: st?.fullName ?? 'Student',
          rollNumber: st?.rollNumber ?? '',
          currentClass: st?.currentClass ?? '',
          examTitle: ex?.title ?? `Exam #${r.examinationId}`,
          subject: ex?.subject ?? '',
          scheduledDate: ex?.scheduledDate ?? '',
        };
      });

    return NextResponse.json({
      questions: questionList,
      examinations: examList,
      results: visibleResults,
    });
  } catch (error) {
    console.error('Exams GET failed:', error);
    return NextResponse.json({ error: 'Unable to load examination data.' }, { status: 500 });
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

    // 1. Add Question to Question Bank (Centralized CMS: Main Content Teacher & Admin only)
    if (resource === 'question') {
      if (!canManageEducationalContent(authUser)) {
        return NextResponse.json(
          { error: 'Only the designated Main Content Teacher or Admin can add practice questions.' },
          { status: 403 }
        );
      }
      const parsed = questionSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid question fields.' }, { status: 400 });
      }
      const [created] = await db
        .insert(questions)
        .values({ ...parsed.data, createdByUserId: authUser.id })
        .returning();
      await recordAuditLog(authUser, 'QUESTION_CREATED', 'question', created.id, {
        subject: created.subject,
        chapter: created.chapter,
      });
      return NextResponse.json({ question: created }, { status: 201 });
    }

    // 2. Create Examination
    if (resource === 'examination') {
      if (authUser.role !== 'teacher' && !hasAdminPermission(authUser, 'examinations')) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const parsed = examSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid examination configuration.' }, { status: 400 });
      }
      const [created] = await db
        .insert(examinations)
        .values({
          ...parsed.data,
          syllabus: parsed.data.syllabus?.trim() || null,
          createdByUserId: authUser.id,
        })
        .returning();
      await recordAuditLog(authUser, 'EXAM_CREATED', 'examination', created.id, {
        title: created.title,
      });
      await notifyBatchStudents(created.batchId, {
        dedupeKey: `test:${created.id}`,
        type: 'test',
        title: `Upcoming Test: ${created.title}`,
        titleHi: `आगामी परीक्षा: ${created.title}`,
        description: `${created.subject} on ${created.scheduledDate} at ${created.startTime} (${created.maxMarks} marks)`,
        descriptionHi: `${created.subject} — ${created.scheduledDate}, समय ${created.startTime} (${created.maxMarks} अंक)`,
        targetSection: 'tests',
      });
      return NextResponse.json({ examination: created }, { status: 201 });
    }

    // 3. Automatic MCQ Evaluation on Student Submission
    if (resource === 'attempt_mcq') {
      if (authUser.role !== 'student') {
        return NextResponse.json({ error: 'Only students can submit MCQ attempts.' }, { status: 403 });
      }
      const parsed = mcqAttemptSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid answers submission.' }, { status: 400 });
      }

      const sRows = await db.select().from(students).where(eq(students.userId, authUser.id)).limit(1);
      if (sRows.length === 0) {
        return NextResponse.json({ error: 'Student profile not found.' }, { status: 404 });
      }

      const examRows = await db
        .select()
        .from(examinations)
        .where(eq(examinations.id, parsed.data.examinationId))
        .limit(1);
      if (examRows.length === 0) {
        return NextResponse.json({ error: 'Examination not found.' }, { status: 404 });
      }
      const exam = examRows[0];
      const qIds = exam.questionIds ?? [];
      const examQuestions =
        qIds.length > 0 ? await db.select().from(questions).where(inArray(questions.id, qIds)) : [];

      let obtained = 0;
      let totalPossible = 0;
      for (const q of examQuestions) {
        totalPossible += q.marks;
        const chosen = parsed.data.answers[String(q.id)];
        if (chosen !== undefined && chosen !== '') {
          if (chosen.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase()) {
            obtained += q.marks;
          } else if (exam.negativeMarkingEnabled && q.negativeMarks > 0) {
            obtained -= q.negativeMarks;
          }
        }
      }

      const maxMarks = totalPossible > 0 ? totalPossible : exam.maxMarks;
      const clampedObtained = Math.max(0, obtained);
      const pctFloat = maxMarks > 0 ? (clampedObtained / maxMarks) * 100 : 0;
      const pctBasis = Math.round(pctFloat * 100);
      const grade = computeGrade(pctFloat);

      const [result] = await db
        .insert(examResults)
        .values({
          examinationId: exam.id,
          studentId: sRows[0].id,
          marksObtained: clampedObtained,
          maxMarks,
          percentage: pctBasis,
          grade,
          answersJson: parsed.data.answers,
          remarks: 'Automatically evaluated MCQ examination.',
        })
        .onConflictDoUpdate({
          target: [examResults.examinationId, examResults.studentId],
          set: {
            marksObtained: clampedObtained,
            maxMarks,
            percentage: pctBasis,
            grade,
            answersJson: parsed.data.answers,
            publishedAt: new Date(),
          },
        })
        .returning();

      return NextResponse.json({ result: { ...result, percentageFloat: Number(pctFloat.toFixed(2)) } }, { status: 201 });
    }

    // 4. Manual Marks Entry / Subjective Evaluation / Rechecking
    if (resource === 'manual_result') {
      if (authUser.role !== 'teacher' && !hasAdminPermission(authUser, 'examinations')) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const parsed = manualResultSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid marks entry.' }, { status: 400 });
      }

      const examRows = await db
        .select()
        .from(examinations)
        .where(eq(examinations.id, parsed.data.examinationId))
        .limit(1);
      if (examRows.length === 0) {
        return NextResponse.json({ error: 'Examination not found.' }, { status: 404 });
      }
      const exam = examRows[0];
      if (parsed.data.marksObtained > exam.maxMarks) {
        return NextResponse.json({ error: `Marks cannot exceed maximum marks (${exam.maxMarks}).` }, { status: 400 });
      }

      const pctFloat = exam.maxMarks > 0 ? (parsed.data.marksObtained / exam.maxMarks) * 100 : 0;
      const pctBasis = Math.round(pctFloat * 100);
      const grade = computeGrade(pctFloat);

      const [result] = await db
        .insert(examResults)
        .values({
          examinationId: exam.id,
          studentId: parsed.data.studentId,
          marksObtained: parsed.data.marksObtained,
          maxMarks: exam.maxMarks,
          percentage: pctBasis,
          grade,
          remarks: parsed.data.remarks?.trim() || null,
          isRechecked: Boolean(parsed.data.isRechecked),
          evaluatedByUserId: authUser.id,
        })
        .onConflictDoUpdate({
          target: [examResults.examinationId, examResults.studentId],
          set: {
            marksObtained: parsed.data.marksObtained,
            percentage: pctBasis,
            grade,
            remarks: parsed.data.remarks?.trim() || null,
            isRechecked: Boolean(parsed.data.isRechecked),
            evaluatedByUserId: authUser.id,
            publishedAt: new Date(),
          },
        })
        .returning();

      await db
        .update(examinations)
        .set({ status: 'Results Published' })
        .where(eq(examinations.id, exam.id));

      await recordAuditLog(authUser, 'RESULT_PUBLISHED', 'exam_result', result.id, {
        examinationId: exam.id,
        studentId: parsed.data.studentId,
        marksObtained: parsed.data.marksObtained,
      });

      return NextResponse.json({ result }, { status: 201 });
    }

    return NextResponse.json({ error: 'Unknown exam action.' }, { status: 400 });
  } catch (error) {
    console.error('Exams POST failed:', error);
    return NextResponse.json({ error: 'Unable to save examination record.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser || (authUser.role !== 'teacher' && !hasAdminPermission(authUser, 'examinations'))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const body = await req.json();
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'Valid examination ID required.' }, { status: 400 });
    }
    const [updated] = await db
      .update(examinations)
      .set({
        ...(body.title ? { title: String(body.title).trim() } : {}),
        ...(body.subject ? { subject: String(body.subject).trim() } : {}),
        ...(body.scheduledDate ? { scheduledDate: String(body.scheduledDate) } : {}),
        ...(body.startTime ? { startTime: String(body.startTime) } : {}),
        ...(body.syllabus !== undefined ? { syllabus: body.syllabus ? String(body.syllabus).trim() : null } : {}),
        ...(body.maxMarks ? { maxMarks: Number(body.maxMarks) } : {}),
        ...(body.status ? { status: String(body.status) } : {}),
      })
      .where(eq(examinations.id, id))
      .returning();
    await recordAuditLog(authUser, 'EXAM_UPDATED', 'examination', id);
    return NextResponse.json({ examination: updated });
  } catch (error) {
    console.error('Exams PATCH failed:', error);
    return NextResponse.json({ error: 'Unable to update examination.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const resource = req.nextUrl.searchParams.get('resource') || 'examination';
    const id = Number(req.nextUrl.searchParams.get('id'));
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'Valid record ID required.' }, { status: 400 });
    }

    if (resource === 'question') {
      if (!canManageEducationalContent(authUser)) {
        return NextResponse.json(
          { error: 'Only the designated Main Content Teacher or Admin can delete practice questions.' },
          { status: 403 }
        );
      }
      await db.delete(questions).where(eq(questions.id, id));
      await recordAuditLog(authUser, 'QUESTION_DELETED', 'question', id);
      return NextResponse.json({ success: true });
    }

    if (authUser.role !== 'teacher' && !hasAdminPermission(authUser, 'examinations')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    await db.delete(examinations).where(eq(examinations.id, id));
    await recordAuditLog(authUser, 'EXAM_DELETED', 'examination', id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Exams DELETE failed:', error);
    return NextResponse.json({ error: 'Unable to delete record.' }, { status: 500 });
  }
}
