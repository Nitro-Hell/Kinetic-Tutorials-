'use client';

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface KineticLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function KineticLogo({ size = 'md', className = '' }: KineticLogoProps) {
  const reducedMotion = useReducedMotion();

  const dims =
    size === 'sm'
      ? 'w-10 h-10'
      : size === 'lg'
        ? 'w-24 h-24'
        : 'w-14 h-14';

  const kineticSize =
    size === 'sm'
      ? 'text-[8px] tracking-[0.08em]'
      : size === 'lg'
        ? 'text-[17px] tracking-[0.1em]'
        : 'text-[10.5px] tracking-[0.09em]';

  const tutorialsSize =
    size === 'sm'
      ? 'text-[5.5px] tracking-[0.11em]'
      : size === 'lg'
        ? 'text-[11px] tracking-[0.14em]'
        : 'text-[7px] tracking-[0.12em]';

  return (
    <motion.div
      whileHover={reducedMotion ? undefined : { scale: 1.07 }}
      whileTap={reducedMotion ? undefined : { scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 360, damping: 24, mass: 0.6 }}
      className={`relative shrink-0 rounded-full flex flex-col items-center justify-center bg-[#081022] select-none ${dims} ${className}`}
      style={{
        boxShadow:
          'inset 0 0 0 1.5px rgba(0, 212, 255, 0.72), 0 0 22px rgba(0, 212, 255, 0.28), 0 0 10px rgba(57, 255, 20, 0.18)',
      }}
      aria-label="Kinetic Tutorials Circular Emblem"
    >
      {/* Primary orbital motion light arc */}
      <div
        aria-hidden="true"
        className="kinetic-orbit-ring pointer-events-none absolute -inset-[2px] rounded-full opacity-85 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            'conic-gradient(from 0deg, rgba(0,212,255,0.92) 0deg, rgba(160,245,255,0.45) 36deg, transparent 78deg, transparent 180deg, rgba(57,255,20,0.82) 225deg, transparent 300deg)',
          maskImage:
            'radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1px))',
          WebkitMaskImage:
            'radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1px))',
        }}
      />

      {/* Counter-rotating inner emerald/cyan harmonic halo */}
      <div
        aria-hidden="true"
        className="kinetic-orbit-ring-reverse pointer-events-none absolute inset-[2px] rounded-full opacity-65 transition-opacity duration-300 group-hover:opacity-95"
        style={{
          background:
            'conic-gradient(from 120deg, rgba(57,255,20,0.55) 0deg, transparent 90deg, rgba(0,212,255,0.45) 200deg, transparent 280deg)',
          maskImage:
            'radial-gradient(farthest-side, transparent calc(100% - 1.5px), #000 calc(100% - 0.5px))',
          WebkitMaskImage:
            'radial-gradient(farthest-side, transparent calc(100% - 1.5px), #000 calc(100% - 0.5px))',
        }}
      />

      {/* Subtle breathing photon core glow */}
      {!reducedMotion && (
        <motion.span
          aria-hidden="true"
          animate={{ opacity: [0.16, 0.34, 0.16], scale: [0.92, 1.04, 0.92] }}
          transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute inset-1 rounded-full"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(0, 212, 255, 0.24) 0%, rgba(57, 255, 20, 0.12) 58%, transparent 78%)',
          }}
        />
      )}

      <span
        className={`relative z-10 font-extrabold leading-none text-[#00D4FF] transition-all duration-300 group-hover:brightness-110 ${kineticSize}`}
        style={{ textShadow: '0 0 10px rgba(0, 212, 255, 0.65)' }}
      >
        KINETIC
      </span>
      <motion.span
        animate={reducedMotion ? undefined : { opacity: [0.72, 1, 0.72], scaleX: [0.94, 1.03, 0.94] }}
        transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
        className="relative z-10 w-[62%] h-[1px] my-[2.5px] bg-gradient-to-r from-[#00D4FF] via-[#A6F6FF] to-[#39FF14]"
      />
      <span
        className={`relative z-10 font-bold leading-none text-[#39FF14] transition-all duration-300 group-hover:brightness-110 ${tutorialsSize}`}
        style={{ textShadow: '0 0 10px rgba(57, 255, 20, 0.5)' }}
      >
        TUTORIALS
      </span>
    </motion.div>
  );
}
