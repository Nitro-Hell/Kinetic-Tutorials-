'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Megaphone,
  BookOpen,
  Eye,
  Download,
  Paperclip,
  Search,
  FileText,
} from 'lucide-react';
import { useLang } from '../Providers';
import { FormattedTeacherNotes } from '../FormattedTeacherNotes';
import {
  AnnouncementItem,
  FileResourceType,
  StudyMaterialItem,
  formatFileSize,
} from './types';

export function StudentAnnouncementsSection({
  announcements,
  onOpenFile,
}: {
  announcements: AnnouncementItem[];
  onOpenFile: (type: FileResourceType, id: number, mode: 'preview' | 'download') => void;
}) {
  const { lang, t } = useLang();
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | 'Urgent' | 'Important' | 'Normal'>(
    'ALL'
  );

  const filtered = useMemo(() => {
    if (priorityFilter === 'ALL') return announcements;
    return announcements.filter((a) => a.priority === priorityFilter);
  }, [announcements, priorityFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-white">{t('sdAnnouncementsTitle')}</h1>
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'ALL', label: t('sdFilterAll') },
              { id: 'Urgent', label: t('sdPriorityUrgent') },
              { id: 'Important', label: t('sdPriorityImportant') },
              { id: 'Normal', label: t('sdPriorityNormal') },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setPriorityFilter(f.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[38px] ${
                priorityFilter === f.id
                  ? 'bg-[#00D4FF] text-[#050914]'
                  : 'bg-[#0B1224] border border-slate-800 text-slate-300 hover:border-[#00D4FF]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-10 text-center space-y-2">
          <Megaphone className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-sm text-slate-300">{t('sdAnnouncementsEmpty')}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((ann, idx) => {
            const titleText = lang === 'hi' && ann.titleHi ? ann.titleHi : ann.title;
            const bodyText = lang === 'hi' && ann.bodyHi ? ann.bodyHi : ann.body;
            const priorityColor =
              ann.priority === 'Urgent'
                ? 'text-rose-400'
                : ann.priority === 'Important'
                  ? 'text-amber-400'
                  : 'text-[#39FF14]';
            const priorityLabel =
              ann.priority === 'Urgent'
                ? t('sdPriorityUrgent')
                : ann.priority === 'Important'
                  ? t('sdPriorityImportant')
                  : t('sdPriorityNormal');

            return (
              <motion.article
                key={ann.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.04 }}
                className={`rounded-2xl bg-[#0B1224]/85 backdrop-blur-xl border p-5 sm:p-6 space-y-3 ${
                  ann.priority === 'Urgent'
                    ? 'border-rose-500/45'
                    : ann.priority === 'Important'
                      ? 'border-amber-400/40'
                      : 'border-slate-800'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className={`font-bold uppercase tracking-wider ${priorityColor}`}>
                      {priorityLabel}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-[#00D4FF] font-medium">{ann.category}</span>
                  </div>
                  <span className="font-mono tabular-nums text-slate-400">
                    {new Date(ann.createdAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
                <h2 className="font-display text-lg font-bold text-white">{titleText}</h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {bodyText}
                </p>

                {ann.hasAttachment && ann.attachmentName && (
                  <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-200 min-w-0">
                      <Paperclip className="w-3.5 h-3.5 text-[#00D4FF] shrink-0" />
                      <span className="truncate">{ann.attachmentName}</span>
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenFile('announcement', ann.id, 'preview')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-700 text-slate-200 hover:border-[#00D4FF] hover:text-[#00D4FF]"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {t('sdPreviewFile')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenFile('announcement', ann.id, 'download')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#00D4FF]/15 border border-[#00D4FF]/40 text-[#00D4FF] font-semibold hover:bg-[#00D4FF] hover:text-[#050914]"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {t('sdDownloadFile')}
                      </button>
                    </div>
                  </div>
                )}
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function StudentMaterialsSection({
  materials,
  onOpenFile,
}: {
  materials: StudyMaterialItem[];
  onOpenFile: (type: FileResourceType, id: number, mode: 'preview' | 'download') => void;
}) {
  const { t } = useLang();
  const [categoryFilter, setCategoryFilter] = useState<
    'ALL' | 'Teacher Notes' | 'Institute PDFs' | 'Worksheets'
  >('ALL');
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [chapterFilter, setChapterFilter] = useState('ALL');
  const [query, setQuery] = useState('');

  const categoryCounts = useMemo(
    () => ({
      ALL: materials.length,
      'Teacher Notes': materials.filter((m) => m.materialType === 'Teacher Notes').length,
      'Institute PDFs': materials.filter((m) => m.materialType === 'Institute PDFs').length,
      Worksheets: materials.filter((m) => m.materialType === 'Worksheets').length,
    }),
    [materials]
  );

  const subjects = useMemo(
    () => Array.from(new Set(materials.map((m) => m.subject))).sort(),
    [materials]
  );

  const chapters = useMemo(() => {
    const scoped =
      subjectFilter === 'ALL' ? materials : materials.filter((m) => m.subject === subjectFilter);
    return Array.from(new Set(scoped.map((m) => m.chapter))).sort();
  }, [materials, subjectFilter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return materials.filter((m) => {
      if (categoryFilter !== 'ALL' && m.materialType !== categoryFilter) return false;
      if (subjectFilter !== 'ALL' && m.subject !== subjectFilter) return false;
      if (chapterFilter !== 'ALL' && m.chapter !== chapterFilter) return false;
      if (
        q &&
        !m.title.toLowerCase().includes(q) &&
        !m.subject.toLowerCase().includes(q) &&
        !m.chapter.toLowerCase().includes(q) &&
        !(m.description ?? '').toLowerCase().includes(q) &&
        !(m.teacherMessage ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [materials, categoryFilter, subjectFilter, chapterFilter, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">{t('sdMaterialsTitle')}</h1>
          <p className="text-xs text-slate-400 mt-1">
            Teacher Notes, Institute PDFs, and Worksheets assigned to your class and batch.
          </p>
        </div>

        {/* 3 Core Study Material Categories */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'ALL', label: `${t('sdFilterAll')} (${categoryCounts.ALL})` },
              { id: 'Teacher Notes', label: `Teacher Notes (${categoryCounts['Teacher Notes']})` },
              { id: 'Institute PDFs', label: `Institute PDFs (${categoryCounts['Institute PDFs']})` },
              { id: 'Worksheets', label: `Worksheets (${categoryCounts.Worksheets})` },
            ] as const
          ).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[38px] ${
                categoryFilter === cat.id
                  ? 'bg-[#00D4FF] text-[#050914]'
                  : 'bg-[#0B1224] border border-slate-800 text-slate-300 hover:border-[#00D4FF]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {materials.length > 0 && (
        <div className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, subject, chapter, or note..."
              className="w-full rounded-xl bg-[#060B18] border border-slate-800 pl-10 pr-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#00D4FF] min-h-[42px]"
            />
          </div>
          <select
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value);
              setChapterFilter('ALL');
            }}
            className="rounded-xl bg-[#060B18] border border-slate-800 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#00D4FF] min-h-[42px]"
          >
            <option value="ALL">{t('sdAllSubjects')}</option>
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={chapterFilter}
            onChange={(e) => setChapterFilter(e.target.value)}
            className="rounded-xl bg-[#060B18] border border-slate-800 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#00D4FF] min-h-[42px]"
          >
            <option value="ALL">{t('sdAllChapters')}</option>
            {chapters.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-10 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-sm text-slate-300">{t('sdMaterialsEmpty')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((m, idx) => {
            const files =
              m.attachments && m.attachments.length > 0
                ? m.attachments
                : [
                    {
                      id: m.id,
                      fileName: m.fileName,
                      fileMime: m.fileMime,
                      fileSizeBytes: m.fileSizeBytes,
                      source: 'material' as const,
                    },
                  ];

            const uploadDate = new Date(m.createdAt).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            });

            return (
              <motion.article
                key={m.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.03 }}
                className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 hover:border-[#00D4FF]/50 p-5 flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-bold uppercase tracking-wider text-[11px] ${
                          m.materialType === 'Worksheets'
                            ? 'text-amber-400'
                            : m.materialType === 'Institute PDFs'
                              ? 'text-[#00D4FF]'
                              : 'text-[#39FF14]'
                        }`}
                      >
                        {m.materialType}
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className="font-semibold text-white">{m.subject}</span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {uploadDate}
                    </span>
                  </div>

                  <div>
                    <h2 className="font-display text-base sm:text-lg font-bold text-white">
                      {m.title}
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {m.classLevel}
                      {m.batchName ? ` · ${m.batchName}` : ''}
                      {m.chapter && m.chapter !== 'General' ? ` · ${m.chapter}` : ''}
                    </p>
                  </div>

                  {m.description && (
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      {m.description}
                    </p>
                  )}

                  {/* Attached Files List (Single or Multiple PDFs / Images) */}
                  <div className="space-y-2 pt-1">
                    {files.map((file) => (
                      <div
                        key={`${file.source}-${file.id}`}
                        className="rounded-xl bg-[#060B18] border border-slate-800 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <FileText className="w-4 h-4 text-[#00D4FF] shrink-0" />
                          <span className="truncate font-mono text-slate-200">{file.fileName}</span>
                          {file.fileSizeBytes > 0 && (
                            <span className="font-mono text-[11px] text-slate-500 shrink-0">
                              ({formatFileSize(file.fileSizeBytes)})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onOpenFile(file.source, file.id, 'preview')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B1224] border border-slate-700 text-xs font-semibold text-slate-200 hover:border-[#00D4FF] hover:text-[#00D4FF] transition-colors min-h-[36px]"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            {t('sdPreviewFile')}
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenFile(file.source, file.id, 'download')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#00D4FF] text-[#050914] text-xs font-bold hover:bg-[#3CE1FF] transition-colors min-h-[36px]"
                          >
                            <Download className="w-3.5 h-3.5" />
                            {t('sdDownloadFile')}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Teacher's Additional Written Message directly below the uploaded material */}
                  {m.teacherMessage && (
                    <FormattedTeacherNotes
                      content={m.teacherMessage}
                      label="Teacher's Message / Instructions"
                    />
                  )}
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
