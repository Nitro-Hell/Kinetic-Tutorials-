import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/src/db/index.ts';
import { studentNotifications } from '@/src/db/schema.ts';
import { authenticateRequest } from '@/src/lib/auth-server.ts';
import { getAuthenticatedStudent } from '@/src/lib/student-helpers.ts';

const patchNotificationSchema = z.object({
  id: z.number().int().positive().optional(),
  markAllRead: z.boolean().optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (authUser.role !== 'student') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const student = await getAuthenticatedStudent(authUser);
    if (!student) {
      return NextResponse.json({ error: 'Active student profile not found.' }, { status: 404 });
    }

    const body = await req.json();
    const parsed = patchNotificationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid notification payload.' }, { status: 400 });
    }

    if (parsed.data.markAllRead) {
      await db
        .update(studentNotifications)
        .set({ isRead: true })
        .where(eq(studentNotifications.studentId, student.id));
      return NextResponse.json({ success: true });
    }

    if (parsed.data.id) {
      await db
        .update(studentNotifications)
        .set({ isRead: true })
        .where(
          and(
            eq(studentNotifications.id, parsed.data.id),
            eq(studentNotifications.studentId, student.id)
          )
        );
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Provide notification id or markAllRead.' }, { status: 400 });
  } catch (error) {
    console.error('Update student notification failed:', error);
    return NextResponse.json({ error: 'Unable to update notification.' }, { status: 500 });
  }
}
