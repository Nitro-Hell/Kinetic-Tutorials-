'use client';

import React from 'react';
import Link from 'next/link';
import { MapPin, Phone, ShieldCheck } from 'lucide-react';
import { KineticLogo } from './KineticLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { INSTITUTE_INFO } from '@/src/lib/i18n';
import { useLang } from './Providers';

export function SiteFooter() {
  const { t } = useLang();

  return (
    <footer className="bg-[#050914] border-t border-slate-800/80 text-slate-300 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand & Verified Institute Info */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <KineticLogo size="md" />
              <div>
                <div className="font-display text-lg font-extrabold tracking-tight">
                  <span className="text-[#00D4FF]">KINETIC</span>{' '}
                  <span className="text-[#39FF14]">TUTORIALS</span>
                </div>
                <p className="text-xs font-mono text-slate-400">{INSTITUTE_INFO.brandId}</p>
              </div>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">{t('footerOfflineTag')}</p>
            <div className="pt-1">
              <PWAInstallButton compact />
            </div>
          </div>

          {/* Academic Programmes */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-4">{t('navCourses')}</h3>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li>
                <Link href="/courses?category=school" className="hover:text-[#00D4FF] transition-colors">
                  Classes 6 to 10 Foundation & Boards
                </Link>
              </li>
              <li>
                <Link href="/courses?category=school" className="hover:text-[#00D4FF] transition-colors">
                  Classes 11 &amp; 12 (Science, Commerce &amp; Arts)
                </Link>
              </li>
              <li>
                <Link href="/courses?category=competitive" className="hover:text-[#00D4FF] transition-colors">
                  JEE Main & Advanced
                </Link>
              </li>
              <li>
                <Link href="/courses?category=competitive" className="hover:text-[#00D4FF] transition-colors">
                  NEET UG Medical Entrance
                </Link>
              </li>
              <li>
                <Link href="/courses?category=competitive" className="hover:text-[#00D4FF] transition-colors">
                  SSC CGL & Government Exams
                </Link>
              </li>
            </ul>
          </div>

          {/* Institute Pages */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-4">Institute</h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm text-slate-400">
              <Link href="/about" className="hover:text-[#00D4FF] transition-colors">{t('pageAbout')}</Link>
              <Link href="/faculty" className="hover:text-[#00D4FF] transition-colors">{t('navFaculty')}</Link>
              <Link href="/fees" className="hover:text-[#00D4FF] transition-colors">{t('pageFeeStructure')}</Link>
              <Link href="/results" className="hover:text-[#00D4FF] transition-colors">{t('pageResults')}</Link>
              <Link href="/achievements" className="hover:text-[#00D4FF] transition-colors">{t('pageAchievements')}</Link>
              <Link href="/gallery" className="hover:text-[#00D4FF] transition-colors">{t('pageGallery')}</Link>
              <Link href="/testimonials" className="hover:text-[#00D4FF] transition-colors">{t('pageTestimonials')}</Link>
              <Link href="/blog" className="hover:text-[#00D4FF] transition-colors">{t('pageBlog')}</Link>
              <Link href="/scholarships" className="hover:text-[#00D4FF] transition-colors">{t('pageScholarships')}</Link>
              <Link href="/events" className="hover:text-[#00D4FF] transition-colors">{t('pageEvents')}</Link>
              <Link href="/careers" className="hover:text-[#00D4FF] transition-colors">{t('pageCareers')}</Link>
              <Link href="/faqs" className="hover:text-[#00D4FF] transition-colors">{t('pageFaqs')}</Link>
            </div>
          </div>

          {/* Verified Contact Only */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-4">{t('pageContact')}</h3>
            <div className="space-y-3.5 text-sm text-slate-300">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#00D4FF] mt-0.5 shrink-0" />
                <p className="leading-relaxed">
                  {INSTITUTE_INFO.addressLine1}
                  <br />
                  {INSTITUTE_INFO.addressLine2}
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#39FF14] shrink-0" />
                <a
                  href={INSTITUTE_INFO.phoneHref}
                  className="font-mono text-white hover:text-[#00D4FF] transition-colors"
                >
                  {INSTITUTE_INFO.phone}
                </a>
              </div>
              <div className="pt-2 flex items-start gap-2 text-xs text-slate-400">
                <ShieldCheck className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                <span>{t('offlineNotice')}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} {t('footerRights')}
          </p>
          <div className="flex items-center gap-5">
            <Link href="/track" className="hover:text-slate-200 transition-colors">
              {t('pageTrack')}
            </Link>
            <Link href="/portal" className="hover:text-slate-200 transition-colors">
              {t('navPortal')}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
