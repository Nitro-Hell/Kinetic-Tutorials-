import Link from 'next/link';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/src/db/index.ts';
import { courses } from '@/src/db/schema.ts';
import { ensureBaseSeeded } from '@/src/db/seed.ts';
import { PublicPageShell } from '@/components/PublicSectionPage';
import { INSTITUTE_INFO } from '@/src/lib/i18n';

export const dynamic = 'force-dynamic';

export default async function FeeStructurePage() {
  await ensureBaseSeeded();
  const list = await db
    .select()
    .from(courses)
    .where(eq(courses.isActive, true))
    .orderBy(asc(courses.displayOrder), asc(courses.id));

  return (
    <PublicPageShell
      kicker="Offline Fee Structure"
      title="Course-Wise Annual Fee Schedule"
      subtitle="All fees are collected manually at the Kinetic Tutorials office in Mayur Vihar Phase 1 with numbered, auditable printable receipts. Online payment gateways are not used."
    >
      <div className="space-y-8">
        <div className="overflow-x-auto rounded-xl bg-[#0B1224] border border-slate-800">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400">
                <th className="py-3.5 px-5 font-medium">Course / Batch</th>
                <th className="py-3.5 px-5 font-medium">Category</th>
                <th className="py-3.5 px-5 font-medium">Duration</th>
                <th className="py-3.5 px-5 font-medium">Subjects</th>
                <th className="py-3.5 px-5 font-medium text-right">Annual Fee (INR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {list.map((c) => (
                <tr key={c.id} className="hover:bg-slate-900/50 transition-colors">
                  <td className="py-4 px-5 font-semibold text-white">{c.name}</td>
                  <td className="py-4 px-5 text-slate-300">
                    {c.category === 'school' ? 'School Education' : 'Competitive Exam'}
                  </td>
                  <td className="py-4 px-5 text-slate-400 text-xs">{c.duration}</td>
                  <td className="py-4 px-5 text-slate-300 text-xs">{c.subjects.join(' · ')}</td>
                  <td className="py-4 px-5 text-right font-mono font-semibold text-[#39FF14] tabular-nums">
                    ₹{c.annualFee.toLocaleString('en-IN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="text-xs text-slate-300 space-y-1">
            <p className="font-semibold text-white">Offline Fee Counter &amp; Installment Policy</p>
            <p>
              Installment schedules are configured individually during admission at {INSTITUTE_INFO.addressLine1}.
              For fee clarifications call <span className="font-mono text-[#00D4FF]">{INSTITUTE_INFO.phone}</span>.
            </p>
          </div>
          <Link
            href="/#admission-enquiry"
            className="px-5 py-2.5 rounded-lg bg-[#00D4FF] text-[#060B18] text-xs font-bold whitespace-nowrap shrink-0 text-center"
          >
            Submit Admission Enquiry
          </Link>
        </div>
      </div>
    </PublicPageShell>
  );
}
