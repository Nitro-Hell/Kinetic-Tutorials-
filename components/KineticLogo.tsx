'use client';

import React from 'react';
import Image from 'next/image';
import { motion, useReducedMotion } from 'motion/react';

export const KINETIC_LOGO_SRC =
  '/assets/aistudio/file_0000000094748211a9f9091461b83b5b_afbb1a42.png';

interface KineticLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function KineticLogo({ size = 'md', className = '' }: KineticLogoProps) {
  const reducedMotion = useReducedMotion();

  const dims =
    size === 'sm'
      ? 'w-11 h-11'
      : size === 'lg'
        ? 'w-28 h-28'
        : 'w-16 h-16';

  const imgSizes = size === 'sm' ? '44px' : size === 'lg' ? '112px' : '64px';

  return (
    <motion.div
      whileHover={reducedMotion ? undefined : { scale: 1.07 }}
      whileTap={reducedMotion ? undefined : { scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 360, damping: 24, mass: 0.6 }}
      className={`relative shrink-0 rounded-full flex items-center justify-center bg-[#040914] select-none ${dims} ${className}`}
      style={{
        boxShadow:
          '0 0 22px rgba(0, 212, 255, 0.28), 0 0 12px rgba(57, 255, 20, 0.2)',
      }}
      aria-label="Kinetic Tutorials Official Logo"
    >
      {/* Subtle orbital shimmer accent around the emblem perimeter */}
      <div
        aria-hidden="true"
        className="kinetic-orbit-ring pointer-events-none absolute -inset-[2px] rounded-full opacity-75 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            'conic-gradient(from 0deg, rgba(0,212,255,0.9) 0deg, rgba(160,245,255,0.4) 36deg, transparent 78deg, transparent 180deg, rgba(57,255,20,0.85) 225deg, transparent 300deg)',
          maskImage:
            'radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1px))',
          WebkitMaskImage:
            'radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1px))',
        }}
      />

      {/* Official Kinetic Tutorials circular neon logo */}
      <div className="relative w-full h-full rounded-full overflow-hidden">
        <Image
          src={KINETIC_LOGO_SRC}
          alt="Kinetic Tutorials Logo"
          fill
          sizes={imgSizes}
          priority
          referrerPolicy="no-referrer"
          className="object-cover scale-[1.09] transition-transform duration-300 group-hover:scale-[1.12]"
        />
      </div>
    </motion.div>
  );
}
