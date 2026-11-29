'use client';

import React, { useState } from 'react';
import { Printer, Plus, CheckCircle2, Ban, Search } from 'lucide-react';
import { PrintableReceiptModal, ReceiptData } from './PrintableReceipt';
import { SessionUser } from '../Providers';

interface AdmissionRecord {
  id: number;
  referenceCode: string;
  studentName: string;
  parentName: string;
  phone: string;
  currentClass: string;
  desiredCourse: string;
  preferredSubjects: string;
  status: string;
  internalNotes: string | null;
  submittedAt: string;
}

interface FeeRecordRow {
  id: number;
  studentId: number;
  studentName: string;
  rollNumber: string;
  currentClass: string;
  courseName: string;
  totalFee: number;
  discount: number;
  netFee: number;
  paidAmount: number;
  balance: number;
  status: string;
  dueDate: string;
}

interface FeeTxRow extends ReceiptData {
  id: number;
  feeRecordId: number;
}

interface SimpleOption {
  id: number;
  name: string;
  extra?: string;
}

export function AdmissionsPanel({
  admissions,
  apiFetch,
  onReload,
}: {
  admissions: AdmissionRecord[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [noteById, setNoteById] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState<string | null>(null);

  const statuses = ['Submitted', 'Under Review', 'Documents Required', 'Approved', 'Rejected', 'Enrolled'];

  const filtered = admissions.filter((a) => {
    const matchSearch =
      !search ||
      a.studentName.toLowerCase().includes(search.toLowerCase()) ||
      a.referenceCode.toLowerCase().includes(search.toLowerCase()) ||
      a.phone.includes(search);
    const matchStatus = statusFilter === 'All' || a.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const updateStatus = async (id: number, status: string, convertToStudent = false) => {
    setBusyId(id);
    setMsg(null);
    const res = await apiFetch('/api/admissions', {
      method: 'PATCH',
      body: JSON.stringify({
        id,
        status,
        reviewNote: noteById[id] || `Updated to ${status}`,
        internalNotes: noteById[id],
        convertToStudent,
      }),
    });
    if (res.ok) {
      setMsg(
        convertToStudent
          ? 'Application marked Enrolled and student profile created in Student Directory.'
          : `Application updated to ${status}.`
      );
      await onReload();
    }
    setBusyId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Admission Applications</h2>
          <p className="text-xs text-slate-400">
            Review online enquiries, log internal notes, update status, and convert approved applicants into enrolled students.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, ref, phone..."
              className="rounded-lg bg-[#060B18] border border-slate-800 pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#00D4FF]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-1.5 text-xs text-white"
          >
            <option value="All">All Statuses</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {msg && (
        <div className="rounded-lg bg-emerald-950/60 border border-emerald-700/60 px-4 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#39FF14]" />
          <span>{msg}</span>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-8 text-center text-sm text-slate-400">
          No admission applications match your filter. Online enquiries submitted from the public website appear here immediately.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((app) => (
            <div
              key={app.id}
              className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="font-mono text-[#00D4FF]">{app.referenceCode}</span>
                    <span>·</span>
                    <span className="font-mono">{new Date(app.submittedAt).toLocaleDateString('en-IN')}</span>
                  </div>
                  <h3 className="mt-1 text-base font-bold text-white">{app.studentName}</h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {app.currentClass} · {app.desiredCourse} · Parent: {app.parentName} ({app.phone})
                  </p>
                  <p className="text-xs text-slate-400 mt-1">Subjects: {app.preferredSubjects}</p>
                </div>

                <div className="text-right">
                  <span className="text-xs text-slate-400 block">Status</span>
                  <span className="text-sm font-semibold text-[#39FF14]">{app.status}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center gap-2.5">
                <input
                  type="text"
                  value={noteById[app.id] ?? app.internalNotes ?? ''}
                  onChange={(e) => setNoteById((prev) => ({ ...prev, [app.id]: e.target.value }))}
                  placeholder="Add review note / document remark..."
                  className="flex-1 min-w-[200px] rounded-lg bg-[#060B18] border border-slate-800 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#00D4FF]"
                />
                <select
                  disabled={busyId === app.id}
                  value={app.status}
                  onChange={(e) => updateStatus(app.id, e.target.value, false)}
                  className="rounded-lg bg-[#060B18] border border-slate-700 px-3 py-1.5 text-xs text-white"
                >
                  {statuses.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                {app.status !== 'Enrolled' && (
                  <button
                    type="button"
                    disabled={busyId === app.id}
                    onClick={() => updateStatus(app.id, 'Enrolled', true)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#39FF14] text-[#060B18] text-xs font-bold hover:opacity-90 whitespace-nowrap"
                  >
                    Approve &amp; Enroll Student
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function FeesPanel({
  user,
  records,
  transactions,
  students,
  courses,
  apiFetch,
  onReload,
}: {
  user: SessionUser;
  records: FeeRecordRow[];
  transactions: FeeTxRow[];
  students: SimpleOption[];
  courses: SimpleOption[];
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onReload: () => Promise<void>;
}) {
  const canManageFees =
    user.role === 'super_admin' || (user.role === 'admin' && user.permissions.includes('fees'));

  const [studentId, setStudentId] = useState(students[0]?.id ? String(students[0].id) : '');
  const [courseId, setCourseId] = useState(courses[0]?.id ? String(courses[0].id) : '');
  const [totalFee, setTotalFee] = useState('46000');
  const [discount, setDiscount] = useState('0');
  const [dueDate, setDueDate] = useState('2026-12-31');
  const [installmentCount, setInstallmentCount] = useState('2');

  const [payRecordId, setPayRecordId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'Cash' | 'Cheque' | 'Offline Bank Transfer'>('Cash');
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payNote, setPayNote] = useState('');

  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const res = await apiFetch('/api/fees', {
      method: 'POST',
      body: JSON.stringify({
        studentId: Number(studentId),
        courseId: courseId ? Number(courseId) : null,
        totalFee: Number(totalFee),
        discount: Number(discount) || 0,
        dueDate,
        installmentCount: Number(installmentCount) || 1,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not create fee record.');
    } else {
      setFeedback('Student fee ledger created.');
      await onReload();
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const res = await apiFetch('/api/fees', {
      method: 'POST',
      body: JSON.stringify({
        action: 'record_payment',
        feeRecordId: Number(payRecordId),
        amountPaid: Number(payAmount),
        paymentMethod: payMethod,
        paymentDate: payDate,
        referenceNote: payNote,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not record payment.');
    } else {
      setFeedback(`Manual offline payment recorded. Receipt ${data.transaction.receiptNumber} issued.`);
      setPayAmount('');
      setPayNote('');
      await onReload();
    }
  };

  const handleVoid = async (transactionId: number) => {
    const res = await apiFetch('/api/fees', {
      method: 'PATCH',
      body: JSON.stringify({
        transactionId,
        voidReason: 'Voided by Institute Owner via Fee Audit Ledger',
      }),
    });
    if (res.ok) {
      setFeedback('Receipt marked as Voided (historical audit trail preserved).');
      await onReload();
    }
  };

  const totalBilled = records.reduce((s, r) => s + r.netFee, 0);
  const totalCollected = records.reduce((s, r) => s + r.paidAmount, 0);
  const totalBalance = records.reduce((s, r) => s + r.balance, 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-white">Offline Fee Management &amp; Receipts</h2>
        <p className="text-xs text-slate-400">
          Manual offline fee ledger (Cash, Cheque, Offline Bank Transfer). Historical receipts are never silently overwritten. Online payment gateways are not used.
        </p>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
          <div className="text-xs text-slate-400">Total Net Course Fees</div>
          <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
            ₹{totalBilled.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
          <div className="text-xs text-slate-400">Total Collected (Offline)</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#39FF14] tabular-nums">
            ₹{totalCollected.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-5">
          <div className="text-xs text-slate-400">Outstanding Balance</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#00D4FF] tabular-nums">
            ₹{totalBalance.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg bg-emerald-950/60 border border-emerald-700/60 px-4 py-2.5 text-xs text-emerald-200">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-lg bg-red-950/60 border border-red-700/60 px-4 py-2.5 text-xs text-red-200">
          {error}
        </div>
      )}

      {canManageFees && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Create Fee Ledger */}
          <form
            onSubmit={handleCreateRecord}
            className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-3"
          >
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#00D4FF]" />
              Assign Student Fee Record
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                required
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
              >
                <option value="">Select Student</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
              >
                <option value="">Select Course</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                required
                value={totalFee}
                onChange={(e) => setTotalFee(e.target.value)}
                placeholder="Total Fee (INR)"
                className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs font-mono text-white"
              />
              <input
                type="number"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                placeholder="Concession / Discount"
                className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs font-mono text-white"
              />
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                min={1}
                max={12}
                value={installmentCount}
                onChange={(e) => setInstallmentCount(e.target.value)}
                placeholder="Installments"
                className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs font-mono text-white"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold"
            >
              Create Fee Ledger
            </button>
          </form>

          {/* Record Offline Payment */}
          <form
            onSubmit={handleRecordPayment}
            className="rounded-xl bg-[#0B1224] border border-slate-800 p-5 space-y-3"
          >
            <h3 className="text-sm font-semibold text-white">Record Manual Offline Payment</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                required
                value={payRecordId}
                onChange={(e) => setPayRecordId(e.target.value)}
                className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white sm:col-span-2"
              >
                <option value="">Select Pending Student Fee Ledger</option>
                {records
                  .filter((r) => r.balance > 0)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.studentName} ({r.rollNumber}) — Balance ₹{r.balance.toLocaleString('en-IN')}
                    </option>
                  ))}
              </select>
              <input
                type="number"
                required
                min={1}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="Amount Received (INR)"
                className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs font-mono text-white"
              />
              <select
                value={payMethod}
                onChange={(e) =>
                  setPayMethod(e.target.value as 'Cash' | 'Cheque' | 'Offline Bank Transfer')
                }
                className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
              >
                <option value="Cash">Cash (Institute Counter)</option>
                <option value="Cheque">Cheque</option>
                <option value="Offline Bank Transfer">Offline Bank Transfer</option>
              </select>
              <input
                type="date"
                required
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="Receipt remark / cheque no."
                className="rounded-lg bg-[#060B18] border border-slate-800 px-3 py-2 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#39FF14] text-[#060B18] text-xs font-bold"
            >
              Record Payment &amp; Issue Receipt
            </button>
          </form>
        </div>
      )}

      {/* Student Fee Ledgers Table */}
      <div className="rounded-xl bg-[#0B1224] border border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-3 px-4 font-medium">Student</th>
              <th className="py-3 px-4 font-medium">Course</th>
              <th className="py-3 px-4 font-medium text-right">Net Fee</th>
              <th className="py-3 px-4 font-medium text-right">Paid</th>
              <th className="py-3 px-4 font-medium text-right">Balance</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium">Due Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {records.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-6 px-4 text-center text-slate-400">
                  No fee records found.
                </td>
              </tr>
            ) : (
              records.map((r) => (
                <tr key={r.id} className="hover:bg-slate-900/50">
                  <td className="py-3 px-4 font-medium text-white">
                    {r.studentName}{' '}
                    <span className="font-mono text-slate-500">({r.rollNumber})</span>
                  </td>
                  <td className="py-3 px-4 text-slate-300">{r.courseName}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                    ₹{r.netFee.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#39FF14]">
                    ₹{r.paidAmount.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#00D4FF]">
                    ₹{r.balance.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={
                        r.status === 'Paid'
                          ? 'text-[#39FF14] font-semibold'
                          : r.status === 'Partial'
                            ? 'text-amber-400 font-semibold'
                            : 'text-rose-400 font-semibold'
                      }
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-400">{r.dueDate}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Auditable Payment Receipts Table */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-white">Auditable Payment Receipts</h3>
        <div className="rounded-xl bg-[#0B1224] border border-slate-800 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-3 px-4 font-medium">Receipt No.</th>
                <th className="py-3 px-4 font-medium">Student</th>
                <th className="py-3 px-4 font-medium">Date</th>
                <th className="py-3 px-4 font-medium">Method</th>
                <th className="py-3 px-4 font-medium text-right">Amount</th>
                <th className="py-3 px-4 font-medium text-right">Balance After</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 px-4 text-center text-slate-400">
                    No receipts recorded yet.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={tx.id} className={tx.isVoided ? 'opacity-55 line-through' : ''}>
                    <td className="py-3 px-4 font-mono text-[#00D4FF]">{tx.receiptNumber}</td>
                    <td className="py-3 px-4 text-white">{tx.studentName}</td>
                    <td className="py-3 px-4 font-mono text-slate-400">{tx.paymentDate}</td>
                    <td className="py-3 px-4 text-slate-300">{tx.paymentMethod}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#39FF14]">
                      ₹{tx.amountPaid.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                      ₹{tx.balanceAfter.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveReceipt(tx)}
                          className="inline-flex items-center gap-1 text-[#00D4FF] hover:underline"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Receipt
                        </button>
                        {user.role === 'super_admin' && !tx.isVoided && (
                          <button
                            type="button"
                            onClick={() => handleVoid(tx.id)}
                            className="inline-flex items-center gap-1 text-rose-400 hover:underline"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            Void
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {activeReceipt && (
        <PrintableReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
      )}
    </div>
  );
}
