import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { asc, eq } from 'drizzle-orm';
import { ArrowLeft, BookOpen, Calendar, CheckCircle2, GraduationCap, MapPin, Phone } from 'lucide-react';
import { db } from '@/src/db/index.ts';
import { courses, teachers } from '@/src/db/schema.ts';
import { ensureBaseSeeded } from '@/src/db/seed.ts';
import {
  generateCourseJsonLd,
  generateDynamicMetaTags,
  serializeJsonLd,
} from '@/src/lib/seo';
import { INSTITUTE_INFO } from '@/src/lib/i18n';
import { PublicPageShell } from '@/components/PublicSectionPage';
import { AdmissionForm } from '@/components/AdmissionForm';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  await ensureBaseSeeded();
  const [course] = await db
    .select()
    .from(courses)
    .where(eq(courses.slug, slug))
    .limit(1);

  if (!course || !course.isActive) {
    return {
      title: `Course Not Found | ${INSTITUTE_INFO.name}`,
      description: `Explore offline classroom courses for Classes 6–12, JEE, NEET, and SSC CGL at ${INSTITUTE_INFO.name}, Mayur Vihar Phase 1, Delhi.`,
    };
  }

  return generateDynamicMetaTags({
    type: 'course',
    data: course,
  });
}

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  await ensureBaseSeeded();

  const [courseList, verifiedFaculty] = await Promise.all([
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
      })
      .from(teachers)
      .where(eq(teachers.isPublicVerified, true))
      .orderBy(asc(teachers.id)),
  ]);

  const course = courseList.find((c) => c.slug === slug);
  if (!course) {
    notFound();
  }

  const courseSubjectsLower = course.subjects.map((s) => s.toLowerCase());
  const relevantFaculty = verifiedFaculty.filter(
    (member) =>
      member.subjects.some((s) => courseSubjectsLower.includes(s.toLowerCase())) ||
      member.classesTaught.some((cls) =>
        cls.toLowerCase().includes(course.classOrExam.toLowerCase())
      )
  );

  const jsonLd = generateCourseJsonLd(course);

  return (
    <PublicPageShell
      kicker={`${course.classOrExam} · ${course.category === 'competitive' ? 'Competitive Examination Coaching' : 'School Classroom Programme'}`}
      title={course.name}
      subtitle={course.description}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <div className="space-y-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/courses"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-[#00D4FF] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All Offline Courses
          </Link>
          <span className="font-mono text-xs text-[#39FF14]">
            Offline Classroom Teaching · Mayur Vihar Phase 1, Delhi
          </span>
        </div>

        {/* Key Programme Specifications */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-6 sm:p-8 space-y-6">
              <div>
                <h2 className="font-display text-xl font-bold text-white">
                  Programme Overview &amp; Syllabus Coverage
                </h2>
                <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
                  {course.description}
                </p>
                {course.descriptionHi && (
                  <p className="mt-3 pt-3 border-t border-slate-800/80 text-sm text-slate-400 leading-relaxed">
                    {course.descriptionHi}
                  </p>
                )}
              </div>

              <div className="pt-5 border-t border-slate-800">
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#00D4FF]">
                  Subjects Covered
                </h3>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {course.subjects.map((subject) => (
                    <div
                      key={subject}
                      className="flex items-center gap-2.5 rounded-lg bg-[#080E1E] border border-slate-800 px-3.5 py-2.5 text-sm text-slate-100"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#39FF14] shrink-0" />
                      <span>{subject}</span>
                    </div>
                  ))}
                </div>
              </div>

              <dl className="pt-5 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="rounded-lg bg-[#080E1E] border border-slate-800/80 p-4">
                  <dt className="text-xs text-slate-400 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#00D4FF]" />
                    Duration
                  </dt>
                  <dd className="mt-1 font-semibold text-white">{course.duration}</dd>
                </div>
                <div className="rounded-lg bg-[#080E1E] border border-slate-800/80 p-4">
                  <dt className="text-xs text-slate-400 flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-[#39FF14]" />
                    Eligibility
                  </dt>
                  <dd className="mt-1 font-semibold text-white">{course.eligibility}</dd>
                </div>
                <div className="rounded-lg bg-[#080E1E] border border-slate-800/80 p-4 sm:col-span-2">
                  <dt className="text-xs text-slate-400 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[#00D4FF]" />
                    Offline Batch Schedule
                  </dt>
                  <dd className="mt-1 font-semibold text-white">{course.batchInfo}</dd>
                </div>
              </dl>
            </div>

            {relevantFaculty.length > 0 && (
              <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-6 sm:p-8 space-y-4">
                <h2 className="font-display text-lg font-bold text-white">
                  Verified Subject Faculty
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {relevantFaculty.map((member) => (
                    <Link
                      key={member.id}
                      href={`/faculty#teacher-${member.id}`}
                      className="rounded-lg bg-[#080E1E] border border-slate-800 hover:border-[#00D4FF]/60 transition-colors p-4 block"
                    >
                      <div className="font-semibold text-white">{member.fullName}</div>
                      <div className="text-xs text-[#39FF14] mt-0.5">{member.qualification}</div>
                      <div className="text-xs text-slate-400 mt-1">
                        {member.subjects.join(' · ')}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Fee & Offline Admission Summary */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-xl bg-[#0B1224] border border-[#00D4FF]/40 p-6 space-y-5">
              <div>
                <p className="text-xs font-mono text-[#00D4FF]">Annual Offline Course Fee</p>
                <p className="mt-1 font-mono text-3xl font-extrabold text-white tabular-nums">
                  ₹{course.annualFee.toLocaleString('en-IN')}
                </p>
                <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                  Payable offline at the institute office in Mayur Vihar Phase 1 with numbered,
                  auditable receipts accessible in Student &amp; Parent portals.
                </p>
              </div>

              <div className="pt-4 border-t border-slate-800 space-y-2.5 text-xs text-slate-300">
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[#00D4FF] shrink-0 mt-0.5" />
                  <span>{INSTITUTE_INFO.fullAddress}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-[#39FF14] shrink-0" />
                  <a
                    href={INSTITUTE_INFO.phoneHref}
                    className="font-mono text-white hover:text-[#39FF14]"
                  >
                    {INSTITUTE_INFO.phone}
                  </a>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-6">
              <h2 className="font-display text-lg font-bold text-white mb-4">
                Enquire for {course.classOrExam}
              </h2>
              <AdmissionForm courses={courseList} defaultCourse={course.name} />
            </div>
          </div>
        </div>
      </div>
    </PublicPageShell>
  );
}
