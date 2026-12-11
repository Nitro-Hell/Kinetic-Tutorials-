'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  MapPin,
  Phone,
  ShieldCheck,
  UserCheck,
  X,
  Search,
  GraduationCap,
} from 'lucide-react';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';
import { KineticLogo } from './KineticLogo';
import { CinematicIntro } from './CinematicIntro';
import { KineticHeroCanvas } from './KineticHeroCanvas';
import {
  HeroParallaxFrame,
  MotionBlurReveal,
  ScrollParallaxLayer,
  SpotlightCard,
} from './KineticMotion';
import { AdmissionForm } from './AdmissionForm';
import { ApplicationTracker } from './ApplicationTracker';
import { OfflineIndicator } from './OfflineIndicator';
import { INSTITUTE_INFO } from '@/src/lib/i18n';
import { useLang } from './Providers';

export interface PublicCourse {
  id: number;
  slug: string;
  name: string;
  nameHi: string;
  category: string;
  classOrExam: string;
  description: string;
  descriptionHi: string;
  subjects: string[];
  duration: string;
  eligibility: string;
  annualFee: number;
  batchInfo: string;
}

export interface PublicFaculty {
  id: number;
  fullName: string;
  qualification: string;
  experience: string;
  subjects: string[];
  classesTaught: string[];
  bio: string;
  photoUrl: string | null;
}

export interface PublicCmsItem {
  id: number;
  sectionType: string;
  title: string;
  titleHi: string | null;
  subtitle: string | null;
  body: string;
  bodyHi: string | null;
  metaJson: Record<string, string>;
}

export interface PublicAnnouncement {
  id: number;
  title: string;
  titleHi: string | null;
  body: string;
  bodyHi: string | null;
  category: string;
  createdAt: string;
}

interface HomeLandingClientProps {
  courses: PublicCourse[];
  faculty: PublicFaculty[];
  content: PublicCmsItem[];
  announcements: PublicAnnouncement[];
  loadError?: string | null;
}

