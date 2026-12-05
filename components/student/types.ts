export type StudentSectionId =
  | 'dashboard'
  | 'attendance'
  | 'performance'
  | 'timetable'
  | 'tests'
  | 'homework'
  | 'announcements'
  | 'materials'
  | 'profile';

export interface StudentCourseInfo {
  id: number;
  name: string;
  nameHi: string;
  classOrExam: string;
  subjects: string[];
}

export interface StudentBatchInfo {
  id: number;
  name: string;
  subjectName: string | null;
  classroom: string;
  scheduleText: string;
  courseName: string;
  teacherName: string;
}

export interface StudentProfileData {
  id: number;
  fullName: string;
  currentClass: string;
  academicSession: string;
  phone: string;
  email: string | null;
  guardianName: string;
  status: string;
  approvedPhotoData: string | null;
  approvedPhotoMime: string | null;
  pendingPhotoData: string | null;
  pendingPhotoMime: string | null;
  photoStatus: 'None' | 'Pending' | 'Approved' | 'Rejected';
  photoRejectionReason: string | null;
  photoSubmittedAt: string | null;
  photoReviewedAt: string | null;
  courses: StudentCourseInfo[];
  batches: StudentBatchInfo[];
}

export interface AttendanceRecordItem {
  id: number;
  date: string;
  status: 'Present' | 'Absent' | 'Late' | 'Holiday';
  subject: string;
  batchName: string;
  remarks: string | null;
}

export interface AttendanceSubjectStat {
  subject: string;
  conducted: number;
  attended: number;
  absent: number;
  percentage: number;
}

export interface StudentAttendanceData {
  overallPercentage: number | null;
  totalConducted: number;
  totalAttended: number;
  totalAbsent: number;
  totalLate: number;
  totalHolidays: number;
  subjectBreakdown: AttendanceSubjectStat[];
  records: AttendanceRecordItem[];
}

export interface PerformanceResultItem {
  id: number;
  examinationId: number;
  testName: string;
  examType: string;
  subject: string;
  scheduledDate: string;
  marksObtained: number;
  maxMarks: number;
  percentage: number;
  grade: string;
  remarks: string | null;
  publishedAt: string;
  previousDelta: number | null;
}

export interface PerformanceSubjectStat {
  subject: string;
  testsCount: number;
  totalObtained: number;
  totalMax: number;
  averagePercentage: number;
}

export interface StudentPerformanceData {
  averagePercentage: number | null;
  totalTests: number;
  latestTest: PerformanceResultItem | null;
  results: PerformanceResultItem[];
  subjectBreakdown: PerformanceSubjectStat[];
}

export interface TimetableSlotItem {
  id: number;
  dayOfWeek: string;
  subject: string;
  teacherName: string;
  startTime: string;
  endTime: string;
  classroom: string;
  batchName: string;
  isHoliday: boolean;
  holidayNote: string | null;
}

export interface StudentTimetableData {
  schedule: TimetableSlotItem[];
  sundaySetting: {
    isHoliday: boolean;
    note: string;
    noteHi: string;
    hasScheduledClasses: boolean;
  };
}

export interface UpcomingTestItem {
  id: number;
  title: string;
  examType: string;
  subject: string;
  scheduledDate: string;
  startTime: string;
  durationMinutes: number;
  maxMarks: number;
  syllabus: string | null;
  batchName: string;
  mode: string;
}

export interface HomeworkSubmissionItem {
  id: number;
  responseText: string;
  attachmentName: string | null;
  attachmentMime: string | null;
  attachmentSizeBytes: number;
  status: string;
  teacherFeedback: string | null;
  marksAwarded: number | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export interface ContentAttachmentItem {
  id: number;
  fileName: string;
  fileMime: string;
  fileSizeBytes: number;
  source: 'content_file' | 'material' | 'assignment';
}

export interface HomeworkItem {
  id: number;
  title: string;
  classLevel?: string;
  instructions: string;
  teacherRemarks?: string | null;
  subject: string;
  assignedDate?: string;
  dueDate: string;
  assignmentType: string;
  batchName: string;
  teacherName: string;
  hasAttachment: boolean;
  attachmentName: string | null;
  attachments?: ContentAttachmentItem[];
  createdAt: string;
  status: 'Pending' | 'Submitted' | 'Reviewed';
  isPastDeadline: boolean;
  submission: HomeworkSubmissionItem | null;
}

export interface AnnouncementItem {
  id: number;
  title: string;
  titleHi: string | null;
  body: string;
  bodyHi: string | null;
  category: string;
  priority: 'Normal' | 'Important' | 'Urgent';
  hasAttachment: boolean;
  attachmentName: string | null;
  attachmentMime: string | null;
  createdAt: string;
}

export interface StudyMaterialItem {
  id: number;
  title: string;
  description: string | null;
  teacherMessage?: string | null;
  subject: string;
  chapter: string;
  classLevel: string;
  batchName?: string | null;
  materialType: 'Teacher Notes' | 'Institute PDFs' | 'Worksheets' | string;
  fileName: string;
  fileMime: string;
  fileSizeBytes: number;
  attachments?: ContentAttachmentItem[];
  uploadedByName?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface StudentNotificationItem {
  id: number;
  type: string;
  title: string;
  titleHi: string | null;
  description: string;
  descriptionHi: string | null;
  targetSection: StudentSectionId;
  isRead: boolean;
  createdAt: string;
}

export interface StudentDashboardPayload {
  profile: StudentProfileData;
  preferredLanguage: 'en' | 'hi';
  attendance: StudentAttendanceData;
  performance: StudentPerformanceData;
  timetable: StudentTimetableData;
  upcomingTests: UpcomingTestItem[];
  homework: HomeworkItem[];
  announcements: AnnouncementItem[];
  materials: {
    recent: StudyMaterialItem[];
    all: StudyMaterialItem[];
  };
  notifications: {
    items: StudentNotificationItem[];
    unreadCount: number;
  };
}

export type FileResourceType =
  | 'material'
  | 'assignment'
  | 'submission'
  | 'announcement'
  | 'content_file';

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
