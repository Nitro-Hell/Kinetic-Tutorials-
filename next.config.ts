import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

export default function nextConfig(phase: string): NextConfig {
  const isDevServer = phase === PHASE_DEVELOPMENT_SERVER;

  return {
    distDir: isDevServer ? '.next-dev' : '.next',
    reactStrictMode: true,
    eslint: {
      ignoreDuringBuilds: true,
    },
    typescript: {
      ignoreBuildErrors: true,
    },
    images: {
      remotePatterns: [
        {
          protocol: 'https',
          hostname: 'picsum.photos',
          port: '',
          pathname: '/**',
        },
      ],
    },
    ...(process.env.VERCEL ? {} : { output: 'standalone' as const }),
    serverExternalPackages: ['firebase-admin', 'pg', 'pg-native', 'drizzle-orm'],
    productionBrowserSourceMaps: false,
    experimental: {
      webpackMemoryOptimizations: true,
      workerThreads: false,
      cpus: 1,
      optimizePackageImports: ['lucide-react', 'recharts', 'motion'],
    },
    webpack: (config, { dev }) => {
      if (dev && process.env.DISABLE_HMR === 'true') {
        config.watchOptions = {
          ignored: /.*/,
        };
      }
      return config;
    },
  };
}
