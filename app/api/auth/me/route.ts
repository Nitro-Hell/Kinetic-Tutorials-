import { NextRequest, NextResponse } from 'next/server';
import { eq, inArray } from 'drizzle-orm';
import { authenticateRequest } from '@/src/lib/auth-server.ts';
import { db, isDatabaseConfigured, isDatabaseConnectionError } from '@/src/db/index.ts';
import { parents, parentStudents, students, teachers } from '@/src/db/schema.ts';

export async function GET(req: NextRequest) {
  try {
    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        {
          error:
            'Database is not configured on this deployment. Add DATABASE_URL in your hosting environment variables.',
        },
        { status: 503 }
      );
    }

    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let teacherProfile = null;
    let studentProfile = null;
    let parentProfile = null;
    let linkedStudents: Array<typeof students.$inferSelect> = [];

    if (authUser.role === 'teacher') {
      const rows = await db.select().from(teachers).where(eq(teachers.userId, authUser.id)).limit(1);
      teacherProfile = rows[0] ?? null;
    } else if (authUser.role === 'student') {
      const rows = await db.select().from(students).where(eq(students.userId, authUser.id)).limit(1);
      studentProfile = rows[0] ?? null;
    } else if (authUser.role === 'parent') {
      const pRows = await db.select().from(parents).where(eq(parents.userId, authUser.id)).limit(1);
      parentProfile = pRows[0] ?? null;
      if (parentProfile) {
        const links = await db
          .select()
          .from(parentStudents)
          .where(eq(parentStudents.parentId, parentProfile.id));
        const studentIds = links.map((l) => l.studentId);
        if (studentIds.length > 0) {
          linkedStudents = await db.select().from(students).where(inArray(students.id, studentIds));
        }
      }
    }

    return NextResponse.json({
      user: authUser,
      teacherProfile,
      studentProfile,
      parentProfile,
      linkedStudents,
    });
  } catch (error) {
    console.error('Auth me lookup failed:', error);
    if (isDatabaseConnectionError(error)) {
      return NextResponse.json(
        { error: 'Unable to reach the PostgreSQL database from this deployment.' },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: 'Failed to load account profile.' }, { status: 500 });
  }
}
