import { eq } from 'drizzle-orm';
import { db } from '@/src/db/index.ts';
import { systemSettings } from '@/src/db/schema.ts';

export type OtpIdentity =
  | { kind: 'student'; id: number }
  | { kind: 'user'; id: number; role: string };

export interface StoredOtpChallenge {
  otpHash: string;
  phoneNormalized: string;
  issuedAt: number;
  expiresAt: number;
  attempts: number;
  maxAttempts: number;
  consumedAt: number | null;
  identity: OtpIdentity;
}

export function otpChallengeKey(phoneNormalized: string): string {
  return `otp_challenge:${phoneNormalized}`;
}

export async function readOtpChallenge(
  phoneNormalized: string
): Promise<StoredOtpChallenge | null> {
  const rows = await db
    .select()
    .from(systemSettings)
    .where(eq(systemSettings.key, otpChallengeKey(phoneNormalized)))
    .limit(1);
  if (rows.length === 0) return null;
  const value = rows[0].value as unknown as StoredOtpChallenge | undefined;
  if (!value || typeof value.otpHash !== 'string') return null;
  return value;
}

export async function writeOtpChallenge(challenge: StoredOtpChallenge): Promise<void> {
  await db
    .insert(systemSettings)
    .values({
      key: otpChallengeKey(challenge.phoneNormalized),
      value: challenge as unknown as Record<string, unknown>,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        value: challenge as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      },
    });
}
