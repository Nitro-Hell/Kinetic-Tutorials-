import type { Metadata } from 'next';
import { INSTITUTE_INFO } from './i18n';

export interface CourseSeoInput {
  id?: number;
  slug: string;
  name: string;
  nameHi?: string | null;
  category: string;
  classOrExam: string;
  description: string;
  subjects: string[];
  duration: string;
  eligibility: string;
  annualFee: number;
  batchInfo: string;
}

export interface BlogPostSeoInput {
  id: number;
  title: string;
  titleHi?: string | null;
  subtitle?: string | null;
  body: string;
  metaJson?: Record<string, string> | null;
  updatedAt?: Date | string | null;
}

export type DynamicMetaTarget =
  | { type: 'course'; data: CourseSeoInput }
  | { type: 'blog'; data: BlogPostSeoInput };

const SUBJECT_EXAM_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bphysics\b/i, label: 'Physics' },
  { pattern: /\bchemistry\b/i, label: 'Chemistry' },
  { pattern: /\bmath(?:ematics|s)?\b/i, label: 'Mathematics' },
  { pattern: /\bbiology\b/i, label: 'Biology' },
  { pattern: /\bscience\b/i, label: 'Science' },
  { pattern: /\bcommerce\b/i, label: 'Commerce' },
  { pattern: /\baccountancy\b/i, label: 'Accountancy' },
  { pattern: /\bbusiness\s+studies\b/i, label: 'Business Studies' },
  { pattern: /\beconomics\b/i, label: 'Economics' },
  { pattern: /\bapplied\s+math(?:ematics|s)?\b/i, label: 'Applied Mathematics' },
  { pattern: /\b(?:arts|humanities)\b/i, label: 'Arts & Humanities' },
  { pattern: /\bhistory\b/i, label: 'History' },
  { pattern: /\bpolitical\s+science\b/i, label: 'Political Science' },
  { pattern: /\bgeography\b/i, label: 'Geography' },
  { pattern: /\bsociology\b/i, label: 'Sociology' },
  { pattern: /\bpsychology\b/i, label: 'Psychology' },
  { pattern: /\benglish\b/i, label: 'English' },
  { pattern: /\bquantitative\s+aptitude\b/i, label: 'Quantitative Aptitude' },
  { pattern: /\breasoning\b/i, label: 'Reasoning' },
  { pattern: /\bgeneral\s+awareness\b/i, label: 'General Awareness' },
  { pattern: /\bjee(?:\s+main|\s+advanced)?\b/i, label: 'JEE' },
  { pattern: /\bneet(?:\s+ug)?\b/i, label: 'NEET' },
  { pattern: /\bcuet(?:\s+ug)?\b/i, label: 'CUET' },
  { pattern: /\bssc\s+cgl\b/i, label: 'SSC CGL' },
  { pattern: /\bssc\s+chsl\b/i, label: 'SSC CHSL' },
  { pattern: /\bncert\b/i, label: 'NCERT' },
  { pattern: /\bboard\s+exams?\b/i, label: 'Board Exams' },
  { pattern: /\bclass\s+(?:6|7|8|9|10|11|12)\b/gi, label: 'School Classes 6-12' },
];

export function getSiteBaseUrl(): string {
  const candidates = [
    process.env.APP_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
  ];

  for (const candidate of candidates) {
    const raw = candidate?.trim();
    if (!raw) continue;
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    try {
      const parsed = new URL(normalized);
      return parsed.origin.replace(/\/+$/, '');
    } catch {
      // Ignore malformed env var and continue to next fallback
    }
  }
  return 'http://localhost:3000';
}

