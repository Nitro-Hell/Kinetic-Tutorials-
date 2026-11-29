import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, asc, desc, eq } from 'drizzle-orm';
import { ArrowLeft, ArrowRight, BookOpen, Calendar } from 'lucide-react';
import { db } from '@/src/db/index.ts';
import { websiteContent } from '@/src/db/schema.ts';
import { ensureBaseSeeded } from '@/src/db/seed.ts';
import {
  extractSubjectsAndExams,
  generateBlogPostJsonLd,
  generateDynamicMetaTags,
  serializeJsonLd,
} from '@/src/lib/seo';
import { INSTITUTE_INFO } from '@/src/lib/i18n';
import { PublicPageShell } from '@/components/PublicSectionPage';
import { BlogArticleFadeIn } from '@/components/BlogArticleFadeIn';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return {
      title: `Article Not Found | ${INSTITUTE_INFO.name}`,
      description: `Academic study articles and exam strategies from ${INSTITUTE_INFO.name}, Mayur Vihar Phase 1, Delhi.`,
    };
  }

  await ensureBaseSeeded();
  const [post] = await db
    .select()
    .from(websiteContent)
    .where(
      and(
        eq(websiteContent.id, numericId),
        eq(websiteContent.sectionType, 'blog'),
        eq(websiteContent.isPublished, true)
      )
    )
    .limit(1);

  if (!post) {
    return {
      title: `Article Not Found | ${INSTITUTE_INFO.name}`,
      description: `Academic study articles and exam strategies from ${INSTITUTE_INFO.name}, Mayur Vihar Phase 1, Delhi.`,
    };
  }

  return generateDynamicMetaTags({
    type: 'blog',
    data: post,
  });
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    notFound();
  }

  await ensureBaseSeeded();

  const posts = await db
    .select()
    .from(websiteContent)
    .where(and(eq(websiteContent.sectionType, 'blog'), eq(websiteContent.isPublished, true)))
    .orderBy(asc(websiteContent.displayOrder), desc(websiteContent.updatedAt));

  const post = posts.find((p) => p.id === numericId);
  if (!post) {
    notFound();
  }

  const related = posts.filter((p) => p.id !== post.id).slice(0, 3);
  const topics = extractSubjectsAndExams(
    `${post.title} ${post.subtitle ?? ''} ${post.body}`,
    [post.metaJson?.subject ?? '', post.metaJson?.exam ?? ''].filter(Boolean)
  );
  const jsonLd = generateBlogPostJsonLd(post);
  const displayDate =
    post.metaJson?.date ||
    new Date(post.updatedAt).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

  return (
    <PublicPageShell
      kicker={post.subtitle || 'Academic Study Guide'}
      title={post.title}
      subtitle={`Published by ${INSTITUTE_INFO.name} Offline Classroom Faculty · Mayur Vihar Phase 1, Delhi`}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <BlogArticleFadeIn articleKey={post.id} className="lg:col-span-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
            <Link
              href="/blog"
              className="inline-flex items-center gap-1.5 font-semibold text-slate-300 hover:text-[#00D4FF]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Academic Blog
            </Link>
            <span className="inline-flex items-center gap-1.5 font-mono text-slate-400">
              <Calendar className="w-3.5 h-3.5 text-[#39FF14]" />
              {displayDate}
            </span>
          </div>

          <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-6 sm:p-8 space-y-6">
            {topics.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-[#00D4FF]">
                {topics.map((topic, i) => (
                  <span key={topic}>
                    {i > 0 && <span className="text-slate-600 mr-3">·</span>}
                    {topic}
                  </span>
                ))}
              </div>
            )}

            <div className="space-y-4 text-sm sm:text-base text-slate-200 leading-relaxed whitespace-pre-line">
              {post.body}
            </div>

            {post.bodyHi && (
              <div className="pt-6 border-t border-slate-800 space-y-3">
                <h2 className="font-display text-lg font-bold text-white">
                  {post.titleHi || 'हिन्दी सारांश'}
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed whitespace-pre-line">
                  {post.bodyHi}
                </p>
              </div>
            )}
          </div>
        </BlogArticleFadeIn>

        <aside className="lg:col-span-4 space-y-6">
          <div className="rounded-xl bg-[#0B1224] border border-[#00D4FF]/40 p-6 space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono text-[#39FF14]">
              <BookOpen className="w-4 h-4" />
              <span>Offline Classroom Batches</span>
            </div>
            <h2 className="font-display text-lg font-bold text-white">
              Prepare with Personal Faculty Mentorship
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Structured offline coaching for Classes 6–12, JEE, NEET, and SSC CGL at A-13,
              Acharya Niketan, Mayur Vihar Phase 1, Delhi.
            </p>
            <div className="pt-2 flex flex-col gap-2.5">
              <Link
                href="/courses"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold hover:bg-[#3CE1FF]"
              >
                Explore All Courses
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-700 text-xs font-semibold text-white hover:border-[#39FF14]"
              >
                Admission Enquiry
              </Link>
            </div>
          </div>

          {related.length > 0 && (
            <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-white">
                More Academic Articles
              </h2>
              <div className="divide-y divide-slate-800">
                {related.map((item) => (
                  <Link
                    key={item.id}
                    href={`/blog/${item.id}`}
                    className="block py-3 first:pt-0 last:pb-0 group"
                  >
                    <p className="text-xs font-mono text-[#00D4FF]">
                      {item.subtitle || 'Study Guide'}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-100 group-hover:text-[#00D4FF] transition-colors">
                      {item.title}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </PublicPageShell>
  );
}
