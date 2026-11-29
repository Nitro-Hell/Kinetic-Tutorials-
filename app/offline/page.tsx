import Link from 'next/link';
import { WifiOff, Phone, MapPin, RotateCcw } from 'lucide-react';
import { INSTITUTE_INFO } from '@/src/lib/i18n';

export default function OfflinePage() {
  return (
    <main className="min-h-screen bg-[#060B18] text-slate-100 flex items-center justify-center px-6 py-16">
      <div className="max-w-lg w-full bg-[#0B1224] border border-slate-800 rounded-xl p-8 text-center">
        <div className="mx-auto mb-5 w-14 h-14 rounded-full bg-slate-900 border border-slate-700 flex items-center justify-center text-[#00D4FF]">
          <WifiOff className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          You are currently offline
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          Academic portals, admission forms, fee records, attendance, and examinations require an
          active internet connection to communicate securely with the Kinetic Tutorials database.
        </p>

        <div className="mt-6 pt-6 border-t border-slate-800 text-left space-y-3 text-sm text-slate-300">
          <div className="flex items-start gap-3">
            <MapPin className="w-4 h-4 text-[#00D4FF] mt-0.5 shrink-0" />
            <span>{INSTITUTE_INFO.fullAddress}</span>
          </div>
          <div className="flex items-center gap-3">
            <Phone className="w-4 h-4 text-[#39FF14] shrink-0" />
            <a href={INSTITUTE_INFO.phoneHref} className="font-mono text-white hover:text-[#00D4FF]">
              {INSTITUTE_INFO.phone}
            </a>
          </div>
        </div>

        <div className="mt-8 flex items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#00D4FF] text-[#060B18] text-sm font-semibold hover:bg-[#38E0FF] transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Retry Connection
          </Link>
        </div>
      </div>
    </main>
  );
}