function safeIsoDate(input?: Date | string | null): string | undefined {
  if (!input) return undefined;
  const d = input instanceof Date ? input : new Date(input);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

function cleanWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Truncates text cleanly at a word boundary to stay within search engine snippet guidelines.
 */
function fitLength(text: string, maxLength: number): string {
  const normalized = cleanWhitespace(text);
  if (normalized.length <= maxLength) return normalized;
  const sliced = normalized.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > Math.floor(maxLength * 0.65) ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[.,;:\-–—]+$/, '')}…`;
}

/**
 * Ensures description sits comfortably in the optimal 120–160 char SEO snippet window.
 */
function buildOptimalDescription(primary: string, fallbackTail: string): string {
  const base = cleanWhitespace(primary);
  if (base.length >= 120 && base.length <= 160) return base;
  if (base.length > 160) return fitLength(base, 158);
  const combined = cleanWhitespace(`${base} ${fallbackTail}`);
  return fitLength(combined, 158);
}

/**
 * Extracts matching subject and exam topics from free-form text for SEO targeting.
 */
export function extractSubjectsAndExams(text: string, extraTags: string[] = []): string[] {
  const found = new Set<string>();
  for (const tag of extraTags) {
    const trimmed = tag.trim();
    if (trimmed) found.add(trimmed);
  }
  for (const { pattern, label } of SUBJECT_EXAM_PATTERNS) {
    if (pattern.test(text)) {
      found.add(label);
    }
  }
  const classMatches = text.match(/\bClass\s+(?:6|7|8|9|10|11|12)\b/gi);
  if (classMatches) {
    for (const match of classMatches) {
      found.add(match.replace(/\s+/g, ' '));
    }
  }
  return Array.from(found);
}

/**
 * Dynamically generates unique, subject- and exam-targeted SEO metadata for a Course page.
 */
export function generateCourseMetadata(course: CourseSeoInput): Metadata {
  const baseUrl = getSiteBaseUrl();
  const canonicalUrl = `${baseUrl}/courses/${encodeURIComponent(course.slug)}`;
  const primarySubjects = course.subjects.slice(0, 3);
  const subjectsPhrase = primarySubjects.join(', ');
  const modeLabel = course.category === 'competitive' ? 'Coaching' : 'Tuition';

  // Craft a distinct 30–60 char branded title highlighting class/exam & subject focus
  const conciseTitleCandidate = `${course.classOrExam} ${modeLabel} – ${course.name} | ${INSTITUTE_INFO.name}`;
  const title =
    conciseTitleCandidate.length <= 62
      ? conciseTitleCandidate
      : `${fitLength(`${course.classOrExam} ${subjectsPhrase || course.name}`, 38)} | ${INSTITUTE_INFO.name}`;

  const rawDescription = `Join offline ${course.name} (${course.classOrExam}) at ${INSTITUTE_INFO.name}, Mayur Vihar Phase 1, Delhi. Covers ${subjectsPhrase || 'core subjects'} with ${course.batchInfo.toLowerCase()}.`;
  const description = buildOptimalDescription(
    rawDescription,
    `Eligibility: ${course.eligibility}. Enquire for offline classroom batches.`
  );

  const keywords = Array.from(
    new Set([
      course.name,
      course.classOrExam,
      `${course.classOrExam} coaching Mayur Vihar Phase 1`,
      `${course.classOrExam} offline classes Delhi`,
      ...course.subjects,
      ...course.subjects.map((sub) => `${sub} coaching Delhi`),
      INSTITUTE_INFO.name,
      INSTITUTE_INFO.brandId,
      'Offline Classroom Coaching Delhi',
      'Acharya Niketan Mayur Vihar Phase 1',
    ])
  );

  const ogImage =
    course.category === 'competitive' ? '/images/exam-prep.jpg' : '/images/physics-study.jpg';

  return {
    title,
    description,
    keywords,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: 'website',
      url: canonicalUrl,
      siteName: INSTITUTE_INFO.name,
      locale: 'en_IN',
      title,
      description,
      images: [
        {
          url: `${baseUrl}${ogImage}`,
          width: 1200,
          height: 630,
          alt: `${course.name} at ${INSTITUTE_INFO.name}`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [`${baseUrl}${ogImage}`],
    },
  };
}

/**
 * Dynamically generates unique, subject- and exam-targeted SEO metadata for a Blog Post page.
 */
export function generateBlogPostMetadata(post: BlogPostSeoInput): Metadata {
  const baseUrl = getSiteBaseUrl();
  const canonicalUrl = `${baseUrl}/blog/${post.id}`;

  const metaTags = [
    post.metaJson?.subject ?? '',
    post.metaJson?.exam ?? '',
    post.metaJson?.category ?? '',
    ...(post.metaJson?.tags ? post.metaJson.tags.split(',') : []),
  ].filter(Boolean);

  const detectedTopics = extractSubjectsAndExams(
    `${post.title} ${post.subtitle ?? ''} ${post.body}`,
    metaTags
  );

  const topicSuffix =
    detectedTopics.length > 0 && !post.title.toLowerCase().includes(detectedTopics[0].toLowerCase())
      ? ` (${detectedTopics[0]})`
      : '';

  const fullCandidate = `${post.title}${topicSuffix} | ${INSTITUTE_INFO.name}`;
  const title =
    fullCandidate.length <= 62
      ? fullCandidate
      : `${fitLength(post.title, 40)} | ${INSTITUTE_INFO.name}`;

  const firstParagraph = cleanWhitespace(post.body.split(/\n+/)[0] || post.body);
  const topicContext =
    detectedTopics.length > 0
      ? `Study guide on ${detectedTopics.slice(0, 3).join(', ')} by ${INSTITUTE_INFO.name} faculty in Mayur Vihar Phase 1, Delhi.`
      : `Academic guidance by ${INSTITUTE_INFO.name} offline classroom faculty in Mayur Vihar Phase 1, Delhi.`;

  const description = buildOptimalDescription(
    firstParagraph.length >= 70 ? firstParagraph : `${post.subtitle ? `${post.subtitle}: ` : ''}${firstParagraph}`,
    topicContext
  );

  const keywords = Array.from(
    new Set([
      ...detectedTopics,
      ...detectedTopics.map((topic) => `${topic} preparation guide`),
      post.subtitle || 'Academic Study Guide',
      `${INSTITUTE_INFO.name} Blog`,
      INSTITUTE_INFO.brandId,
      'Mayur Vihar Phase 1 Coaching',
    ])
  );

  const publishedIso = safeIsoDate(post.metaJson?.date) ?? safeIsoDate(post.updatedAt);
  const modifiedIso = safeIsoDate(post.updatedAt) ?? publishedIso;

  const ogImage =
    post.metaJson?.imageUrl && post.metaJson.imageUrl.startsWith('/')
      ? `${baseUrl}${post.metaJson.imageUrl}`
      : `${baseUrl}/images/physics-study.jpg`;

  return {
    title,
    description,
    keywords,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: 'article',
      url: canonicalUrl,
      siteName: INSTITUTE_INFO.name,
      locale: 'en_IN',
      title,
      description,
      publishedTime: publishedIso,
      modifiedTime: modifiedIso,
      section: post.metaJson?.subject || post.metaJson?.category || 'Academic Guidance',
      tags: detectedTopics,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: post.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImage],
    },
  };
}

/**
 * Unified dynamic meta-tag generator for courses and blog posts.
 */
export function generateDynamicMetaTags(target: DynamicMetaTarget): Metadata {
  if (target.type === 'course') {
    return generateCourseMetadata(target.data);
  }
  return generateBlogPostMetadata(target.data);
}

/**
 * Generates Schema.org Course JSON-LD structured data for rich search snippets.
 */
export function generateCourseJsonLd(course: CourseSeoInput): Record<string, unknown> {
  const baseUrl = getSiteBaseUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: course.name,
    description: course.description,
    url: `${baseUrl}/courses/${encodeURIComponent(course.slug)}`,
    courseCode: course.slug.toUpperCase(),
    educationalLevel: course.classOrExam,
    teaches: course.subjects,
    timeRequired: course.duration,
    provider: {
      '@type': 'EducationalOrganization',
      name: INSTITUTE_INFO.name,
      sameAs: baseUrl,
      telephone: INSTITUTE_INFO.phone,
      address: {
        '@type': 'PostalAddress',
        streetAddress: INSTITUTE_INFO.addressLine1,
        addressLocality: 'Mayur Vihar Phase 1, Delhi',
        addressCountry: 'IN',
      },
    },
    hasCourseInstance: {
      '@type': 'CourseInstance',
      courseMode: 'onsite',
      location: {
        '@type': 'Place',
        name: INSTITUTE_INFO.name,
        address: INSTITUTE_INFO.fullAddress,
      },
      courseSchedule: {
        '@type': 'Schedule',
        repeatFrequency: course.batchInfo,
      },
    },
    offers: {
      '@type': 'Offer',
      price: course.annualFee,
      priceCurrency: 'INR',
      availability: 'https://schema.org/InStock',
      category: 'Offline Classroom Tuition',
    },
  };
}

/**
 * Generates Schema.org BlogPosting JSON-LD structured data for academic blog posts.
 */
export function generateBlogPostJsonLd(post: BlogPostSeoInput): Record<string, unknown> {
  const baseUrl = getSiteBaseUrl();
  const detectedTopics = extractSubjectsAndExams(
    `${post.title} ${post.subtitle ?? ''} ${post.body}`
  );
  const dateIso = safeIsoDate(post.updatedAt) ?? new Date().toISOString();

  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    alternativeHeadline: post.subtitle || undefined,
    description: fitLength(post.body, 158),
    url: `${baseUrl}/blog/${post.id}`,
    datePublished: safeIsoDate(post.metaJson?.date) ?? dateIso,
    dateModified: dateIso,
    keywords: detectedTopics.join(', '),
    about: detectedTopics.map((topic) => ({ '@type': 'Thing', name: topic })),
    author: {
      '@type': 'Organization',
      name: `${INSTITUTE_INFO.name} Faculty`,
    },
    publisher: {
      '@type': 'EducationalOrganization',
      name: INSTITUTE_INFO.name,
      url: baseUrl,
      logo: {
        '@type': 'ImageObject',
        url: `${baseUrl}/assets/aistudio/file_0000000094748211a9f9091461b83b5b_afbb1a42.png`,
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${baseUrl}/blog/${post.id}`,
    },
  };
}

/**
 * Generates Schema.org FAQPage JSON-LD structured data for the FAQs page.
 */
export function generateFaqJsonLd(
  faqs: Array<{ title: string; body: string }>
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.title,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.body,
      },
    })),
  };
}

/**
 * Generates Schema.org EducationalOrganization JSON-LD for the root layout.
 */
export function generateOrganizationJsonLd(): Record<string, unknown> {
  const baseUrl = getSiteBaseUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: INSTITUTE_INFO.name,
    alternateName: INSTITUTE_INFO.brandId,
    url: baseUrl,
    logo: `${baseUrl}/assets/aistudio/file_0000000094748211a9f9091461b83b5b_afbb1a42.png`,
    telephone: INSTITUTE_INFO.phone,
    description:
      'Offline physical classroom coaching institute for Classes 6–12, JEE, NEET, SSC CGL, and Government Competitive Examinations in Mayur Vihar Phase 1, Delhi.',
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'A-13, Acharya Niketan, Mayur Vihar Phase 1, Near Eat Out',
      addressLocality: 'Delhi',
      addressRegion: 'DL',
      addressCountry: 'IN',
    },
  };
}

/**
 * Safely serializes JSON-LD to avoid accidental script-tag breakouts.
 */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
