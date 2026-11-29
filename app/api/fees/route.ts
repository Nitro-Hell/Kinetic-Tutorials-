import { NextRequest, NextResponse } from 'next/server';
import { desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/src/db/index.ts';
import {
  courses,
  feeInstallments,
  feeRecords,
  feeTransactions,
  parents,
  parentStudents,
  students,
} from '@/src/db/schema.ts';
import {
  authenticateRequest,
  hasAdminPermission,
  recordAuditLog,
} from '@/src/lib/auth-server.ts';

const createFeeRecordSchema = z.object({
  studentId: z.number().int().positive(),
  courseId: z.number().int().positive().optional().nullable(),
  academicSession: z.string().default('2026-27'),
  totalFee: z.number().int().positive(),
  discount: z.number().int().min(0).default(0),
  dueDate: z.string().min(4).max(30),
  notes: z.string().max(400).optional(),
  installmentCount: z.number().int().min(1).max(12).default(1),
});

const recordPaymentSchema = z.object({
  feeRecordId: z.number().int().positive(),
  amountPaid: z.number().int().positive(),
  paymentMethod: z.enum(['Cash', 'Cheque', 'Offline Bank Transfer']),
  paymentDate: z.string().min(4).max(30),
  referenceNote: z.string().max(240).optional(),
});

const voidTxSchema = z.object({
  transactionId: z.number().int().positive(),
  voidReason: z.string().min(4).max(300),
});

export async function GET(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let allowedStudentIds: number[] | null = null;
    if (authUser.role === 'student') {
      const sRows = await db.select().from(students).where(eq(students.userId, authUser.id));
      allowedStudentIds = sRows.map((s) => s.id);
    } else if (authUser.role === 'parent') {
      const pRows = await db.select().from(parents).where(eq(parents.userId, authUser.id)).limit(1);
      if (pRows.length === 0) {
        return NextResponse.json({ records: [], transactions: [], installments: [] });
      }
      const links = await db
        .select()
        .from(parentStudents)
        .where(eq(parentStudents.parentId, pRows[0].id));
      allowedStudentIds = links.map((l) => l.studentId);
    } else if (!hasAdminPermission(authUser, 'fees')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (allowedStudentIds && allowedStudentIds.length === 0) {
      return NextResponse.json({ records: [], transactions: [], installments: [] });
    }

    const [recordsList, txList, installmentList, studentList, courseList] = await Promise.all([
      allowedStudentIds
        ? db.select().from(feeRecords).where(inArray(feeRecords.studentId, allowedStudentIds)).orderBy(desc(feeRecords.createdAt))
        : db.select().from(feeRecords).orderBy(desc(feeRecords.createdAt)),
      allowedStudentIds
        ? db.select().from(feeTransactions).where(inArray(feeTransactions.studentId, allowedStudentIds)).orderBy(desc(feeTransactions.createdAt))
        : db.select().from(feeTransactions).orderBy(desc(feeTransactions.createdAt)),
      db.select().from(feeInstallments),
      allowedStudentIds
        ? db.select().from(students).where(inArray(students.id, allowedStudentIds))
        : db.select().from(students),
      db.select().from(courses),
    ]);

    const studentMap = new Map(studentList.map((s) => [s.id, s]));
    const courseMap = new Map(courseList.map((c) => [c.id, c]));

    const enrichedRecords = recordsList.map((rec) => {
      const netFee = Math.max(0, rec.totalFee - rec.discount);
      const validTx = txList.filter((t) => t.feeRecordId === rec.id && !t.isVoided);
      const paidAmount = validTx.reduce((sum, t) => sum + t.amountPaid, 0);
      const balance = Math.max(0, netFee - paidAmount);
      const status = paidAmount === 0 ? 'Pending' : balance === 0 ? 'Paid' : 'Partial';
      const student = studentMap.get(rec.studentId);
      const course = rec.courseId ? courseMap.get(rec.courseId) : null;
      return {
        ...rec,
        netFee,
        paidAmount,
        balance,
        status,
        studentName: student?.fullName ?? 'Student',
        rollNumber: student?.rollNumber ?? '',
        currentClass: student?.currentClass ?? '',
        courseName: course?.name ?? 'General Course',
        installments: installmentList.filter((i) => i.feeRecordId === rec.id),
      };
    });

    const enrichedTx = txList.map((tx) => {
      const student = studentMap.get(tx.studentId);
      return {
        ...tx,
        studentName: student?.fullName ?? 'Student',
        rollNumber: student?.rollNumber ?? '',
        currentClass: student?.currentClass ?? '',
      };
    });

    return NextResponse.json({
      records: enrichedRecords,
      transactions: enrichedTx,
    });
  } catch (error) {
    console.error('Fetch fees failed:', error);
    return NextResponse.json({ error: 'Unable to load fee records.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser || !hasAdminPermission(authUser, 'fees')) {
      return NextResponse.json({ error: 'Fee management permission required.' }, { status: 403 });
    }

    const body = await req.json();

    // 1. Record manual offline payment
    if (body.action === 'record_payment') {
      const parsed = recordPaymentSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid manual payment entry.' }, { status: 400 });
      }

      const recRows = await db
        .select()
        .from(feeRecords)
        .where(eq(feeRecords.id, parsed.data.feeRecordId))
        .limit(1);
      if (recRows.length === 0) {
        return NextResponse.json({ error: 'Fee record not found.' }, { status: 404 });
      }

      const rec = recRows[0];
      const existingTx = await db
        .select()
        .from(feeTransactions)
        .where(eq(feeTransactions.feeRecordId, rec.id));
      const alreadyPaid = existingTx
        .filter((t) => !t.isVoided)
        .reduce((sum, t) => sum + t.amountPaid, 0);
      const netFee = Math.max(0, rec.totalFee - rec.discount);
      const remainingBefore = Math.max(0, netFee - alreadyPaid);

      if (parsed.data.amountPaid > remainingBefore) {
        return NextResponse.json(
          { error: `Amount exceeds remaining balance of ₹${remainingBefore.toLocaleString('en-IN')}.` },
          { status: 400 }
        );
      }

      const balanceAfter = Math.max(0, remainingBefore - parsed.data.amountPaid);
      const receiptNumber = `KT-RCPT-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;

      const [tx] = await db
        .insert(feeTransactions)
        .values({
          receiptNumber,
          feeRecordId: rec.id,
          studentId: rec.studentId,
          amountPaid: parsed.data.amountPaid,
          paymentMethod: parsed.data.paymentMethod,
          paymentDate: parsed.data.paymentDate,
          referenceNote: parsed.data.referenceNote?.trim() || null,
          balanceAfter,
          recordedByUserId: authUser.id,
          isVoided: false,
        })
        .returning();

      await recordAuditLog(authUser, 'FEE_PAYMENT_RECORDED', 'fee_transaction', tx.id, {
        receiptNumber,
        amountPaid: tx.amountPaid,
        paymentMethod: tx.paymentMethod,
        balanceAfter,
      });

      return NextResponse.json({ transaction: tx }, { status: 201 });
    }

    // 2. Create student fee record + optional installments
    const parsed = createFeeRecordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid fee record details.' }, { status: 400 });
    }

    const [created] = await db
      .insert(feeRecords)
      .values({
        studentId: parsed.data.studentId,
        courseId: parsed.data.courseId ?? null,
        academicSession: parsed.data.academicSession,
        totalFee: parsed.data.totalFee,
        discount: parsed.data.discount,
        dueDate: parsed.data.dueDate,
        notes: parsed.data.notes?.trim() || null,
      })
      .returning();

    const netFee = Math.max(0, parsed.data.totalFee - parsed.data.discount);
    const count = parsed.data.installmentCount;
    const perPart = Math.floor(netFee / count);
    const remainder = netFee - perPart * count;

    const installmentsToInsert = Array.from({ length: count }, (_, idx) => ({
      feeRecordId: created.id,
      label: count === 1 ? 'Full Course Fee' : `Installment ${idx + 1} of ${count}`,
      amount: idx === 0 ? perPart + remainder : perPart,
      dueDate: parsed.data.dueDate,
      status: 'Pending',
    }));

    await db.insert(feeInstallments).values(installmentsToInsert);
    await recordAuditLog(authUser, 'FEE_RECORD_CREATED', 'fee_record', created.id, {
      studentId: created.studentId,
      netFee,
    });

    return NextResponse.json({ record: created }, { status: 201 });
  } catch (error) {
    console.error('Fee creation/payment failed:', error);
    return NextResponse.json({ error: 'Unable to process fee entry.' }, { status: 500 });
  }
}

// Auditable voiding only (never silently overwrites historical fee transactions)
export async function PATCH(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser || authUser.role !== 'super_admin') {
      return NextResponse.json(
        { error: 'Only the Institute Owner can void a recorded receipt for audit integrity.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = voidTxSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'A valid transaction ID and void reason are required.' }, { status: 400 });
    }

    const [updated] = await db
      .update(feeTransactions)
      .set({
        isVoided: true,
        voidReason: parsed.data.voidReason.trim(),
      })
      .where(eq(feeTransactions.id, parsed.data.transactionId))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: 'Receipt not found.' }, { status: 404 });
    }

    await recordAuditLog(authUser, 'FEE_TRANSACTION_VOIDED', 'fee_transaction', updated.id, {
      receiptNumber: updated.receiptNumber,
      voidReason: parsed.data.voidReason,
    });

    return NextResponse.json({ transaction: updated });
  } catch (error) {
    console.error('Void transaction failed:', error);
    return NextResponse.json({ error: 'Unable to void receipt.' }, { status: 500 });
  }
}
