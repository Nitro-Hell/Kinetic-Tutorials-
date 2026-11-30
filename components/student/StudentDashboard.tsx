'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  LayoutDashboard,
  CalendarCheck,
  TrendingUp,
  Calendar,
  BookOpenCheck,
  ClipboardList,
  Megaphone,
  BookOpen,
  User,
  Bell,
  Languages,
  LogOut,
  Menu,
  X,
  RefreshCw,
  AlertCircle,
  Download,
  CheckCheck,
} from 'lucide-react';
import { KineticLogo } from '../KineticLogo';
import { useAuth, useLang } from '../Providers';
import { INSTITUTE_INFO } from '@/src/lib/i18n';
import {
  FileResourceType,
  StudentDashboardPayload,
  StudentNotificationItem,
  StudentSectionId,
} from './types';
import { StudentOverviewSection } from './StudentOverviewSection';
import { StudentAttendanceSection } from './StudentAttendanceSection';
import { StudentPerformanceSection } from './StudentPerformanceSection';
import { StudentTestsSection, StudentTimetableSection } from './StudentTimetableAndTests';
import { StudentHomeworkSection } from './StudentHomeworkSection';
import {
  StudentAnnouncementsSection,
  StudentMaterialsSection,
} from './StudentMaterialsAndAnnouncements';
import { StudentProfileSection } from './StudentProfileSection';

const NAV_ITEMS: Array<{
  id: StudentSectionId;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', labelKey: 'sdNavDashboard', icon: LayoutDashboard },
  { id: 'attendance', labelKey: 'sdNavAttendance', icon: CalendarCheck },
  { id: 'performance', labelKey: 'sdNavPerformance', icon: TrendingUp },
  { id: 'timetable', labelKey: 'sdNavTimetable', icon: Calendar },
  { id: 'tests', labelKey: 'sdNavTests', icon: BookOpenCheck },
  { id: 'homework', labelKey: 'sdNavHomework', icon: ClipboardList },
  { id: 'announcements', labelKey: 'sdNavAnnouncements', icon: Megaphone },
  { id: 'materials', labelKey: 'sdNavMaterials', icon: BookOpen },
  { id: 'profile', labelKey: 'sdNavProfile', icon: User },
];

function dataUriToBlobUrl(dataUri: string, mimeFallback: string): string {
  const parts = dataUri.split(',');
  const base64 = parts.length > 1 ? parts[1] : parts[0];
  const headerMime = parts.length > 1 ? parts[0].match(/data:([^;]+);/)?.[1] : null;
  const mime = headerMime || mimeFallback || 'application/octet-stream';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mime });
  return URL.createObjectURL(blob);
}

