'use client';

import React, { useState } from 'react';
import { CheckCircle2, FileUp, AlertCircle, Copy, Check } from 'lucide-react';
import { useLang } from './Providers';

export interface CourseOption {
  id: number;
  name: string;
  classOrExam: string;
  category: string;
}

interface AdmissionFormProps {
  courses: CourseOption[];
  defaultCourse?: string;
  onSuccess?: () => void;
}

export function AdmissionForm({ courses, defaultCourse = '', onSuccess }: AdmissionFormProps) {
  const { t } = useLang();
  const [studentName, setStudentName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [parentName, setParentName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [previousSchool, setPreviousSchool] = useState('');
  const [currentClass, setCurrentClass] = useState('Class 11 (Science)');
  const [courseOverride, setCourseOverride] = useState<{ base: string; value: string } | null>(null);
  const desiredCourse =
    courseOverride && courseOverride.base === defaultCourse
      ? courseOverride.value
      : defaultCourse || courses[0]?.name || 'Class 11 Science & Physics Core';
  const setDesiredCourse = (value: string) => setCourseOverride({ base: defaultCourse, value });

  const suggestedSubjects = (() => {
    const lower = desiredCourse.toLowerCase();
    if (lower.includes('commerce')) return 'Accountancy, Business Studies, Economics';
    if (lower.includes('arts') || lower.includes('humanities')) {
      return 'History, Political Science, Economics, Geography';
    }
    if (lower.includes('neet')) return 'Physics, Chemistry, Biology';
    if (lower.includes('ssc') || lower.includes('government')) {
      return 'Quantitative Aptitude, Reasoning, English, General Awareness';
    }
    return 'Physics, Chemistry, Mathematics';
  })();

  const [subjectsOverride, setSubjectsOverride] = useState<{ base: string; value: string } | null>(
    null
  );
  const preferredSubjects =
    subjectsOverride && subjectsOverride.base === desiredCourse
      ? subjectsOverride.value
      : suggestedSubjects;
  const setPreferredSubjects = (value: string) =>
    setSubjectsOverride({ base: desiredCourse, value });
  const [competitiveExam, setCompetitiveExam] = useState('');
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [documentName, setDocumentName] = useState<string | null>(null);
  const [documentMime, setDocumentMime] = useState<string | null>(null);
  const [documentData, setDocumentData] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{ referenceCode: string; trackingPin: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setDocumentName(null);
      setDocumentMime(null);
      setDocumentData(null);
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('Document must be under 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setDocumentName(file.name);
      setDocumentMime(file.type || 'application/pdf');
      setDocumentData(String(reader.result || ''));
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/admissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName,
          dateOfBirth,
          gender,
          parentName,
          phone,
          email,
          address,
          previousSchool,
          currentClass,
          desiredCourse,
          preferredSubjects,
          competitiveExam,
          additionalInfo,
          documentName,
          documentMime,
          documentData,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not submit application. Please check your entries.');
      } else {
        setReceipt({
          referenceCode: data.admission.referenceCode,
          trackingPin: data.admission.trackingPin,
        });
        if (onSuccess) onSuccess();
      }
    } catch {
      setError('Network error while submitting admission application.');
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) {
    return (
      <div className="rounded-xl bg-[#0B1224] border border-[#39FF14]/40 p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-[#39FF14] shrink-0 mt-0.5" />
          <div>
            <h3 className="text-lg font-semibold text-white">Admission Application Submitted</h3>
            <p className="mt-1 text-sm text-slate-300">
              Save your Reference Code and Security PIN below. Both are required to securely track
              your review progress.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#060B18] border border-slate-800 rounded-lg p-4">
          <div>
            <div className="text-xs text-slate-400">Application Reference Code</div>
            <div className="mt-1 font-mono text-lg font-semibold text-[#00D4FF] tabular-nums">
              {receipt.referenceCode}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">6-Digit Security Tracking PIN</div>
            <div className="mt-1 font-mono text-lg font-semibold text-[#39FF14] tabular-nums">
              {receipt.trackingPin}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(
                `Kinetic Tutorials Application Ref: ${receipt.referenceCode} | PIN: ${receipt.trackingPin}`
              );
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:border-[#00D4FF]"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#39FF14]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Reference & PIN'}
          </button>
          <button
            type="button"
            onClick={() => {
              setReceipt(null);
              setStudentName('');
              setParentName('');
              setPhone('');
              setEmail('');
              setAddress('');
              setPreviousSchool('');
              setAdditionalInfo('');
            }}
            className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white"
          >
            Submit Another Application
          </button>
        </div>
      </div>
    );
  }

  const inputClass =
    'w-full rounded-lg bg-[#060B18] border border-slate-800 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00D4FF] transition-colors';

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="flex items-start gap-2.5 rounded-lg bg-red-950/60 border border-red-700/60 p-3.5 text-xs text-red-200">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t('formStudentName')} *
          </label>
          <input
            type="text"
            required
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder="e.g. Rohan Sharma"
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t('formDob')} *
          </label>
          <input
            type="date"
            required
            value={dateOfBirth}
            onChange={(e) => setDateOfBirth(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t('formGender')} *
          </label>
          <select
            value={gender}
            onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
            className={inputClass}
          >
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t('formParentName')} *
          </label>
          <input
            type="text"
            required
            value={parentName}
            onChange={(e) => setParentName(e.target.value)}
            placeholder="Parent / Guardian full name"
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t('formPhone')} *
          </label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98XXXXXXXX"
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t('formEmail')}
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t('formPreviousSchool')} *
          </label>
          <input
            type="text"
            required
            value={previousSchool}
            onChange={(e) => setPreviousSchool(e.target.value)}
            placeholder="School / College name"
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-300 mb-1.5">
          {t('formAddress')} *
        </label>
        <input
          type="text"
          required
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="House no., locality, Mayur Vihar / Delhi"
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t('formCurrentClass')} *
          </label>
          <select
            value={currentClass}
            onChange={(e) => setCurrentClass(e.target.value)}
            className={inputClass}
          >
            {[
              'Class 6',
              'Class 7',
              'Class 8',
              'Class 9',
              'Class 10',
              'Class 11 (Science)',
              'Class 11 (Commerce)',
              'Class 11 (Arts / Humanities)',
              'Class 12 (Science)',
              'Class 12 (Commerce)',
              'Class 12 (Arts / Humanities)',
              'Dropper / Graduate',
            ].map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t('formDesiredCourse')} *
          </label>
          <select
            value={desiredCourse}
            onChange={(e) => setDesiredCourse(e.target.value)}
            className={inputClass}
          >
            {courses.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t('formPreferredSubjects')} *
          </label>
          <input
            type="text"
            required
            value={preferredSubjects}
            onChange={(e) => setPreferredSubjects(e.target.value)}
            placeholder="e.g. Physics & Maths / Accountancy & Economics / History & Pol. Science"
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t('formCompetitiveExam')}
          </label>
          <select
            value={competitiveExam}
            onChange={(e) => setCompetitiveExam(e.target.value)}
            className={inputClass}
          >
            <option value="">Not Applicable (School Only)</option>
            <option value="JEE Main & Advanced">JEE Main & Advanced</option>
            <option value="NEET UG">NEET UG</option>
            <option value="CUET UG">CUET UG</option>
            <option value="SSC CGL">SSC CGL</option>
            <option value="Other Government Competitive Exam">Other Government Competitive Exam</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t('formDocument')}
          </label>
          <label className="flex items-center gap-2.5 w-full rounded-lg bg-[#060B18] border border-dashed border-slate-700 px-3.5 py-2.5 text-xs text-slate-300 hover:border-[#00D4FF] cursor-pointer transition-colors">
            <FileUp className="w-4 h-4 text-[#00D4FF] shrink-0" />
            <span className="truncate">{documentName || 'Attach marksheet / ID (PDF, JPG, PNG)'}</span>
            <input
              type="file"
              accept=".pdf,image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            {t('formAdditionalInfo')}
          </label>
          <input
            type="text"
            value={additionalInfo}
            onChange={(e) => setAdditionalInfo(e.target.value)}
            placeholder="Preferred batch timing or specific questions"
            className={inputClass}
          />
        </div>
      </div>

      <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-slate-400">
          Offline classroom batches at Mayur Vihar Phase 1. No online payment required.
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-3 rounded-lg bg-[#00D4FF] text-[#060B18] text-sm font-bold hover:bg-[#3CE1FF] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 shadow-[0_0_20px_rgba(0,212,255,0.28)]"
        >
          {submitting ? t('formSubmitting') : t('formSubmitAdmission')}
        </button>
      </div>
    </form>
  );
}
