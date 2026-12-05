import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/src/db/index.ts';
import { teachers, users } from '@/src/db/schema.ts';
import { authenticateRequest, recordAuditLog } from '@/src/lib/auth-server.ts';

const assignSchema = z.object({
  teacherUserId: z.number().int().positive().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const isStaff =
      authUser.role === 'super_admin' ||
      authUser.role === 'admin' ||
      authUser.role === 'teacher';
    if (!isStaff) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const [currentRows, teacherUserRows, teacherProfiles] = await Promise.all([
      db
        .select({
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          phone: users.phone,
        })
        .from(users)
        .where(
          and(
            eq(users.role, 'teacher'),
            eq(users.isMainContentTeacher, true),
            eq(users.isActive, true)
          )
        )
        .limit(1),
      authUser.role === 'super_admin' || authUser.role === 'admin'
        ? db
            .select({
              id: users.id,
              fullName: users.fullName,
              email: users.email,
              phone: users.phone,
              isActive: users.isActive,
              isMainContentTeacher: users.isMainContentTeacher,
            })
            .from(users)
            .where(eq(users.role, 'teacher'))
            .orderBy(asc(users.fullName))
        : Promise.resolve([]),
      authUser.role === 'super_admin' || authUser.role === 'admin'
        ? db
            .select({
              id: teachers.id,
              userId: teachers.userId,
              subjects: teachers.subjects,
              classesTaught: teachers.classesTaught,
            })
            .from(teachers)
        : Promise.resolve([]),
    ]);

    const profileByUserId = new Map(
      teacherProfiles.filter((t) => t.userId !== null).map((t) => [t.userId!, t])
    );

    return NextResponse.json({
      mainContentTeacher: currentRows[0] ?? null,
      teacherAccounts: teacherUserRows.map((u) => {
        const prof = profileByUserId.get(u.id);
        return {
          ...u,
          subjects: prof?.subjects ?? [],
          classesTaught: prof?.classesTaught ?? [],
        };
      }),
    });
  } catch (error) {
    console.error('Main Content Teacher GET failed:', error);
    return NextResponse.json(
      { error: 'Unable to load Main Content Teacher designation.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser || (authUser.role !== 'super_admin' && authUser.role !== 'admin')) {
      return NextResponse.json(
        { error: 'Only Admin or Institute Owner can assign or change the Main Content Teacher.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = assignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Provide a valid teacher user ID or null to clear the designation.' },
        { status: 400 }
      );
    }

    const previousRows = await db
      .select({ id: users.id, fullName: users.fullName, email: users.email })
      .from(users)
      .where(eq(users.isMainContentTeacher, true));

    if (parsed.data.teacherUserId === null) {
      await db
        .update(users)
        .set({ isMainContentTeacher: false, updatedAt: new Date() })
        .where(eq(users.isMainContentTeacher, true));

      await recordAuditLog(authUser, 'MAIN_CONTENT_TEACHER_CLEARED', 'user', undefined, {
        previousTeacherIds: previousRows.map((r) => r.id),
      });

      return NextResponse.json({
        success: true,
        mainContentTeacher: null,
      });
    }

    const targetRows = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        role: users.role,
        isActive: users.isActive,
      })
      .from(users)
      .where(eq(users.id, parsed.data.teacherUserId))
      .limit(1);

    if (targetRows.length === 0) {
      return NextResponse.json({ error: 'Selected teacher account was not found.' }, { status: 404 });
    }

    const target = targetRows[0];
    if (target.role !== 'teacher') {
      return NextResponse.json(
        { error: 'Only an account with the Teacher role can be designated as Main Content Teacher.' },
        { status: 400 }
      );
    }
    if (!target.isActive) {
      return NextResponse.json(
        { error: 'Cannot assign an inactive teacher account as Main Content Teacher.' },
        { status: 400 }
      );
    }

    // Atomically enforce SINGLE Main Content Teacher across the entire institute
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ isMainContentTeacher: false, updatedAt: new Date() })
        .where(eq(users.isMainContentTeacher, true));

      await tx
        .update(users)
        .set({ isMainContentTeacher: true, updatedAt: new Date() })
        .where(eq(users.id, target.id));
    });

    await recordAuditLog(authUser, 'MAIN_CONTENT_TEACHER_ASSIGNED', 'user', target.id, {
      newTeacherEmail: target.email,
      newTeacherName: target.fullName,
      previousTeacherEmails: previousRows.map((r) => r.email),
    });

    return NextResponse.json({
      success: true,
      mainContentTeacher: {
        id: target.id,
        fullName: target.fullName,
        email: target.email,
        phone: target.phone,
      },
    });
  } catch (error) {
    console.error('Main Content Teacher POST failed:', error);
    return NextResponse.json(
      { error: 'Unable to update Main Content Teacher designation.' },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  return POST(req);
}
