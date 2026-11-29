import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '@/src/db/index.ts';
import { websiteContent } from '@/src/db/schema.ts';
import { ensureBaseSeeded } from '@/src/db/seed.ts';
import { generateFaqJsonLd, getSiteBaseUrl, serializeJsonLd } from '@/src/lib/seo';
import { CmsSectionListView, PublicPageShell } from '@/components/PublicSectionPage';

export const dynamic = 'force-dynamic';

const SECTION_META: Record<
  string,
  { dbKey: string; kicker: string; title: string; subtitle: string }
> = {
  results: {
    dbKey: 'results',
    kicker: 'Examination Results',
    title: 'Verified Student Results',
    subtitle: 'Board and competitive examination results published by authorised institute administrators.',
  },
  achievements: {
    dbKey: 'achievements',
    kicker: 'Academic Achievements',
    title: 'Institute & Student Achievements',
    subtitle: 'Verified academic milestones managed directly through the administration CMS.',
  },
  gallery: {
    dbKey: 'gallery',
    kicker: 'Campus & Classroom Gallery',
    title: 'Inside Kinetic Tutorials',
    subtitle: 'Physical classroom spaces, study desks, testing hall, and reference library in Mayur Vihar Phase 1.',
  },
  testimonials: {
    dbKey: 'testimonials',
    kicker: 'Student & Parent Feedback',
    title: 'Testimonials',
    subtitle: 'Verified feedback submitted by students and parents and approved by institute administration.',
  },
  blog: {
    dbKey: 'blog',
    kicker: 'Academic Articles',
    title: 'Kinetic Tutorials Study Blog',
    subtitle: 'Exam preparation strategies, Physics study notes, and revision guides authored by faculty.',
  },
  careers: {
    dbKey: 'careers',
    kicker: 'Join Our Faculty',
    title: 'Careers at Kinetic Tutorials',
    subtitle: 'On-site offline classroom teaching and academic coordination openings in Mayur Vihar Phase 1, Delhi.',
  },
  scholarships: {
    dbKey: 'scholarships',
    kicker: 'Merit & Concessions',
    title: 'Scholarships & Diagnostic Assessments',
    subtitle: 'Information on merit-based classroom fee concessions announced by institute administration.',
  },
  events: {
    dbKey: 'events',
    kicker: 'Campus Schedule',
    title: 'Events, Orientations & Seminars',
    subtitle: 'Upcoming offline orientations, parent-teacher meetings, and mock test schedules.',
  },
  faqs: {
    dbKey: 'faq',
    kicker: 'Frequently Asked Questions',
    title: 'Admissions, Classroom & Portal FAQs',
    subtitle: 'Clear answers regarding offline teaching, fee receipts, parent access, and application tracking.',
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section } = await params;
  const meta = SECTION_META[section];
  if (!meta) {
    return {
      title: 'Page Not Found | Kinetic Tutorials',
    };
  }
  const canonicalUrl = `${getSiteBaseUrl()}/${section}`;
  const title = `${meta.title} | Kinetic Tutorials`;

  return {
    title,
    description: meta.subtitle,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      type: 'website',
      url: canonicalUrl,
      siteName: 'Kinetic Tutorials',
      title,
      description: meta.subtitle,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: meta.subtitle,
    },
  };
}

export default async function DynamicPublicSectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ faq?: string }>;
}) {
  const { section } = await params;
  const resolvedSearchParams = await searchParams;
  const meta = SECTION_META[section];
  if (!meta) {
    notFound();
  }

  await ensureBaseSeeded();
  const items = await db
    .select()
    .from(websiteContent)
    .where(and(eq(websiteContent.sectionType, meta.dbKey), eq(websiteContent.isPublished, true)))
    .orderBy(asc(websiteContent.displayOrder), desc(websiteContent.updatedAt));

  const faqParam = resolvedSearchParams.faq ? Number(resolvedSearchParams.faq) : undefined;
  const initialFaqId =
    typeof faqParam === 'number' && Number.isInteger(faqParam) && faqParam > 0
      ? faqParam
      : undefined;

  const faqJsonLd = section === 'faqs' && items.length > 0 ? generateFaqJsonLd(items) : null;

  return (
    <PublicPageShell kicker={meta.kicker} title={meta.title} subtitle={meta.subtitle}>
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqJsonLd) }}
        />
      )}
      <CmsSectionListView section={meta.dbKey} items={items} initialFaqId={initialFaqId} />
    </PublicPageShell>
  );
}
