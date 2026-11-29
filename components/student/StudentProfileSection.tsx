'use client';

import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  AlertCircle,
  ShieldCheck,
  GraduationCap,
  Layers,
  Phone,
  User,
  Calendar,
} from 'lucide-react';
import { useAuth, useLang } from '../Providers';
import { StudentProfileData, getInitials } from './types';

interface Props {
  profile: StudentProfileData;
  onReload: () => Promise<void>;
}

const PHOTO_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function StudentProfileSection({ profile, onReload }: Props) {
  const { apiFetch } = useAuth();
  const { lang, t } = useLang();

  const [draftPhoto, setDraftPhoto] = useState<{ mime: string; data: string; name: string } | null>(
    null
  );
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSelectPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg(null);

    if (!PHOTO_MIMES.has(file.type)) {
      setStatusMsg({ type: 'err', text: 'Only JPG, PNG, or WEBP photographs are accepted.' });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setStatusMsg({ type: 'err', text: 'Photograph must be 2 MB or smaller.' });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setDraftPhoto({
        mime: file.type,
        data: String(reader.result || ''),
        name: file.name,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleUploadPhoto = async () => {
    if (!draftPhoto) return;
    setUploading(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch('/api/student/profile-photo', {
        method: 'POST',
        body: JSON.stringify({
          mime: draftPhoto.mime,
          data: draftPhoto.data,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: 'err', text: data.error || 'Unable to upload photograph.' });
      } else {
        setStatusMsg({
          type: 'ok',
          text:
            lang === 'hi'
              ? 'आपकी फ़ोटो प्रशासनिक स्वीकृति के लिए भेज दी गई है।'
              : 'Your photograph has been submitted and is pending admin approval.',
        });
        setDraftPhoto(null);
        await onReload();
      }
    } catch {
      setStatusMsg({ type: 'err', text: 'Network error while uploading photograph.' });
    } finally {
      setUploading(false);
    }
  };

  const courseNames =
    profile.courses.length > 0
      ? profile.courses.map((c) => (lang === 'hi' ? c.nameHi || c.name : c.name)).join(', ')
      : profile.currentClass;

  const batchNames =
    profile.batches.length > 0
      ? profile.batches.map((b) => b.name).join(', ')
      : 'Assigned by Institute';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">{t('sdProfileTitle')}</h1>
        <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#00D4FF] shrink-0" />
          <span>{t('sdProfileManagedNotice')}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Profile Photo Upload & Approval Card */}
        <section className="lg:col-span-5 rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-5 sm:p-6 space-y-5">
          <h2 className="font-display text-base font-bold text-white">{t('sdProfilePhotoTitle')}</h2>

          <div className="flex items-center gap-4">
            <div className="w-24 h-24 rounded-2xl bg-[#060B18] border border-[#00D4FF]/40 overflow-hidden flex items-center justify-center shrink-0">
              {profile.approvedPhotoData ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={profile.approvedPhotoData}
                  alt={profile.fullName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-display text-2xl font-extrabold text-[#00D4FF]">
                  {getInitials(profile.fullName)}
                </span>
              )}
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="text-xs font-semibold text-slate-400">Current Status</div>
              <div
                className={`text-sm font-bold flex items-center gap-1.5 ${
                  profile.photoStatus === 'Approved'
                    ? 'text-[#39FF14]'
                    : profile.photoStatus === 'Pending'
                      ? 'text-amber-400'
                      : profile.photoStatus === 'Rejected'
                        ? 'text-rose-400'
                        : 'text-slate-300'
                }`}
              >
                {profile.photoStatus === 'Approved' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                {profile.photoStatus === 'Pending' && <Clock className="w-4 h-4 shrink-0" />}
                {profile.photoStatus === 'Rejected' && <AlertCircle className="w-4 h-4 shrink-0" />}
                <span>
                  {profile.photoStatus === 'Approved'
                    ? t('sdPhotoApproved')
                    : profile.photoStatus === 'Pending'
                      ? t('sdPhotoPending')
                      : profile.photoStatus === 'Rejected'
                        ? t('sdPhotoRejected')
                        : t('sdPhotoNone')}
                </span>
              </div>
              {profile.photoStatus === 'Rejected' && profile.photoRejectionReason && (
                <p className="text-xs text-rose-300 leading-relaxed">
                  {profile.photoRejectionReason}
                </p>
              )}
            </div>
          </div>

          {profile.photoStatus === 'Pending' && profile.pendingPhotoData && (
            <div className="rounded-xl bg-[#060B18] border border-amber-400/35 p-3.5 flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={profile.pendingPhotoData}
                alt="Pending approval preview"
                className="w-14 h-14 rounded-lg object-cover border border-amber-400/50 shrink-0"
              />
              <div className="text-xs text-slate-300">
                <div className="font-semibold text-amber-300">{t('sdPhotoPending')}</div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Once approved by Kinetic Tutorials administration, this photograph will appear on
                  your dashboard.
                </p>
              </div>
            </div>
          )}

          {statusMsg && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                statusMsg.type === 'ok'
                  ? 'bg-emerald-950/60 border-[#39FF14]/45 text-emerald-200'
                  : 'bg-rose-950/60 border-rose-700/60 text-rose-200'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          <div className="space-y-3 pt-2 border-t border-slate-800/80">
            <label className="flex items-center justify-center gap-2 rounded-xl bg-[#060B18] border border-dashed border-slate-700 hover:border-[#00D4FF] px-4 py-3.5 text-xs text-slate-200 cursor-pointer transition-colors min-h-[46px]">
              <Camera className="w-4 h-4 text-[#00D4FF] shrink-0" />
              <span className="truncate">{draftPhoto ? draftPhoto.name : t('sdUploadPhotoBtn')}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleSelectPhoto}
                className="hidden"
              />
            </label>

            {draftPhoto && (
              <div className="flex items-center gap-3 rounded-xl bg-[#060B18] border border-[#00D4FF]/35 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={draftPhoto.data}
                  alt="Selected preview"
                  className="w-14 h-14 rounded-lg object-cover shrink-0"
                />
                <div className="flex-1 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={handleUploadPhoto}
                    className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#050914] text-xs font-bold hover:bg-[#5CFF3E] disabled:opacity-60 min-h-[40px]"
                  >
                    {uploading ? t('sdUploading') : t('sdSubmitPhotoBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraftPhoto(null)}
                    className="px-3 py-2 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white min-h-[40px]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Read-Only Academic Profile Details (Strictly NO Kinetic ID) */}
        <section className="lg:col-span-7 rounded-2xl bg-[#0B1224]/85 border border-slate-800 p-5 sm:p-6 space-y-5">
          <h2 className="font-display text-base font-bold text-white">Academic &amp; Enrolment Record</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl bg-[#060B18] border border-slate-800/80 p-4 space-y-1">
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#00D4FF]" />
                {t('formStudentName')}
              </div>
              <div className="text-sm font-bold text-white">{profile.fullName}</div>
            </div>

            <div className="rounded-xl bg-[#060B18] border border-slate-800/80 p-4 space-y-1">
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#39FF14]" />
                {t('sdAcademicSession')}
              </div>
              <div className="text-sm font-mono font-bold text-white tabular-nums">
                {profile.academicSession}
              </div>
            </div>

            <div className="rounded-xl bg-[#060B18] border border-slate-800/80 p-4 space-y-1 sm:col-span-2">
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-[#00D4FF]" />
                {t('sdClassCourse')}
              </div>
              <div className="text-sm font-bold text-white">
                {profile.currentClass} — {courseNames}
              </div>
            </div>

            <div className="rounded-xl bg-[#060B18] border border-slate-800/80 p-4 space-y-1 sm:col-span-2">
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#39FF14]" />
                {t('sdBatch')}
              </div>
              <div className="text-sm font-bold text-white">{batchNames}</div>
            </div>

            <div className="rounded-xl bg-[#060B18] border border-slate-800/80 p-4 space-y-1">
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#00D4FF]" />
                {t('sdMobile')}
              </div>
              <div className="text-sm font-mono font-bold text-white tabular-nums">
                {profile.phone}
              </div>
            </div>

            <div className="rounded-xl bg-[#060B18] border border-slate-800/80 p-4 space-y-1">
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-400" />
                {t('sdGuardian')}
              </div>
              <div className="text-sm font-bold text-white">{profile.guardianName}</div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