export function HomeLandingClient({
  courses,
  faculty,
  content,
  announcements,
  loadError,
}: HomeLandingClientProps) {
  const { lang, t } = useLang();
  const reducedMotion = useReducedMotion();
  const [courseFilter, setCourseFilter] = useState<'all' | 'school' | 'competitive'>('all');
  const [streamFilter, setStreamFilter] = useState<'all' | 'science' | 'commerce' | 'arts'>('all');
  const [enquiryModalOpen, setEnquiryModalOpen] = useState(false);
  const [selectedCourseForEnquiry, setSelectedCourseForEnquiry] = useState('');
  const [enquiryTab, setEnquiryTab] = useState<'apply' | 'track'>('apply');

  const filteredCourses = useMemo(() => {
    const byCategory =
      courseFilter === 'all' ? courses : courses.filter((c) => c.category === courseFilter);
    if (courseFilter === 'competitive' || streamFilter === 'all') return byCategory;
    return byCategory.filter((c) => {
      const hay = `${c.slug} ${c.classOrExam} ${c.name}`.toLowerCase();
      if (streamFilter === 'science') return hay.includes('science');
      if (streamFilter === 'commerce') return hay.includes('commerce');
      if (streamFilter === 'arts') return hay.includes('arts') || hay.includes('humanities');
      return true;
    });
  }, [courses, courseFilter, streamFilter]);

  const achievements = useMemo(
    () => content.filter((c) => c.sectionType === 'achievements' || c.sectionType === 'results'),
    [content]
  );

  const testimonials = useMemo(
    () => content.filter((c) => c.sectionType === 'testimonials'),
    [content]
  );

  const openEnquiryWithCourse = (courseName?: string) => {
    setSelectedCourseForEnquiry(courseName || courses[0]?.name || '');
    setEnquiryModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#060B18] text-slate-100 flex flex-col">
      <CinematicIntro />
      <SiteHeader onOpenEnquiry={() => openEnquiryWithCourse()} />

      <main className="flex-1">
        {loadError && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
            <div className="rounded-lg bg-amber-950/60 border border-amber-700/60 px-4 py-3 text-xs text-amber-200">
              {loadError}
            </div>
          </div>
        )}

        {/* HERO SECTION — Clean 2-Column Architectural Split on Dark Navy Canvas */}
        <section className="relative overflow-hidden border-b border-slate-800/80 kinetic-grid-surface">
          {/* Atmospheric motion-blur physics wave graphic layer */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <Image
              src="/images/kinetic-wave.jpg"
              alt=""
              fill
              priority
              referrerPolicy="no-referrer"
              className="object-cover opacity-25 mix-blend-screen scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#060B18]/70 via-[#060B18]/55 to-[#060B18]" />
          </div>

          {/* Live GPU physics canvas with directional motion-blur velocity trails */}
          <KineticHeroCanvas />

          {/* Subtle drifting ambient optical bokeh behind hero */}
          <div
            className="kinetic-ambient-drift pointer-events-none absolute -top-40 -left-24 w-[560px] h-[560px] rounded-full opacity-25 blur-3xl"
            style={{ background: 'radial-gradient(circle, #00D4FF 0%, transparent 68%)' }}
          />
          <div
            className="kinetic-ambient-drift pointer-events-none absolute -bottom-48 right-0 w-[500px] h-[500px] rounded-full opacity-20 blur-3xl"
            style={{
              background: 'radial-gradient(circle, #39FF14 0%, transparent 68%)',
              animationDelay: '-5s',
            }}
          />

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              {/* Left Narrative Column */}
              <motion.div
                initial={reducedMotion ? undefined : { opacity: 0, y: 16, filter: 'blur(10px)' }}
                animate={reducedMotion ? undefined : { opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-7 flex flex-col justify-center"
              >
                <div className="flex items-center gap-4 mb-6">
                  <KineticLogo size="md" />
                  <p className="text-xs sm:text-sm font-medium text-slate-300">
                    {t('heroLocation')}
                  </p>
                </div>

                <h1 className="font-display font-extrabold text-white tracking-tight leading-[1.08] text-balance text-[clamp(2.2rem,4vw,3.65rem)] max-w-2xl">
                  {t('heroHeadlinePrefix')}{' '}
                  <span className="text-[#00D4FF] drop-shadow-[0_0_24px_rgba(0,212,255,0.42)]">
                    Classes 6–12
                  </span>
                  ,{' '}
                  <span className="text-[#39FF14] drop-shadow-[0_0_20px_rgba(57,255,20,0.3)]">
                    JEE, NEET &amp; SSC CGL
                  </span>
                </h1>

                <p className="mt-5 text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                  {t('heroSubheading')}
                </p>

                {/* Primary CTA + Secondary Actions */}
                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => openEnquiryWithCourse()}
                    className="kinetic-cta-sheen inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-[#00D4FF] text-[#060B18] text-sm font-bold hover:bg-[#3CE1FF] transition-all duration-200 hover:-translate-y-0.5 shadow-[0_0_30px_rgba(0,212,255,0.4)] whitespace-nowrap shrink-0"
                  >
                    {t('heroPrimaryCta')}
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <a
                    href="#courses"
                    className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg border border-slate-700/90 bg-[#0B1224]/85 backdrop-blur-md text-sm font-semibold text-white hover:border-[#39FF14]/70 hover:text-[#39FF14] transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0"
                  >
                    {t('heroSecondaryCta')}
                  </a>

                  <Link
                    href="/track"
                    className="inline-flex items-center gap-2 px-4 py-3.5 text-sm font-medium text-slate-300 hover:text-[#00D4FF] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Search className="w-4 h-4" />
                    {t('heroTrackCta')}
                  </Link>
                </div>

                {/* Verified Campus Line */}
                <div className="mt-8 pt-6 border-t border-slate-800/80 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#00D4FF]" />
                    {INSTITUTE_INFO.addressLine1}
                  </span>
                  <a
                    href={INSTITUTE_INFO.phoneHref}
                    className="inline-flex items-center gap-1.5 font-mono text-slate-200 hover:text-[#39FF14] transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#39FF14]" />
                    {INSTITUTE_INFO.phone}
                  </a>
                </div>
              </motion.div>

              {/* Right Visual Frame — Parallax Editorial Classroom Mentorship Visual */}
              <HeroParallaxFrame className="lg:col-span-5 relative min-h-[320px] lg:min-h-[470px] rounded-xl overflow-hidden border border-slate-700/80 bg-[#0B1224] shadow-[0_24px_65px_rgba(0,0,0,0.6),0_0_40px_rgba(0,212,255,0.12)] group">
                <div className="relative w-full h-full min-h-[320px] lg:min-h-[470px]">
                  <Image
                    src="/images/kinetic-mentorship.jpg"
                    alt="Kinetic Tutorials faculty teaching vector physics in an offline classroom"
                    fill
                    priority
                    referrerPolicy="no-referrer"
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#060B18]/92 via-[#060B18]/25 to-transparent" />
                  <div className="absolute inset-0 ring-1 ring-inset ring-[#00D4FF]/20 rounded-xl pointer-events-none" />
                  <div className="absolute bottom-0 inset-x-0 p-6">
                    <p className="text-xs font-mono text-[#00D4FF]">{INSTITUTE_INFO.brandId}</p>
                    <p className="mt-1 text-sm font-medium text-white">
                      Dedicated Offline Classroom Instruction · Mayur Vihar Phase 1
                    </p>
                  </div>
                </div>
              </HeroParallaxFrame>
            </div>

            {/* Full-Width 4-Column Programme Track Strip Below Hero Split */}
            <MotionBlurReveal delay={0.12}>
              <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-800/90 rounded-xl bg-[#0B1224]/88 backdrop-blur-md divide-y sm:divide-y-0 sm:divide-x divide-slate-800/80 shadow-[0_12px_40px_rgba(0,0,0,0.35)]">
                <div className="p-5 transition-colors hover:bg-[#0E1830]/80">
                  <div className="text-xs font-mono text-[#00D4FF]">01 · School Foundation</div>
                  <div className="mt-1.5 text-base font-semibold text-white">Classes 6 to 10</div>
                  <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                    NCERT alignment, Science &amp; Maths fundamentals, weekly chapter tests.
                  </p>
                </div>
                <div className="p-5 transition-colors hover:bg-[#0E1830]/80">
                  <div className="text-xs font-mono text-[#39FF14]">02 · Senior Secondary</div>
                  <div className="mt-1.5 text-base font-semibold text-white">
                    Classes 11 &amp; 12 · Sci · Com · Arts
                  </div>
                  <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                    Science (PCM/PCB), Commerce (Accountancy, BST, Eco) &amp; Arts / Humanities.
                  </p>
                </div>
                <div className="p-5 transition-colors hover:bg-[#0E1830]/80">
                  <div className="text-xs font-mono text-[#00D4FF]">03 · Engineering &amp; Medical</div>
                  <div className="mt-1.5 text-base font-semibold text-white">JEE &amp; NEET Batches</div>
                  <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                    Structured offline problem-solving sessions &amp; timed MCQ evaluation.
                  </p>
                </div>
                <div className="p-5 transition-colors hover:bg-[#0E1830]/80">
                  <div className="text-xs font-mono text-[#39FF14]">04 · Government Services</div>
                  <div className="mt-1.5 text-base font-semibold text-white">SSC CGL &amp; Govt Exams</div>
                  <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                    Quantitative Aptitude, Reasoning, English &amp; exam-speed testing.
                  </p>
                </div>
              </div>
            </MotionBlurReveal>
          </div>
          <div className="kinetic-beam-divider" />
        </section>

        {/* COURSES OVERVIEW SECTION — Live PostgreSQL Course Cards */}
        <section id="courses" className="py-16 lg:py-24 border-b border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <p className="text-xs font-mono text-[#00D4FF]">{t('sectionCoursesKicker')}</p>
                <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-white tracking-tight text-balance">
                  {t('sectionCoursesTitle')}
                </h2>
                <p className="mt-2 text-sm sm:text-base text-slate-400 max-w-2xl">
                  {t('sectionCoursesSub')}
                </p>
              </div>

              {/* Interactive Segmented Category & Senior Secondary Stream Filters */}
              <div className="flex w-full min-w-0 max-w-full flex-col items-start gap-2.5 self-start md:w-auto md:items-end md:self-auto">
                <div className="flex max-w-full flex-wrap items-center p-1 rounded-lg bg-[#0B1224] border border-slate-800">
                  {(
                    [
                      { id: 'all', label: t('tabAll') },
                      { id: 'school', label: t('tabSchool') },
                      { id: 'competitive', label: t('tabCompetitive') },
                    ] as const
                  ).map((tab) => {
                    const active = courseFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setCourseFilter(tab.id);
                          if (tab.id === 'competitive') setStreamFilter('all');
                        }}
                        className={`relative px-2.5 sm:px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          active ? 'text-[#060B18]' : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId={reducedMotion ? undefined : 'home-course-tab'}
                            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                            className="absolute inset-0 rounded-md bg-[#00D4FF] shadow-[0_0_16px_rgba(0,212,255,0.4)]"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <AnimatePresence initial={false}>
                  {courseFilter !== 'competitive' && (
                    <motion.div
                      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="flex max-w-full flex-wrap items-center gap-1.5 text-[11px]"
                    >
                      <span className="font-mono text-slate-500 mr-1">11–12 Stream:</span>
                      {(
                        [
                          { id: 'all', label: lang === 'hi' ? 'सभी' : 'All Streams' },
                          { id: 'science', label: lang === 'hi' ? 'विज्ञान (Science)' : 'Science' },
                          { id: 'commerce', label: lang === 'hi' ? 'वाणिज्य (Commerce)' : 'Commerce' },
                          { id: 'arts', label: lang === 'hi' ? 'कला (Arts)' : 'Arts / Humanities' },
                        ] as const
                      ).map((stream) => {
                        const active = streamFilter === stream.id;
                        return (
                          <button
                            key={stream.id}
                            type="button"
                            onClick={() => setStreamFilter(stream.id)}
                            className={`relative px-2.5 py-1 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                              active
                                ? 'border-[#39FF14]/60 text-[#39FF14]'
                                : 'bg-[#0B1224]/80 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId={reducedMotion ? undefined : 'home-stream-tab'}
                                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                                className="absolute inset-0 rounded-md bg-[#39FF14]/15"
                              />
                            )}
                            <span className="relative z-10">{stream.label}</span>
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Course Cards Grid with Motion-Blur Filter Transitions & Spotlight Hover */}
            <motion.div
              layout
              className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            >
              <AnimatePresence mode="popLayout">
                {filteredCourses.map((course, idx) => {
                  const isCompetitive = course.category === 'competitive';
                  return (
                    <motion.div
                      key={course.id}
                      layout
                      initial={
                        reducedMotion
                          ? undefined
                          : { opacity: 0, y: 14, filter: 'blur(8px)', scale: 0.985 }
                      }
                      animate={
                        reducedMotion
                          ? undefined
                          : { opacity: 1, y: 0, filter: 'blur(0px)', scale: 1 }
                      }
                      exit={
                        reducedMotion
                          ? undefined
                          : { opacity: 0, y: -8, filter: 'blur(6px)', scale: 0.98 }
                      }
                      transition={{
                        duration: 0.32,
                        delay: Math.min(idx * 0.035, 0.2),
                        ease: [0.16, 1, 0.3, 1],
                      }}
                    >
                      <SpotlightCard
                        accent={isCompetitive ? 'green' : 'blue'}
                        className="h-full p-6"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                            <span
                              className={
                                isCompetitive
                                  ? 'text-[#39FF14] font-medium'
                                  : 'text-[#00D4FF] font-medium'
                              }
                            >
                              {course.classOrExam}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{course.duration}</span>
                          </div>

                          <h3 className="mt-2.5 font-display text-lg font-bold text-white leading-snug">
                            <Link
                              href={`/courses/${course.slug}`}
                              className="hover:text-[#00D4FF] transition-colors"
                            >
                              {lang === 'hi' ? course.nameHi : course.name}
                            </Link>
                          </h3>

                          <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                            {lang === 'hi' ? course.descriptionHi : course.description}
                          </p>

                          <dl className="mt-5 pt-4 border-t border-slate-800/80 space-y-2 text-xs">
                            <div className="flex justify-between gap-3">
                              <dt className="text-slate-400 shrink-0">{t('labelSubjects')}</dt>
                              <dd className="text-slate-200 text-right">
                                {course.subjects.join(' · ')}
                              </dd>
                            </div>
                            <div className="flex justify-between gap-3">
                              <dt className="text-slate-400 shrink-0">{t('labelEligibility')}</dt>
                              <dd className="text-slate-200 text-right">{course.eligibility}</dd>
                            </div>
                            <div className="flex justify-between gap-3">
                              <dt className="text-slate-400 shrink-0">{t('labelBatchInfo')}</dt>
                              <dd className="text-slate-200 text-right">{course.batchInfo}</dd>
                            </div>
                          </dl>
                        </div>

                        <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between gap-4">
                          <div>
                            <div className="text-[11px] text-slate-400">
                              {t('labelAnnualFee')} (Offline)
                            </div>
                            <div className="font-mono text-base font-bold text-white tabular-nums">
                              ₹{course.annualFee.toLocaleString('en-IN')}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => openEnquiryWithCourse(course.name)}
                            className="kinetic-cta-sheen inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#00D4FF]/60 bg-[#00D4FF]/10 text-[#00D4FF] text-xs font-semibold hover:bg-[#00D4FF] hover:text-[#060B18] transition-colors whitespace-nowrap shrink-0"
                          >
                            {t('btnEnquireCourse')}
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </SpotlightCard>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </motion.div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 text-sm">
              <p className="text-xs text-slate-400">
                All course fees are payable offline at our Mayur Vihar Phase 1 office with auditable printed receipts.
              </p>
              <Link
                href="/fees"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#39FF14] hover:underline"
              >
                View Complete Fee Structure
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* WHY CHOOSE KINETIC TUTORIALS — Asymmetric Editorial Split */}
        <section className="relative py-16 lg:py-24 border-b border-slate-800/80 bg-[#080E1E] overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-1/4 w-[420px] h-[420px] rounded-full opacity-10 blur-3xl"
            style={{ background: 'radial-gradient(circle, #00D4FF 0%, transparent 70%)' }}
          />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <MotionBlurReveal>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
                <div className="lg:col-span-5 relative min-h-[300px] rounded-xl overflow-hidden border border-slate-700/80 shadow-[0_20px_50px_rgba(0,0,0,0.45)] group">
                  <ScrollParallaxLayer
                    offset={22}
                    scaleRange={[1.08, 1.02]}
                    className="absolute inset-0"
                  >
                    <Image
                      src="/images/kinetic-optics.jpg"
                      alt="Crystal prism splitting electric blue and emerald light across physics wave equations"
                      fill
                      referrerPolicy="no-referrer"
                      className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  </ScrollParallaxLayer>
                  <div className="absolute inset-0 bg-gradient-to-t from-[#060B18]/90 via-[#060B18]/20 to-transparent" />
                  <div className="absolute inset-0 ring-1 ring-inset ring-[#39FF14]/20 rounded-xl pointer-events-none" />
                  <div className="absolute bottom-5 left-5 right-5 z-10">
                    <p className="text-xs font-mono text-[#39FF14]">Academic Discipline</p>
                    <p className="mt-1 text-sm text-white font-medium">
                      Concept-first classroom teaching backed by printed study sheets &amp; regular evaluation.
                    </p>
                  </div>
                </div>

                <div className="lg:col-span-7 flex flex-col justify-center">
                  <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight text-balance">
                    {t('sectionWhyTitle')}
                  </h2>
                  <p className="mt-3 text-base text-slate-300 leading-relaxed max-w-2xl">
                    {t('sectionWhySub')}
                  </p>

                  <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="border-t border-slate-800 hover:border-[#00D4FF]/60 transition-colors pt-4">
                      <div className="font-mono text-xs text-[#00D4FF]">01. Physical Classroom Focus</div>
                      <h3 className="mt-1.5 text-base font-semibold text-white">
                        Face-to-Face Mentorship
                      </h3>
                      <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">
                        Zero screen fatigue. Every lecture, derivation, and doubt session takes place in structured offline classrooms.
                      </p>
                    </div>

                    <div className="border-t border-slate-800 hover:border-[#39FF14]/60 transition-colors pt-4">
                      <div className="font-mono text-xs text-[#39FF14]">02. Weekly Examinations</div>
                      <h3 className="mt-1.5 text-base font-semibold text-white">
                        MCQ &amp; Subjective Testing
                      </h3>
                      <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">
                        Unit tests, board-pattern subjective papers, and negative-marking JEE/NEET/SSC mock tests with batch rankings.
                      </p>
                    </div>

                    <div className="border-t border-slate-800 hover:border-[#00D4FF]/60 transition-colors pt-4">
                      <div className="font-mono text-xs text-[#00D4FF]">03. Teacher Doubt Desk</div>
                      <h3 className="mt-1.5 text-base font-semibold text-white">
                        Direct Faculty Resolution
                      </h3>
                      <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">
                        Students log chapter-wise doubts in their portal and receive verified answers directly from assigned teachers.
                      </p>
                    </div>

                    <div className="border-t border-slate-800 hover:border-[#39FF14]/60 transition-colors pt-4">
                      <div className="font-mono text-xs text-[#39FF14]">04. Parent Transparency</div>
                      <h3 className="mt-1.5 text-base font-semibold text-white">
                        Dedicated Parent Portal
                      </h3>
                      <p className="mt-1.5 text-sm text-slate-400 leading-relaxed">
                        Linked parent logins provide real-time access to attendance logs, report cards, homework completion, and fee receipts.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </MotionBlurReveal>
          </div>
          <div className="kinetic-beam-divider mt-16 lg:mt-24 -mb-16 lg:-mb-24" />
        </section>

        {/* VERIFIED FACULTY, ANNOUNCEMENTS & ACADEMIC HIGHLIGHTS */}
        <section className="py-16 lg:py-24 border-b border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
            {/* Faculty Highlights */}
            <div>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    {t('sectionFacultyTitle')}
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-400">{t('sectionFacultySub')}</p>
                </div>
                <Link
                  href="/faculty"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#00D4FF] hover:underline"
                >
                  All Faculty Profiles
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              {faculty.length > 0 ? (
                <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
                  {faculty.slice(0, 3).map((member) => (
                    <div
                      key={member.id}
                      className="rounded-xl bg-[#0B1224] border border-slate-800 p-6 space-y-3"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="w-12 h-12 rounded-full bg-slate-900 border border-[#00D4FF]/40 flex items-center justify-center text-[#00D4FF] font-display font-bold text-base shrink-0">
                          {member.fullName
                            .split(' ')
                            .slice(0, 2)
                            .map((w) => w[0])
                            .join('')
                            .toUpperCase()}
                        </div>
                        <div>
                          <h3 className="text-base font-semibold text-white">{member.fullName}</h3>
                          <p className="text-xs text-[#39FF14]">{member.qualification}</p>
                        </div>
                      </div>
                      <p className="text-xs text-slate-400">
                        {member.experience} · {member.subjects.join(', ')}
                      </p>
                      <p className="text-sm text-slate-300 leading-relaxed">{member.bio}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-6 rounded-xl bg-[#0B1224] border border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <UserCheck className="w-5 h-5 text-[#00D4FF] shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        Verified Faculty Directory Managed by Administration
                      </h3>
                      <p className="mt-1 text-xs text-slate-400 max-w-2xl">
                        Kinetic Tutorials displays only verified faculty profiles entered by authorised
                        institute administrators. Sign in to the Owner / Admin portal to publish faculty profiles.
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/portal"
                    className="px-4 py-2 rounded-lg border border-slate-700 text-xs font-semibold text-white hover:border-[#00D4FF] whitespace-nowrap shrink-0"
                  >
                    Open Admin Portal
                  </Link>
                </div>
              )}
            </div>

            {/* Achievements, Testimonials & Notices Row */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-2xl font-bold text-white">
                    {t('sectionResultsTitle')}
                  </h2>
                  <Link href="/results" className="text-xs font-semibold text-[#00D4FF] hover:underline">
                    View Results &amp; Achievements
                  </Link>
                </div>

                {achievements.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {achievements.slice(0, 4).map((item) => (
                      <div key={item.id} className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
                        <div className="text-xs text-[#39FF14]">{item.subtitle || item.sectionType}</div>
                        <h3 className="mt-1 text-base font-semibold text-white">
                          {lang === 'hi' && item.titleHi ? item.titleHi : item.title}
                        </h3>
                        <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                          {lang === 'hi' && item.bodyHi ? item.bodyHi : item.body}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-6 flex items-start gap-3">
                    <GraduationCap className="w-5 h-5 text-[#39FF14] shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        Verified Academic Results &amp; Achievements
                      </h3>
                      <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                        We do not publish fabricated awards or unverified rank claims. Authorised institute
                        administrators publish verified student board and entrance exam results directly from
                        the Website Content CMS.
                      </p>
                    </div>
                  </div>
                )}

                {testimonials.length > 0 && (
                  <div className="pt-4">
                    <h3 className="text-lg font-semibold text-white mb-3">
                      {t('sectionTestimonialsTitle')}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {testimonials.slice(0, 2).map((item) => (
                        <blockquote
                          key={item.id}
                          className="rounded-xl bg-[#0B1224] border border-slate-800 p-5"
                        >
                          <p className="text-sm text-slate-200 leading-relaxed">
                            &ldquo;{lang === 'hi' && item.bodyHi ? item.bodyHi : item.body}&rdquo;
                          </p>
                          <footer className="mt-3 text-xs text-slate-400">
                            <span className="text-white font-medium">{item.title}</span>
                            {item.subtitle ? ` · ${item.subtitle}` : ''}
                          </footer>
                        </blockquote>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Public Notices & Upcoming Events */}
              <div className="lg:col-span-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-2xl font-bold text-white">Notices &amp; Updates</h2>
                  <Link href="/events" className="text-xs font-semibold text-[#00D4FF] hover:underline">
                    All Events
                  </Link>
                </div>
                <div className="rounded-xl bg-[#0B1224] border border-slate-800 divide-y divide-slate-800/80">
                  {announcements.length > 0 ? (
                    announcements.slice(0, 4).map((ann) => (
                      <div key={ann.id} className="p-4">
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <Calendar className="w-3.5 h-3.5 text-[#00D4FF]" />
                          <span>{ann.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">
                            {new Date(ann.createdAt).toLocaleDateString('en-IN')}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-sm font-semibold text-white">
                          {lang === 'hi' && ann.titleHi ? ann.titleHi : ann.title}
                        </h3>
                        <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                          {lang === 'hi' && ann.bodyHi ? ann.bodyHi : ann.body}
                        </p>
                      </div>
                    ))
                  ) : (
                    <div className="p-6 text-xs text-slate-400 space-y-2">
                      <div className="flex items-center gap-2 text-slate-200 font-medium">
                        <BookOpen className="w-4 h-4 text-[#00D4FF]" />
                        Admissions Open — Academic Session 2026–27
                      </div>
                      <p className="leading-relaxed">
                        Offline classroom registrations are open for Classes 6–12, JEE, NEET, SSC CGL, and
                        Government Competitive Examinations at A-13, Acharya Niketan, Mayur Vihar Phase 1.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ADMISSION ENQUIRY & CAMPUS CONTACT SECTION */}
        <section id="admission-enquiry" className="py-16 lg:py-24 bg-[#080E1E]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              {/* Campus Details & Photo */}
              <div className="lg:col-span-5 space-y-6">
                <div>
                  <p className="text-xs font-mono text-[#39FF14]">{t('sectionContactTitle')}</p>
                  <h2 className="mt-2 font-display text-3xl font-bold text-white tracking-tight text-balance">
                    {t('sectionEnquiryTitle')}
                  </h2>
                  <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                    {t('sectionEnquirySub')}
                  </p>
                </div>

                <div className="relative aspect-video rounded-xl overflow-hidden border border-slate-800 shadow-[0_18px_44px_rgba(0,0,0,0.4)]">
                  <ScrollParallaxLayer
                    offset={18}
                    scaleRange={[1.07, 1.01]}
                    className="absolute inset-0"
                  >
                    <Image
                      src="/images/campus-lounge.jpg"
                      alt="Kinetic Tutorials reception and reference library in Mayur Vihar Phase 1"
                      fill
                      referrerPolicy="no-referrer"
                      className="object-cover"
                    />
                  </ScrollParallaxLayer>
                </div>

                <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-6 space-y-4 text-sm">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#00D4FF] mt-1 shrink-0" />
                    <div>
                      <div className="text-xs text-slate-400">Institute Address</div>
                      <p className="text-slate-100 mt-0.5 leading-relaxed">
                        {INSTITUTE_INFO.addressLine1}
                        <br />
                        {INSTITUTE_INFO.addressLine2}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-[#39FF14] mt-1 shrink-0" />
                    <div>
                      <div className="text-xs text-slate-400">Official Contact Number</div>
                      <a
                        href={INSTITUTE_INFO.phoneHref}
                        className="font-mono text-base font-semibold text-white hover:text-[#00D4FF] transition-colors"
                      >
                        {INSTITUTE_INFO.phone}
                      </a>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 pt-2 border-t border-slate-800">
                    <ShieldCheck className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                    <p className="text-xs text-slate-400 leading-relaxed">{t('offlineNotice')}</p>
                  </div>
                </div>
              </div>

              {/* Embedded Admission Form / Track Tabs with Smooth Layout Transitions */}
              <div className="lg:col-span-7 rounded-xl bg-[#0B1224] border border-slate-800 p-6 sm:p-8">
                <div className="flex items-center gap-2 p-1 rounded-lg bg-[#060B18] border border-slate-800 mb-6 w-fit">
                  <button
                    type="button"
                    onClick={() => setEnquiryTab('apply')}
                    className={`relative px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
                      enquiryTab === 'apply'
                        ? 'text-[#060B18]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {enquiryTab === 'apply' && (
                      <motion.span
                        layoutId={reducedMotion ? undefined : 'home-enquiry-tab'}
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-md bg-[#00D4FF] shadow-[0_0_16px_rgba(0,212,255,0.4)]"
                      />
                    )}
                    <span className="relative z-10">New Admission Application</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEnquiryTab('track')}
                    className={`relative px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
                      enquiryTab === 'track'
                        ? 'text-[#060B18]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {enquiryTab === 'track' && (
                      <motion.span
                        layoutId={reducedMotion ? undefined : 'home-enquiry-tab'}
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-md bg-[#39FF14] shadow-[0_0_16px_rgba(57,255,20,0.35)]"
                      />
                    )}
                    <span className="relative z-10">Track Application Status</span>
                  </button>
                </div>

                <AnimatePresence mode="wait">
                  {enquiryTab === 'apply' ? (
                    <motion.div
                      key="enquiry-apply-panel"
                      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, filter: 'blur(4px)' }}
                      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, filter: 'blur(4px)' }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <AdmissionForm
                        courses={courses}
                        defaultCourse={selectedCourseForEnquiry}
                      />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="enquiry-track-panel"
                      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, filter: 'blur(4px)' }}
                      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, filter: 'blur(4px)' }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <ApplicationTracker />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
      <OfflineIndicator />

      {/* Admission Enquiry Modal (triggered from Hero CTA, Header CTA, or any Course Card) */}
      <AnimatePresence>
        {enquiryModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label="Admission Enquiry Application"
            onClick={() => setEnquiryModalOpen(false)}
          >
            <motion.div
              initial={
                reducedMotion
                  ? undefined
                  : { opacity: 0, y: 16, scale: 0.97, filter: 'blur(8px)' }
              }
              animate={
                reducedMotion
                  ? undefined
                  : { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }
              }
              exit={
                reducedMotion
                  ? undefined
                  : { opacity: 0, y: 10, scale: 0.98, filter: 'blur(6px)' }
              }
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-2xl rounded-xl bg-[#0B1224] border border-slate-700/90 p-6 sm:p-8 my-8 max-h-[90vh] overflow-y-auto shadow-[0_24px_80px_rgba(0,0,0,0.75)]"
            >
              <div className="flex items-center justify-between gap-4 pb-4 mb-5 border-b border-slate-800">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    {t('sectionEnquiryTitle')}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Kinetic Tutorials · {INSTITUTE_INFO.addressLine1}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEnquiryModalOpen(false)}
                  className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <AdmissionForm courses={courses} defaultCourse={selectedCourseForEnquiry} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
