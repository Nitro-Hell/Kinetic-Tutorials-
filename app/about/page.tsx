import Image from 'next/image';
import { PublicPageShell } from '@/components/PublicSectionPage';
import { INSTITUTE_INFO } from '@/src/lib/i18n';

export default function AboutPage() {
  return (
    <PublicPageShell
      kicker="About Kinetic Tutorials"
      title="Disciplined Offline Classroom Education in Mayur Vihar Phase 1"
      subtitle="Focused on conceptual clarity, structured Physics & STEM instruction, regular testing, and transparent academic reporting for Classes 6–12 and competitive examinations."
    >
      <div className="space-y-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 space-y-5 text-sm sm:text-base text-slate-300 leading-relaxed">
            <h2 className="font-display text-2xl font-bold text-white">Institute Introduction</h2>
            <p>
              Kinetic Tutorials (<span className="font-mono text-[#00D4FF]">{INSTITUTE_INFO.brandId}</span>) is an
              offline physical classroom coaching institute located at {INSTITUTE_INFO.fullAddress}. We
              serve students from Classes 6 to 12 alongside dedicated preparation batches for JEE,
              NEET, SSC CGL, and other government competitive examinations.
            </p>
            <p>
              Our academic model centres on face-to-face classroom interaction, handwritten problem
              solving, structured weekly testing, and direct teacher mentorship. Digital portals are
              designed strictly to support offline learning—handling attendance, timetables, PDF
              study notes, homework submissions, examination report cards, auditable offline fee
              records, and parent communication.
            </p>
          </div>

          <div className="lg:col-span-5 relative min-h-[260px] rounded-xl overflow-hidden border border-slate-800">
            <Image
              src="/images/hero-classroom.jpg"
              alt="Kinetic Tutorials physical classroom"
              fill
              referrerPolicy="no-referrer"
              className="object-cover"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-6 space-y-2.5">
            <div className="font-mono text-xs text-[#00D4FF]">01. Educational Philosophy</div>
            <h3 className="font-display text-xl font-bold text-white">Concept Mastery Before Speed</h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Students learn why a principle holds before applying shortcuts. Every topic progresses
              from foundational NCERT derivations to multi-concept competitive applications.
            </p>
          </div>
          <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-6 space-y-2.5">
            <div className="font-mono text-xs text-[#39FF14]">02. Teaching Methodology</div>
            <h3 className="font-display text-xl font-bold text-white">Classroom Instruction &amp; Testing Loop</h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Small physical batches enable daily interaction, chapter-wise printed worksheets,
              weekly MCQ and subjective evaluations, and teacher-led doubt resolution.
            </p>
          </div>
          <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-6 space-y-2.5">
            <div className="font-mono text-xs text-[#00D4FF]">03. Mission</div>
            <h3 className="font-display text-xl font-bold text-white">Accessible Academic Rigour</h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Deliver honest, structured classroom coaching with transparent parent reporting,
              disciplined attendance tracking, and clear examination feedback.
            </p>
          </div>
          <div className="rounded-xl bg-[#0B1224] border border-slate-800 p-6 space-y-2.5">
            <div className="font-mono text-xs text-[#39FF14]">04. Infrastructure &amp; Vision</div>
            <h3 className="font-display text-xl font-bold text-white">Focused Offline Learning Space</h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Quiet, well-lit classrooms, dedicated testing periods, reference textbooks, and a
              modern academic management platform connecting teachers, students, and parents.
            </p>
          </div>
        </div>
      </div>
    </PublicPageShell>
  );
}
