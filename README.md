# Kinetic Tutorials — Coaching Institute Website & Management System

**Official Institute Details**
- **Name:** Kinetic Tutorials (`kinetictutorials4physics`)
- **Address:** A-13, Acharya Niketan, Mayur Vihar Phase 1, Near Eat Out, Delhi, India
- **Contact:** +91 98684 95689
- **Mode:** Offline physical classroom teaching with digital academic, admission, fee, attendance, and examination management
- **Languages:** English (default) & Hindi (`EN / हिन्दी`)

## Architecture Overview

- **Frontend & Backend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Motion (`motion/react`), Recharts, Lucide icons.
- **Database:** PostgreSQL (Cloud SQL) via Drizzle ORM (`src/db/schema.ts`, `src/db/index.ts`).
- **Authentication & RBAC:** Firebase Authentication (Google Sign-In & Email/Password) verified server-side via `firebase-admin`, plus institute-managed password accounts backed by PostgreSQL (`scrypt` salted password hashes and HMAC-signed session tokens).
- **Roles Supported:** Super Admin / Institute Owner, Administrator (granular permission flags), Teacher (scoped to assigned batches/subjects), Student (scoped to own records), and Parent Portal (scoped strictly to linked children).
- **PWA Support:** Web App Manifest (`/manifest.webmanifest` via `app/manifest.ts`), Service Worker (`/sw.js`), offline fallback page (`/offline`), and install prompt button.

## Environment Variables

Configure environment variables based on `.env.example`:

- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` — PostgreSQL connection credentials.
- `APP_URL` — Hosted application URL.
- `AUTH_SESSION_SECRET` — Optional secret for signing institute-managed portal sessions.
- `WHATSAPP_API_TOKEN`, `SMTP_HOST`, `SMS_API_KEY` — Optional external notification provider credentials (shown as "Not Configured" in Settings until provided).

## Setup & Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Push database schema using Drizzle:
   ```bash
   npx drizzle-kit push --config=src/db/drizzle.config.ts
   ```
3. Run the development server on port 3000:
   ```bash
   npm run dev
   ```

## Super Admin & Initial Data Setup

1. Open `/portal` and sign in with the verified Institute Owner Google account (`anju00754@gmail.com`). The system automatically provisions this account with the `super_admin` role.
2. From the **Super Admin Overview**, you can either enter live institute records directly or load clearly labelled **Demo Institute Data** to explore sample courses, batches, students, offline fee receipts, attendance logs, exams, and CMS entries.
3. Administrators, Teachers, Students, and Parents can be created from the **Roles & Users** or **Students & Batches** tabs with role-specific access scopes.

## Build & Production Deployment

```bash
npm run build
npm run start
```

## Verification & Testing Checklist

- **Public Website:** Visit `/`, `/about`, `/courses`, `/faculty`, `/fees`, `/contact`, `/track`, and CMS sections (`/results`, `/achievements`, `/gallery`, `/testimonials`, `/blog`, `/careers`, `/scholarships`, `/events`, `/faqs`). Toggle English / Hindi from the header.
- **Admission Flow:** Submit an admission enquiry from `/` or `/contact`, note the generated Application ID (`KT-YYYY-XXXX`), and verify dual-factor tracking at `/track` using the Application ID + applicant phone number.
- **Offline Fee Management:** In `/portal` → Fees, assign an offline fee plan, record a Cash/Cheque/Offline Bank receipt, inspect the printable receipt view, and verify auditable voiding (no online payment gateway is used).
- **Academics & Exams:** Mark batch attendance, check conflict detection when scheduling offline timetable slots, upload study material PDFs, create an exam with MCQ + subjective questions, grade submissions, and inspect tie-aware rankings and Recharts performance analytics.
- **PWA & Offline:** Verify `/manifest.webmanifest` and `/sw.js` load cleanly, and check `/offline` fallback behavior.
