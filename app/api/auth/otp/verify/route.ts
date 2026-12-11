import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, isDatabaseConfigured, isDatabaseConnectionError } from '@/src/db/index.ts';
import { students, users } from '@/src/db/schema.ts';
import {
  checkRateLimit,
  createSessionToken,
  getClientIp,
  recordAuditLog,
  verifyPassword,
} from '@/src/lib/auth-server.ts';
import { normalizePhone } from '@/src/lib/student-helpers.ts';
import { readOtpChallenge, writeOtpChallenge } from '@/src/lib/otp.ts';

const otpVerifySchema = z.object({
  phone: z.string().min(10).max(20),
  otp: z.string().regex(/^\d{6}$/, 'Enter the 6-digit verification code.'),
});

export async function POST(req: NextRequest) {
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

    const ip = getClientIp(req);
    if (!checkRateLimit(`otp_verify_ip:${ip}`, 20, 15 * 60_000)) {
      return NextResponse.json(
        { error: 'Too many verification attempts. Please try again later.' },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = otpVerifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Enter a valid mobile number and 6-digit OTP.' },
        { status: 400 }
      );
    }

    const phoneNorm = normalizePhone(parsed.data.phone);
    if (phoneNorm.length !== 10) {
      return NextResponse.json({ error: 'Invalid mobile number.' }, { status: 400 });
    }

    if (!checkRateLimit(`otp_verify_phone:${phoneNorm}`, 10, 15 * 60_000)) {
      return NextResponse.json(
        { error: 'Too many failed verification attempts for this number. Please wait 15 minutes.' },
        { status: 429 }
      );
    }

    const challenge = await readOtpChallenge(phoneNorm);
    if (!challenge || challenge.consumedAt) {
      return NextResponse.json(
        { error: 'No active OTP found. Please request a new verification code.' },
        { status: 400 }
      );
    }

    if (Number(challenge.expiresAt) < Date.now()) {
      return NextResponse.json(
        { error: 'This OTP has expired. Please request a new verification code.' },
        { status: 410 }
      );
    }

    if (challenge.attempts >= challenge.maxAttempts) {
      return NextResponse.json(
        { error: 'Maximum OTP attempts exceeded. Please request a fresh OTP.' },
        { status: 429 }
      );
    }

    const isMatch = verifyPassword(parsed.data.otp, challenge.otpHash);
    if (!isMatch) {
      const nextAttempts = challenge.attempts + 1;
      await writeOtpChallenge({ ...challenge, attempts: nextAttempts });
      const remaining = Math.max(0, challenge.maxAttempts - nextAttempts);
      return NextResponse.json(
        {
          error:
            remaining > 0
              ? `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
              : 'Maximum OTP attempts exceeded. Please request a fresh OTP.',
        },
        { status: 401 }
      );
    }

    // Consume the OTP immediately so it cannot be replayed
    await writeOtpChallenge({ ...challenge, consumedAt: Date.now() });

    if (challenge.identity.kind === 'student') {
      // Verify student is still registered and active
      const studentRows = await db
        .select()
        .from(students)
        .where(eq(students.id, challenge.identity.id))
        .limit(1);

      if (studentRows.length === 0 || studentRows[0].status !== 'Active') {
        return NextResponse.json(
          { error: 'Student account is not active.' },
          { status: 403 }
        );
      }
      const student = studentRows[0];

      // Resolve or provision linked student user record
      let account: typeof users.$inferSelect | undefined;

      if (student.userId) {
        const existing = await db
          .select()
          .from(users)
          .where(eq(users.id, student.userId))
          .limit(1);
        account = existing[0];
      }

      if (!account && student.email) {
        const existingByEmail = await db
          .select()
          .from(users)
          .where(eq(users.email, student.email.trim().toLowerCase()))
          .limit(1);
        if (existingByEmail.length > 0 && existingByEmail[0].role === 'student') {
          account = existingByEmail[0];
        }
      }

      if (!account) {
        const generatedEmail = (
          student.email?.trim().toLowerCase() || `student.${student.id}@kinetic.local`
        );
        const generatedUid = `student_otp_${student.id}_${phoneNorm.slice(-4)}`;
        const [created] = await db
          .insert(users)
          .values({
            uid: generatedUid,
            email: generatedEmail,
            phone: phoneNorm,
            fullName: student.fullName,
            role: 'student',
            permissions: [],
            preferredLanguage: 'en',
            isActive: true,
          })
          .onConflictDoUpdate({
            target: users.email,
            set: { phone: phoneNorm, updatedAt: new Date() },
          })
          .returning();
        account = created;
      }

      if (!account || !account.isActive || account.role !== 'student') {
        return NextResponse.json(
          { error: 'Unable to authorize student portal access for this account.' },
          { status: 403 }
        );
      }

      if (student.userId !== account.id) {
        await db
          .update(students)
          .set({ userId: account.id })
          .where(eq(students.id, student.id));
      }

      const token = createSessionToken({
        uid: account.uid,
        email: account.email,
        role: 'student',
      });

      await recordAuditLog(
        {
          id: account.id,
          uid: account.uid,
          email: account.email,
          fullName: account.fullName,
          role: 'student',
          permissions: [],
          preferredLanguage: account.preferredLanguage === 'hi' ? 'hi' : 'en',
          isMainContentTeacher: false,
        },
        'STUDENT_OTP_LOGIN',
        'student',
        student.id,
        { method: 'mobile_otp' }
      );

      return NextResponse.json({
        token,
        user: {
          id: account.id,
          uid: account.uid,
          email: account.email,
          fullName: student.fullName,
          role: 'student' as const,
          permissions: [],
          preferredLanguage: account.preferredLanguage === 'hi' ? 'hi' : 'en',
          isMainContentTeacher: false,
        },
      });
    }

    // Staff, owner, or parent portal account verified by mobile number
    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.id, challenge.identity.id))
      .limit(1);
    const account = userRows[0];

    if (!account || !account.isActive) {
      return NextResponse.json(
        { error: 'This portal account is not active.' },
        { status: 403 }
      );
    }

    const token = createSessionToken({
      uid: account.uid,
      email: account.email,
      role: account.role,
    });

    await recordAuditLog(
      {
        id: account.id,
        uid: account.uid,
        email: account.email,
        fullName: account.fullName,
        role: account.role as 'super_admin' | 'admin' | 'teacher' | 'student' | 'parent',
        permissions: account.permissions ?? [],
        preferredLanguage: account.preferredLanguage === 'hi' ? 'hi' : 'en',
        isMainContentTeacher: account.role === 'teacher' && Boolean(account.isMainContentTeacher),
      },
      'PORTAL_OTP_LOGIN',
      'user',
      account.id,
      { method: 'mobile_otp' }
    );

    return NextResponse.json({
      token,
      user: {
        id: account.id,
        uid: account.uid,
        email: account.email,
        fullName: account.fullName,
        role: account.role,
        permissions: account.permissions ?? [],
        preferredLanguage: account.preferredLanguage === 'hi' ? 'hi' : 'en',
        isMainContentTeacher: account.role === 'teacher' && Boolean(account.isMainContentTeacher),
      },
    });
  } catch (error) {
    console.error('OTP verify failed:', error);
    if (isDatabaseConnectionError(error)) {
      return NextResponse.json(
        { error: 'Unable to reach the PostgreSQL database from this deployment.' },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: 'Verification failed. Please try again.' },
      { status: 500 }
    );
  }
}
