import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// 1. Users & RBAC
export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull().unique(),
    phone: text('phone'),
    fullName: text('full_name').notNull(),
    passwordHash: text('password_hash'),
    role: text('role').notNull().default('student'), // super_admin | admin | teacher | student | parent
    permissions: jsonb('permissions').$type<string[]>().notNull().default([]),
    preferredLanguage: text('preferred_language').notNull().default('en'), // en | hi
    isMainContentTeacher: boolean('is_main_content_teacher').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('users_role_idx').on(table.role)]
);

// 2. Courses (School Classes 6–12 + Competitive Exams JEE, NEET, SSC CGL, Other Govt)
export const courses = pgTable(
  'courses',
  {
    id: serial('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    nameHi: text('name_hi').notNull(),
    category: text('category').notNull(), // school | competitive
    classOrExam: text('class_or_exam').notNull(),
    description: text('description').notNull(),
    descriptionHi: text('description_hi').notNull(),
    subjects: jsonb('subjects').$type<string[]>().notNull().default([]),
    duration: text('duration').notNull(),
    eligibility: text('eligibility').notNull(),
    annualFee: integer('annual_fee').notNull().default(0),
    batchInfo: text('batch_info').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    displayOrder: integer('display_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('courses_category_idx').on(table.category)]
);

// 3. Teachers
export const teachers = pgTable('teachers', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  fullName: text('full_name').notNull(),
  qualification: text('qualification').notNull(),
  experience: text('experience').notNull(),
  subjects: jsonb('subjects').$type<string[]>().notNull().default([]),
  classesTaught: jsonb('classes_taught').$type<string[]>().notNull().default([]),
  bio: text('bio').notNull(),
  photoUrl: text('photo_url'),
  isPublicVerified: boolean('is_public_verified').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 4. Students
export const students = pgTable(
  'students',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    rollNumber: text('roll_number').notNull().unique(),
    fullName: text('full_name').notNull(),
    dateOfBirth: text('date_of_birth'),
    gender: text('gender'),
    currentClass: text('current_class').notNull(),
    previousSchool: text('previous_school'),
    guardianName: text('guardian_name').notNull(),
    phone: text('phone').notNull(),
    email: text('email'),
    address: text('address'),
    academicSession: text('academic_session').notNull().default('2026-27'),
    status: text('status').notNull().default('Active'), // Active | Inactive | Alumni
    approvedPhotoData: text('approved_photo_data'),
    approvedPhotoMime: text('approved_photo_mime'),
    pendingPhotoData: text('pending_photo_data'),
    pendingPhotoMime: text('pending_photo_mime'),
    photoStatus: text('photo_status').notNull().default('None'), // None | Pending | Approved | Rejected
    photoRejectionReason: text('photo_rejection_reason'),
    photoSubmittedAt: timestamp('photo_submitted_at'),
    photoReviewedAt: timestamp('photo_reviewed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('students_class_idx').on(table.currentClass)]
);

// 5. Parents & Parent-Student Links
export const parents = pgTable('parents', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  fullName: text('full_name').notNull(),
  phone: text('phone').notNull(),
  email: text('email'),
  relation: text('relation').notNull().default('Parent/Guardian'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const parentStudents = pgTable(
  'parent_students',
  {
    id: serial('id').primaryKey(),
    parentId: integer('parent_id')
      .references(() => parents.id, { onDelete: 'cascade' })
      .notNull(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
  },
  (table) => [uniqueIndex('parent_student_unique_idx').on(table.parentId, table.studentId)]
);

// 6. Batches & Enrolments
export const batches = pgTable(
  'batches',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    courseId: integer('course_id')
      .references(() => courses.id, { onDelete: 'cascade' })
      .notNull(),
    batchType: text('batch_type').notNull().default('class'), // class | subject | competitive
    subjectName: text('subject_name'),
    teacherId: integer('teacher_id').references(() => teachers.id, { onDelete: 'set null' }),
    classroom: text('classroom').notNull().default('Room A-1'),
    scheduleText: text('schedule_text').notNull(),
    capacity: integer('capacity').notNull().default(30),
    academicSession: text('academic_session').notNull().default('2026-27'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('batches_course_idx').on(table.courseId)]
);

export const enrolments = pgTable(
  'enrolments',
  {
    id: serial('id').primaryKey(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    courseId: integer('course_id')
      .references(() => courses.id, { onDelete: 'cascade' })
      .notNull(),
    batchId: integer('batch_id')
      .references(() => batches.id, { onDelete: 'cascade' })
      .notNull(),
    academicSession: text('academic_session').notNull().default('2026-27'),
    status: text('status').notNull().default('Active'),
    enrolledAt: timestamp('enrolled_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('enrolment_student_batch_idx').on(table.studentId, table.batchId)]
);

// 7. Admissions & Secure Application Tracking
export const admissions = pgTable(
  'admissions',
  {
    id: serial('id').primaryKey(),
    referenceCode: text('reference_code').notNull().unique(),
    trackingPin: text('tracking_pin').notNull(),
    studentName: text('student_name').notNull(),
    dateOfBirth: text('date_of_birth').notNull(),
    gender: text('gender').notNull(),
    parentName: text('parent_name').notNull(),
    phone: text('phone').notNull(),
    email: text('email'),
    address: text('address').notNull(),
    previousSchool: text('previous_school').notNull(),
    currentClass: text('current_class').notNull(),
    desiredCourse: text('desired_course').notNull(),
    preferredSubjects: text('preferred_subjects').notNull(),
    competitiveExam: text('competitive_exam'),
    additionalInfo: text('additional_info'),
    documentName: text('document_name'),
    documentData: text('document_data'),
    status: text('status').notNull().default('Submitted'), // Submitted | Under Review | Documents Required | Approved | Rejected | Enrolled
    assignedAdminId: integer('assigned_admin_id').references(() => users.id, { onDelete: 'set null' }),
    internalNotes: text('internal_notes'),
    reviewHistory: jsonb('review_history')
      .$type<Array<{ date: string; status: string; note: string; by: string }>>()
      .notNull()
      .default([]),
    submittedAt: timestamp('submitted_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('admissions_status_idx').on(table.status)]
);

// 8. Offline Fee Management (Auditable Ledger, Manual Entries Only — No Online Payment Gateways)
export const feeRecords = pgTable(
  'fee_records',
  {
    id: serial('id').primaryKey(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    courseId: integer('course_id')
      .references(() => courses.id, { onDelete: 'set null' }),
    academicSession: text('academic_session').notNull().default('2026-27'),
    totalFee: integer('total_fee').notNull(),
    discount: integer('discount').notNull().default(0),
    dueDate: text('due_date').notNull(),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('fee_records_student_idx').on(table.studentId)]
);

export const feeInstallments = pgTable('fee_installments', {
  id: serial('id').primaryKey(),
  feeRecordId: integer('fee_record_id')
    .references(() => feeRecords.id, { onDelete: 'cascade' })
    .notNull(),
  label: text('label').notNull(),
  amount: integer('amount').notNull(),
  dueDate: text('due_date').notNull(),
  status: text('status').notNull().default('Pending'), // Pending | Paid | Partial
});

export const feeTransactions = pgTable(
  'fee_transactions',
  {
    id: serial('id').primaryKey(),
    receiptNumber: text('receipt_number').notNull().unique(),
    feeRecordId: integer('fee_record_id')
      .references(() => feeRecords.id, { onDelete: 'cascade' })
      .notNull(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    amountPaid: integer('amount_paid').notNull(),
    paymentMethod: text('payment_method').notNull().default('Cash'), // Cash | Cheque | Offline Bank Transfer
    referenceNote: text('reference_note'),
    paymentDate: text('payment_date').notNull(),
    balanceAfter: integer('balance_after').notNull(),
    recordedByUserId: integer('recorded_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    isVoided: boolean('is_voided').notNull().default(false),
    voidReason: text('void_reason'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('fee_tx_student_idx').on(table.studentId)]
);

// 9. Attendance
export const attendance = pgTable(
  'attendance',
  {
    id: serial('id').primaryKey(),
    batchId: integer('batch_id')
      .references(() => batches.id, { onDelete: 'cascade' })
      .notNull(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    date: text('date').notNull(), // YYYY-MM-DD
    status: text('status').notNull().default('Present'), // Present | Absent | Late | Holiday
    subject: text('subject'),
    remarks: text('remarks'),
    markedByUserId: integer('marked_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('attendance_batch_student_date_idx').on(table.batchId, table.studentId, table.date),
    index('attendance_date_idx').on(table.date),
  ]
);

// 10. Timetables (Offline Physical Classroom Schedule + Conflict Prevention)
export const timetables = pgTable(
  'timetables',
  {
    id: serial('id').primaryKey(),
    batchId: integer('batch_id')
      .references(() => batches.id, { onDelete: 'cascade' })
      .notNull(),
    teacherId: integer('teacher_id').references(() => teachers.id, { onDelete: 'set null' }),
    subject: text('subject').notNull(),
    dayOfWeek: text('day_of_week').notNull(), // Monday..Saturday
    startTime: text('start_time').notNull(), // HH:MM
    endTime: text('end_time').notNull(), // HH:MM
    classroom: text('classroom').notNull(),
    isHoliday: boolean('is_holiday').notNull().default(false),
    holidayNote: text('holiday_note'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('timetables_day_idx').on(table.dayOfWeek)]
);

// 11. Study Materials (Centralized CMS — Teacher Notes, Institute PDFs, Worksheets)
export const studyMaterials = pgTable(
  'study_materials',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    description: text('description'),
    teacherMessage: text('teacher_message'),
    courseId: integer('course_id').references(() => courses.id, { onDelete: 'set null' }),
    batchId: integer('batch_id').references(() => batches.id, { onDelete: 'set null' }),
    classLevel: text('class_level').notNull(),
    subject: text('subject').notNull(),
    chapter: text('chapter').notNull().default('General'),
    academicSession: text('academic_session').notNull().default('2026-27'),
    materialType: text('material_type').notNull().default('Teacher Notes'), // Teacher Notes | Institute PDFs | Worksheets
    fileName: text('file_name').notNull(),
    fileMime: text('file_mime').notNull().default('application/pdf'),
    fileSizeBytes: integer('file_size_bytes').notNull().default(0),
    fileContentBase64: text('file_content_base64'),
    uploadedByUserId: integer('uploaded_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    updatedByUserId: integer('updated_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('materials_batch_idx').on(table.batchId)]
);

// 11b. Multi-file Attachments for Study Materials & Homework
export const contentFiles = pgTable(
  'content_files',
  {
    id: serial('id').primaryKey(),
    entityType: text('entity_type').notNull(), // material | assignment
    entityId: integer('entity_id').notNull(),
    fileName: text('file_name').notNull(),
    fileMime: text('file_mime').notNull(),
    fileSizeBytes: integer('file_size_bytes').notNull().default(0),
    fileContentBase64: text('file_content_base64').notNull(),
    uploadedByUserId: integer('uploaded_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('content_files_entity_idx').on(table.entityType, table.entityId)]
);

// 12. Homework & Assignments
export const assignments = pgTable(
  'assignments',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    classLevel: text('class_level'),
    instructions: text('instructions').notNull(),
    teacherRemarks: text('teacher_remarks'),
    batchId: integer('batch_id')
      .references(() => batches.id, { onDelete: 'cascade' })
      .notNull(),
    subject: text('subject').notNull(),
    assignedDate: text('assigned_date'),
    dueDate: text('due_date').notNull(),
    assignmentType: text('assignment_type').notNull().default('Homework'), // Homework | Assignment
    attachmentName: text('attachment_name'),
    attachmentData: text('attachment_data'),
    createdByUserId: integer('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    updatedByUserId: integer('updated_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('assignments_batch_idx').on(table.batchId)]
);

export const assignmentSubmissions = pgTable(
  'assignment_submissions',
  {
    id: serial('id').primaryKey(),
    assignmentId: integer('assignment_id')
      .references(() => assignments.id, { onDelete: 'cascade' })
      .notNull(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    responseText: text('response_text').notNull(),
    attachmentName: text('attachment_name'),
    attachmentMime: text('attachment_mime'),
    attachmentData: text('attachment_data'),
    attachmentSizeBytes: integer('attachment_size_bytes').notNull().default(0),
    status: text('status').notNull().default('Submitted'), // Submitted | Reviewed | Completed
    teacherFeedback: text('teacher_feedback'),
    marksAwarded: integer('marks_awarded'),
    submittedAt: timestamp('submitted_at').defaultNow().notNull(),
    reviewedAt: timestamp('reviewed_at'),
  },
  (table) => [uniqueIndex('submission_assignment_student_idx').on(table.assignmentId, table.studentId)]
);

// 13. Question Bank & Examinations
export const questions = pgTable(
  'questions',
  {
    id: serial('id').primaryKey(),
    questionText: text('question_text').notNull(),
    subject: text('subject').notNull(),
    chapter: text('chapter').notNull(),
    topic: text('topic').notNull(),
    difficulty: text('difficulty').notNull().default('Medium'), // Easy | Medium | Hard
    questionType: text('question_type').notNull().default('MCQ'), // MCQ | Subjective
    options: jsonb('options').$type<string[]>().notNull().default([]),
    correctAnswer: text('correct_answer').notNull(),
    explanation: text('explanation'),
    marks: integer('marks').notNull().default(4),
    negativeMarks: integer('negative_marks').notNull().default(0),
    createdByUserId: integer('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('questions_subject_idx').on(table.subject)]
);

export const examinations = pgTable(
  'examinations',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    examType: text('exam_type').notNull().default('Weekly Test'),
    mode: text('mode').notNull().default('MCQ'), // MCQ | Subjective | Mixed
    batchId: integer('batch_id')
      .references(() => batches.id, { onDelete: 'cascade' })
      .notNull(),
    subject: text('subject').notNull(),
    scheduledDate: text('scheduled_date').notNull(),
    startTime: text('start_time').notNull().default('10:00'),
    syllabus: text('syllabus'),
    durationMinutes: integer('duration_minutes').notNull().default(60),
    maxMarks: integer('max_marks').notNull().default(100),
    negativeMarkingEnabled: boolean('negative_marking_enabled').notNull().default(false),
    questionIds: jsonb('question_ids').$type<number[]>().notNull().default([]),
    status: text('status').notNull().default('Scheduled'), // Scheduled | Published | Results Published
    createdByUserId: integer('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('exams_batch_idx').on(table.batchId)]
);

export const examResults = pgTable(
  'exam_results',
  {
    id: serial('id').primaryKey(),
    examinationId: integer('examination_id')
      .references(() => examinations.id, { onDelete: 'cascade' })
      .notNull(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    marksObtained: integer('marks_obtained').notNull(),
    maxMarks: integer('max_marks').notNull(),
    percentage: integer('percentage').notNull(), // stored as 0..10000 (basis points, e.g. 8750 = 87.50%)
    grade: text('grade').notNull(),
    answersJson: jsonb('answers_json').$type<Record<string, string>>().notNull().default({}),
    remarks: text('remarks'),
    isRechecked: boolean('is_rechecked').notNull().default(false),
    evaluatedByUserId: integer('evaluated_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    publishedAt: timestamp('published_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('exam_result_unique_idx').on(table.examinationId, table.studentId)]
);

// 14. Teacher-Supported Doubt System (No AI Doubt Solver)
export const doubts = pgTable(
  'doubts',
  {
    id: serial('id').primaryKey(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    assignedTeacherId: integer('assigned_teacher_id').references(() => teachers.id, { onDelete: 'set null' }),
    subject: text('subject').notNull(),
    chapter: text('chapter').notNull(),
    questionText: text('question_text').notNull(),
    attachmentName: text('attachment_name'),
    attachmentData: text('attachment_data'),
    status: text('status').notNull().default('Open'), // Open | In Progress | Resolved
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('doubts_student_idx').on(table.studentId)]
);

export const doubtResponses = pgTable('doubt_responses', {
  id: serial('id').primaryKey(),
  doubtId: integer('doubt_id')
    .references(() => doubts.id, { onDelete: 'cascade' })
    .notNull(),
  responderUserId: integer('responder_user_id').references(() => users.id, { onDelete: 'set null' }),
  responderName: text('responder_name').notNull(),
  responderRole: text('responder_role').notNull(),
  message: text('message').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 15. Internal Announcements & Notifications
export const announcements = pgTable(
  'announcements',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    titleHi: text('title_hi'),
    body: text('body').notNull(),
    bodyHi: text('body_hi'),
    category: text('category').notNull().default('General'),
    priority: text('priority').notNull().default('Normal'), // Normal | Important | Urgent
    targetRole: text('target_role').notNull().default('all'),
    batchId: integer('batch_id').references(() => batches.id, { onDelete: 'set null' }),
    attachmentName: text('attachment_name'),
    attachmentMime: text('attachment_mime'),
    attachmentData: text('attachment_data'),
    createdByUserId: integer('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('announcements_role_idx').on(table.targetRole)]
);

// 15b. Student OTP Authentication Challenges
export const studentOtpChallenges = pgTable(
  'student_otp_challenges',
  {
    id: serial('id').primaryKey(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    phoneNormalized: text('phone_normalized').notNull(),
    otpHash: text('otp_hash').notNull(),
    attempts: integer('attempts').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(5),
    expiresAt: timestamp('expires_at').notNull(),
    consumedAt: timestamp('consumed_at'),
    ipAddress: text('ip_address'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('otp_phone_created_idx').on(table.phoneNormalized, table.createdAt)]
);

// 15c. Deduplicated Student Dashboard Notifications
export const studentNotifications = pgTable(
  'student_notifications',
  {
    id: serial('id').primaryKey(),
    studentId: integer('student_id')
      .references(() => students.id, { onDelete: 'cascade' })
      .notNull(),
    dedupeKey: text('dedupe_key').notNull(),
    type: text('type').notNull(), // announcement | test | homework | deadline | photo
    title: text('title').notNull(),
    titleHi: text('title_hi'),
    description: text('description').notNull(),
    descriptionHi: text('description_hi'),
    targetSection: text('target_section').notNull().default('dashboard'),
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('student_notif_dedupe_idx').on(table.studentId, table.dedupeKey),
    index('student_notif_student_idx').on(table.studentId, table.createdAt),
  ]
);

// 16. Website CMS Content
export const websiteContent = pgTable(
  'website_content',
  {
    id: serial('id').primaryKey(),
    sectionType: text('section_type').notNull(), // results | achievements | gallery | testimonials | blog | careers | scholarships | events | faq | about
    title: text('title').notNull(),
    titleHi: text('title_hi'),
    subtitle: text('subtitle'),
    body: text('body').notNull(),
    bodyHi: text('body_hi'),
    metaJson: jsonb('meta_json').$type<Record<string, string>>().notNull().default({}),
    isPublished: boolean('is_published').notNull().default(true),
    displayOrder: integer('display_order').notNull().default(0),
    updatedByUserId: integer('updated_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('website_content_section_idx').on(table.sectionType)]
);

// 17. Audit Logs & System Settings
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    actorUserId: integer('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    actorEmail: text('actor_email').notNull(),
    actorRole: text('actor_role').notNull(),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    details: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('audit_logs_created_idx').on(table.createdAt)]
);

export const systemSettings = pgTable('system_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull().default({}),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Relations
export const studentsRelations = relations(students, ({ one, many }) => ({
  user: one(users, { fields: [students.userId], references: [users.id] }),
  enrolments: many(enrolments),
  feeRecords: many(feeRecords),
  attendance: many(attendance),
  examResults: many(examResults),
  doubts: many(doubts),
}));

export const batchesRelations = relations(batches, ({ one, many }) => ({
  course: one(courses, { fields: [batches.courseId], references: [courses.id] }),
  teacher: one(teachers, { fields: [batches.teacherId], references: [teachers.id] }),
  enrolments: many(enrolments),
  timetables: many(timetables),
}));
