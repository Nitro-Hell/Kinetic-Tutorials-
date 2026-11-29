import { asc, desc, eq } from 'drizzle-orm';
import { db } from '@/src/db/index.ts';
import { announcements, courses, teachers, websiteContent } from '@/src/db/schema.ts';
import { ensureBaseSeeded } from '@/src/db/seed.ts';
import { HomeLandingClient } from '@/components/HomeLandingClient';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let courseList: Array<typeof courses.$inferSelect> = [];
  let verifiedFaculty: Array<{
    id: number;
    fullName: string;
    qualification: string;
    experience: string;
    subjects: string[];
    classesTaught: string[];
    bio: string;
    photoUrl: string | null;
  }> = [];
  let cmsItems: Array<typeof websiteContent.$inferSelect> = [];
  let publicAnnouncements: Array<{
    id: number;
    title: string;
    titleHi: string | null;
    body: string;
    bodyHi: string | null;
    category: string;
    createdAt: string;
  }> = [];
  let loadError: string | undefined;

  try {
    await ensureBaseSeeded();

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

    courseList = fetchedCourses;
    verifiedFaculty = fetchedFaculty;
    cmsItems = fetchedCms;
    publicAnnouncements = fetchedAnnouncements.map((a) => ({
      ...a,
      createdAt: a.createdAt.toISOString(),
    }));
  } catch (error) {
    console.error('HomePage DB query failed:', error);
    loadError =
      'Institute records are temporarily unavailable. Please refresh in a moment or call +91 98684 95689.';
  }

  return (
    <HomeLandingClient
      courses={courseList}
      faculty={verifiedFaculty}
      content={cmsItems}
      announcements={publicAnnouncements}
      loadError={loadError}
    />
  );
}