export function StudentDashboard() {
  const { apiFetch, signOut } = useAuth();
  const { lang, setLang, t } = useLang();
  const reducedMotion = useReducedMotion();

  const [section, setSection] = useState<StudentSectionId>('dashboard');
  const [data, setData] = useState<StudentDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  // Secure File Preview Modal state
  const [previewFile, setPreviewFile] = useState<{
    fileName: string;
    fileMime: string;
    blobUrl: string;
    dataUri: string;
  } | null>(null);
  const [fileBusy, setFileBusy] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  const cleanupPreviewUrl = useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => cleanupPreviewUrl();
  }, [cleanupPreviewUrl]);

  const loadDashboard = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const res = await apiFetch('/api/student/dashboard');
        if (res.status === 401) {
          setSessionExpired(true);
          setData(null);
          return;
        }
        const payload = await res.json();
        if (!res.ok) {
          setError(payload.error || 'Unable to load student dashboard.');
          return;
        }
        setSessionExpired(false);
        setData(payload as StudentDashboardPayload);
      } catch {
        setError('Network error while loading your dashboard. Please check your connection.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [apiFetch]
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch('/api/student/dashboard');
        if (cancelled) return;
        if (res.status === 401) {
          setSessionExpired(true);
          setData(null);
          return;
        }
        const payload = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(payload.error || 'Unable to load student dashboard.');
          return;
        }
        setSessionExpired(false);
        setError(null);
        setData(payload as StudentDashboardPayload);
      } catch {
        if (!cancelled) {
          setError('Network error while loading your dashboard. Please check your connection.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [apiFetch]);

  const handleOpenFile = useCallback(
    async (type: FileResourceType, id: number, mode: 'preview' | 'download') => {
      setFileBusy(true);
      setFileError(null);
      try {
        const res = await apiFetch(`/api/student/files?type=${type}&id=${id}`);
        if (res.status === 401) {
          setSessionExpired(true);
          return;
        }
        const json = await res.json();
        if (!res.ok || !json.dataUri) {
          setFileError(json.error || 'Unable to open requested file.');
          return;
        }

        if (mode === 'download') {
          const a = document.createElement('a');
          a.href = json.dataUri;
          a.download = json.fileName || 'kinetic-file';
          document.body.appendChild(a);
          a.click();
          a.remove();
          return;
        }

        cleanupPreviewUrl();
        const blobUrl = dataUriToBlobUrl(json.dataUri, json.fileMime);
        blobUrlRef.current = blobUrl;
        setPreviewFile({
          fileName: json.fileName,
          fileMime: json.fileMime,
          blobUrl,
          dataUri: json.dataUri,
        });
      } catch {
        setFileError('Network error while retrieving file.');
      } finally {
        setFileBusy(false);
      }
    },
    [apiFetch, cleanupPreviewUrl]
  );

  const handleNotificationClick = async (notif: StudentNotificationItem) => {
    setNotifOpen(false);
    setSection(notif.targetSection || 'dashboard');
    if (!notif.isRead) {
      setData((prev) => {
        if (!prev) return prev;
        const items = prev.notifications.items.map((n) =>
          n.id === notif.id ? { ...n, isRead: true } : n
        );
        return {
          ...prev,
          notifications: {
            items,
            unreadCount: items.filter((n) => !n.isRead).length,
          },
        };
      });
      await apiFetch('/api/student/notifications', {
        method: 'PATCH',
        body: JSON.stringify({ id: notif.id }),
      }).catch(() => {});
    }
  };

  const handleMarkAllRead = async () => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        notifications: {
          items: prev.notifications.items.map((n) => ({ ...n, isRead: true })),
          unreadCount: 0,
        },
      };
    });
    await apiFetch('/api/student/notifications', {
      method: 'PATCH',
      body: JSON.stringify({ markAllRead: true }),
    }).catch(() => {});
  };

  const unreadCount = data?.notifications.unreadCount ?? 0;

  return (
    <div className="min-h-screen bg-[#050914] text-slate-100 overflow-x-clip flex flex-col">
      {/* Modern Top Navigation Bar (All Devices) */}
      <header className="sticky top-0 z-40 bg-[#060B18]/92 backdrop-blur-xl border-b border-slate-800/85">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Primary Header Strip */}
          <div className="h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link href="/" className="flex items-center gap-2.5 shrink-0">
                <KineticLogo size="sm" />
                <div className="leading-tight">
                  <span className="font-display text-sm sm:text-base font-extrabold tracking-tight block">
                    <span className="text-[#00D4FF]">KINETIC</span>{' '}
                    <span className="text-[#39FF14]">TUTORIALS</span>
                  </span>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                    {t('sdPortalTitle')}
                  </span>
                </div>
              </Link>
            </div>

            {/* Utility Actions: Notifications + Language + Refresh + Sign Out + Mobile Menu */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative p-2.5 rounded-xl border border-slate-800 bg-[#0B1224] text-slate-200 hover:border-[#00D4FF] hover:text-[#00D4FF] transition-colors min-h-[42px] min-w-[42px] flex items-center justify-center"
                  aria-label={t('sdNotificationsTitle')}
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-md bg-[#39FF14] text-[#050914] font-mono text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                <AnimatePresence>
                  {notifOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.18 }}
                      className="absolute right-0 mt-2.5 w-[min(92vw,380px)] rounded-2xl bg-[#0B1224] border border-[#00D4FF]/30 shadow-[0_24px_64px_rgba(0,0,0,0.75)] overflow-hidden z-50"
                    >
                      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">
                          {t('sdNotificationsTitle')}
                        </span>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00D4FF] hover:underline"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                            {t('sdMarkAllRead')}
                          </button>
                        )}
                      </div>

                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/80">
                        {!data || data.notifications.items.length === 0 ? (
                          <div className="p-6 text-center text-xs text-slate-400">
                            {t('sdNoNotifications')}
                          </div>
                        ) : (
                          data.notifications.items.map((n) => {
                            const nTitle = lang === 'hi' && n.titleHi ? n.titleHi : n.title;
                            const nDesc =
                              lang === 'hi' && n.descriptionHi ? n.descriptionHi : n.description;
                            return (
                              <button
                                key={n.id}
                                type="button"
                                onClick={() => handleNotificationClick(n)}
                                className={`w-full text-left px-4 py-3.5 hover:bg-[#060B18] transition-colors space-y-1 ${
                                  n.isRead ? 'opacity-70' : 'bg-[#00D4FF]/[0.05]'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <span className="text-xs font-bold text-white leading-snug">
                                    {nTitle}
                                  </span>
                                  {!n.isRead && (
                                    <span className="text-[10px] font-bold text-[#39FF14] uppercase shrink-0">
                                      New
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-300 line-clamp-2">{nDesc}</p>
                                <div className="font-mono text-[10px] text-slate-500">
                                  {new Date(n.createdAt).toLocaleString('en-IN')}
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Language Switcher */}
              <button
                type="button"
                onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-800 bg-[#0B1224] text-xs font-semibold text-slate-200 hover:border-[#00D4FF] transition-colors min-h-[42px] whitespace-nowrap"
                aria-label="Toggle language between English and Hindi"
              >
                <Languages className="w-3.5 h-3.5 text-[#00D4FF]" />
                <span>{lang === 'en' ? 'हिन्दी' : 'English'}</span>
              </button>

              {/* Refresh */}
              <button
                type="button"
                onClick={() => loadDashboard(true)}
                disabled={refreshing}
                className="hidden sm:inline-flex items-center justify-center p-2.5 rounded-xl border border-slate-800 bg-[#0B1224] text-slate-300 hover:border-[#00D4FF] hover:text-[#00D4FF] transition-colors min-h-[42px] min-w-[42px]"
                aria-label={t('sdRefresh')}
                title={t('sdRefresh')}
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[#00D4FF]' : ''}`} />
              </button>

              {/* Sign Out */}
              <button
                type="button"
                onClick={signOut}
                className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-800 bg-[#0B1224] text-xs font-semibold text-slate-300 hover:border-rose-500/60 hover:text-rose-300 transition-colors min-h-[42px] whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t('signOut')}</span>
              </button>

              {/* Mobile Hamburger */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="lg:hidden p-2.5 rounded-xl border border-slate-800 bg-[#0B1224] text-slate-200 min-h-[42px] min-w-[42px] flex items-center justify-center"
                aria-label="Toggle navigation menu"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Desktop Top Navigation Bar (All 9 Sections, Clean Single-Row Wrap-Free) */}
          <nav
            aria-label="Student Dashboard Navigation"
            className="hidden lg:flex items-center gap-1 py-2 border-t border-slate-800/70 overflow-x-auto"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setNotifOpen(false);
                  }}
                  className={`relative inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-[#050914] bg-[#00D4FF] shadow-[0_0_18px_rgba(0,212,255,0.35)]'
                      : 'text-slate-300 hover:text-white hover:bg-[#0B1224]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{t(item.labelKey)}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Mobile / Tablet Navigation Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              animate={reducedMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="lg:hidden overflow-hidden border-t border-slate-800 bg-[#080F20]"
            >
              <div className="px-4 py-4 space-y-2 max-h-[75vh] overflow-y-auto">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = section === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSection(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`flex items-center gap-2 px-3.5 py-3 rounded-xl text-xs font-semibold transition-colors min-h-[44px] ${
                          active
                            ? 'bg-[#00D4FF] text-[#050914]'
                            : 'bg-[#0B1224] border border-slate-800 text-slate-200'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{t(item.labelKey)}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="pt-2 border-t border-slate-800 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      loadDashboard(true);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#0B1224] border border-slate-800 text-xs font-semibold text-slate-200 min-h-[44px]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {t('sdRefresh')}
                  </button>
                  <button
                    type="button"
                    onClick={signOut}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-rose-500/45 bg-rose-950/30 text-xs font-semibold text-rose-300 min-h-[44px]"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    {t('signOut')}
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {fileError && (
          <div className="mb-5 rounded-xl bg-rose-950/60 border border-rose-700/60 px-4 py-3 text-xs text-rose-200 flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              {fileError}
            </span>
            <button
              type="button"
              onClick={() => setFileError(null)}
              className="text-rose-300 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {sessionExpired ? (
          <div className="max-w-md mx-auto my-16 rounded-2xl bg-[#0B1224] border border-rose-500/40 p-7 text-center space-y-4">
            <AlertCircle className="w-10 h-10 text-rose-400 mx-auto" />
            <p className="text-sm text-slate-200">{t('sdSessionExpired')}</p>
            <button
              type="button"
              onClick={signOut}
              className="px-5 py-2.5 rounded-xl bg-[#00D4FF] text-[#050914] text-xs font-bold min-h-[44px]"
            >
              {t('sdSignInAgain')}
            </button>
          </div>
        ) : loading ? (
          /* Animated Skeleton Loader */
          <div className="space-y-6 animate-pulse">
            <div className="h-36 rounded-2xl bg-[#0B1224] border border-slate-800/80" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-28 rounded-2xl bg-[#0B1224] border border-slate-800/80" />
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="h-64 rounded-2xl bg-[#0B1224] border border-slate-800/80" />
              <div className="h-64 rounded-2xl bg-[#0B1224] border border-slate-800/80" />
            </div>
          </div>
        ) : error ? (
          <div className="max-w-lg mx-auto my-12 rounded-2xl bg-[#0B1224] border border-rose-500/40 p-7 text-center space-y-4">
            <AlertCircle className="w-9 h-9 text-rose-400 mx-auto" />
            <p className="text-sm text-slate-200">{error}</p>
            <button
              type="button"
              onClick={() => loadDashboard(false)}
              className="px-5 py-2.5 rounded-xl bg-[#00D4FF] text-[#050914] text-xs font-bold min-h-[44px]"
            >
              {t('sdRetry')}
            </button>
          </div>
        ) : data ? (
          <AnimatePresence mode="wait">
            <motion.div
              key={section}
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
            >
              {section === 'dashboard' && (
                <StudentOverviewSection
                  data={data}
                  onNavigate={setSection}
                  onOpenFile={handleOpenFile}
                />
              )}
              {section === 'attendance' && (
                <StudentAttendanceSection attendance={data.attendance} />
              )}
              {section === 'performance' && (
                <StudentPerformanceSection performance={data.performance} />
              )}
              {section === 'timetable' && (
                <StudentTimetableSection timetable={data.timetable} />
              )}
              {section === 'tests' && <StudentTestsSection tests={data.upcomingTests} />}
              {section === 'homework' && (
                <StudentHomeworkSection
                  homework={data.homework}
                  onReload={() => loadDashboard(true)}
                  onOpenFile={handleOpenFile}
                />
              )}
              {section === 'announcements' && (
                <StudentAnnouncementsSection
                  announcements={data.announcements}
                  onOpenFile={handleOpenFile}
                />
              )}
              {section === 'materials' && (
                <StudentMaterialsSection
                  materials={data.materials.all}
                  onOpenFile={handleOpenFile}
                />
              )}
              {section === 'profile' && (
                <StudentProfileSection
                  profile={data.profile}
                  onReload={() => loadDashboard(true)}
                />
              )}
            </motion.div>
          </AnimatePresence>
        ) : null}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 py-5 px-4 text-center text-xs text-slate-500">
        {INSTITUTE_INFO.name} · {INSTITUTE_INFO.addressLine1} · {INSTITUTE_INFO.phone}
      </footer>

      {/* File Loading Toast */}
      {fileBusy && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-[#0B1224] border border-[#00D4FF]/50 px-4 py-3 text-xs text-[#00D4FF] shadow-2xl">
          Loading document securely...
        </div>
      )}

      {/* Responsive PDF / Image Preview Modal */}
      <AnimatePresence>
        {previewFile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm p-3 sm:p-6 flex items-center justify-center"
          >
            <div className="w-full max-w-4xl h-[88vh] rounded-2xl bg-[#0B1224] border border-[#00D4FF]/35 flex flex-col overflow-hidden shadow-2xl">
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">{previewFile.fileName}</div>
                  <div className="text-[11px] font-mono text-slate-400">{previewFile.fileMime}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={previewFile.dataUri}
                    download={previewFile.fileName}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00D4FF] text-[#050914] text-xs font-bold min-h-[38px]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {t('sdDownloadFile')}
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      cleanupPreviewUrl();
                      setPreviewFile(null);
                    }}
                    className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white min-h-[38px] min-w-[38px] flex items-center justify-center"
                    aria-label={t('sdClosePreview')}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 bg-[#050914] overflow-auto flex items-center justify-center p-2">
                {previewFile.fileMime.startsWith('image/') ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={previewFile.blobUrl}
                    alt={previewFile.fileName}
                    className="max-w-full max-h-full object-contain rounded-lg"
                  />
                ) : previewFile.fileMime === 'application/pdf' ||
                  previewFile.fileMime === 'text/plain' ? (
                  <iframe
                    src={previewFile.blobUrl}
                    title={previewFile.fileName}
                    className="w-full h-full rounded-lg bg-white"
                  />
                ) : (
                  <div className="text-center space-y-3 p-6">
                    <p className="text-sm text-slate-300">
                      Inline preview is unavailable for this document type. Use the Download button
                      above to open it locally.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
