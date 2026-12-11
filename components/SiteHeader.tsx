'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Menu, X, ChevronDown, Languages } from 'lucide-react';
import { KineticLogo } from './KineticLogo';
import { GlobalSearch } from './GlobalSearch';
import { KineticScrollProgress } from './KineticMotion';
import { useAuth, useLang } from './Providers';

interface SiteHeaderProps {
  onOpenEnquiry?: () => void;
}

const EXPLORE_LINKS = [
  { href: '/about', key: 'pageAbout' },
  { href: '/courses', key: 'navCourses' },
  { href: '/faculty', key: 'navFaculty' },
  { href: '/fees', key: 'pageFeeStructure' },
  { href: '/results', key: 'pageResults' },
  { href: '/achievements', key: 'pageAchievements' },
  { href: '/gallery', key: 'pageGallery' },
  { href: '/testimonials', key: 'pageTestimonials' },
  { href: '/blog', key: 'pageBlog' },
  { href: '/scholarships', key: 'pageScholarships' },
  { href: '/events', key: 'pageEvents' },
  { href: '/careers', key: 'pageCareers' },
  { href: '/faqs', key: 'pageFaqs' },
  { href: '/track', key: 'pageTrack' },
  { href: '/student', key: 'sdPortalTitle' },
];

export function SiteHeader({ onOpenEnquiry }: SiteHeaderProps) {
  const { lang, setLang, t } = useLang();
  const { user } = useAuth();
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const primaryLinks = [
    { href: '/courses', label: t('navCourses') },
    { href: '/faculty', label: t('navFaculty') },
    { href: '/about', label: t('navAbout') },
  ];

  const isActivePath = (href: string) =>
    pathname === href || (href !== '/' && pathname?.startsWith(`${href}/`));

  return (
    <header className="sticky top-0 z-40 bg-[#060B18]/88 backdrop-blur-xl border-b border-slate-800/80 no-print">
      <KineticScrollProgress />
      <div className="max-w-7xl mx-auto w-full px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Brand lockup (single line, no descriptor tags) */}
        <Link href="/" className="flex items-center gap-3 whitespace-nowrap shrink-0 group">
          <KineticLogo size="sm" />
          <span className="hidden sm:inline font-display text-base lg:text-lg font-extrabold tracking-tight">
            <span className="text-[#00D4FF] drop-shadow-[0_0_8px_rgba(0,212,255,0.4)] transition-all duration-300 group-hover:drop-shadow-[0_0_12px_rgba(0,212,255,0.75)]">
              KINETIC
            </span>{' '}
            <span className="text-[#39FF14] drop-shadow-[0_0_8px_rgba(57,255,20,0.3)] transition-all duration-300 group-hover:drop-shadow-[0_0_12px_rgba(57,255,20,0.65)]">
              TUTORIALS
            </span>
          </span>
        </Link>

        {/* Zone 2: Clean 5 single-line nav links with sliding active indicator */}
        <nav className="hidden xl:flex items-center gap-5 text-sm font-medium text-slate-300">
          {primaryLinks.map((link) => {
            const active = isActivePath(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'text-[#00D4FF]' : 'hover:text-[#00D4FF]'
                }`}
              >
                {link.label}
                {active && (
                  <motion.span
                    layoutId={reducedMotion ? undefined : 'header-active-nav'}
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute -bottom-1 left-0 right-0 h-[2px] rounded-full bg-gradient-to-r from-[#00D4FF] to-[#39FF14] shadow-[0_0_10px_rgba(0,212,255,0.8)]"
                  />
                )}
              </Link>
            );
          })}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              onBlur={() => setTimeout(() => setMoreOpen(false), 180)}
              className="inline-flex items-center gap-1 py-1 hover:text-[#00D4FF] transition-colors whitespace-nowrap shrink-0"
            >
              {t('navMore')}
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  moreOpen ? 'rotate-180 text-[#00D4FF]' : ''
                }`}
              />
            </button>
            <AnimatePresence>
              {moreOpen && (
                <motion.div
                  initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
                  exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98, filter: 'blur(4px)' }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute left-0 mt-3 w-56 rounded-xl bg-[#0B1224]/95 backdrop-blur-xl border border-slate-800 shadow-[0_20px_50px_rgba(0,0,0,0.6)] py-2 grid grid-cols-1 z-50"
                >
                  {EXPLORE_LINKS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="px-4 py-2 text-sm text-slate-300 hover:bg-slate-800/70 hover:text-[#00D4FF] transition-colors"
                    >
                      {t(item.key)}
                    </Link>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <Link
            href="/contact"
            className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
              isActivePath('/contact') ? 'text-[#00D4FF]' : 'hover:text-[#00D4FF]'
            }`}
          >
            {t('navContact')}
            {isActivePath('/contact') && (
              <motion.span
                layoutId={reducedMotion ? undefined : 'header-active-nav'}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className="absolute -bottom-1 left-0 right-0 h-[2px] rounded-full bg-gradient-to-r from-[#00D4FF] to-[#39FF14] shadow-[0_0_10px_rgba(0,212,255,0.8)]"
              />
            )}
          </Link>
        </nav>

        {/* Zone 3: Search + Language toggle + Primary action */}
        <div className="hidden xl:flex items-center gap-2 shrink-0">
          <GlobalSearch />

          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-800 bg-[#0B1224] text-xs font-medium text-slate-200 hover:border-[#00D4FF]/60 transition-colors whitespace-nowrap shrink-0"
            aria-label="Switch language between English and Hindi"
          >
            <Languages className="w-3.5 h-3.5 text-[#00D4FF]" />
            <span>{lang === 'en' ? 'हिन्दी' : 'English'}</span>
          </button>

          <Link
            href="/portal"
            className="px-3.5 py-2 text-xs font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            {user ? t('navDashboard') : t('navPortal')}
          </Link>

          {onOpenEnquiry ? (
            <button
              type="button"
              onClick={onOpenEnquiry}
              className="kinetic-cta-sheen px-4 py-2 rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold hover:bg-[#3CE1FF] transition-colors whitespace-nowrap shrink-0 shadow-[0_0_24px_rgba(0,212,255,0.34)]"
            >
              {t('navEnquire')}
            </button>
          ) : (
            <Link
              href="/#admission-enquiry"
              className="kinetic-cta-sheen px-4 py-2 rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold hover:bg-[#3CE1FF] transition-colors whitespace-nowrap shrink-0 shadow-[0_0_24px_rgba(0,212,255,0.34)]"
            >
              {t('navEnquire')}
            </Link>
          )}
        </div>

        {/* Mobile controls */}
        <div className="flex xl:hidden items-center gap-1.5 sm:gap-2 shrink-0">
          <GlobalSearch mobileCompact />
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
            className="px-2.5 py-2 rounded-lg border border-slate-800 text-xs font-medium text-slate-200 min-h-[40px]"
            aria-label="Toggle language"
          >
            {lang === 'en' ? 'हिं' : 'EN'}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="p-2 rounded-lg border border-slate-800 text-slate-200 min-h-[40px] min-w-[40px] flex items-center justify-center"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="xl:hidden overflow-hidden border-t border-slate-800 bg-[#080F20]"
          >
            <div className="px-4 py-5 space-y-4 max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-2">
                {EXPLORE_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="px-3 py-2.5 rounded-lg text-sm text-slate-200 hover:bg-slate-800/80"
                  >
                    {t(item.key)}
                  </Link>
                ))}
                <Link
                  href="/contact"
                  onClick={() => setMobileOpen(false)}
                  className="px-3 py-2.5 rounded-lg text-sm text-slate-200 hover:bg-slate-800/80"
                >
                  {t('navContact')}
                </Link>
              </div>
              <div className="pt-3 border-t border-slate-800 flex flex-col gap-2.5">
                <Link
                  href="/portal"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center px-4 py-3 rounded-lg border border-slate-700 text-sm font-medium text-white"
                >
                  {user ? t('navDashboard') : t('navPortal')}
                </Link>
                {onOpenEnquiry ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onOpenEnquiry();
                    }}
                    className="w-full px-4 py-3 rounded-lg bg-[#00D4FF] text-[#060B18] text-sm font-bold"
                  >
                    {t('navEnquire')}
                  </button>
                ) : (
                  <Link
                    href="/#admission-enquiry"
                    onClick={() => setMobileOpen(false)}
                    className="w-full text-center px-4 py-3 rounded-lg bg-[#00D4FF] text-[#060B18] text-sm font-bold"
                  >
                    {t('navEnquire')}
                  </Link>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
