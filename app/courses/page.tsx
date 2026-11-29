import type { Metadata } from 'next';
import { getPublicCourses } from '@/src/lib/public-data';
import { getSiteBaseUrl } from '@/src/lib/seo';
import { CoursesDirectoryView, PublicPageShell } from '@/components/PublicSectionPage';

export const dynamic = 'force-dynamic';

const coursesUrl = `${getSiteBaseUrl()}/courses`;

export const metadata: Metadata = {
  title: 'Offline Courses for Classes 6–12 (Science, Commerce & Arts), JEE, NEET & SSC CGL | Kinetic Tutorials',
  description:
    'Explore structured offline classroom courses for Classes 6–12 (Science, Commerce & Arts), JEE, NEET, SSC CGL, and Government Exams at Kinetic Tutorials, Mayur Vihar Phase 1, Delhi.',
  alternates: { canonical: coursesUrl },
  openGraph: {
    type: 'website',
    url: coursesUrl,
    siteName: 'Kinetic Tutorials',
    title: 'Offline Courses for Classes 6–12 (Science, Commerce & Arts), JEE, NEET & SSC CGL | Kinetic Tutorials',
    description:
      'Compare subjects, eligibility, schedules, and annual offline fees for Classes 6–12 (Science, Commerce & Arts), JEE, NEET, and SSC CGL batches in Delhi.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Courses & Offline Classroom Batches | Kinetic Tutorials',
    description:
      'Classes 6–12 (Science, Commerce & Arts), JEE, NEET & SSC CGL offline classroom courses in Mayur Vihar Phase 1, Delhi.',
  },
};

export default async function CoursesPage() {
  const list = await getPublicCourses();

  return (
    <PublicPageShell
      kicker="Academic Programmes"
      title="Courses & Offline Classroom Batches"
      subtitle="School education from Classes 6 to 12 across Science, Commerce, and Arts / Humanities alongside structured JEE, NEET, SSC CGL, and Government Competitive Examination batches."
    >
      <CoursesDirectoryView courses={list} />
    </PublicPageShell>
  );
}
