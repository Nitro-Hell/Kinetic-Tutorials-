import { NextResponse } from 'next/server';
import { smsConfigReport } from '@/src/lib/sms.ts';

/**
 * Read-only check for portal SMS OTP settings.
 *
 * Reports which SMS environment variables the running server can read.
 * It never returns a value: only a length and a few safe flags.
 * No database access and no text message is sent.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const { provider, variables, hints } = smsConfigReport();

  return NextResponse.json(
    {
      ok: true,
      serverTime: new Date().toISOString(),
      deployment: {
        vercelEnv: process.env.VERCEL_ENV || null,
        commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || null,
      },
      smsProvider: provider,
      // "preview" means the login page shows the code on screen.
      otpDeliveryMode: provider ? 'sms' : 'preview',
      templateCodeParam: (process.env.SENT_TEMPLATE_CODE_PARAM || '').trim() || 'var_1',
      variables,
      hints,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
