import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db, isDatabaseConfigured, isDatabaseConnectionError } from '@/src/db/index.ts';
import { students, users } from '@/src/db/schema.ts';
import { checkRateLimit, getClientIp, hashPassword } from '@/src/lib/auth-server.ts';
import { readOtpChallenge, writeOtpChallenge, type OtpIdentity } from '@/src/lib/otp.ts';
import { safeErrorText, sendOtpSms, smsConfigIssue } from '@/src/lib/sms.ts';
import { maskPhone, normalizePhone } from '@/src/lib/student-helpers.ts';

const otpRequestSchema = z.object({
  phone: z.string().min(10, 'Enter a valid 10-digit registered mobile number.').max(20),
});

const OTP_TTL_SECONDS = 300; // 5 minutes
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_ATTEMPTS = 5;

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
    if (!checkRateLimit(`otp_req_ip:${ip}`, 12, 15 * 60_000)) {
      return NextResponse.json(
        { error: 'Too many OTP requests from this network. Please try again in 15 minutes.' },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = otpRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please enter a valid 10-digit registered mobile number.' },
        { status: 400 }
      );
    }

    const phoneNorm = normalizePhone(parsed.data.phone);
    if (phoneNorm.length !== 10) {
      return NextResponse.json(
        { error: 'Please enter a valid 10-digit mobile number.' },
        { status: 400 }
      );
    }

    if (!checkRateLimit(`otp_req_phone:${phoneNorm}`, 5, 15 * 60_000)) {
      return NextResponse.json(
        { error: 'OTP request limit reached for this mobile number. Please wait 15 minutes.' },
        { status: 429 }
      );
    }

    // Enforce the 60-second resend cooldown
    const existing = await readOtpChallenge(phoneNorm);
    if (existing) {
      const elapsedSec = Math.floor((Date.now() - Number(existing.issuedAt)) / 1000);
      if (Number.isFinite(elapsedSec) && elapsedSec >= 0 && elapsedSec < RESEND_COOLDOWN_SECONDS) {
        const retryAfterSeconds = RESEND_COOLDOWN_SECONDS - elapsedSec;
        return NextResponse.json(
          {
            error: `Please wait ${retryAfterSeconds}s before requesting another OTP.`,
            retryAfterSeconds,
          },
          { status: 429 }
        );
      }
    }

    // Resolve the account that owns this mobile number:
    // 1. An active enrolled student record, or
    // 2. An active portal account (owner, admin, teacher, parent, student user) with this phone.
    let identity: OtpIdentity | null = null;

    const allStudents = await db.select().from(students);
    const matchedStudent = allStudents.find((s) => normalizePhone(s.phone) === phoneNorm);
    if (matchedStudent) {
      if (matchedStudent.status !== 'Active') {
        return NextResponse.json(
          {
            error:
              'Your student account is currently inactive. Please contact Kinetic Tutorials administration.',
          },
          { status: 403 }
        );
      }
      identity = { kind: 'student', id: matchedStudent.id };
    } else {
      const allUsers = await db.select().from(users);
      const matchedUser = allUsers.find(
        (u) => u.phone && normalizePhone(u.phone) === phoneNorm
      );
      if (matchedUser) {
        if (!matchedUser.isActive) {
          return NextResponse.json(
            {
              error:
                'This portal account is currently inactive. Please contact Kinetic Tutorials administration.',
            },
            { status: 403 }
          );
        }
        identity = { kind: 'user', id: matchedUser.id, role: matchedUser.role };
      }
    }

    if (!identity) {
      return NextResponse.json(
        {
          error:
            'This mobile number is not linked to any Kinetic Tutorials account. Please contact the institute office to register your number.',
        },
        { status: 404 }
      );
    }

    // Generate a cryptographically random 6-digit OTP and store a salted scrypt hash
    const otpCode = String(crypto.randomInt(100000, 1000000));
    const now = Date.now();
    await writeOtpChallenge({
      otpHash: hashPassword(otpCode),
      phoneNormalized: phoneNorm,
      issuedAt: now,
      expiresAt: now + OTP_TTL_SECONDS * 1000,
      attempts: 0,
      maxAttempts: MAX_ATTEMPTS,
      consumedAt: null,
      identity,
    });

    // Deliver by text message when an SMS provider is configured (Sent, or a generic gateway).
    const delivery = await sendOtpSms(phoneNorm, otpCode);

    if (delivery) {
      if (!delivery.ok) {
        console.error('OTP SMS delivery failed:', delivery.provider, delivery.error);
        return NextResponse.json(
          {
            error: 'Unable to send the SMS right now. Please try again shortly.',
            provider: delivery.provider,
            // Safe to show: the provider's reason only, with no key or code.
            smsError: safeErrorText(delivery.error),
          },
          { status: 502 }
        );
      }
      return NextResponse.json({
        success: true,
        maskedPhone: maskPhone(phoneNorm),
        expiresInSeconds: OTP_TTL_SECONDS,
        cooldownSeconds: RESEND_COOLDOWN_SECONDS,
        deliveryMode: 'sms',
        provider: delivery.provider,
      });
    }

    // Preview/sandbox delivery mode when SMS gateway credentials are not configured
    return NextResponse.json({
      success: true,
      maskedPhone: maskPhone(phoneNorm),
      expiresInSeconds: OTP_TTL_SECONDS,
      cooldownSeconds: RESEND_COOLDOWN_SECONDS,
      deliveryMode: 'preview',
      previewOtp: otpCode,
      // Names only, so the login page can show which SMS setting is missing.
      smsConfigIssue: smsConfigIssue(),
    });
  } catch (error) {
    console.error('OTP request failed:', error);
    if (isDatabaseConnectionError(error)) {
      return NextResponse.json(
        { error: 'Unable to reach the PostgreSQL database from this deployment.' },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: 'Unable to generate verification code. Please try again.' },
      { status: 500 }
    );
  }
}
