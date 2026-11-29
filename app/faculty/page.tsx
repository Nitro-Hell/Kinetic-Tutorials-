import { getPublicFaculty } from '@/src/lib/public-data';
import { FacultyDirectoryView, PublicPageShell } from '@/components/PublicSectionPage';

export const dynamic = 'force-dynamic';

export default async function FacultyPage() {
  const verifiedFaculty = await getPublicFaculty();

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
