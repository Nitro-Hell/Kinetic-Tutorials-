import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, isDatabaseConfigured, isDatabaseConnectionError } from '@/src/db/index.ts';
import { users } from '@/src/db/schema.ts';
import {
  authenticateRequest,
  checkRateLimit,
  createSessionToken,
  getClientIp,
  hashPassword,
  recordAuditLog,
  verifyPassword,
} from '@/src/lib/auth-server.ts';

const loginSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(6).max(128),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(6).max(128).optional(),
  newPassword: z.string().min(8).max(128),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!checkRateLimit(`login:${ip}`, 15, 60_000)) {
    return NextResponse.json(
      { error: 'Too many login attempts. Please wait one minute and try again.' },
      { status: 429 }
    );
  }

  try {
    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        {
          error:
            'Database is not configured on this deployment. Add DATABASE_URL (or SQL_HOST, SQL_DB_NAME, SQL_USER, SQL_PASSWORD) in your hosting environment variables.',
        },
        { status: 503 }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Please enter a valid email and password.' }, { status: 400 });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const user = rows[0];
    if (!user.isActive) {
      return NextResponse.json({ error: 'Account is deactivated. Contact institute administration.' }, { status: 403 });
    }
    if (!user.passwordHash) {
      return NextResponse.json(
        {
          error:
            'This account uses Google Sign-In and has no password set yet. Sign in with Google first, then set a password from your portal settings.',
        },
        { status: 401 }
      );
    }
    if (!verifyPassword(parsed.data.password, user.passwordHash)) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const token = createSessionToken({
      uid: user.uid,
      email: user.email,
      role: user.role,
    });

    const preferredLanguage = user.preferredLanguage === 'hi' ? 'hi' : 'en';

    const isMainContentTeacher = user.role === 'teacher' && Boolean(user.isMainContentTeacher);

    await recordAuditLog(
      {
        id: user.id,
        uid: user.uid,
        email: user.email,
        fullName: user.fullName,
        role: user.role as 'super_admin' | 'admin' | 'teacher' | 'student' | 'parent',
        permissions: user.permissions ?? [],
        preferredLanguage,
        isMainContentTeacher,
      },
      'EMAIL_LOGIN',
      'user',
      user.id
    );

    return NextResponse.json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        permissions: user.permissions ?? [],
        preferredLanguage,
        isMainContentTeacher,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    if (isDatabaseConnectionError(error)) {
      return NextResponse.json(
        {
          error:
            'Unable to reach the PostgreSQL database from this deployment. Verify DATABASE_URL and ensure tables are migrated.',
        },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: 'Authentication service error.' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const body = await req.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'New password must be at least 8 characters.' }, { status: 400 });
    }

    const rows = await db.select().from(users).where(eq(users.id, authUser.id)).limit(1);
    if (rows.length === 0) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }
    const dbUser = rows[0];
    if (dbUser.passwordHash && parsed.data.currentPassword) {
      if (!verifyPassword(parsed.data.currentPassword, dbUser.passwordHash)) {
        return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
      }
    }

    const nextHash = hashPassword(parsed.data.newPassword);
    await db
      .update(users)
      .set({ passwordHash: nextHash, updatedAt: new Date() })
      .where(eq(users.id, authUser.id));

    await recordAuditLog(authUser, 'PASSWORD_UPDATED', 'user', authUser.id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Password update error:', error);
    return NextResponse.json({ error: 'Unable to update password.' }, { status: 500 });
  }
}
