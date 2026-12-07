import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { verifyFirebaseIdToken } from './firebase-admin.ts';
import { db } from '../db/index.ts';
import { auditLogs, users } from '../db/schema.ts';

export type UserRole = 'super_admin' | 'admin' | 'teacher' | 'student' | 'parent';

export const ALL_ADMIN_PERMISSIONS = [
  'admissions',
  'students',
  'fees',
  'attendance',
  'batches',
  'examinations',
  'communication',
  'reports',
  'website_content',
] as const;

export type AdminPermission = (typeof ALL_ADMIN_PERMISSIONS)[number];

export const MATERIAL_CATEGORIES = [
  'Teacher Notes',
  'Institute PDFs',
  'Worksheets',
] as const;

export type MaterialCategory = (typeof MATERIAL_CATEGORIES)[number];

export function normalizeMaterialCategory(raw?: string | null): MaterialCategory {
  const val = (raw ?? '').trim().toLowerCase();
  if (val === 'teacher notes' || val === 'pdf notes' || val === 'notes') {
    return 'Teacher Notes';
  }
  if (val === 'worksheets' || val === 'worksheet' || val === 'practice worksheet') {
    return 'Worksheets';
  }
  if (
    val === 'institute pdfs' ||
    val === 'institute pdf' ||
    val === 'question paper' ||
    val === 'reference' ||
    val === 'revision'
  ) {
    return 'Institute PDFs';
  }
  return 'Teacher Notes';
}

export interface AuthUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  permissions: string[];
  preferredLanguage: 'en' | 'hi';
  isMainContentTeacher: boolean;
}

export function getOwnerEmails(): string[] {
  const configured = [process.env.OWNER_EMAIL, process.env.OWNER_EMAILS]
    .filter(Boolean)
    .join(',')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (configured.length > 0) {
    return Array.from(new Set(configured));
  }
  return ['anju00754@gmail.com'];
}

// Ephemeral fallback signing key when AUTH_SESSION_SECRET is unset
declare global {
  var _kineticSessionSecret: string | undefined;
  var _kineticRateLimits: Map<string, { count: number; resetAt: number }> | undefined;
}

