import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/components/Providers';
import {
  generateOrganizationJsonLd,
  getSiteBaseUrl,
  serializeJsonLd,
} from '@/src/lib/seo';

export const viewport: Viewport = {
  themeColor: '#060B18',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(getSiteBaseUrl()),
  title: 'Kinetic Tutorials — Offline Coaching for Classes 6–12, JEE & NEET',
  description:
    'Offline Classroom Coaching for Classes 6–12, JEE, NEET, SSC CGL & Government Competitive Examinations at A-13, Acharya Niketan, Mayur Vihar Phase 1, Delhi.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Kinetic',
  },
  icons: {
    icon: [
      {
        url: '/assets/aistudio/file_0000000094748211a9f9091461b83b5b_afbb1a42.png',
        type: 'image/png',
      },
    ],
    shortcut: '/assets/aistudio/file_0000000094748211a9f9091461b83b5b_afbb1a42.png',
    apple: '/assets/aistudio/file_0000000094748211a9f9091461b83b5b_afbb1a42.png',
  },
  openGraph: {
    siteName: 'Kinetic Tutorials',
    locale: 'en_IN',
    title: 'Kinetic Tutorials — Offline Coaching Institute, Mayur Vihar Phase 1, Delhi',
    description:
      'Structured offline physical classroom coaching for Classes 6–12, JEE, NEET, SSC CGL and Government Competitive Examinations.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Kinetic Tutorials — Classes 6–12, JEE, NEET & SSC CGL Coaching',
    description:
      'Offline Classroom Coaching for Classes 6–12, JEE, NEET & SSC CGL in Mayur Vihar Phase 1, Delhi.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const orgJsonLd = generateOrganizationJsonLd();

  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
        />
      </head>
      <body
        suppressHydrationWarning
        className="bg-[#060B18] text-slate-100 antialiased selection:bg-[#00D4FF]/25 selection:text-white min-h-screen"
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(orgJsonLd) }}
        />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
