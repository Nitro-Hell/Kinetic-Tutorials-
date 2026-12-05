import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/src/db/index.ts';
import { parents, parentStudents, students, teachers, users } from '@/src/db/schema.ts';
import {
  ALL_ADMIN_PERMISSIONS,
  authenticateRequest,
  hashPassword,
  recordAuditLog,
} from '@/src/lib/auth-server.ts';

const createUserSchema = z.object({
  email: z.string().email().max(160),
  fullName: z.string().min(2).max(120),
  phone: z.string().max(25).optional(),
  password: z.string().min(8).max(128),
  role: z.enum(['super_admin', 'admin', 'teacher', 'student', 'parent']),
  permissions: z.array(z.string()).optional(),
  // Optional linked entity fields
  qualification: z.string().optional(),
  experience: z.string().optional(),
  subjects: z.array(z.string()).optional(),
  classesTaught: z.array(z.string()).optional(),
  bio: z.string().optional(),
  isPublicVerified: z.boolean().optional(),
  isMainContentTeacher: z.boolean().optional(),
  currentClass: z.string().optional(),
  guardianName: z.string().optional(),
  linkedStudentId: z.number().int().positive().optional(),
});

const updateUserSchema = z.object({
  id: z.number().int().positive(),
  role: z.enum(['super_admin', 'admin', 'teacher', 'student', 'parent']).optional(),
  permissions: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
  isMainContentTeacher: z.boolean().optional(),
  newPassword: z.string().min(8).max(128).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser || authUser.role !== 'super_admin') {
      return NextResponse.json({ error: 'Super Admin access required.' }, { status: 403 });
    }

    const list = await db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        phone: users.phone,
        fullName: users.fullName,
        role: users.role,
        permissions: users.permissions,
        isMainContentTeacher: users.isMainContentTeacher,
        isActive: users.isActive,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt));

    return NextResponse.json({ users: list, availablePermissions: ALL_ADMIN_PERMISSIONS });
  } catch (error) {
    console.error('Fetch users failed:', error);
    return NextResponse.json({ error: 'Unable to load users.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser || authUser.role !== 'super_admin') {
      return NextResponse.json({ error: 'Only the Institute Owner can create accounts and assign roles.' }, { status: 403 });
    }

    const body = await req.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid user details provided.' }, { status: 400 });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }

    const uid = `local_${crypto.randomBytes(12).toString('hex')}`;
    const permissions =
      parsed.data.role === 'super_admin'
        ? [...ALL_ADMIN_PERMISSIONS]
        : parsed.data.role === 'admin'
          ? (parsed.data.permissions ?? ['admissions', 'students', 'fees', 'attendance'])
          : [];

    const assignMainContent =
      parsed.data.role === 'teacher' && Boolean(parsed.data.isMainContentTeacher);
    if (assignMainContent) {
      await db
        .update(users)
        .set({ isMainContentTeacher: false, updatedAt: new Date() })
        .where(eq(users.isMainContentTeacher, true));
    }

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email,
        phone: parsed.data.phone?.trim() || null,
        fullName: parsed.data.fullName.trim(),
        passwordHash: hashPassword(parsed.data.password),
        role: parsed.data.role,
        permissions,
        isMainContentTeacher: assignMainContent,
        isActive: true,
      })
      .returning();

    // Auto-create linked role entity
    if (parsed.data.role === 'teacher') {
      await db.insert(teachers).values({
        userId: created.id,
        fullName: created.fullName,
        qualification: parsed.data.qualification || 'M.Sc. / B.Tech',
        experience: parsed.data.experience || 'Classroom Educator',
        subjects: parsed.data.subjects ?? ['Physics'],
        classesTaught: parsed.data.classesTaught ?? ['Class 11', 'Class 12'],
        bio: parsed.data.bio || 'Verified classroom faculty at Kinetic Tutorials.',
        isPublicVerified: Boolean(parsed.data.isPublicVerified),
      });
    } else if (parsed.data.role === 'student') {
      const roll = `KT26-${String(created.id).padStart(4, '0')}`;
      await db.insert(students).values({
        userId: created.id,
        rollNumber: roll,
        fullName: created.fullName,
        currentClass: parsed.data.currentClass || 'Class 11',
        guardianName: parsed.data.guardianName || 'Guardian',
        phone: parsed.data.phone || 'Not provided',
        email: created.email,
        academicSession: '2026-27',
        status: 'Active',
      });
    } else if (parsed.data.role === 'parent') {
      const [p] = await db
        .insert(parents)
        .values({
          userId: created.id,
          fullName: created.fullName,
          phone: parsed.data.phone || 'Not provided',
          email: created.email,
        })
        .returning();
      if (parsed.data.linkedStudentId) {
        await db
          .insert(parentStudents)
          .values({ parentId: p.id, studentId: parsed.data.linkedStudentId })
          .onConflictDoNothing();
      }
    }

    await recordAuditLog(authUser, 'USER_CREATED', 'user', created.id, {
      email: created.email,
      role: created.role,
    });

    return NextResponse.json(
      {
        user: {
          id: created.id,
          email: created.email,
          fullName: created.fullName,
          role: created.role,
          permissions: created.permissions,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create user failed:', error);
    return NextResponse.json({ error: 'Unable to create user account.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser || authUser.role !== 'super_admin') {
      return NextResponse.json({ error: 'Super Admin access required.' }, { status: 403 });
    }

    const body = await req.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid update payload.' }, { status: 400 });
    }

    const existingRows = await db
      .select()
      .from(users)
      .where(eq(users.id, parsed.data.id))
      .limit(1);
    if (existingRows.length === 0) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }
    const existingUser = existingRows[0];
    const nextRole = parsed.data.role ?? existingUser.role;

    const updateSet: Record<string, unknown> = { updatedAt: new Date() };
    if (parsed.data.role) updateSet.role = parsed.data.role;
    if (parsed.data.permissions) updateSet.permissions = parsed.data.permissions;
    if (parsed.data.isActive !== undefined) updateSet.isActive = parsed.data.isActive;
    if (parsed.data.newPassword) updateSet.passwordHash = hashPassword(parsed.data.newPassword);

    if (nextRole !== 'teacher') {
      updateSet.isMainContentTeacher = false;
    } else if (parsed.data.isMainContentTeacher === true) {
      await db
        .update(users)
        .set({ isMainContentTeacher: false, updatedAt: new Date() })
        .where(eq(users.isMainContentTeacher, true));
      updateSet.isMainContentTeacher = true;
    } else if (parsed.data.isMainContentTeacher === false) {
      updateSet.isMainContentTeacher = false;
    }

    const [updated] = await db
      .update(users)
      .set(updateSet)
      .where(eq(users.id, parsed.data.id))
      .returning({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        role: users.role,
        permissions: users.permissions,
        isMainContentTeacher: users.isMainContentTeacher,
        isActive: users.isActive,
      });

    if (!updated) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    await recordAuditLog(authUser, 'USER_UPDATED', 'user', updated.id, {
      role: updated.role,
      permissions: updated.permissions,
      isMainContentTeacher: updated.isMainContentTeacher,
      isActive: updated.isActive,
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error('Update user failed:', error);
    return NextResponse.json({ error: 'Unable to update user.' }, { status: 500 });
  }
}
