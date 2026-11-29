import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import {
  db,
  isDatabaseConfigured,
  isDatabaseTemporarilyUnreachable,
  markDatabaseUnreachable,
} from '@/src/db/index.ts';
import { announcements, courses, teachers, websiteContent } from '@/src/db/schema.ts';
import {
  ensureBaseSeeded,
  INITIAL_BLOG_POSTS,
  INITIAL_CMS_CONTENT,
  INITIAL_COURSES,
} from '@/src/db/seed.ts';

export interface SerializableCourse {
  id: number;
  slug: string;
  name: string;
  nameHi: string;
  category: string;
  classOrExam: string;
  description: string;
  descriptionHi: string;
  subjects: string[];
  duration: string;
  eligibility: string;
  annualFee: number;
  batchInfo: string;
  isActive: boolean;
  displayOrder: number;
}

export interface SerializableFaculty {
  id: number;
  fullName: string;
  qualification: string;
  experience: string;
  subjects: string[];
  classesTaught: string[];
  bio: string;
  photoUrl: string | null;
}

export interface SerializableCmsItem {
  id: number;
  sectionType: string;
  title: string;
  titleHi: string | null;
  subtitle: string | null;
  body: string;
  bodyHi: string | null;
  metaJson: Record<string, string>;
  displayOrder: number;
  updatedAt: string;
}

export interface SerializableAnnouncement {
  id: number;
  title: string;
  titleHi: string | null;
  body: string;
  bodyHi: string | null;
  category: string;
  createdAt: string;
}

const FALLBACK_UPDATED_ISO = '2026-04-01T00:00:00.000Z';

const FALLBACK_COURSES: SerializableCourse[] = INITIAL_COURSES.map((course, idx) => ({
  id: idx + 1,
  slug: course.slug,
  name: course.name,
  nameHi: course.nameHi,
  category: course.category,
  classOrExam: course.classOrExam,
  description: course.description,
  descriptionHi: course.descriptionHi,
  subjects: [...course.subjects],
  duration: course.duration,
  eligibility: course.eligibility,
  annualFee: course.annualFee,
  batchInfo: course.batchInfo,
  isActive: true,
  displayOrder: course.displayOrder,
}));

const FALLBACK_CMS_ALL: SerializableCmsItem[] = [
  ...INITIAL_CMS_CONTENT,
  ...INITIAL_BLOG_POSTS,
].map((item, idx) => ({
  id: idx + 1,
  sectionType: item.sectionType,
  title: item.title,
  titleHi: item.titleHi ?? null,
  subtitle: item.subtitle ?? null,
  body: item.body,
  bodyHi: item.bodyHi ?? null,
  metaJson: (item.metaJson as Record<string, string>) ?? {},
  displayOrder: item.displayOrder ?? idx + 1,
  updatedAt: FALLBACK_UPDATED_ISO,
}));

function canQueryDatabase(): boolean {
  return isDatabaseConfigured() && !isDatabaseTemporarilyUnreachable();
}

function toIsoStringSafe(value: Date | string | null | undefined): string {
  if (!value) return FALLBACK_UPDATED_ISO;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? FALLBACK_UPDATED_ISO : value.toISOString();
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? FALLBACK_UPDATED_ISO : parsed.toISOString();
}

function mapCourseRow(row: typeof courses.$inferSelect): SerializableCourse {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    nameHi: row.nameHi,
    category: row.category,
    classOrExam: row.classOrExam,
    description: row.description,
    descriptionHi: row.descriptionHi,
    subjects: Array.isArray(row.subjects) ? row.subjects : [],
    duration: row.duration,
    eligibility: row.eligibility,
    annualFee: row.annualFee,
    batchInfo: row.batchInfo,
    isActive: row.isActive,
    displayOrder: row.displayOrder,
  };
}

function mapCmsRow(row: typeof websiteContent.$inferSelect): SerializableCmsItem {
  return {
    id: row.id,
    sectionType: row.sectionType,
    title: row.title,
    titleHi: row.titleHi ?? null,
    subtitle: row.subtitle ?? null,
    body: row.body,
    bodyHi: row.bodyHi ?? null,
    metaJson: (row.metaJson as Record<string, string>) ?? {},
    displayOrder: row.displayOrder,
    updatedAt: toIsoStringSafe(row.updatedAt),
  };
}

export async function getPublicCourses(): Promise<SerializableCourse[]> {
  if (!canQueryDatabase()) {
    return FALLBACK_COURSES;
  }

  try {
    const ready = await ensureBaseSeeded();
    if (!ready) return FALLBACK_COURSES;

    const rows = await db
      .select()
      .from(courses)
      .where(eq(courses.isActive, true))
      .orderBy(asc(courses.displayOrder), asc(courses.id));
    return rows.length > 0 ? rows.map(mapCourseRow) : FALLBACK_COURSES;
  } catch (error) {
    markDatabaseUnreachable();
    console.warn('Falling back to base course catalog (DB unreachable):', (error as Error)?.message);
    return FALLBACK_COURSES;
  }
}

export async function getPublicCourseBySlug(slug: string): Promise<SerializableCourse | null> {
  if (!canQueryDatabase()) {
    return FALLBACK_COURSES.find((c) => c.slug === slug) ?? null;
  }

  try {
    const ready = await ensureBaseSeeded();
    if (!ready) return FALLBACK_COURSES.find((c) => c.slug === slug) ?? null;

    const [row] = await db
      .select()
      .from(courses)
      .where(eq(courses.slug, slug))
      .limit(1);
    if (row && row.isActive) {
      return mapCourseRow(row);
    }
    return null;
  } catch (error) {
    markDatabaseUnreachable();
    console.warn('Falling back to base course lookup (DB unreachable):', (error as Error)?.message);
    return FALLBACK_COURSES.find((c) => c.slug === slug) ?? null;
  }
}

