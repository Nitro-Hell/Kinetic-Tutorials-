import { NextResponse } from 'next/server';
import { getSmsProvider } from '@/src/lib/sms.ts';

/**
 * Read-only check for portal SMS OTP settings.
 *
 * Reports which SMS environment variables the running server can read.
 * It never returns a value: only a length and a few safe flags.
 * No database access and no text message is sent.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SMS_VARIABLES = [
  'SENT_API_KEY',
  'SENT_TEMPLATE_ID',
  'SENT_TEMPLATE_NAME',
  'SENT_TEMPLATE_CODE_PARAM',
  'SENT_SANDBOX',
  'SMS_PROVIDER_URL',
  'SMS_PROVIDER_API_KEY',
] as const;

const PLACEHOLDER_PREFIX = /^(MY_|YOUR_|PLACEHOLDER|REPLACE|TEST_)/i;

function inspect(name: string) {
  const raw = process.env[name] ?? '';
  const unquoted = raw.replace(/^"|"$/g, '');
  // readEnv() in sms.ts strips one pair of surrounding quotes, then trims the ends.
  const cleaned = unquoted.trim();
  return {
    name,
    set: raw.length > 0,
    length: cleaned.length,
    wrappedInQuotes: raw !== unquoted,
    hasEdgeWhitespace: raw !== raw.trim(),
    looksPlaceholder: cleaned.length > 0 && PLACEHOLDER_PREFIX.test(cleaned),
  };
}

export async function GET() {
  const variables = SMS_VARIABLES.map(inspect);
  const byName = new Map(variables.map((v) => [v.name, v]));

  const hasKey = (byName.get('SENT_API_KEY')?.length ?? 0) >= 8;
  const hasTemplate =
    (byName.get('SENT_TEMPLATE_ID')?.length ?? 0) > 0 ||
    (byName.get('SENT_TEMPLATE_NAME')?.length ?? 0) > 0;
  const sandbox = (process.env.SENT_SANDBOX || '').trim().toLowerCase() === 'true';

  const hints: string[] = [];
  if (!byName.get('SENT_API_KEY')?.set) {
    hints.push('SENT_API_KEY is not set in this deployment environment.');
  } else if (!hasKey) {
    hints.push('SENT_API_KEY is shorter than 8 characters, so the server ignores it.');
  } else if (byName.get('SENT_API_KEY')?.looksPlaceholder) {
    hints.push('SENT_API_KEY starts like a placeholder, so the server ignores it.');
  }
  if (!hasTemplate) {
    hints.push('Set SENT_TEMPLATE_ID (or SENT_TEMPLATE_NAME) from the Sent dashboard.');
  }
  if (sandbox) {
    hints.push('SENT_SANDBOX is "true", so Sent only simulates the send.');
  }
  if (variables.some((v) => v.hasEdgeWhitespace)) {
    hints.push('Some values have spaces at the start or end. Remove them.');
  }

  return NextResponse.json(
    {
      ok: true,
      serverTime: new Date().toISOString(),
      deployment: {
        vercelEnv: process.env.VERCEL_ENV || null,
        commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || null,
      },
      smsProvider: getSmsProvider(),
      // "preview" means the login page shows the code on screen.
      otpDeliveryMode: getSmsProvider() ? 'sms' : 'preview',
      templateCodeParam: (process.env.SENT_TEMPLATE_CODE_PARAM || '').trim() || 'var_1',
      variables,
      hints,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
