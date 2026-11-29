import { NextRequest, NextResponse } from 'next/server';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/src/db/index.ts';
import { courses, teachers, websiteContent } from '@/src/db/schema.ts';
import { ensureBaseSeeded } from '@/src/db/seed.ts';

const SearchQuerySchema = z.object({
  q: z.string().trim().max(100).optional().default(''),
  type: z.enum(['all', 'courses', 'faculty', 'faqs', 'blog']).optional().default('all'),
});

export interface SearchResultItem {
  id: string;
  type: 'course' | 'faculty' | 'faq' | 'blog';
  title: string;
  titleHi?: string | null;
  subtitle: string;
  snippet: string;
  href: string;
  meta: string;
  score: number;
}

function scoreMatch(queryLower: string, fields: Array<{ value: string; weight: number }>): number {
  if (!queryLower) return 1;
  const tokens = queryLower.split(/\s+/).filter(Boolean);
  let total = 0;

  for (const field of fields) {
    const lower = field.value.toLowerCase();
    if (!lower) continue;
    if (lower === queryLower) {
      total += field.weight * 5;
    } else if (lower.startsWith(queryLower)) {
      total += field.weight * 3;
    } else if (lower.includes(queryLower)) {
      total += field.weight * 2;
    } else {
      let matchedTokens = 0;
      for (const token of tokens) {
        if (lower.includes(token)) matchedTokens += 1;
      }
      if (matchedTokens > 0) {
        total += field.weight * (matchedTokens / tokens.length);
      }
    }
  }
  return total;
}

function trimSnippet(text: string, max = 125): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

export async function GET(req: NextRequest) {
  try {
    const parsed = SearchQuerySchema.safeParse({
      q: req.nextUrl.searchParams.get('q') ?? '',
      type: req.nextUrl.searchParams.get('type') ?? 'all',
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid search query parameters.' },
        { status: 400 }
      );
    }

    const { q, type } = parsed.data;
    const queryLower = q.toLowerCase();

    await ensureBaseSeeded();

    const includeCourses = type === 'all' || type === 'courses';
    const includeFaculty = type === 'all' || type === 'faculty';
    const includeFaqs = type === 'all' || type === 'faqs';
    const includeBlog = type === 'all' || type === 'blog';

    const contentTypes: string[] = [];
    if (includeFaqs) contentTypes.push('faq');
    if (includeBlog) contentTypes.push('blog');

    const [courseRows, teacherRows, cmsRows] = await Promise.all([
      includeCourses
        ? db
            .select()
            .from(courses)
            .where(eq(courses.isActive, true))
            .orderBy(asc(courses.displayOrder), asc(courses.id))
        : Promise.resolve([]),
      includeFaculty
        ? db
            .select({
              id: teachers.id,
              fullName: teachers.fullName,
              qualification: teachers.qualification,
              experience: teachers.experience,
              subjects: teachers.subjects,
              classesTaught: teachers.classesTaught,
              bio: teachers.bio,
            })
            .from(teachers)
            .where(eq(teachers.isPublicVerified, true))
            .orderBy(asc(teachers.id))
        : Promise.resolve([]),
      contentTypes.length > 0
        ? db
            .select()
            .from(websiteContent)
            .where(
              and(
                inArray(websiteContent.sectionType, contentTypes),
                eq(websiteContent.isPublished, true)
              )
            )
            .orderBy(asc(websiteContent.displayOrder), desc(websiteContent.updatedAt))
        : Promise.resolve([]),
    ]);

    const results: SearchResultItem[] = [];

    for (const course of courseRows) {
      const score = scoreMatch(queryLower, [
        { value: course.name, weight: 5 },
        { value: course.nameHi, weight: 4 },
        { value: course.classOrExam, weight: 5 },
        { value: course.subjects.join(' '), weight: 4 },
        { value: course.description, weight: 2 },
        { value: course.descriptionHi, weight: 2 },
        { value: course.eligibility, weight: 1.5 },
        { value: course.batchInfo, weight: 1.5 },
      ]);
      if (score > 0) {
        results.push({
          id: `course-${course.id}`,
          type: 'course',
          title: course.name,
          titleHi: course.nameHi,
          subtitle: `${course.classOrExam} · ${course.subjects.slice(0, 3).join(', ')}`,
          snippet: trimSnippet(course.description),
          href: `/courses/${course.slug}`,
          meta: `₹${course.annualFee.toLocaleString('en-IN')} / yr`,
          score,
        });
      }
    }

    for (const teacher of teacherRows) {
      const score = scoreMatch(queryLower, [
        { value: teacher.fullName, weight: 5 },
        { value: teacher.subjects.join(' '), weight: 4.5 },
        { value: teacher.classesTaught.join(' '), weight: 4 },
        { value: teacher.qualification, weight: 3 },
        { value: teacher.experience, weight: 2 },
        { value: teacher.bio, weight: 2 },
      ]);
      if (score > 0) {
        results.push({
          id: `faculty-${teacher.id}`,
          type: 'faculty',
          title: teacher.fullName,
          subtitle: `${teacher.qualification} · ${teacher.subjects.join(', ')}`,
          snippet: trimSnippet(teacher.bio),
          href: `/faculty#teacher-${teacher.id}`,
          meta: teacher.experience,
          score,
        });
      }
    }

    for (const item of cmsRows) {
      const isFaq = item.sectionType === 'faq';
      const metaValues = Object.values(item.metaJson ?? {}).join(' ');
      const score = scoreMatch(queryLower, [
        { value: item.title, weight: 5 },
        { value: item.titleHi ?? '', weight: 4 },
        { value: item.subtitle ?? '', weight: 3 },
        { value: metaValues, weight: 3 },
        { value: item.body, weight: 2 },
        { value: item.bodyHi ?? '', weight: 2 },
      ]);
      if (score > 0) {
        results.push({
          id: `${item.sectionType}-${item.id}`,
          type: isFaq ? 'faq' : 'blog',
          title: item.title,
          titleHi: item.titleHi,
          subtitle: item.subtitle || (isFaq ? 'FAQ Topic' : 'Academic Blog'),
          snippet: trimSnippet(item.body),
          href: isFaq ? `/faqs?faq=${item.id}` : `/blog/${item.id}`,
          meta: item.metaJson?.category || item.metaJson?.subject || (isFaq ? 'FAQ' : 'Article'),
          score,
        });
      }
    }

    if (queryLower) {
      results.sort((a, b) => b.score - a.score);
    }

    const limited = queryLower
      ? results.slice(0, 18)
      : [
          ...results.filter((r) => r.type === 'course').slice(0, 4),
          ...results.filter((r) => r.type === 'faculty').slice(0, 3),
          ...results.filter((r) => r.type === 'faq').slice(0, 3),
          ...results.filter((r) => r.type === 'blog').slice(0, 2),
        ];

    return NextResponse.json({
      query: q,
      total: results.length,
      counts: {
        all: results.length,
        courses: results.filter((r) => r.type === 'course').length,
        faculty: results.filter((r) => r.type === 'faculty').length,
        faqs: results.filter((r) => r.type === 'faq').length,
        blog: results.filter((r) => r.type === 'blog').length,
      },
      results: limited,
    });
  } catch (error) {
    console.error('Global search error:', error);
    return NextResponse.json(
      { error: 'Search is temporarily unavailable. Please try again.' },
      { status: 500 }
    );
  }
}
