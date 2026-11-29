import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/src/db/index.ts';
import { admissions } from '@/src/db/schema.ts';
import { checkRateLimit, getClientIp } from '@/src/lib/auth-server.ts';

const trackSchema = z.object({
  referenceCode: z.string().min(6).max(40),
  verificationValue: z.string().min(4).max(20), // Tracking PIN or last 4 digits of registered phone
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!checkRateLimit(`track:${ip}`, 15, 60_000)) {
    return NextResponse.json(
      { error: 'Too many tracking requests. Please wait one minute.' },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = trackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Enter your Application Reference Code and Security PIN (or last 4 phone digits).' },
        { status: 400 }
      );
    }

    const code = parsed.data.referenceCode.trim().toUpperCase();
    const verify = parsed.data.verificationValue.trim();

    const rows = await db
      .select()
      .from(admissions)
      .where(eq(admissions.referenceCode, code))
      .limit(1);

    if (rows.length === 0) {
      return NextResponse.json(
        { error: 'Application not found or verification failed.' },
        { status: 404 }
      );
    }

    const app = rows[0];
    const phoneDigits = app.phone.replace(/\D/g, '');
    const last4 = phoneDigits.slice(-4);
    const pinMatch = app.trackingPin === verify;
    const phoneMatch = verify.length === 4 && verify === last4;

    if (!pinMatch && !phoneMatch) {
      return NextResponse.json(
        { error: 'Application not found or verification failed.' },
        { status: 404 }
      );
    }

    // Return ONLY non-sensitive application tracking fields (never private address/email/phone/documents)
    const maskedName = app.studentName
      .split(' ')
      .map((part) => (part.length > 2 ? `${part[0]}${'•'.repeat(Math.min(4, part.length - 1))}` : part))
      .join(' ');

    return NextResponse.json({
      application: {
        referenceCode: app.referenceCode,
        applicantMasked: maskedName,
        desiredCourse: app.desiredCourse,
        currentClass: app.currentClass,
        status: app.status,
        submittedAt: app.submittedAt,
        updatedAt: app.updatedAt,
        reviewHistory: (app.reviewHistory ?? []).map((item) => ({
          date: item.date,
          status: item.status,
          note: item.note,
        })),
      },
    });
  } catch (error) {
    console.error('Track admission failed:', error);
    return NextResponse.json({ error: 'Unable to check application status right now.' }, { status: 500 });
  }
}
