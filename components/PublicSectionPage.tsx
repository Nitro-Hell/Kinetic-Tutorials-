'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, MapPin, Phone, UserCheck, ChevronDown, BookOpen } from 'lucide-react';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';
import { OfflineIndicator } from './OfflineIndicator';
import { MotionBlurReveal, ScrollParallaxLayer, SpotlightCard } from './KineticMotion';
import { AdmissionForm } from './AdmissionForm';
import { ApplicationTracker } from './ApplicationTracker';
import { PublicCmsItem, PublicCourse, PublicFaculty } from './HomeLandingClient';
import { INSTITUTE_INFO } from '@/src/lib/i18n';
import { useLang } from './Providers';

interface PublicPageShellProps {
  kicker: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function PublicPageShell({ kicker, title, subtitle, children }: PublicPageShellProps) {
  return (
    <div className="min-h-screen bg-[#060B18] text-slate-100 flex flex-col">
      <SiteHeader />
      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-slate-800/80 bg-[#080E1E] kinetic-grid-surface">
          <div
            aria-hidden="true"
            className="kinetic-ambient-drift pointer-events-none absolute -top-28 -left-20 w-[420px] h-[420px] rounded-full opacity-20 blur-3xl"
            style={{ background: 'radial-gradient(circle, #00D4FF 0%, transparent 70%)' }}
          />
          <div
            aria-hidden="true"
            className="kinetic-ambient-drift pointer-events-none absolute -bottom-28 right-0 w-[360px] h-[360px] rounded-full opacity-15 blur-3xl"
            style={{
              background: 'radial-gradient(circle, #39FF14 0%, transparent 70%)',
              animationDelay: '-4s',
            }}
          />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
            <MotionBlurReveal>
              <p className="text-xs font-mono text-[#00D4FF]">{kicker}</p>
              <h1 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight text-balance">
                {title}
              </h1>
              <p className="mt-3 text-base text-slate-300 max-w-2xl leading-relaxed">{subtitle}</p>
            </MotionBlurReveal>
          </div>
          <div className="kinetic-beam-divider" />
        </section>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">{children}</div>
      </main>
      <SiteFooter />
      <OfflineIndicator />
    </div>
  );
}

export function CoursesDirectoryView({ courses }: { courses: PublicCourse[] }) {
  const { lang, t } = useLang();
  const reducedMotion = useReducedMotion();
  const [filter, setFilter] = useState<'all' | 'school' | 'competitive'>('all');
  const [streamFilter, setStreamFilter] = useState<'all' | 'science' | 'commerce' | 'arts'>('all');
  const [enquiryCourse, setEnquiryCourse] = useState<string | null>(null);

  const byCategory =
    filter === 'all' ? courses : courses.filter((c) => c.category === filter);

  const visible =
    filter === 'competitive' || streamFilter === 'all'
      ? byCategory
      : byCategory.filter((c) => {
          const hay = `${c.slug} ${c.classOrExam} ${c.name}`.toLowerCase();
          if (streamFilter === 'science') return hay.includes('science');
          if (streamFilter === 'commerce') return hay.includes('commerce');
          if (streamFilter === 'arts') return hay.includes('arts') || hay.includes('humanities');
          return true;
        });

  return (
    <div className="space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 rounded-lg bg-[#0B1224] border border-slate-800 self-start">
          {(
            [
              { id: 'all', label: t('tabAll') },
              { id: 'school', label: t('tabSchool') },
              { id: 'competitive', label: t('tabCompetitive') },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilter(tab.id);
                  if (tab.id === 'competitive') setStreamFilter('all');
                }}
                className={`relative px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
                  active ? 'text-[#060B18]' : 'text-slate-300 hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={reducedMotion ? undefined : 'courses-page-tab'}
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
          {filter !== 'competitive' && (
            <motion.div
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="inline-flex flex-wrap items-center gap-1.5 text-xs"
            >
              <span className="font-mono text-slate-500 mr-1">Class 11–12 Stream:</span>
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
                    className={`relative px-3 py-1.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'border-[#39FF14]/60 text-[#39FF14]'
                        : 'bg-[#0B1224] border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={reducedMotion ? undefined : 'courses-page-stream-tab'}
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

      <motion.div layout className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <AnimatePresence mode="popLayout">
          {visible.map((course, idx) => (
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
                duration: 0.34,
                delay: Math.min(idx * 0.03, 0.18),
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <SpotlightCard
                accent={course.category === 'competitive' ? 'green' : 'blue'}
                className="h-full p-6"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className={course.category === 'competitive' ? 'text-[#39FF14] font-medium' : 'text-[#00D4FF] font-medium'}>
                      {course.classOrExam}
                    </span>
                    <span>·</span>
                    <span>{course.duration}</span>
                  </div>
                  <h2 className="mt-2 font-display text-lg font-bold text-white">
                    <Link
                      href={`/courses/${course.slug}`}
                      className="hover:text-[#00D4FF] transition-colors"
                    >
                      {lang === 'hi' ? course.nameHi : course.name}
                    </Link>
                  </h2>
                  <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                    {lang === 'hi' ? course.descriptionHi : course.description}
                  </p>
                  <dl className="mt-4 pt-4 border-t border-slate-800 space-y-2 text-xs">
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-400">Subjects</dt>
                      <dd className="text-slate-200 text-right">{course.subjects.join(' · ')}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-400">Eligibility</dt>
                      <dd className="text-slate-200 text-right">{course.eligibility}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-400">Batch Info</dt>
                      <dd className="text-slate-200 text-right">{course.batchInfo}</dd>
                    </div>
                  </dl>
                </div>
                <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
                  <div className="font-mono text-base font-bold text-white tabular-nums">
                    ₹{course.annualFee.toLocaleString('en-IN')}
                    <span className="text-[11px] text-slate-400 font-sans font-normal block">Annual Offline Fee</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/courses/${course.slug}`}
                      className="px-3 py-2 rounded-lg border border-slate-700 text-xs font-semibold text-slate-200 hover:border-[#00D4FF] hover:text-[#00D4FF] transition-colors"
                    >
                      Details
                    </Link>
                    <button
                      type="button"
                      onClick={() => setEnquiryCourse(course.name)}
                      className="kinetic-cta-sheen inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold hover:bg-[#3CE1FF]"
                    >
                      {t('btnEnquireCourse')}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </SpotlightCard>
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>

      <AnimatePresence>
        {enquiryCourse && (
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, filter: 'blur(6px)' }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-xl bg-[#0B1224] border border-[#00D4FF]/50 p-6 sm:p-8"
          >
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-800">
              <h2 className="font-display text-xl font-bold text-white">
                Admission Enquiry — {enquiryCourse}
              </h2>
              <button
                type="button"
                onClick={() => setEnquiryCourse(null)}
                className="text-xs text-slate-400 hover:text-white"
              >
                Close Form
              </button>
            </div>
            <AdmissionForm courses={courses} defaultCourse={enquiryCourse} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function FacultyDirectoryView({ faculty }: { faculty: PublicFaculty[] }) {
  if (faculty.length === 0) {
    return (
      <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <UserCheck className="w-6 h-6 text-[#00D4FF] shrink-0 mt-1" />
          <div>
            <h2 className="text-lg font-semibold text-white">
              Verified Faculty Profiles Are Published by Administration
            </h2>
            <p className="mt-2 text-sm text-slate-300 max-w-2xl leading-relaxed">
              Kinetic Tutorials strictly displays only verified faculty qualifications, teaching
              experience, subjects, and biographies entered by authorised administrators. No
              placeholder faculty profiles are invented.
            </p>
          </div>
        </div>
        <Link
          href="/portal"
          className="px-5 py-2.5 rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold whitespace-nowrap shrink-0"
        >
          Manage Faculty in Portal
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {faculty.map((member) => (
        <article
          key={member.id}
          id={`teacher-${member.id}`}
          className="scroll-mt-24 rounded-xl bg-[#0B1224] border border-slate-800 p-6 space-y-4 target:border-[#00D4FF]"
        >
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-slate-900 border border-[#00D4FF]/50 flex items-center justify-center text-[#00D4FF] font-display font-bold text-lg shrink-0">
              {member.fullName
                .split(' ')
                .slice(0, 2)
                .map((w) => w[0])
                .join('')
                .toUpperCase()}
            </div>
            <div>
              <h2 className="text-base font-bold text-white">{member.fullName}</h2>
              <p className="text-xs text-[#39FF14] font-medium">{member.qualification}</p>
              <p className="text-xs text-slate-400 mt-0.5">{member.experience}</p>
            </div>
          </div>

          <dl className="pt-3 border-t border-slate-800 space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Subjects</dt>
              <dd className="text-slate-200 text-right">{member.subjects.join(' · ')}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Classes Taught</dt>
              <dd className="text-slate-200 text-right">{member.classesTaught.join(' · ')}</dd>
            </div>
          </dl>

          <p className="text-sm text-slate-300 leading-relaxed">{member.bio}</p>
        </article>
      ))}
    </div>
  );
}

export function CmsSectionListView({
  section,
  items,
  initialFaqId,
}: {
  section: string;
  items: PublicCmsItem[];
  initialFaqId?: number;
}) {
  const { lang } = useLang();
  const [openFaq, setOpenFaq] = useState<number | null>(
    initialFaqId && items.some((i) => i.id === initialFaqId)
      ? initialFaqId
      : (items[0]?.id ?? null)
  );

  if (items.length === 0) {
    return (
      <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-8 space-y-3">
        <div className="flex items-center gap-2.5 text-white font-semibold">
          <BookOpen className="w-5 h-5 text-[#00D4FF]" />
          <span>No published entries yet</span>
        </div>
        <p className="text-sm text-slate-400 max-w-2xl leading-relaxed">
          Kinetic Tutorials publishes only verified institutional entries for this section.
          Authorised administrators can add and publish items anytime from the Website Content CMS
          inside the Management Portal.
        </p>
        <div className="pt-2">
          <Link
            href="/portal"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 text-xs font-semibold text-white hover:border-[#00D4FF]"
          >
            Open Website CMS
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  if (section === 'faq') {
    return (
      <div className="max-w-3xl divide-y divide-slate-800 rounded-xl bg-[#0B1224] border border-slate-800 overflow-hidden">
        {items.map((item) => {
          const isOpen = openFaq === item.id;
          return (
            <div key={item.id} className="p-6">
              <button
                type="button"
                onClick={() => setOpenFaq(isOpen ? null : item.id)}
                className="w-full flex items-center justify-between gap-4 text-left group"
              >
                <span className="font-display text-base font-semibold text-white group-hover:text-[#00D4FF] transition-colors">
                  {lang === 'hi' && item.titleHi ? item.titleHi : item.title}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#00D4FF] shrink-0 transition-transform duration-300 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                      {lang === 'hi' && item.bodyHi ? item.bodyHi : item.body}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    );
  }

  if (section === 'gallery') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {items.map((item, idx) => (
          <MotionBlurReveal key={item.id} delay={Math.min(idx * 0.06, 0.24)}>
            <article className="h-full rounded-xl bg-[#0B1224] border border-slate-800 hover:border-[#00D4FF]/50 transition-colors overflow-hidden group">
              {item.metaJson?.imageUrl && (
                <div className="relative aspect-video w-full overflow-hidden">
                  <ScrollParallaxLayer
                    offset={16}
                    scaleRange={[1.07, 1.01]}
                    className="absolute inset-0"
                  >
                    <Image
                      src={item.metaJson.imageUrl}
                      alt={item.title}
                      fill
                      referrerPolicy="no-referrer"
                      className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  </ScrollParallaxLayer>
                </div>
              )}
              <div className="p-6">
                {item.subtitle && (
                  <p className="text-xs font-mono text-[#00D4FF]">{item.subtitle}</p>
                )}
                <h2 className="mt-1.5 font-display text-lg font-bold text-white">
                  {lang === 'hi' && item.titleHi ? item.titleHi : item.title}
                </h2>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                  {lang === 'hi' && item.bodyHi ? item.bodyHi : item.body}
                </p>
              </div>
            </article>
          </MotionBlurReveal>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {items.map((item, idx) => {
        const isBlog = section === 'blog';
        return (
          <MotionBlurReveal key={item.id} delay={Math.min(idx * 0.05, 0.2)}>
            <SpotlightCard accent={isBlog ? 'blue' : 'green'} className="h-full p-6">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs text-[#39FF14]">
                  <span>{item.subtitle || section}</span>
                  {item.metaJson?.date && (
                    <>
                      <span className="text-slate-600">·</span>
                      <span className="font-mono text-slate-400">{item.metaJson.date}</span>
                    </>
                  )}
                </div>
                <h2 className="font-display text-xl font-bold text-white">
                  {isBlog ? (
                    <Link href={`/blog/${item.id}`} className="hover:text-[#00D4FF] transition-colors">
                      {lang === 'hi' && item.titleHi ? item.titleHi : item.title}
                    </Link>
                  ) : (
                    <span>{lang === 'hi' && item.titleHi ? item.titleHi : item.title}</span>
                  )}
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                  {lang === 'hi' && item.bodyHi ? item.bodyHi : item.body}
                </p>
              </div>
              {isBlog && (
                <div className="mt-4 pt-3 border-t border-slate-800/80">
                  <Link
                    href={`/blog/${item.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00D4FF] hover:underline"
                  >
                    Read Full Article
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </SpotlightCard>
          </MotionBlurReveal>
        );
      })}
    </div>
  );
}

export function ContactView({ courses }: { courses: PublicCourse[] }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
      <div className="lg:col-span-5 space-y-6">
        <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-6 space-y-5">
          <h2 className="font-display text-xl font-bold text-white">Official Centre Details</h2>
          <div className="flex items-start gap-3 text-sm">
            <MapPin className="w-4 h-4 text-[#00D4FF] mt-1 shrink-0" />
            <div>
              <div className="text-xs text-slate-400">Address</div>
              <p className="text-slate-100 mt-0.5 leading-relaxed">
                {INSTITUTE_INFO.addressLine1}
                <br />
                {INSTITUTE_INFO.addressLine2}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 text-sm">
            <Phone className="w-4 h-4 text-[#39FF14] mt-1 shrink-0" />
            <div>
              <div className="text-xs text-slate-400">Phone</div>
              <a href={INSTITUTE_INFO.phoneHref} className="font-mono text-base font-semibold text-white hover:text-[#00D4FF]">
                {INSTITUTE_INFO.phone}
              </a>
            </div>
          </div>
          <div className="pt-4 border-t border-slate-800 text-xs text-slate-400 space-y-1.5">
            <p className="font-mono text-slate-300">{INSTITUTE_INFO.brandId}</p>
            <p>Offline physical classroom coaching centre · Admissions &amp; fee counter open on working days.</p>
          </div>
        </div>
        <div className="relative aspect-video rounded-xl overflow-hidden border border-slate-800">
          <ScrollParallaxLayer offset={16} scaleRange={[1.07, 1.01]} className="absolute inset-0">
            <Image
              src="/images/exam-prep.jpg"
              alt="Kinetic Tutorials study hall"
              fill
              referrerPolicy="no-referrer"
              className="object-cover"
            />
          </ScrollParallaxLayer>
        </div>
      </div>

      <div className="lg:col-span-7 rounded-xl bg-[#0B1224] border border-slate-800 p-6 sm:p-8">
        <h2 className="font-display text-xl font-bold text-white mb-5">Online Admission Enquiry</h2>
        <AdmissionForm courses={courses} />
      </div>
    </div>
  );
}

export function TrackPageView() {
  return (
    <div className="max-w-2xl rounded-xl bg-[#0B1224] border border-slate-800 p-6 sm:p-8">
      <ApplicationTracker />
    </div>
  );
}