function getSessionSecret(): string {
  if (process.env.AUTH_SESSION_SECRET && process.env.AUTH_SESSION_SECRET.length >= 16) {
    return process.env.AUTH_SESSION_SECRET;
  }
  const envSeed =
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    (process.env.SQL_PASSWORD && process.env.SQL_HOST
      ? `${process.env.SQL_HOST}:${process.env.SQL_DB_NAME || ''}:${process.env.SQL_PASSWORD}`
      : '');
  if (envSeed) {
    return crypto.createHash('sha256').update(`kt-session:${envSeed}`).digest('hex');
  }
  if (!global._kineticSessionSecret) {
    global._kineticSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return global._kineticSessionSecret;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function createSessionToken(payload: { uid: string; email: string; role: string }): string {
  const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 24; // 24 hours
  const body = Buffer.from(JSON.stringify({ ...payload, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(body).digest('base64url');
  return `kt.${body}.${sig}`;
}

export function verifySessionToken(token: string): { uid: string; email: string; role: string } | null {
  if (!token.startsWith('kt.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as {
      uid: string;
      email: string;
      role: string;
      exp: number;
    };
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return { uid: decoded.uid, email: decoded.email, role: decoded.role };
  } catch {
    return null;
  }
}

export async function getOrCreateFirebaseUser(uid: string, email: string, name?: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const isOwner = getOwnerEmails().includes(normalizedEmail);

  // Check if user exists by email first (handles pre-created teacher/student/parent accounts)
  const existingByEmail = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existingByEmail.length > 0) {
    const existing = existingByEmail[0];
    if (existing.uid !== uid || (isOwner && existing.role !== 'super_admin')) {
      const updated = await db
        .update(users)
        .set({
          uid,
          role: isOwner ? 'super_admin' : existing.role,
          permissions: isOwner ? [...ALL_ADMIN_PERMISSIONS] : existing.permissions,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existing.id))
        .returning();
      return updated[0];
    }
    return existing;
  }

  const defaultRole: UserRole = isOwner ? 'super_admin' : 'student';
  const defaultPerms = isOwner ? [...ALL_ADMIN_PERMISSIONS] : [];

  const inserted = await db
    .insert(users)
    .values({
      uid,
      email: normalizedEmail,
      fullName: name || normalizedEmail.split('@')[0],
      role: defaultRole,
      permissions: defaultPerms,
      isActive: true,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email: normalizedEmail,
        updatedAt: new Date(),
      },
    })
    .returning();

  return inserted[0];
}

export async function authenticateRequest(req: NextRequest): Promise<AuthUser | null> {
  const authHeader = req.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  // 1. Check custom signed session token (for email/password auth)
  if (token.startsWith('kt.')) {
    const payload = verifySessionToken(token);
    if (!payload) return null;
    try {
      const rows = await db.select().from(users).where(eq(users.uid, payload.uid)).limit(1);
      if (rows.length === 0 || !rows[0].isActive) return null;
      const u = rows[0];
      return {
        id: u.id,
        uid: u.uid,
        email: u.email,
        fullName: u.fullName,
        role: u.role as UserRole,
        permissions: u.permissions ?? [],
        preferredLanguage: u.preferredLanguage === 'hi' ? 'hi' : 'en',
        isMainContentTeacher: u.role === 'teacher' && Boolean(u.isMainContentTeacher),
      };
    } catch (error) {
      console.error('Session lookup failed:', error);
      return null;
    }
  }

  // 2. Verify Firebase ID Token
  try {
    const decoded = await verifyFirebaseIdToken(token);
    const email = decoded.email || `${decoded.uid}@kinetic.local`;
    const dbUser = await getOrCreateFirebaseUser(decoded.uid, email, decoded.name);
    if (!dbUser || !dbUser.isActive) return null;
    return {
      id: dbUser.id,
      uid: dbUser.uid,
      email: dbUser.email,
      fullName: dbUser.fullName,
      role: dbUser.role as UserRole,
      permissions: dbUser.permissions ?? [],
      preferredLanguage: dbUser.preferredLanguage === 'hi' ? 'hi' : 'en',
      isMainContentTeacher: dbUser.role === 'teacher' && Boolean(dbUser.isMainContentTeacher),
    };
  } catch (error) {
    console.error('Firebase token verification failed:', error);
    return null;
  }
}

export function hasRole(user: AuthUser, allowed: UserRole[]): boolean {
  return allowed.includes(user.role);
}

export function hasAdminPermission(user: AuthUser, permission: AdminPermission): boolean {
  if (user.role === 'super_admin') return true;
  if (user.role === 'admin') {
    return user.permissions.includes(permission);
  }
  return false;
}

/**
 * Centralized CMS RBAC: ONLY the designated Main Content Teacher and Admin / Super Admin
 * are permitted to upload, publish, edit, replace, or delete educational content.
 */
export function canManageEducationalContent(user: AuthUser): boolean {
  if (user.role === 'super_admin' || user.role === 'admin') return true;
  if (user.role === 'teacher' && user.isMainContentTeacher) return true;
  return false;
}

export async function recordAuditLog(
  actor: AuthUser,
  action: string,
  entityType: string,
  entityId?: string | number,
  details?: Record<string, unknown>
) {
  try {
    await db.insert(auditLogs).values({
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action,
      entityType,
      entityId: entityId !== undefined ? String(entityId) : null,
      details: details ?? {},
    });
  } catch (error) {
    console.error('Failed to write audit log:', error);
  }
}

export function checkRateLimit(key: string, maxRequests = 30, windowMs = 60_000): boolean {
  if (!global._kineticRateLimits) {
    global._kineticRateLimits = new Map();
  }
  const now = Date.now();
  const entry = global._kineticRateLimits.get(key);
  if (!entry || entry.resetAt < now) {
    global._kineticRateLimits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

export function getClientIp(req: NextRequest): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

export function validateUploadedFile(
  fileName?: string | null,
  mime?: string | null,
  base64Data?: string | null,
  maxBytes = 4 * 1024 * 1024
): { ok: true; sanitizedName: string; sizeBytes: number } | { ok: false; error: string } {
  if (!fileName || !base64Data) {
    return { ok: true, sanitizedName: '', sizeBytes: 0 };
  }
  const allowedMimes = [
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'text/plain',
  ];
  if (mime && !allowedMimes.includes(mime)) {
    return { ok: false, error: 'Unsupported file type. Only PDF, PNG, JPG, WEBP, and TXT files are permitted.' };
  }
  const cleanData = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
  const sizeBytes = Math.ceil((cleanData.length * 3) / 4);
  if (sizeBytes > maxBytes) {
    return { ok: false, error: `File exceeds maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB.` };
  }
  const sanitizedName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  return { ok: true, sanitizedName, sizeBytes };
}

/**
 * Strict validator for Centralized Content Management uploads (PDF, JPG/JPEG, PNG)
 * enforcing MIME allow-list, size ceiling, and binary magic-byte header verification.
 */
export function validateEducationalFile(
  fileName: string,
  mime: string,
  base64Data: string,
  maxBytes = 4 * 1024 * 1024
):
  | { ok: true; sanitizedName: string; mime: string; dataUri: string; sizeBytes: number }
  | { ok: false; error: string } {
  const normalizedMime = mime === 'image/jpg' ? 'image/jpeg' : mime.trim().toLowerCase();
  const allowedMimes = ['application/pdf', 'image/jpeg', 'image/png'];
  if (!allowedMimes.includes(normalizedMime)) {
    return {
      ok: false,
      error: 'Unsupported file format. Only PDF, JPG, JPEG, and PNG files are allowed.',
    };
  }

  const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
  if (!cleanBase64 || cleanBase64.trim().length < 4) {
    return { ok: false, error: 'Uploaded file payload is empty.' };
  }

  const buffer = Buffer.from(cleanBase64, 'base64');
  if (buffer.length === 0) {
    return { ok: false, error: 'Uploaded file could not be decoded.' };
  }
  if (buffer.length > maxBytes) {
    return {
      ok: false,
      error: `File "${fileName}" exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB maximum limit.`,
    };
  }

  // Binary magic-byte header check to block spoofed extensions/MIME types
  if (normalizedMime === 'application/pdf') {
    if (buffer.length < 4 || buffer.subarray(0, 4).toString('ascii') !== '%PDF') {
      return { ok: false, error: `File "${fileName}" is not a valid PDF document.` };
    }
  } else if (normalizedMime === 'image/jpeg') {
    if (buffer.length < 3 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
      return { ok: false, error: `File "${fileName}" is not a valid JPG/JPEG image.` };
    }
  } else if (normalizedMime === 'image/png') {
    if (
      buffer.length < 4 ||
      buffer[0] !== 0x89 ||
      buffer[1] !== 0x50 ||
      buffer[2] !== 0x4e ||
      buffer[3] !== 0x47
    ) {
      return { ok: false, error: `File "${fileName}" is not a valid PNG image.` };
    }
  }

  const sanitizedName =
    fileName.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '').slice(0, 120) || 'material-file';
  return {
    ok: true,
    sanitizedName,
    mime: normalizedMime,
    dataUri: `data:${normalizedMime};base64,${cleanBase64}`,
    sizeBytes: buffer.length,
  };
}

export function generateApplicationCredentials() {
  const randomHex = crypto.randomBytes(4).toString('hex').toUpperCase();
  const referenceCode = `KT-2026-${randomHex}`;
  const trackingPin = String(crypto.randomInt(100000, 999999));
  return { referenceCode, trackingPin };
}

export function computeGrade(percentageFloat: number): string {
  if (percentageFloat >= 90) return 'A+';
  if (percentageFloat >= 80) return 'A';
  if (percentageFloat >= 70) return 'B+';
  if (percentageFloat >= 60) return 'B';
  if (percentageFloat >= 50) return 'C';
  if (percentageFloat >= 35) return 'D';
  return 'F';
}
