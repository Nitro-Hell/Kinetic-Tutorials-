import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db } from '@/src/db/index.ts';
import {
  announcements,
  assignments,
  assignmentSubmissions,
  enrolments,
  studyMaterials,
} from '@/src/db/schema.ts';
import { authenticateRequest } from '@/src/lib/auth-server.ts';
import { getAuthenticatedStudent } from '@/src/lib/student-helpers.ts';

function normalizeDataUri(raw: string, fallbackMime: string): string {
  if (raw.startsWith('data:')) return raw;
  return `data:${fallbackMime};base64,${raw}`;
}

export async function GET(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const type = req.nextUrl.searchParams.get('type');
    const id = Number(req.nextUrl.searchParams.get('id'));
    if (!type || !Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'Valid file type and ID are required.' }, { status: 400 });
    }

    const isStaff =
      authUser.role === 'super_admin' ||
      authUser.role === 'admin' ||
      authUser.role === 'teacher';

    let student: Awaited<ReturnType<typeof getAuthenticatedStudent>> = null;
    let batchIds: number[] = [];
    let courseIds: number[] = [];

    if (authUser.role === 'student') {
      student = await getAuthenticatedStudent(authUser);
      if (!student) {
        return NextResponse.json({ error: 'Student account not active.' }, { status: 403 });
      }
      const enrols = await db
        .select()
        .from(enrolments)
        .where(and(eq(enrolments.studentId, student.id), eq(enrolments.status, 'Active')));
      batchIds = [...new Set(enrols.map((e) => e.batchId))];
      courseIds = [...new Set(enrols.map((e) => e.courseId))];
    } else if (!isStaff) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // 1. Study Material
    if (type === 'material') {
      const rows = await db
        .select()
        .from(studyMaterials)
        .where(eq(studyMaterials.id, id))
        .limit(1);
      if (rows.length === 0) {
        return NextResponse.json({ error: 'Study material not found.' }, { status: 404 });
      }
      const m = rows[0];
      if (!isStaff && student) {
        const matchesBatch = Boolean(m.batchId && batchIds.includes(m.batchId));
        const matchesCourse = Boolean(!m.batchId && m.courseId && courseIds.includes(m.courseId));
        const matchesClass = Boolean(
          !m.batchId &&
            !m.courseId &&
            m.classLevel.trim().toLowerCase() === student.currentClass.trim().toLowerCase()
        );
        if (!matchesBatch && !matchesCourse && !matchesClass) {
          return NextResponse.json(
            { error: 'You are not authorized to access this study material.' },
            { status: 403 }
          );
        }
      }
      if (!m.fileContentBase64) {
        return NextResponse.json({ error: 'No file attached to this study material.' }, { status: 404 });
      }
      return NextResponse.json({
        fileName: m.fileName,
        fileMime: m.fileMime,
        dataUri: normalizeDataUri(m.fileContentBase64, m.fileMime),
      });
    }

    // 2. Assignment Attachment
    if (type === 'assignment') {
      const rows = await db.select().from(assignments).where(eq(assignments.id, id)).limit(1);
      if (rows.length === 0) {
        return NextResponse.json({ error: 'Assignment not found.' }, { status: 404 });
      }
      const hw = rows[0];
      if (!isStaff && !batchIds.includes(hw.batchId)) {
        return NextResponse.json(
          { error: 'You are not enrolled in the batch for this assignment.' },
          { status: 403 }
        );
      }
      if (!hw.attachmentData || !hw.attachmentName) {
        return NextResponse.json({ error: 'No attachment found for this assignment.' }, { status: 404 });
      }
      const inferredMime = hw.attachmentData.startsWith('data:')
        ? hw.attachmentData.slice(5, hw.attachmentData.indexOf(';')) || 'application/pdf'
        : 'application/pdf';
      return NextResponse.json({
        fileName: hw.attachmentName,
        fileMime: inferredMime,
        dataUri: normalizeDataUri(hw.attachmentData, inferredMime),
      });
    }

    // 3. Student's Own Homework Submission Attachment
    if (type === 'submission') {
      const rows = await db
        .select()
        .from(assignmentSubmissions)
        .where(eq(assignmentSubmissions.id, id))
        .limit(1);
      if (rows.length === 0) {
        return NextResponse.json({ error: 'Submission not found.' }, { status: 404 });
      }
      const sub = rows[0];
      if (!isStaff && (!student || sub.studentId !== student.id)) {
        return NextResponse.json(
          { error: 'You can only access your own homework submissions.' },
          { status: 403 }
        );
      }
      if (!sub.attachmentData || !sub.attachmentName) {
        return NextResponse.json({ error: 'No file attached to this submission.' }, { status: 404 });
      }
      const mime = sub.attachmentMime || 'application/pdf';
      return NextResponse.json({
        fileName: sub.attachmentName,
        fileMime: mime,
        dataUri: normalizeDataUri(sub.attachmentData, mime),
      });
    }

    // 4. Announcement PDF Attachment
    if (type === 'announcement') {
      const rows = await db
        .select()
        .from(announcements)
        .where(eq(announcements.id, id))
        .limit(1);
      if (rows.length === 0) {
        return NextResponse.json({ error: 'Announcement not found.' }, { status: 404 });
      }
      const ann = rows[0];
      if (!isStaff) {
        const roleOk = ann.targetRole === 'all' || ann.targetRole === 'student';
        const batchOk = !ann.batchId || batchIds.includes(ann.batchId);
        if (!roleOk || !batchOk) {
          return NextResponse.json(
            { error: 'You are not authorized to access this announcement attachment.' },
            { status: 403 }
          );
        }
      }
      if (!ann.attachmentData || !ann.attachmentName) {
        return NextResponse.json({ error: 'No attachment available.' }, { status: 404 });
      }
      const mime = ann.attachmentMime || 'application/pdf';
      return NextResponse.json({
        fileName: ann.attachmentName,
        fileMime: mime,
        dataUri: normalizeDataUri(ann.attachmentData, mime),
      });
    }

    return NextResponse.json({ error: 'Unsupported file type.' }, { status: 400 });
  } catch (error) {
    console.error('Secure student file download failed:', error);
    return NextResponse.json({ error: 'Unable to retrieve file.' }, { status: 500 });
  }
}
