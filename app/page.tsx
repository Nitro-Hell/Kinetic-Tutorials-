import { getPublicHomeData } from '@/src/lib/public-data';
import { HomeLandingClient } from '@/components/HomeLandingClient';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const { courses, faculty, content, announcements } = await getPublicHomeData();

  return (
    <HomeLandingClient
      courses={courses}
      faculty={faculty}
      content={content}
      announcements={announcements}
    />
  );
}
