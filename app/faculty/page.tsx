import { asc, eq } from 'drizzle-orm';
import { db } from '@/src/db/index.ts';
import { teachers } from '@/src/db/schema.ts';
import { FacultyDirectoryView, PublicPageShell } from '@/components/PublicSectionPage';

export const dynamic = 'force-dynamic';

export default async function FacultyPage() {
  const verifiedFaculty = await db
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

  return (
    <PublicPageShell
      kicker="Verified Faculty"
      title="Classroom Educators at Kinetic Tutorials"
      subtitle="Only verified faculty profiles entered and approved by institute administration are published here."
    >
      <FacultyDirectoryView faculty={verifiedFaculty} />
    </PublicPageShell>
  );
}
