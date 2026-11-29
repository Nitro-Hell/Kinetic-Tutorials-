import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Kinetic Tutorials',
    short_name: 'Kinetic',
    description:
      'Offline Coaching Institute & Academic Management System for Classes 6–12, JEE, NEET & SSC CGL in Mayur Vihar Phase 1, Delhi.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#060B18',
    theme_color: '#060B18',
    icons: [
      {
        src: '/pwa-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
