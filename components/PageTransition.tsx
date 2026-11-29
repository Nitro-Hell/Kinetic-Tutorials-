'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { motion, useReducedMotion } from 'motion/react';

interface PageTransitionProps {
  children: React.ReactNode;
}

/**
 * Cinematic route-transition wrapper powered by Motion (motion/react).
 * Mounted via app/template.tsx so every navigation between sections plays
 * a smooth optical focus-pull fade + subtle neon horizon light sweep
 * while keeping RootLayout providers persistent and respecting reduced motion.
 */
export function PageTransition({ children }: PageTransitionProps) {
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();

  if (reducedMotion) {
    return <div className="min-h-screen">{children}</div>;
  }

  return (
    <div className="relative min-h-screen">
      {/* Fleeting cinematic neon-blue to neon-green top transition beam */}
      <motion.div
        key={`beam-${pathname}`}
        aria-hidden="true"
        initial={{ scaleX: 0, opacity: 0.95 }}
        animate={{ scaleX: 1, opacity: 0 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none fixed top-0 left-0 right-0 z-50 h-[2px] origin-left bg-gradient-to-r from-[#00D4FF] via-[#7AF0FF] to-[#39FF14] shadow-[0_0_16px_rgba(0,212,255,0.85)]"
      />

      {/* Cinematic page content entrance (compositor-only opacity, transform, filter) */}
      <motion.div
        key={pathname}
        initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
        className="min-h-screen"
      >
        {children}
      </motion.div>
    </div>
  );
}
