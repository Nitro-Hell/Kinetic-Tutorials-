import { PublicPageShell, TrackPageView } from '@/components/PublicSectionPage';

export default function TrackPage() {
  return (
    <PublicPageShell
      kicker="Secure Application Tracking"
      title="Check Your Admission Application Status"
      subtitle="Enter your unique Application Reference Code together with your 6-digit Security PIN (or last 4 digits of your registered contact number)."
    >
      <TrackPageView />
    </PublicPageShell>
  );
}
