import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/src/db/index.ts';
import { assignments, assignmentSubmissions, enrolments } from '@/src/db/schema.ts';
import { authenticateRequest, recordAuditLog } from '@/src/lib/auth-server.ts';
import { getAuthenticatedStudent, validateHomeworkAttachment } from '@/src/lib/student-helpers.ts';

const homeworkSubmitSchema = z.object({
  assignmentId: z.number().int().positive(),
  responseText: z.string().max(2500).optional().default(''),
  fileName: z.string().max(160).optional().nullable(),
  fileMime: z.string().max(120).optional().nullable(),
  fileData: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (authUser.role !== 'student') {
      return NextResponse.json({ error: 'Only registered students can submit homework.' }, { status: 403 });
    }

    const student = await getAuthenticatedStudent(authUser);
    if (!student) {
      return NextResponse.json({ error: 'Active student profile not found.' }, { status: 404 });
    }

    const body = await req.json();
    const parsed = homeworkSubmitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid homework submission data.' }, { status: 400 });
    }

    const hasFile = Boolean(parsed.data.fileName && parsed.data.fileMime && parsed.data.fileData);
    const trimmedNotes = parsed.data.responseText.trim();

    if (!hasFile && trimmedNotes.length < 2) {
      return NextResponse.json(
        { error: 'Please upload a file (PDF, image, or document) or write a submission note.' },
        { status: 400 }
      );
    }

    // Verify assignment exists and belongs to one of student's enrolled batches
    const hwRows = await db
      .select()
      .from(assignments)
      .where(eq(assignments.id, parsed.data.assignmentId))
      .limit(1);

    if (hwRows.length === 0) {
      return NextResponse.json({ error: 'Homework assignment not found.' }, { status: 404 });
    }
    const hw = hwRows[0];

    const enrolCheck = await db
      .select()
      .from(enrolments)
      .where(
        and(
          eq(enrolments.studentId, student.id),
          eq(enrolments.batchId, hw.batchId),
          eq(enrolments.status, 'Active')
        )
      )
      .limit(1);

    if (enrolCheck.length === 0) {
      return NextResponse.json(
        { error: 'You are not enrolled in the batch for this assignment.' },
        { status: 403 }
      );
    }

    // Server-side deadline enforcement
    const todayStr = new Date().toISOString().slice(0, 10);
    if (hw.dueDate && todayStr > hw.dueDate) {
      return NextResponse.json(
        { error: `The submission deadline (${hw.dueDate}) for this assignment has passed.` },
        { status: 400 }
      );
    }

    // Prevent overwriting an already reviewed submission
    const existingSub = await db
      .select()
      .from(assignmentSubmissions)
      .where(
        and(
          eq(assignmentSubmissions.assignmentId, hw.id),
          eq(assignmentSubmissions.studentId, student.id)
        )
      )
      .limit(1);

    if (
      existingSub.length > 0 &&
      (existingSub[0].status === 'Reviewed' || existingSub[0].status === 'Completed')
    ) {
      return NextResponse.json(
        { error: 'This submission has already been reviewed by your teacher and is locked.' },
        { status: 400 }
      );
    }

    let attachmentName: string | null = existingSub[0]?.attachmentName ?? null;
    let attachmentMime: string | null = existingSub[0]?.attachmentMime ?? null;
    let attachmentData: string | null = existingSub[0]?.attachmentData ?? null;
    let attachmentSizeBytes = existingSub[0]?.attachmentSizeBytes ?? 0;

    if (hasFile) {
      const check = validateHomeworkAttachment(
        parsed.data.fileName!,
        parsed.data.fileMime!,
        parsed.data.fileData!
      );
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      attachmentName = check.sanitizedName;
      attachmentMime = check.mime;
      attachmentData = check.dataUri;
      attachmentSizeBytes = check.sizeBytes;
    }

    const finalResponseText =
      trimmedNotes || (attachmentName ? `Uploaded file: ${attachmentName}` : 'Submitted');

    const [sub] = await db
      .insert(assignmentSubmissions)
      .values({
        assignmentId: hw.id,
        studentId: student.id,
        responseText: finalResponseText,
        attachmentName,
        attachmentMime,
        attachmentData,
        attachmentSizeBytes,
        status: 'Submitted',
      })
      .onConflictDoUpdate({
        target: [assignmentSubmissions.assignmentId, assignmentSubmissions.studentId],
        set: {
          responseText: finalResponseText,
          attachmentName,
          attachmentMime,
          attachmentData,
          attachmentSizeBytes,
          status: 'Submitted',
          submittedAt: new Date(),
        },
      })
      .returning({
        id: assignmentSubmissions.id,
        assignmentId: assignmentSubmissions.assignmentId,
        responseText: assignmentSubmissions.responseText,
        attachmentName: assignmentSubmissions.attachmentName,
        attachmentMime: assignmentSubmissions.attachmentMime,
        attachmentSizeBytes: assignmentSubmissions.attachmentSizeBytes,
        status: assignmentSubmissions.status,
        submittedAt: assignmentSubmissions.submittedAt,
      });

    await recordAuditLog(authUser, 'HOMEWORK_SUBMITTED', 'assignment_submission', sub.id, {
      assignmentId: hw.id,
      attachmentName,
      attachmentSizeBytes,
    });

    return NextResponse.json({ success: true, submission: sub }, { status: 201 });
  } catch (error) {
    console.error('Student homework submit failed:', error);
    return NextResponse.json(
      { error: 'Unable to submit homework right now. Please try again.' },
      { status: 500 }
    );
  }
}
