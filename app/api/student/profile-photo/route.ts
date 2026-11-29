import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/src/db/index.ts';
import { students } from '@/src/db/schema.ts';
import { authenticateRequest, recordAuditLog } from '@/src/lib/auth-server.ts';
import { getAuthenticatedStudent, validateProfilePhoto } from '@/src/lib/student-helpers.ts';

const photoUploadSchema = z.object({
  mime: z.string().min(3).max(40),
  data: z.string().min(20),
});

export async function POST(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (authUser.role !== 'student') {
      return NextResponse.json({ error: 'Only students can upload a student profile photo.' }, { status: 403 });
    }

    const student = await getAuthenticatedStudent(authUser);
    if (!student) {
      return NextResponse.json({ error: 'Active student profile not found.' }, { status: 404 });
    }

    const body = await req.json();
    const parsed = photoUploadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Please select a valid image file.' }, { status: 400 });
    }

    const check = validateProfilePhoto(parsed.data.mime, parsed.data.data);
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    const now = new Date();
    await db
      .update(students)
      .set({
        pendingPhotoData: check.dataUri,
        pendingPhotoMime: check.mime,
        photoStatus: 'Pending',
        photoRejectionReason: null,
        photoSubmittedAt: now,
      })
      .where(eq(students.id, student.id));

    await recordAuditLog(authUser, 'STUDENT_PHOTO_SUBMITTED', 'student', student.id, {
      sizeBytes: check.sizeBytes,
      mime: check.mime,
    });

    return NextResponse.json({
      success: true,
      photoStatus: 'Pending',
      pendingPhotoData: check.dataUri,
      photoSubmittedAt: now.toISOString(),
    });
  } catch (error) {
    console.error('Student photo upload failed:', error);
    return NextResponse.json(
      { error: 'Unable to upload profile photograph. Please try again.' },
      { status: 500 }
    );
  }
}
