import { getPublicCourses } from '@/src/lib/public-data';
import { ContactView, PublicPageShell } from '@/components/PublicSectionPage';

export const dynamic = 'force-dynamic';

export default async function ContactPage() {
  const list = await getPublicCourses();

  return (
    <PublicPageShell
      kicker="Contact Us"
      title="Visit or Call Kinetic Tutorials"
      subtitle="Speak with our academic office for offline batch timings, classroom counselling, and admission procedures."
    >
      <ContactView courses={list} />
    </PublicPageShell>
  );
}
