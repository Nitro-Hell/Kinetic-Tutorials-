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

/**
 * Names only, never values: shows which SMS setting the server cannot read.
 * Used by the login page when OTP delivery falls back to on-screen preview.
 */
export function smsConfigIssue(): string | null {
  if (getSmsProvider()) return null;

  const issues: string[] = [];
  const key = readEnv('SENT_API_KEY');
  if (!key) {
    issues.push('SENT_API_KEY is not set on the server');
  } else if (!isRealSecret(key)) {
    issues.push('SENT_API_KEY is too short or looks like a placeholder');
  }
  if (!readEnv('SENT_TEMPLATE_ID') && !readEnv('SENT_TEMPLATE_NAME')) {
    issues.push('SENT_TEMPLATE_ID or SENT_TEMPLATE_NAME is not set on the server');
  }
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
      console.error('Sent SMS rejected:', res.status, reason);
      return { ok: false, provider: 'sent', error: reason };
    }

    const body = (await res.json().catch(() => null)) as
      | { success?: boolean; data?: { recipients?: Array<{ message_id?: string }> } }
      | null;
    if (body && body.success === false) {
      const reason = 'Sent did not accept the message.';
      console.error('Sent SMS not accepted:', JSON.stringify(body).slice(0, 500));
      return { ok: false, provider: 'sent', error: reason };
    }
    if (!body?.data?.recipients?.[0]?.message_id) {
      console.error('Sent SMS response had no message id:', JSON.stringify(body).slice(0, 500));
      return { ok: false, provider: 'sent', error: 'Sent returned no message id.' };
    }
    return { ok: true, provider: 'sent' };
  } catch (error) {
    console.error('Sent SMS dispatch failed:', error);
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
      console.error('SMS gateway returned non-OK status:', res.status);
      return { ok: false, provider: 'gateway', error: `HTTP ${res.status}` };
    }
    return { ok: true, provider: 'gateway' };
  } catch (error) {
    console.error('SMS gateway dispatch failed:', error);
    return { ok: false, provider: 'gateway', error: 'SMS service unreachable.' };
  }
}

export async function sendOtpSms(phoneDigits: string, code: string): Promise<SmsSendResult | null> {
  const provider = getSmsProvider();
  if (!provider) return null;
  if (provider === 'sent') return sendWithSent(phoneDigits, code);
  return sendWithGateway(phoneDigits, code);
}