export async function getPublicFaculty(): Promise<SerializableFaculty[]> {
  if (!canQueryDatabase()) {
    return [];
  }

  try {
    const rows = await db
      .select({
        id: teachers.id,
        fullName: teachers.fullName,
        qualification: teachers.qualification,
        experience: teachers.experience,
        subjects: teachers.subjects,
        classesTaught: teachers.classesTaught,
        bio: teachers.bio,
        photoUrl: teachers.photoUrl,
      })
      .from(teachers)
      .where(eq(teachers.isPublicVerified, true))
      .orderBy(asc(teachers.id));

    return rows.map((r) => ({
      ...r,
      subjects: Array.isArray(r.subjects) ? r.subjects : [],
      classesTaught: Array.isArray(r.classesTaught) ? r.classesTaught : [],
    }));
  } catch (error) {
    markDatabaseUnreachable();
    console.warn('Verified faculty query skipped (DB unreachable):', (error as Error)?.message);
    return [];
  }
}

export async function getPublicCmsBySection(sectionType: string): Promise<SerializableCmsItem[]> {
  const fallbackForSection = FALLBACK_CMS_ALL.filter((item) => item.sectionType === sectionType);

  if (!canQueryDatabase()) {
    return fallbackForSection;
  }

  try {
    const ready = await ensureBaseSeeded();
    if (!ready) return fallbackForSection;

    const rows = await db
      .select()
      .from(websiteContent)
      .where(
        and(eq(websiteContent.sectionType, sectionType), eq(websiteContent.isPublished, true))
      )
      .orderBy(asc(websiteContent.displayOrder), desc(websiteContent.updatedAt));
    return rows.map(mapCmsRow);
  } catch (error) {
    markDatabaseUnreachable();
    console.warn(
      `Falling back to base CMS content for "${sectionType}" (DB unreachable):`,
      (error as Error)?.message
    );
    return fallbackForSection;
  }
}

export async function getPublicCmsBySections(
  sectionTypes: string[]
): Promise<SerializableCmsItem[]> {
  const fallback = FALLBACK_CMS_ALL.filter((item) => sectionTypes.includes(item.sectionType));

  if (!canQueryDatabase()) {
    return fallback;
  }

  try {
    const ready = await ensureBaseSeeded();
    if (!ready) return fallback;

    const rows = await db
      .select()
      .from(websiteContent)
      .where(
        and(
          inArray(websiteContent.sectionType, sectionTypes),
          eq(websiteContent.isPublished, true)
        )
      )
      .orderBy(asc(websiteContent.displayOrder), desc(websiteContent.updatedAt));
    return rows.map(mapCmsRow);
  } catch (error) {
    markDatabaseUnreachable();
    console.warn('Falling back to base CMS search content (DB unreachable):', (error as Error)?.message);
    return fallback;
  }
}

export async function getPublicBlogPosts(): Promise<SerializableCmsItem[]> {
  return getPublicCmsBySection('blog');
}

export async function getPublicHomeData(): Promise<{
  courses: SerializableCourse[];
  faculty: SerializableFaculty[];
  content: SerializableCmsItem[];
  announcements: SerializableAnnouncement[];
}> {
  const fallback = {
    courses: FALLBACK_COURSES,
    faculty: [],
    content: FALLBACK_CMS_ALL,
    announcements: [],
  };

  if (!canQueryDatabase()) {
    return fallback;
  }

  try {
    const ready = await ensureBaseSeeded();
    if (!ready) return fallback;

    const [fetchedCourses, fetchedFaculty, fetchedCms, fetchedAnnouncements] = await Promise.all([
      db
        .select()
        .from(courses)
        .where(eq(courses.isActive, true))
        .orderBy(asc(courses.displayOrder), asc(courses.id)),
      db
        .select({
          id: teachers.id,
          fullName: teachers.fullName,
          qualification: teachers.qualification,
          experience: teachers.experience,
          subjects: teachers.subjects,
          classesTaught: teachers.classesTaught,
          bio: teachers.bio,
          photoUrl: teachers.photoUrl,
        })
        .from(teachers)
        .where(eq(teachers.isPublicVerified, true))
        .orderBy(asc(teachers.id)),
      db
        .select()
        .from(websiteContent)
        .where(eq(websiteContent.isPublished, true))
        .orderBy(asc(websiteContent.displayOrder), desc(websiteContent.updatedAt)),
      db
        .select({
          id: announcements.id,
          title: announcements.title,
          titleHi: announcements.titleHi,
          body: announcements.body,
          bodyHi: announcements.bodyHi,
          category: announcements.category,
          createdAt: announcements.createdAt,
        })
        .from(announcements)
        .where(eq(announcements.targetRole, 'all'))
        .orderBy(desc(announcements.createdAt))
        .limit(6),
    ]);

    return {
      courses: fetchedCourses.length > 0 ? fetchedCourses.map(mapCourseRow) : FALLBACK_COURSES,
      faculty: fetchedFaculty.map((r) => ({
        ...r,
        subjects: Array.isArray(r.subjects) ? r.subjects : [],
        classesTaught: Array.isArray(r.classesTaught) ? r.classesTaught : [],
      })),
      content: fetchedCms.length > 0 ? fetchedCms.map(mapCmsRow) : FALLBACK_CMS_ALL,
      announcements: fetchedAnnouncements.map((a) => ({
        ...a,
        createdAt: toIsoStringSafe(a.createdAt),
      })),
    };
  } catch (error) {
    markDatabaseUnreachable();
    console.warn('HomePage DB query fell back cleanly to base catalog:', (error as Error)?.message);
    return fallback;
  }
}
