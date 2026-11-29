import { asc, eq } from 'drizzle-orm';
import { db } from '@/src/db/index.ts';
import { courses } from '@/src/db/schema.ts';
import { ensureBaseSeeded } from '@/src/db/seed.ts';
import { ContactView, PublicPageShell } from '@/components/PublicSectionPage';

export const dynamic = 'force-dynamic';

export default async function ContactPage() {
  await ensureBaseSeeded();
  const list = await db
    .select()
    .from(courses)
    .where(eq(courses.isActive, true))
    .orderBy(asc(courses.displayOrder), asc(courses.id));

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
