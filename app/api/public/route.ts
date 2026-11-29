import { NextResponse } from 'next/server';
import { asc, desc, eq } from 'drizzle-orm';
import { db } from '@/src/db/index.ts';
import { announcements, courses, teachers, websiteContent } from '@/src/db/schema.ts';
import { ensureBaseSeeded } from '@/src/db/seed.ts';

export async function GET() {
  try {
    await ensureBaseSeeded();

    const [courseList, verifiedFaculty, cmsItems, publicAnnouncements] = await Promise.all([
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
        .limit(8),
    ]);

    return NextResponse.json({
      courses: courseList,
      faculty: verifiedFaculty,
      content: cmsItems,
      announcements: publicAnnouncements,
    });
  } catch (error) {
    console.error('Public data fetch failed:', error);
    return NextResponse.json(
      { error: 'Unable to load institute information right now. Please try again.' },
      { status: 500 }
    );
  }
}
