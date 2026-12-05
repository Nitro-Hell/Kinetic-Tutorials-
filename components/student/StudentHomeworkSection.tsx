'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ClipboardList,
  FileUp,
  Eye,
  Download,
  CheckCircle2,
  AlertCircle,
  Clock,
  User,
  Paperclip,
  Award,
} from 'lucide-react';
import { useAuth, useLang } from '../Providers';
import { FormattedTeacherNotes } from '../FormattedTeacherNotes';
import { FileResourceType, HomeworkItem, formatFileSize } from './types';

interface Props {
  homework: HomeworkItem[];
  onReload: () => Promise<void>;
  onOpenFile: (type: FileResourceType, id: number, mode: 'preview' | 'download') => void;
}

const ALLOWED_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export function StudentHomeworkSection({ homework, onReload, onOpenFile }: Props) {
  const { apiFetch } = useAuth();
  const { t } = useLang();

  const [filter, setFilter] = useState<'ALL' | 'Pending' | 'Submitted' | 'Reviewed'>('ALL');
  const [activeId, setActiveId] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    mime: string;
    size: number;
    data: string;
  } | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const filtered = useMemo(() => {
    if (filter === 'ALL') return homework;
    return homework.filter((h) => h.status === filter);
  }, [homework, filter]);

  const counts = useMemo(
    () => ({
      ALL: homework.length,
      Pending: homework.filter((h) => h.status === 'Pending').length,
      Submitted: homework.filter((h) => h.status === 'Submitted').length,
      Reviewed: homework.filter((h) => h.status === 'Reviewed').length,
    }),
    [homework]
  );

  const openSubmitForm = (hw: HomeworkItem) => {
    setActiveId(hw.id);
    setNote(hw.submission?.responseText ?? '');
    setSelectedFile(null);
    setUploadProgress(0);
    setFeedbackBanner(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedbackBanner(null);

    if (file.size > 4 * 1024 * 1024) {
      setFeedbackBanner({
        type: 'err',
        text: 'File exceeds the 4 MB maximum limit. Please upload a smaller file.',
      });
      return;
    }

    const mime = file.type || 'application/octet-stream';
    if (!ALLOWED_MIMES.has(mime)) {
      setFeedbackBanner({
        type: 'err',
        text: 'Unsupported format. Please upload PDF, JPG, PNG, WEBP, DOC, DOCX, or TXT.',
      });
      return;
    }

    const reader = new FileReader();
    reader.onprogress = (ev) => {
      if (ev.lengthComputable) {
        setUploadProgress(Math.min(45, Math.round((ev.loaded / ev.total) * 45)));
      }
    };
    reader.onload = () => {
      setSelectedFile({
        name: file.name,
        mime,
        size: file.size,
        data: String(reader.result || ''),
      });
      setUploadProgress(50);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent, hw: HomeworkItem) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedbackBanner(null);
    setUploadProgress(65);

    try {
      const res = await apiFetch('/api/student/homework/submit', {
        method: 'POST',
        body: JSON.stringify({
          assignmentId: hw.id,
          responseText: note,
          fileName: selectedFile?.name ?? null,
          fileMime: selectedFile?.mime ?? null,
          fileData: selectedFile?.data ?? null,
        }),
      });
      setUploadProgress(95);
      const data = await res.json();
      if (!res.ok) {
        setFeedbackBanner({
          type: 'err',
          text: data.error || 'Unable to submit homework.',
        });
        setUploadProgress(0);
      } else {
        setUploadProgress(100);
        setFeedbackBanner({
          type: 'ok',
          text: `Homework "${hw.title}" submitted successfully.`,
        });
        setActiveId(null);
        setSelectedFile(null);
        setNote('');
        await onReload();
      }
    } catch {
      setFeedbackBanner({
        type: 'err',
        text: 'Network error while uploading submission. Please retry.',
      });
      setUploadProgress(0);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">{t('sdHomeworkTitle')}</h1>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'ALL', label: `${t('sdFilterAll')} (${counts.ALL})` },
              { id: 'Pending', label: `${t('sdStatusPending')} (${counts.Pending})` },
              { id: 'Submitted', label: `${t('sdStatusSubmitted')} (${counts.Submitted})` },
              { id: 'Reviewed', label: `${t('sdStatusReviewed')} (${counts.Reviewed})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors min-h-[38px] ${
                filter === tab.id
                  ? 'bg-[#00D4FF] text-[#050914]'
                  : 'bg-[#0B1224] border border-slate-800 text-slate-300 hover:border-[#00D4FF]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {feedbackBanner && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs flex items-center gap-2.5 ${
            feedbackBanner.type === 'ok'
              ? 'bg-emerald-950/60 border-[#39FF14]/45 text-emerald-200'
              : 'bg-rose-950/60 border-rose-700/60 text-rose-200'
          }`}
        >
          {feedbackBanner.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-[#39FF14] shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{feedbackBanner.text}</span>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-10 text-center space-y-2">
          <ClipboardList className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-sm text-slate-300">{t('sdHomeworkEmpty')}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((hw, idx) => {
            const isOpen = activeId === hw.id;
            const canSubmit = hw.status !== 'Reviewed' && !hw.isPastDeadline;

            return (
              <motion.article
                key={hw.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.04 }}
                className="rounded-2xl bg-[#0B1224]/85 backdrop-blur-xl border border-slate-800 hover:border-[#00D4FF]/40 p-5 sm:p-6 space-y-4 transition-colors"
              >
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className="font-semibold text-[#00D4FF]">{hw.subject}</span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-300">
                        {hw.classLevel ? `${hw.classLevel} · ` : ''}
                        {hw.batchName}
                      </span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-400 inline-flex items-center gap-1">
                        <User className="w-3.5 h-3.5 text-slate-500" />
                        {hw.teacherName}
                      </span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-400">{hw.assignmentType}</span>
                    </div>
                    <h2 className="font-display text-lg font-bold text-white">{hw.title}</h2>
                    {hw.assignedDate && (
                      <div className="text-[11px] font-mono text-slate-500">
                        Assigned: {hw.assignedDate}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span
                      className={`text-xs font-bold uppercase tracking-wide ${
                        hw.status === 'Reviewed'
                          ? 'text-[#39FF14]'
                          : hw.status === 'Submitted'
                            ? 'text-[#00D4FF]'
                            : hw.isPastDeadline
                              ? 'text-rose-400'
                              : 'text-amber-400'
                      }`}
                    >
                      {hw.status === 'Reviewed'
                        ? t('sdStatusReviewed')
                        : hw.status === 'Submitted'
                          ? t('sdStatusSubmitted')
                          : t('sdStatusPending')}
                    </span>
                    <span
                      className={`font-mono text-xs tabular-nums inline-flex items-center gap-1 ${
                        hw.isPastDeadline && hw.status === 'Pending'
                          ? 'text-rose-400'
                          : 'text-slate-400'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      {t('sdDueDate')}: {hw.dueDate}
                      {hw.isPastDeadline ? ` (${t('sdDeadlinePassed')})` : ''}
                    </span>
                  </div>
                </div>

                {/* Instructions */}
                <div className="rounded-xl bg-[#060B18] border border-slate-800/80 p-4 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {t('sdInstructions')}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                    {hw.instructions}
                  </p>
                </div>

                {/* Additional Teacher Remarks */}
                {hw.teacherRemarks && (
                  <FormattedTeacherNotes
                    content={hw.teacherRemarks}
                    label="Additional Teacher Remarks"
                  />
                )}

                {/* Teacher Attached PDFs/Images (Single or Multi-File) */}
                {(() => {
                  const files =
                    hw.attachments && hw.attachments.length > 0
                      ? hw.attachments
                      : hw.hasAttachment && hw.attachmentName
                        ? [
                            {
                              id: hw.id,
                              fileName: hw.attachmentName,
                              fileMime: 'application/pdf',
                              fileSizeBytes: 0,
                              source: 'assignment' as const,
                            },
                          ]
                        : [];
                  if (files.length === 0) return null;
                  return (
                    <div className="space-y-2">
                      {files.map((file) => (
                        <div
                          key={`${file.source}-${file.id}`}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#060B18] border border-[#00D4FF]/25 px-4 py-3 text-xs"
                        >
                          <div className="flex items-center gap-2 text-slate-200 min-w-0">
                            <Paperclip className="w-4 h-4 text-[#00D4FF] shrink-0" />
                            <span className="truncate font-medium">{file.fileName}</span>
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
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-700 text-slate-200 hover:border-[#00D4FF] hover:text-[#00D4FF]"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              {t('sdPreviewFile')}
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenFile(file.source, file.id, 'download')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#00D4FF]/15 border border-[#00D4FF]/40 text-[#00D4FF] font-semibold hover:bg-[#00D4FF] hover:text-[#050914]"
                            >
                              <Download className="w-3.5 h-3.5" />
                              {t('sdDownloadFile')}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}

                {/* Existing Student Submission & Teacher Feedback */}
                {hw.submission && (
                  <div className="rounded-xl bg-[#060B18] border border-slate-800 p-4 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#00D4FF]">{t('sdYourSubmission')}</span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {new Date(hw.submission.submittedAt).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p className="text-slate-200 whitespace-pre-wrap">{hw.submission.responseText}</p>
                    {hw.submission.attachmentName && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                        <span className="text-slate-300 inline-flex items-center gap-1.5 truncate">
                          <Paperclip className="w-3.5 h-3.5 text-[#39FF14]" />
                          {hw.submission.attachmentName} (
                          {formatFileSize(hw.submission.attachmentSizeBytes)})
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenFile('submission', hw.submission!.id, 'preview')}
                            className="text-[#00D4FF] hover:underline inline-flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            {t('sdPreviewFile')}
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenFile('submission', hw.submission!.id, 'download')}
                            className="text-[#39FF14] hover:underline inline-flex items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" />
                            {t('sdDownloadFile')}
                          </button>
                        </div>
                      </div>
                    )}

                    {(hw.submission.teacherFeedback || hw.submission.marksAwarded !== null) && (
                      <div className="mt-2 rounded-lg bg-[#39FF14]/8 border border-[#39FF14]/35 p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#39FF14] inline-flex items-center gap-1.5">
                            <Award className="w-3.5 h-3.5" />
                            {t('sdTeacherFeedback')}
                          </span>
                          {hw.submission.marksAwarded !== null && (
                            <span className="font-mono font-bold text-white">
                              {t('sdMarksAwarded')}: {hw.submission.marksAwarded}
                            </span>
                          )}
                        </div>
                        {hw.submission.teacherFeedback && (
                          <p className="text-slate-200">{hw.submission.teacherFeedback}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Action Button or Upload Form */}
                {canSubmit && !isOpen && (
                  <button
                    type="button"
                    onClick={() => openSubmitForm(hw)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00D4FF] text-[#050914] text-xs font-bold hover:bg-[#3CE1FF] transition-colors shadow-[0_0_18px_rgba(0,212,255,0.28)] min-h-[44px]"
                  >
                    <FileUp className="w-4 h-4" />
                    {hw.submission ? t('sdUpdateSubmission') : t('sdSubmitHomework')}
                  </button>
                )}

                {canSubmit && isOpen && (
                  <form
                    onSubmit={(e) => handleSubmit(e, hw)}
                    className="rounded-xl bg-[#060B18] border border-[#00D4FF]/40 p-4 space-y-3.5"
                  >
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        {t('sdSubmissionNote')}
                      </label>
                      <textarea
                        rows={3}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Add your answer summary or note for the teacher..."
                        className="w-full rounded-xl bg-[#0B1224] border border-slate-800 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#00D4FF]"
                      />
                    </div>

                    <label className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-[#0B1224] border border-dashed border-slate-700 hover:border-[#00D4FF] px-4 py-3.5 text-xs text-slate-300 cursor-pointer transition-colors">
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <FileUp className="w-4 h-4 text-[#00D4FF] shrink-0" />
                        <span className="truncate">
                          {selectedFile
                            ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})`
                            : t('sdUploadSubmissionFile')}
                        </span>
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 shrink-0">
                        PDF · JPG · PNG · DOC · DOCX
                      </span>
                      <input
                        type="file"
                        accept=".pdf,image/jpeg,image/png,image/webp,.doc,.docx,.txt"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                    </label>

                    {uploadProgress > 0 && (
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] font-mono text-[#00D4FF]">
                          <span>{submitting ? t('sdUploading') : 'File ready'}</span>
                          <span>{uploadProgress}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#00D4FF] to-[#39FF14] transition-all duration-300"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-5 py-2.5 rounded-xl bg-[#39FF14] text-[#050914] text-xs font-bold hover:bg-[#5CFF3E] disabled:opacity-60 min-h-[44px]"
                      >
                        {submitting ? t('sdUploading') : t('sdSubmitNow')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveId(null);
                          setSelectedFile(null);
                          setUploadProgress(0);
                        }}
                        className="px-4 py-2.5 rounded-xl border border-slate-700 text-xs text-slate-300 hover:text-white min-h-[44px]"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
