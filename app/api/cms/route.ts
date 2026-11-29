import { NextRequest, NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/src/db/index.ts';
import {
  announcements,
  assignments,
  attendance,
  batches,
  courses,
  doubts,
  enrolments,
  examinations,
  examResults,
  feeRecords,
  feeTransactions,
  parents,
  parentStudents,
  questions,
  students,
  teachers,
  timetables,
  users,
  websiteContent,
} from '@/src/db/schema.ts';
import {
  authenticateRequest,
  computeGrade,
  hasAdminPermission,
  hashPassword,
  recordAuditLog,
  validateUploadedFile,
} from '@/src/lib/auth-server.ts';
import { notifyAllActiveStudents, notifyBatchStudents } from '@/src/lib/student-helpers.ts';

const cmsSchema = z.object({
  id: z.number().int().positive().optional(),
  sectionType: z.enum([
    'about',
    'results',
    'achievements',
    'gallery',
    'testimonials',
    'blog',
    'careers',
    'scholarships',
    'events',
    'faq',
  ]),
  title: z.string().min(2).max(200),
  titleHi: z.string().max(220).optional(),
  subtitle: z.string().max(180).optional(),
  body: z.string().min(5).max(3000),
  bodyHi: z.string().max(3000).optional(),
  metaJson: z.record(z.string(), z.string()).optional(),
  isPublished: z.boolean().default(true),
});

const announcementSchema = z.object({
  title: z.string().min(2).max(180),
  titleHi: z.string().max(200).optional(),
  body: z.string().min(4).max(2000),
  bodyHi: z.string().max(2000).optional(),
  category: z.enum([
    'General',
    'Class',
    'Batch',
    'Teacher',
    'Examination',
    'Timetable',
    'Homework',
    'Admission',
    'Fee',
  ]),
  priority: z.enum(['Normal', 'Important', 'Urgent']).default('Normal'),
  targetRole: z.enum(['all', 'student', 'parent', 'teacher', 'admin']).default('all'),
  batchId: z.number().int().positive().optional().nullable(),
  attachmentName: z.string().max(160).optional().nullable(),
  attachmentMime: z.string().max(80).optional().nullable(),
  attachmentData: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const [contentList, annList] = await Promise.all([
      db.select().from(websiteContent).orderBy(desc(websiteContent.updatedAt)),
      db.select().from(announcements).orderBy(desc(announcements.createdAt)).limit(50),
    ]);

    return NextResponse.json({ content: contentList, announcements: annList });
  } catch (error) {
    console.error('CMS GET failed:', error);
    return NextResponse.json({ error: 'Unable to load content.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();

    // 1. Create Announcement
    if (body.resource === 'announcement') {
      if (authUser.role !== 'teacher' && !hasAdminPermission(authUser, 'communication')) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const parsed = announcementSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid announcement payload.' }, { status: 400 });
      }
      const fileCheck = validateUploadedFile(
        parsed.data.attachmentName,
        parsed.data.attachmentMime,
        parsed.data.attachmentData
      );
      if (!fileCheck.ok) {
        return NextResponse.json({ error: fileCheck.error }, { status: 400 });
      }
      const [created] = await db
        .insert(announcements)
        .values({
          title: parsed.data.title.trim(),
          titleHi: parsed.data.titleHi?.trim() || null,
          body: parsed.data.body.trim(),
          bodyHi: parsed.data.bodyHi?.trim() || null,
          category: parsed.data.category,
          priority: parsed.data.priority,
          targetRole: parsed.data.targetRole,
          batchId: parsed.data.batchId ?? null,
          attachmentName: fileCheck.sanitizedName || null,
          attachmentMime: fileCheck.sanitizedName ? (parsed.data.attachmentMime || 'application/pdf') : null,
          attachmentData: fileCheck.sanitizedName ? parsed.data.attachmentData || null : null,
          createdByUserId: authUser.id,
        })
        .returning();
      await recordAuditLog(authUser, 'ANNOUNCEMENT_POSTED', 'announcement', created.id, {
        title: created.title,
        priority: created.priority,
      });

      if (created.targetRole === 'all' || created.targetRole === 'student') {
        const notifPayload = {
          dedupeKey: `announcement:${created.id}`,
          type: 'announcement' as const,
          title: created.title,
          titleHi: created.titleHi || created.title,
          description: created.body.slice(0, 140),
          descriptionHi: (created.bodyHi || created.body).slice(0, 140),
          targetSection: 'announcements' as const,
        };
        if (created.batchId) {
          await notifyBatchStudents(created.batchId, notifPayload);
        } else {
          await notifyAllActiveStudents(notifPayload);
        }
      }

      return NextResponse.json({ announcement: created }, { status: 201 });
    }

    // 2. Owner-Triggered Clearly Labelled Demo Records Seed (for testing all 5 role portals end-to-end)
    if (body.resource === 'seed_demo_records') {
      if (authUser.role !== 'super_admin') {
        return NextResponse.json({ error: 'Only the Institute Owner can load demonstration records.' }, { status: 403 });
      }
      const allCourses = await db.select().from(courses);
      const class11Course = allCourses.find((c) => c.slug === 'class-11-science-physics') ?? allCourses[0];
      const jeeCourse = allCourses.find((c) => c.slug === 'jee-main-advanced') ?? allCourses[0];

      if (!class11Course) {
        return NextResponse.json({ error: 'Courses must be initialized first.' }, { status: 400 });
      }

      // Create demo Teacher, Student, Parent accounts with known test password (Kinetic@2026)
      const demoPass = hashPassword('Kinetic@2026');
      const [teacherUser] = await db
        .insert(users)
        .values({
          uid: 'demo_teacher_uid_1',
          email: 'faculty.demo@kinetic.local',
          fullName: 'Dr. Rajesh Sharma (Sample)',
          phone: '9800000001',
          passwordHash: demoPass,
          role: 'teacher',
          permissions: [],
        })
        .onConflictDoNothing()
        .returning();

      const resolvedTeacherUser =
        teacherUser ??
        (await db.select().from(users).where(eq(users.email, 'faculty.demo@kinetic.local')).limit(1))[0];

      const existingTeachers = await db
        .select()
        .from(teachers)
        .where(eq(teachers.userId, resolvedTeacherUser.id))
        .limit(1);

      const demoTeacher =
        existingTeachers[0] ??
        (
          await db
            .insert(teachers)
            .values({
              userId: resolvedTeacherUser.id,
              fullName: 'Dr. Rajesh Sharma (Sample Faculty)',
              qualification: 'M.Sc. Physics, B.Ed.',
              experience: '12 Years Offline Classroom Teaching',
              subjects: ['Physics', 'Mathematics'],
              classesTaught: ['Class 11', 'Class 12', 'JEE'],
              bio: 'Demonstration faculty profile entered by Owner for testing teacher, batch, and public directory workflows.',
              isPublicVerified: true,
            })
            .returning()
        )[0];

      const [studentUser] = await db
        .insert(users)
        .values({
          uid: 'demo_student_uid_1',
          email: 'student.demo@kinetic.local',
          fullName: 'Aarav Verma (Sample)',
          phone: '9800000002',
          passwordHash: demoPass,
          role: 'student',
          permissions: [],
        })
        .onConflictDoNothing()
        .returning();

      const resolvedStudentUser =
        studentUser ??
        (await db.select().from(users).where(eq(users.email, 'student.demo@kinetic.local')).limit(1))[0];

      const existingStudent = await db
        .select()
        .from(students)
        .where(eq(students.userId, resolvedStudentUser.id))
        .limit(1);

      const demoStudent =
        existingStudent[0] ??
        (
          await db
            .insert(students)
            .values({
              userId: resolvedStudentUser.id,
              rollNumber: 'KT26-DEMO1',
              fullName: 'Aarav Verma (Sample)',
              dateOfBirth: '2010-05-14',
              gender: 'Male',
              currentClass: 'Class 11',
              previousSchool: 'Mayur Vihar Public School (Sample)',
              guardianName: 'Suresh Verma (Sample)',
              phone: '9800000003',
              email: 'student.demo@kinetic.local',
              address: 'Mayur Vihar Phase 1, Delhi',
              academicSession: '2026-27',
              status: 'Active',
            })
            .returning()
        )[0];

      const [parentUser] = await db
        .insert(users)
        .values({
          uid: 'demo_parent_uid_1',
          email: 'parent.demo@kinetic.local',
          fullName: 'Suresh Verma (Sample Parent)',
          phone: '9800000003',
          passwordHash: demoPass,
          role: 'parent',
          permissions: [],
        })
        .onConflictDoNothing()
        .returning();

      const resolvedParentUser =
        parentUser ??
        (await db.select().from(users).where(eq(users.email, 'parent.demo@kinetic.local')).limit(1))[0];

      const existingParent = await db
        .select()
        .from(parents)
        .where(eq(parents.userId, resolvedParentUser.id))
        .limit(1);

      const demoParent =
        existingParent[0] ??
        (
          await db
            .insert(parents)
            .values({
              userId: resolvedParentUser.id,
              fullName: 'Suresh Verma (Sample Parent)',
              phone: '9800000003',
              email: 'parent.demo@kinetic.local',
              relation: 'Father',
            })
            .returning()
        )[0];

      await db
        .insert(parentStudents)
        .values({ parentId: demoParent.id, studentId: demoStudent.id })
        .onConflictDoNothing();

      // Create Demo Batch, Enrolment, Timetable, Attendance, Fee Record + Receipt, Question + Exam + Result, Homework, Doubt
      const existingBatches = await db.select().from(batches).limit(1);
      const demoBatch =
        existingBatches[0] ??
        (
          await db
            .insert(batches)
            .values({
              name: 'Class 11 Physics Core — Evening A (Sample)',
              courseId: class11Course.id,
              batchType: 'class',
              subjectName: 'Physics',
              teacherId: demoTeacher.id,
              classroom: 'Room A-1',
              scheduleText: 'Mon, Wed, Fri · 4:00 PM – 5:30 PM',
              capacity: 30,
              academicSession: '2026-27',
            })
            .returning()
        )[0];

      await db
        .insert(enrolments)
        .values({
          studentId: demoStudent.id,
          courseId: class11Course.id,
          batchId: demoBatch.id,
          academicSession: '2026-27',
        })
        .onConflictDoNothing();

      // Timetable
      const existingTT = await db.select().from(timetables).limit(1);
      if (existingTT.length === 0) {
        await db.insert(timetables).values([
          {
            batchId: demoBatch.id,
            teacherId: demoTeacher.id,
            subject: 'Physics — Mechanics',
            dayOfWeek: 'Monday',
            startTime: '16:00',
            endTime: '17:30',
            classroom: 'Room A-1',
          },
          {
            batchId: demoBatch.id,
            teacherId: demoTeacher.id,
            subject: 'Physics — Problem Solving',
            dayOfWeek: 'Wednesday',
            startTime: '16:00',
            endTime: '17:30',
            classroom: 'Room A-1',
          },
          {
            batchId: demoBatch.id,
            teacherId: demoTeacher.id,
            subject: 'Physics — Weekly Test & Doubt Session',
            dayOfWeek: 'Friday',
            startTime: '16:00',
            endTime: '17:30',
            classroom: 'Room A-1',
          },
        ]);
      }

      // Attendance
      const dates = ['2026-11-16', '2026-11-18', '2026-11-20', '2026-11-23', '2026-11-25'];
      for (let i = 0; i < dates.length; i++) {
        await db
          .insert(attendance)
          .values({
            batchId: demoBatch.id,
            studentId: demoStudent.id,
            date: dates[i],
            status: i === 2 ? 'Absent' : 'Present',
            markedByUserId: authUser.id,
          })
          .onConflictDoNothing();
      }

      // Fee Record & Auditable Cash Receipt
      const existingFees = await db
        .select()
        .from(feeRecords)
        .where(eq(feeRecords.studentId, demoStudent.id))
        .limit(1);
      if (existingFees.length === 0) {
        const [fRec] = await db
          .insert(feeRecords)
          .values({
            studentId: demoStudent.id,
            courseId: jeeCourse ? class11Course.id : class11Course.id,
            academicSession: '2026-27',
            totalFee: 46000,
            discount: 2000,
            dueDate: '2026-12-15',
            notes: 'Sample offline fee record (2 installments)',
          })
          .returning();

        await db.insert(feeTransactions).values({
          receiptNumber: 'KT-RCPT-2026-DEMO01',
          feeRecordId: fRec.id,
          studentId: demoStudent.id,
          amountPaid: 22000,
          paymentMethod: 'Cash',
          paymentDate: '2026-11-10',
          referenceNote: 'First installment received at Acharya Niketan office (Sample)',
          balanceAfter: 22000,
          recordedByUserId: authUser.id,
        });
      }

      // Sample Question Bank + Exam + Result
      const existingQ = await db.select().from(questions).limit(1);
      if (existingQ.length === 0) {
        const insertedQs = await db
          .insert(questions)
          .values([
            {
              questionText: 'A particle moves with uniform acceleration. Its velocity-time graph is:',
              subject: 'Physics',
              chapter: 'Kinematics',
              topic: 'Motion in a Straight Line',
              difficulty: 'Easy',
              questionType: 'MCQ',
              options: [
                'A straight line inclined to the time axis',
                'A parabola opening upwards',
                'A horizontal curve',
                'A circle',
              ],
              correctAnswer: 'A straight line inclined to the time axis',
              explanation: 'Constant acceleration implies constant slope dv/dt on a v-t graph.',
              marks: 4,
              negativeMarks: 1,
              createdByUserId: authUser.id,
            },
            {
              questionText: 'The SI unit of impulse is equivalent to the unit of:',
              subject: 'Physics',
              chapter: 'Laws of Motion',
              topic: 'Momentum & Impulse',
              difficulty: 'Medium',
              questionType: 'MCQ',
              options: ['Linear Momentum', 'Force', 'Work', 'Power'],
              correctAnswer: 'Linear Momentum',
              explanation: 'Impulse equals change in linear momentum (N·s = kg·m/s).',
              marks: 4,
              negativeMarks: 1,
              createdByUserId: authUser.id,
            },
          ])
          .returning();

        const [demoExam] = await db
          .insert(examinations)
          .values({
            title: 'Weekly Physics Unit Test 01 — Kinematics (Sample)',
            examType: 'Weekly Test',
            mode: 'MCQ',
            batchId: demoBatch.id,
            subject: 'Physics',
            scheduledDate: '2026-11-22',
            durationMinutes: 45,
            maxMarks: 40,
            negativeMarkingEnabled: true,
            questionIds: insertedQs.map((q) => q.id),
            status: 'Results Published',
            createdByUserId: authUser.id,
          })
          .returning();

        await db
          .insert(examResults)
          .values({
            examinationId: demoExam.id,
            studentId: demoStudent.id,
            marksObtained: 34,
            maxMarks: 40,
            percentage: 8500,
            grade: computeGrade(85),
            remarks: 'Strong conceptual grasp on graphical kinematics (Sample).',
            evaluatedByUserId: authUser.id,
          })
          .onConflictDoNothing();
      }

      // Sample Homework & Doubt
      const existingAssign = await db.select().from(assignments).limit(1);
      if (existingAssign.length === 0) {
        await db.insert(assignments).values({
          title: 'NCERT Kinematics Numerical Sheet #1 (Sample)',
          instructions: 'Solve Questions 3.1 to 3.12 with complete free-body diagrams and units.',
          batchId: demoBatch.id,
          subject: 'Physics',
          dueDate: '2026-12-05',
          assignmentType: 'Homework',
          createdByUserId: authUser.id,
        });
      }

      const existingDoubts = await db.select().from(doubts).limit(1);
      if (existingDoubts.length === 0) {
        await db.insert(doubts).values({
          studentId: demoStudent.id,
          assignedTeacherId: demoTeacher.id,
          subject: 'Physics',
          chapter: 'Laws of Motion',
          questionText:
            'When a block slides down a rough inclined plane at angle theta, why is normal force mg cos(theta) instead of mg?',
          status: 'Open',
        });
      }

      await recordAuditLog(authUser, 'DEMO_DATA_SEEDED', 'system', 'demo');

      return NextResponse.json({
        success: true,
        demoCredentials: {
          passwordForAllDemoAccounts: 'Kinetic@2026',
          teacher: 'faculty.demo@kinetic.local',
          student: 'student.demo@kinetic.local',
          parent: 'parent.demo@kinetic.local',
        },
      });
    }

    // 3. Create Website Content CMS Entry
    if (!hasAdminPermission(authUser, 'website_content') && authUser.role !== 'super_admin') {
      return NextResponse.json({ error: 'CMS permission required.' }, { status: 403 });
    }
    const parsed = cmsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid website content fields.' }, { status: 400 });
    }

    const [created] = await db
      .insert(websiteContent)
      .values({
        sectionType: parsed.data.sectionType,
        title: parsed.data.title.trim(),
        titleHi: parsed.data.titleHi?.trim() || null,
        subtitle: parsed.data.subtitle?.trim() || null,
        body: parsed.data.body.trim(),
        bodyHi: parsed.data.bodyHi?.trim() || null,
        metaJson: parsed.data.metaJson ?? {},
        isPublished: parsed.data.isPublished,
        updatedByUserId: authUser.id,
      })
      .returning();

    await recordAuditLog(authUser, 'CMS_CONTENT_CREATED', 'website_content', created.id, {
      sectionType: created.sectionType,
      title: created.title,
    });
    return NextResponse.json({ content: created }, { status: 201 });
  } catch (error) {
    console.error('CMS POST failed:', error);
    return NextResponse.json({ error: 'Unable to save content.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const authUser = await authenticateRequest(req);
    if (!authUser || (!hasAdminPermission(authUser, 'website_content') && authUser.role !== 'super_admin')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const id = Number(req.nextUrl.searchParams.get('id'));
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'Valid content ID required.' }, { status: 400 });
    }
    await db.delete(websiteContent).where(eq(websiteContent.id, id));
    await recordAuditLog(authUser, 'CMS_CONTENT_DELETED', 'website_content', id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('CMS DELETE failed:', error);
    return NextResponse.json({ error: 'Unable to delete content.' }, { status: 500 });
  }
}
