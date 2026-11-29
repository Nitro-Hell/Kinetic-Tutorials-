import { NextRequest, NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/src/db/index.ts';
import { admissions, students } from '@/src/db/schema.ts';
import {
  authenticateRequest,
  checkRateLimit,
  generateApplicationCredentials,
  getClientIp,
  hasAdminPermission,
  recordAuditLog,
  validateUploadedFile,
} from '@/src/lib/auth-server.ts';

const createAdmissionSchema = z.object({
  studentName: z.string().min(2).max(120),
  dateOfBirth: z.string().min(4).max(30),
  gender: z.enum(['Male', 'Female', 'Other']),
  parentName: z.string().min(2).max(120),
  phone: z.string().min(8).max(20),
  email: z.string().email().max(160).optional().or(z.literal('')),
  address: z.string().min(5).max(400),
  previousSchool: z.string().min(2).max(180),
  currentClass: z.string().min(1).max(60),
  desiredCourse: z.string().min(2).max(160),
  preferredSubjects: z.string().min(2).max(240),
  competitiveExam: z.string().max(120).optional().or(z.literal('')),
  additionalInfo: z.string().max(1000).optional().or(z.literal('')),
  documentName: z.string().max(160).optional().nullable(),
  documentMime: z.string().max(80).optional().nullable(),
  documentData: z.string().optional().nullable(),
});

const updateAdmissionSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(['Submitted', 'Under Review', 'Documents Required', 'Approved', 'Rejected', 'Enrolled']),
  internalNotes: z.string().max(1000).optional(),
  reviewNote: z.string().max(400).optional(),
  convertToStudent: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser || !hasAdminPermission(authUser, 'admissions')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const list = await db
      .select({
        id: admissions.id,
        referenceCode: admissions.referenceCode,
        studentName: admissions.studentName,
        dateOfBirth: admissions.dateOfBirth,
        gender: admissions.gender,
        parentName: admissions.parentName,
        phone: admissions.phone,
        email: admissions.email,
        address: admissions.address,
        previousSchool: admissions.previousSchool,
        currentClass: admissions.currentClass,
        desiredCourse: admissions.desiredCourse,
        preferredSubjects: admissions.preferredSubjects,
        competitiveExam: admissions.competitiveExam,
        additionalInfo: admissions.additionalInfo,
        documentName: admissions.documentName,
        status: admissions.status,
        assignedAdminId: admissions.assignedAdminId,
        internalNotes: admissions.internalNotes,
        reviewHistory: admissions.reviewHistory,
        submittedAt: admissions.submittedAt,
        updatedAt: admissions.updatedAt,
      })
      .from(admissions)
      .orderBy(desc(admissions.submittedAt));

    return NextResponse.json({ admissions: list });
  } catch (error) {
    console.error('Fetch admissions failed:', error);
    return NextResponse.json({ error: 'Failed to load admission records.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  if (!checkRateLimit(`admission:${ip}`, 10, 60_000)) {
    return NextResponse.json({ error: 'Too many submissions. Please wait a minute.' }, { status: 429 });
  }

  try {
    const body = await req.json();
    const parsed = createAdmissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please fill in all required fields accurately.', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const fileCheck = validateUploadedFile(
      parsed.data.documentName,
      parsed.data.documentMime,
      parsed.data.documentData
    );
    if (!fileCheck.ok) {
      return NextResponse.json({ error: fileCheck.error }, { status: 400 });
    }

    const { referenceCode, trackingPin } = generateApplicationCredentials();
    const nowIso = new Date().toISOString();

    const [created] = await db
      .insert(admissions)
      .values({
        referenceCode,
        trackingPin,
        studentName: parsed.data.studentName.trim(),
        dateOfBirth: parsed.data.dateOfBirth.trim(),
        gender: parsed.data.gender,
        parentName: parsed.data.parentName.trim(),
        phone: parsed.data.phone.trim(),
        email: parsed.data.email?.trim() || null,
        address: parsed.data.address.trim(),
        previousSchool: parsed.data.previousSchool.trim(),
        currentClass: parsed.data.currentClass.trim(),
        desiredCourse: parsed.data.desiredCourse.trim(),
        preferredSubjects: parsed.data.preferredSubjects.trim(),
        competitiveExam: parsed.data.competitiveExam?.trim() || null,
        additionalInfo: parsed.data.additionalInfo?.trim() || null,
        documentName: fileCheck.sanitizedName || null,
        documentData: parsed.data.documentData || null,
        status: 'Submitted',
        reviewHistory: [
          {
            date: nowIso,
            status: 'Submitted',
            note: 'Online admission application received by Kinetic Tutorials.',
            by: 'Online Portal',
          },
        ],
      })
      .returning({
        id: admissions.id,
        referenceCode: admissions.referenceCode,
        trackingPin: admissions.trackingPin,
        status: admissions.status,
        submittedAt: admissions.submittedAt,
      });

    return NextResponse.json({ admission: created }, { status: 201 });
  } catch (error) {
    console.error('Create admission failed:', error);
    return NextResponse.json({ error: 'Unable to submit admission application.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser || !hasAdminPermission(authUser, 'admissions')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const parsed = updateAdmissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid admission update payload.' }, { status: 400 });
    }

    const existingRows = await db
      .select()
      .from(admissions)
      .where(eq(admissions.id, parsed.data.id))
      .limit(1);

    if (existingRows.length === 0) {
      return NextResponse.json({ error: 'Application not found.' }, { status: 404 });
    }

    const existing = existingRows[0];
    const nextHistory = [
      ...(existing.reviewHistory ?? []),
      {
        date: new Date().toISOString(),
        status: parsed.data.status,
        note: parsed.data.reviewNote?.trim() || `Status updated to ${parsed.data.status}.`,
        by: authUser.fullName,
      },
    ];

    const [updated] = await db
      .update(admissions)
      .set({
        status: parsed.data.status,
        assignedAdminId: authUser.id,
        internalNotes:
          parsed.data.internalNotes !== undefined ? parsed.data.internalNotes : existing.internalNotes,
        reviewHistory: nextHistory,
        updatedAt: new Date(),
      })
      .where(eq(admissions.id, parsed.data.id))
      .returning();

    let enrolledStudent = null;
    if (parsed.data.status === 'Enrolled' && parsed.data.convertToStudent) {
      const rollNumber = `KT26-${String(existing.id).padStart(4, '0')}`;
      const [studentRow] = await db
        .insert(students)
        .values({
          rollNumber,
          fullName: existing.studentName,
          dateOfBirth: existing.dateOfBirth,
          gender: existing.gender,
          currentClass: existing.currentClass,
          previousSchool: existing.previousSchool,
          guardianName: existing.parentName,
          phone: existing.phone,
          email: existing.email,
          address: existing.address,
          academicSession: '2026-27',
          status: 'Active',
        })
        .onConflictDoNothing()
        .returning();
      enrolledStudent = studentRow ?? null;
    }

    await recordAuditLog(authUser, 'ADMISSION_UPDATED', 'admission', existing.id, {
      referenceCode: existing.referenceCode,
      fromStatus: existing.status,
      toStatus: parsed.data.status,
    });

    return NextResponse.json({ admission: updated, enrolledStudent });
  } catch (error) {
    console.error('Update admission failed:', error);
    return NextResponse.json({ error: 'Unable to update admission application.' }, { status: 500 });
  }
}
