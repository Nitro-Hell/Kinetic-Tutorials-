/**
 * SMS delivery for portal OTP codes.
 *
 * Primary provider: Sent (https://sent.dm) - POST https://api.sent.dm/v3/messages
 *   SENT_API_KEY                  API key from the Sent dashboard
 *   SENT_TEMPLATE_ID              Approved OTP template ID (or SENT_TEMPLATE_NAME)
 *   SENT_TEMPLATE_NAME            Template name, used when SENT_TEMPLATE_ID is empty
 *   SENT_TEMPLATE_CODE_PARAM      Template variable that carries the code (default: var_1)
 *   SENT_SANDBOX                  "true" simulates the send without delivering
 *
 * Fallback: a generic HTTPS gateway that accepts a JSON POST
 *   SMS_PROVIDER_URL, SMS_PROVIDER_API_KEY
 *
 * When neither is configured the caller shows the code on screen (preview mode).
 */

export type SmsProvider = 'sent' | 'gateway';

export type SmsSendResult =
  | { ok: true; provider: SmsProvider }
  | { ok: false; provider: SmsProvider; error: string };

function readEnv(name: string): string {
  return (process.env[name] || '').replace(/^"|"$/g, '').trim();
}

function isRealSecret(value: string): boolean {
  return value.length >= 8 && !/^(MY_|YOUR_|PLACEHOLDER|REPLACE|TEST_)/i.test(value);
}

function hasSmsGateway(): boolean {
  const gatewayUrl = readEnv('SMS_PROVIDER_URL');
  return isRealSecret(readEnv('SMS_PROVIDER_API_KEY')) && gatewayUrl.startsWith('https://');
}

export function getSmsProvider(): SmsProvider | null {
  if (isRealSecret(readEnv('SENT_API_KEY'))) {
    if (readEnv('SENT_TEMPLATE_ID') || readEnv('SENT_TEMPLATE_NAME')) {
      return 'sent';
    }
  }
  if (hasSmsGateway()) return 'gateway';
  return null;
}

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

function inspectVariable(name: string) {
  const raw = process.env[name] ?? '';
  const unquoted = raw.replace(/^"|"$/g, '');
  // readEnv() strips one pair of surrounding quotes, then trims the ends.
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

/**
 * One check for the SMS settings, used by both the diagnostics route and the
 * login page. It returns names, lengths and safe flags, never a value.
 * `issues` says which setting the server cannot read; `hints` adds warnings.
 */
export function smsConfigReport() {
  const variables = SMS_VARIABLES.map(inspectVariable);
  const byName = new Map(variables.map((v) => [v.name, v]));
  const provider = getSmsProvider();

  const issues: string[] = [];
  if (!provider) {
    const key = byName.get('SENT_API_KEY');
    if (!key?.set) {
      issues.push('SENT_API_KEY is not set on the server');
    } else if (key.length < 8) {
      issues.push('SENT_API_KEY is shorter than 8 characters, so the server ignores it');
    } else if (key.looksPlaceholder) {
      issues.push('SENT_API_KEY starts like a placeholder, so the server ignores it');
    }
    const hasTemplate =
      (byName.get('SENT_TEMPLATE_ID')?.length ?? 0) > 0 ||
      (byName.get('SENT_TEMPLATE_NAME')?.length ?? 0) > 0;
    if (!hasTemplate) {
      issues.push('SENT_TEMPLATE_ID or SENT_TEMPLATE_NAME is not set on the server');
    }
  }

  const hints = [...issues];
  if ((process.env.SENT_SANDBOX || '').trim().toLowerCase() === 'true') {
    hints.push('SENT_SANDBOX is "true", so Sent only simulates the send.');
  }
  if (variables.some((v) => v.hasEdgeWhitespace)) {
    hints.push('Some values have spaces at the start or end. Remove them.');
  }

  return { provider, variables, issues, hints };
}

/** Names only, never values: shows why OTP delivery falls back to preview. */
export function smsConfigIssue(): string | null {
  const { issues } = smsConfigReport();
  return issues.length > 0 ? issues.join('; ') : null;
}

/** Keep a provider error short and free of control characters. */
export function safeErrorText(text: string): string {
  const clean = text.replace(/[\u0000-\u001F\u007F]+/g, ' ').replace(/\s+/g, ' ').trim();
  return clean.length > 200 ? `${clean.slice(0, 200)}…` : clean;
}

export function otpSmsText(code: string): string {
  return `Your Kinetic Tutorials portal verification code is ${code}. Valid for 5 minutes. Do not share this code.`;
}

async function sendWithSent(phoneDigits: string, code: string): Promise<SmsSendResult> {
  const apiKey = readEnv('SENT_API_KEY');
  const templateId = readEnv('SENT_TEMPLATE_ID');
  const templateName = readEnv('SENT_TEMPLATE_NAME');
  const codeParam = readEnv('SENT_TEMPLATE_CODE_PARAM') || 'var_1';

  const payload: Record<string, unknown> = {
    to: [`+91${phoneDigits}`],
    channel: ['sms'],
    template: {
      ...(templateId ? { id: templateId } : { name: templateName }),
      parameters: { [codeParam]: code },
    },
  };
  if (readEnv('SENT_SANDBOX').toLowerCase() === 'true') {
    payload.sandbox = true;
  }

  try {
    const res = await fetch('https://api.sent.dm/v3/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as
        | { error?: { message?: string; code?: string } }
        | null;
      const reason = body?.error?.message || body?.error?.code || `HTTP ${res.status}`;
      return { ok: false, provider: 'sent', error: reason };
    }

    const body = (await res.json().catch(() => null)) as
      | { success?: boolean; data?: { recipients?: Array<{ message_id?: string }> } }
      | null;
    if (body && body.success === false) {
      return { ok: false, provider: 'sent', error: 'Sent did not accept the message.' };
    }
    if (!body?.data?.recipients?.[0]?.message_id) {
      return { ok: false, provider: 'sent', error: 'Sent returned no message id.' };
    }
    return { ok: true, provider: 'sent' };
  } catch {
    // The caller logs one line for every failed send.
    return { ok: false, provider: 'sent', error: 'SMS service unreachable.' };
  }
}

async function sendWithGateway(phoneDigits: string, code: string): Promise<SmsSendResult> {
  const apiKey = readEnv('SMS_PROVIDER_API_KEY');
  const url = readEnv('SMS_PROVIDER_URL');

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        to: `+91${phoneDigits}`,
        message: otpSmsText(code),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      return { ok: false, provider: 'gateway', error: `HTTP ${res.status}` };
    }
    return { ok: true, provider: 'gateway' };
  } catch {
    return { ok: false, provider: 'gateway', error: 'SMS service unreachable.' };
  }
}

export async function sendOtpSms(phoneDigits: string, code: string): Promise<SmsSendResult | null> {
  const provider = getSmsProvider();
  if (!provider) return null;
  if (provider === 'sent') return sendWithSent(phoneDigits, code);
  return sendWithGateway(phoneDigits, code);
}
