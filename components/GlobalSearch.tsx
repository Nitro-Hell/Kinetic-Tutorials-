'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  X,
  BookOpen,
  GraduationCap,
  HelpCircle,
  FileText,
  ArrowRight,
  Loader2,
  CornerDownLeft,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useLang } from './Providers';

type SearchCategory = 'all' | 'courses' | 'faculty' | 'faqs' | 'blog';

interface SearchResult {
  id: string;
  type: 'course' | 'faculty' | 'faq' | 'blog';
  title: string;
  titleHi?: string | null;
  subtitle: string;
  snippet: string;
  href: string;
  meta: string;
}

interface SearchResponse {
  query: string;
  total: number;
  counts: Record<SearchCategory, number>;
  results: SearchResult[];
}

export function GlobalSearch({ mobileCompact = false }: { mobileCompact?: boolean }) {
  const { lang, t } = useLang();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SearchCategory>('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<SearchResponse | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Global keyboard shortcut (Cmd/Ctrl + K) and Escape close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => inputRef.current?.focus(), 40);
      return () => clearTimeout(timer);
    }
  }, [open]);

  // Debounced search fetch when modal is open
  useEffect(() => {
    if (!open) return;

    const controller = new AbortController();
    const delay = query.trim() ? 180 : 0;

    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set('q', query.trim());
        params.set('type', category);

        const res = await fetch(`/api/search?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error('Unable to fetch search results.');
        }
        const json = (await res.json()) as SearchResponse;
        setData(json);
        setActiveIndex(0);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError('Search is temporarily unavailable. Please try again.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, delay);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, category]);

  const results = data?.results ?? [];

  const handleSelect = (item: SearchResult) => {
    setOpen(false);
    setQuery('');
    router.push(item.href);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev + 1) % results.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
      }
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      handleSelect(results[activeIndex]);
    }
  };

  const renderCategoryIcon = (type: SearchResult['type']) => {
    switch (type) {
      case 'course':
        return <BookOpen className="w-4 h-4 text-[#00D4FF] shrink-0" />;
      case 'faculty':
        return <GraduationCap className="w-4 h-4 text-[#39FF14] shrink-0" />;
      case 'faq':
        return <HelpCircle className="w-4 h-4 text-[#00D4FF] shrink-0" />;
      case 'blog':
        return <FileText className="w-4 h-4 text-[#39FF14] shrink-0" />;
    }
  };

  const renderTypeLabel = (type: SearchResult['type']) => {
    switch (type) {
      case 'course':
        return t('searchTypeCourse');
      case 'faculty':
        return t('searchTypeFaculty');
      case 'faq':
        return t('searchTypeFaq');
      case 'blog':
        return t('searchTypeBlog');
    }
  };

  const filterTabs: Array<{ id: SearchCategory; label: string }> = [
    { id: 'all', label: t('searchFilterAll') },
    { id: 'courses', label: t('navCourses') },
    { id: 'faculty', label: t('navFaculty') },
    { id: 'faqs', label: t('pageFaqs') },
    { id: 'blog', label: t('pageBlog') },
  ];

  return (
    <>
      {mobileCompact ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="p-2 rounded-lg border border-slate-800 bg-[#0B1224] text-slate-200 hover:border-[#00D4FF]/60 hover:text-[#00D4FF] transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
          aria-label={t('searchOpenLabel')}
        >
          <Search className="w-4 h-4" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-800 bg-[#0B1224] text-xs font-medium text-slate-300 hover:border-[#00D4FF]/60 hover:text-white transition-colors whitespace-nowrap shrink-0"
          aria-label={t('searchOpenLabel')}
        >
          <Search className="w-3.5 h-3.5 text-[#00D4FF]" />
          <span className="hidden xl:inline">{t('searchTrigger')}</span>
          <kbd className="hidden xl:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-slate-900 border border-slate-700/80 rounded">
            ⌘K
          </kbd>
        </button>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 backdrop-blur-sm p-4 sm:pt-20"
            onClick={() => setOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label={t('searchOpenLabel')}
          >
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl rounded-xl bg-[#0B1224] border border-slate-700/90 shadow-[0_24px_80px_rgba(0,0,0,0.7)] overflow-hidden"
            >
              {/* Search Input Bar */}
              <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-800">
                <Search className="w-5 h-5 text-[#00D4FF] shrink-0" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleInputKeyDown}
                  placeholder={t('searchPlaceholder')}
                  className="w-full bg-transparent text-sm sm:text-base text-white placeholder:text-slate-500 focus:outline-none"
                  aria-label={t('searchPlaceholder')}
                />
                {loading && <Loader2 className="w-4 h-4 text-[#00D4FF] animate-spin shrink-0" />}
                {query && !loading && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      inputRef.current?.focus();
                    }}
                    className="p-1 text-slate-400 hover:text-white transition-colors"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-2 py-1 rounded border border-slate-800 text-[11px] font-mono text-slate-400 hover:text-white hover:border-slate-600 transition-colors shrink-0"
                >
                  ESC
                </button>
              </div>

              {/* Category Filter Strip */}
              <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-slate-800/80 bg-[#080E1E] overflow-x-auto">
                {filterTabs.map((tab) => {
                  const isActive = category === tab.id;
                  const countVal = data?.counts?.[tab.id];
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCategory(tab.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-[#00D4FF] text-[#060B18]'
                          : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {typeof countVal === 'number' && (
                        <span
                          className={`font-mono text-[10px] tabular-nums ${
                            isActive ? 'text-[#060B18]/80' : 'text-slate-500'
                          }`}
                        >
                          {countVal}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Results List */}
              <div className="max-h-[60vh] overflow-y-auto divide-y divide-slate-800/70">
                {error && (
                  <div className="p-6 text-center text-sm text-rose-300">{error}</div>
                )}

                {!error && !loading && results.length === 0 && (
                  <div className="p-8 text-center space-y-2">
                    <p className="text-sm font-medium text-white">
                      {query.trim()
                        ? `${t('searchNoResults')} “${query.trim()}”`
                        : t('searchEmptyState')}
                    </p>
                    <p className="text-xs text-slate-400">
                      Try searching for JEE, NEET, Physics, Commerce, Accountancy, Arts, History, Class 12, or SSC CGL.
                    </p>
                  </div>
                )}

                {!error && results.length > 0 && (
                  <div className="py-1.5">
                    {!query.trim() && (
                      <div className="px-4 py-2 text-[11px] font-mono uppercase tracking-wider text-slate-500">
                        {t('searchQuickSuggestions')}
                      </div>
                    )}
                    {results.map((item, idx) => {
                      const isSelected = idx === activeIndex;
                      const displayTitle =
                        lang === 'hi' && item.titleHi ? item.titleHi : item.title;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => handleSelect(item)}
                          className={`w-full text-left px-4 py-3 flex items-start justify-between gap-4 transition-colors ${
                            isSelected ? 'bg-[#0F1B36]' : 'hover:bg-[#0D162C]'
                          }`}
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="mt-0.5">{renderCategoryIcon(item.type)}</div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 text-[11px] font-mono">
                                <span
                                  className={
                                    item.type === 'faculty' || item.type === 'blog'
                                      ? 'text-[#39FF14]'
                                      : 'text-[#00D4FF]'
                                  }
                                >
                                  {renderTypeLabel(item.type)}
                                </span>
                                <span className="text-slate-600">·</span>
                                <span className="text-slate-400 truncate">{item.subtitle}</span>
                              </div>
                              <p className="mt-0.5 text-sm font-semibold text-white truncate">
                                {displayTitle}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-400 line-clamp-1">
                                {item.snippet}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 pt-1">
                            <span className="hidden sm:inline font-mono text-[11px] text-slate-400 tabular-nums">
                              {item.meta}
                            </span>
                            <ArrowRight
                              className={`w-4 h-4 transition-transform ${
                                isSelected
                                  ? 'text-[#00D4FF] translate-x-0.5'
                                  : 'text-slate-600'
                              }`}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Footer Hints */}
              <div className="px-4 py-2.5 border-t border-slate-800 bg-[#080E1E] flex items-center justify-between text-[11px] text-slate-400">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <CornerDownLeft className="w-3 h-3 text-[#00D4FF]" />
                    Open
                  </span>
                  <span className="hidden sm:inline font-mono text-slate-500">↑↓ Navigate</span>
                </div>
                <span className="font-mono text-slate-500">
                  Kinetic Tutorials Directory
                </span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
