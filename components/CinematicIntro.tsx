'use client';

import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';

const INTRO_STORAGE_KEY = 'kt_cinematic_intro_seen_v1';
const INTRO_DURATION_MS = 4000;
const INTRO_FADE_START_MS = 3520;

type IntroStoreState = 'ssr' | 'play' | 'done';

const listeners = new Set<() => void>();
let inMemoryDone = false;

function subscribeIntro(callback: () => void) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function getIntroSnapshot(): IntroStoreState {
  if (inMemoryDone) return 'done';
  try {
    if (typeof window !== 'undefined' && window.sessionStorage.getItem(INTRO_STORAGE_KEY) === '1') {
      inMemoryDone = true;
      return 'done';
    }
  } catch {
    // Ignore storage access restrictions inside sandboxed iframes
  }
  return 'play';
}

function getServerIntroSnapshot(): IntroStoreState {
  return 'ssr';
}

function markIntroSeen() {
  inMemoryDone = true;
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
    }
  } catch {
    // Ignore storage access restrictions
  }
  listeners.forEach((fn) => fn());
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const emptySubscribe = () => () => {};

/**
 * Sculptural Chess King glyph engineered to read cleanly as the leading "T" in TUTORIALS.
 */
function ChessKingT() {
  return (
    <span
      className="kt-king-piece relative inline-flex items-end justify-center align-baseline select-none"
      style={{ width: '0.84em', height: '1.08em', marginRight: '0.03em' }}
      aria-label="T"
    >
      <svg
        viewBox="0 0 80 104"
        className="w-full h-full overflow-visible"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="ktKingFill" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#9AF2FF" />
            <stop offset="40%" stopColor="#00D4FF" />
            <stop offset="100%" stopColor="#006FA6" />
          </linearGradient>
          <linearGradient id="ktKingCore" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#E6FBFF" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#00D4FF" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#041935" stopOpacity="0.9" />
          </linearGradient>
          <filter id="ktKingGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Crown spotlight aura during early low-angle focus */}
        <circle
          cx="40"
          cy="18"
          r="20"
          fill="rgba(0, 212, 255, 0.28)"
          className="kt-king-crown-glow"
        />

        {/* Royal Cross Finial & Wide Crown Crossbar (forms the top bar of "T") */}
        <g filter="url(#ktKingGlow)">
          {/* Vertical cross finial */}
          <rect x="36.5" y="2" width="7" height="17" rx="2" fill="url(#ktKingFill)" />
          {/* Horizontal cross finial */}
          <rect x="28" y="6.5" width="24" height="5.5" rx="2" fill="url(#ktKingFill)" />

          {/* Sculpted Royal Crown Top Bar (gives clear T silhouette) */}
          <path
            d="M11 22 C11 19 14 17 18 17 L62 17 C66 17 69 19 69 22 L66 30 C65 32.5 62.5 34 60 34 L20 34 C17.5 34 15 32.5 14 30 Z"
            fill="url(#ktKingFill)"
          />
          {/* Inner crown highlight line */}
          <path
            d="M18 22.5 L62 22.5"
            stroke="#E8FCFF"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.85"
          />

          {/* Collar ring */}
          <rect x="26" y="36" width="28" height="5" rx="2.5" fill="url(#ktKingFill)" />

          {/* Fluted King Stem (forms vertical stem of "T") */}
          <path
            d="M31 42 L49 42 L53 84 L27 84 Z"
            fill="url(#ktKingCore)"
            stroke="#00D4FF"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Vertical specular reflection flute */}
          <line
            x1="36.5"
            y1="45"
            x2="34.5"
            y2="80"
            stroke="#D6F8FF"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.7"
          />

          {/* Pedestal Base */}
          <path
            d="M20 86 C20 83.5 22 82 25 82 L55 82 C58 82 60 83.5 60 86 L64 95 C64.5 97 63 99 60.5 99 L19.5 99 C17 99 15.5 97 16 95 Z"
            fill="url(#ktKingFill)"
          />
        </g>
      </svg>
    </span>
  );
}

/**
 * Rotating Black Hole singularity with luminous accretion ring replacing "O" in TUTORIALS.
 */
function BlackHoleO() {
  return (
    <span
      className="relative inline-flex items-center justify-center align-baseline select-none"
      style={{ width: '0.94em', height: '0.94em', margin: '0 0.04em' }}
      aria-label="O"
    >
      {/* Gravitational lensing outer halo */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-[26%] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(0,212,255,0.48) 28%, rgba(57,255,20,0.16) 54%, transparent 74%)',
          filter: 'blur(4px)',
        }}
      />

      {/* Rotating glowing accretion ring */}
      <span
        aria-hidden="true"
        className="kt-blackhole-spin pointer-events-none absolute -inset-[9%] rounded-full"
        style={{
          background:
            'conic-gradient(from 0deg, #9CF2FF 0deg, #00D4FF 75deg, rgba(0,115,255,0.35) 145deg, #39FF14 210deg, #00D4FF 290deg, #9CF2FF 360deg)',
          maskImage:
            'radial-gradient(farthest-side, transparent calc(100% - 22%), #000 calc(100% - 17%), #000 94%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(farthest-side, transparent calc(100% - 22%), #000 calc(100% - 17%), #000 94%, transparent 100%)',
          filter: 'drop-shadow(0 0 8px rgba(0, 212, 255, 0.9))',
        }}
      />

      {/* Tilted relativistic equatorial accretion streak */}
      <span
        aria-hidden="true"
        className="kt-blackhole-disk pointer-events-none absolute -inset-x-[30%] top-[44%] h-[14%] rounded-full"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(0,212,255,0.75) 22%, rgba(224,251,255,0.95) 50%, rgba(0,212,255,0.75) 78%, transparent 100%)',
          filter: 'blur(1px) drop-shadow(0 0 6px rgba(0, 212, 255, 0.85))',
        }}
      />

      {/* Pitch-black Event Horizon core + sharp photon sphere */}
      <span
        aria-hidden="true"
        className="relative z-10 w-[68%] h-[68%] rounded-full bg-black"
        style={{
          boxShadow:
            '0 0 0 1.5px rgba(175, 245, 255, 0.9), 0 0 12px rgba(0, 212, 255, 0.95), inset 0 0 10px rgba(0, 0, 0, 1)',
        }}
      />
    </span>
  );
}

/**
 * 4-Second Cinematic Brand Opening Animation for KINETIC TUTORIALS.
 * - Plays once per browser session without delaying SSR or underlying homepage functionality.
 * - Full logo + tagline visible by the 2-second mark; dead-star streak + reflection sweep in 2–4s.
 * - Instant "Skip Intro →" button always visible in bottom-right corner.
 */
export function CinematicIntro() {
  const storeState = useSyncExternalStore(
    subscribeIntro,
    getIntroSnapshot,
    getServerIntroSnapshot
  );
  const reducedMotion = useSyncExternalStore(
    emptySubscribe,
    getReducedMotionSnapshot,
    () => false
  );
  const [exiting, setExiting] = useState(false);

  const handleSkip = useCallback(() => {
    markIntroSeen();
  }, []);

  useEffect(() => {
    if (storeState !== 'play') return;

    const fadeDelay = reducedMotion ? 900 : INTRO_FADE_START_MS;
    const endDelay = reducedMotion ? 1300 : INTRO_DURATION_MS;

    const fadeTimer = window.setTimeout(() => {
      setExiting(true);
    }, fadeDelay);

    const endTimer = window.setTimeout(() => {
      markIntroSeen();
    }, endDelay);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(endTimer);
    };
  }, [storeState, reducedMotion]);

  const showOverlay = storeState === 'play';

  return (
    <AnimatePresence>
      {showOverlay && (
        <motion.div
          key="kinetic-cinematic-intro"
          role="region"
          aria-label="Kinetic Tutorials Opening Presentation"
          initial={{ opacity: 1 }}
          animate={
            exiting
              ? reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 1.03, filter: 'blur(8px)' }
              : { opacity: 1, scale: 1, filter: 'blur(0px)' }
          }
          exit={
            reducedMotion
              ? { opacity: 0, transition: { duration: 0.2 } }
              : {
                  opacity: 0,
                  scale: 1.025,
                  filter: 'blur(8px)',
                  transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
                }
          }
          transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
          className={`fixed inset-0 z-50 overflow-hidden bg-[#02050E] ${
            exiting ? 'pointer-events-none' : ''
          }`}
        >
      {/* Deep midnight-blue atmospheric vignette & volumetric studio fog */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 70% at 50% 48%, rgba(8, 22, 52, 0.85) 0%, rgba(3, 8, 22, 0.96) 62%, #010308 100%)',
        }}
      />

      {/* Atmospheric fog banks */}
      <div
        aria-hidden="true"
        className="kt-intro-fog pointer-events-none absolute -bottom-24 -left-24 w-[65vw] h-[55vh] rounded-full blur-3xl opacity-35"
        style={{
          background:
            'radial-gradient(circle, rgba(0, 212, 255, 0.24) 0%, rgba(10, 24, 54, 0.14) 55%, transparent 78%)',
        }}
      />
      <div
        aria-hidden="true"
        className="kt-intro-fog pointer-events-none absolute -top-24 -right-20 w-[60vw] h-[50vh] rounded-full blur-3xl opacity-25"
        style={{
          background:
            'radial-gradient(circle, rgba(57, 255, 20, 0.18) 0%, rgba(0, 120, 210, 0.1) 55%, transparent 78%)',
          animationDelay: '-1.5s',
        }}
      />

      {/* 3D Perspective Camera Stage: Low-Angle Bottom-Left -> Smooth Lift -> Top-Down Reveal */}
      <div
        className="relative w-full h-full flex items-center justify-center"
        style={{ perspective: '1250px' }}
      >
        <div
          className={`relative w-full h-full flex items-center justify-center ${
            reducedMotion ? '' : 'kt-camera-rig'
          }`}
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* Glossy Dark Chessboard Plane with Reflections */}
          <div
            aria-hidden="true"
            className="kt-chessboard-plane pointer-events-none absolute w-[150vmax] h-[150vmax] max-w-[1900px] max-h-[1900px] opacity-90"
            style={{
              backgroundImage: `
                repeating-conic-gradient(from 0deg, rgba(16, 30, 62, 0.72) 0% 25%, rgba(4, 9, 22, 0.92) 0% 50%)
              `,
              backgroundSize: 'clamp(56px, 7.5vw, 96px) clamp(56px, 7.5vw, 96px)',
              maskImage:
                'radial-gradient(ellipse 56% 52% at 50% 50%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.55) 55%, transparent 82%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 56% 52% at 50% 50%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.55) 55%, transparent 82%)',
            }}
          >
            {/* Subtle luminous grid intersections & glossy floor reflection */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 46% 32% at 50% 45%, rgba(57, 255, 20, 0.16) 0%, transparent 65%), radial-gradient(ellipse 48% 34% at 50% 56%, rgba(0, 212, 255, 0.18) 0%, transparent 68%)',
              }}
            />
          </div>

          {/* Subtle Out-of-Focus Ambient Chess Pieces on Board Flanks for Depth */}
          <svg
            aria-hidden="true"
            viewBox="0 0 60 90"
            className="pointer-events-none hidden sm:block absolute left-[10%] top-[24%] w-10 h-16 opacity-25 blur-[1.5px]"
          >
            <path
              d="M20 18 L24 18 L24 25 L29 25 L29 18 L33 18 L33 25 L38 25 L38 18 L42 18 L42 32 L38 36 L41 72 L46 80 L16 80 L21 72 L24 36 L20 32 Z"
              fill="#0E1D3B"
              stroke="rgba(57,255,20,0.35)"
              strokeWidth="1.2"
            />
          </svg>
          <svg
            aria-hidden="true"
            viewBox="0 0 60 90"
            className="pointer-events-none hidden sm:block absolute right-[11%] bottom-[22%] w-10 h-16 opacity-25 blur-[1.5px]"
          >
            <path
              d="M30 16 C35 16 39 20 39 25 C39 29 36 32 34 34 L41 72 L46 80 L14 80 L19 72 L26 34 C24 32 21 29 21 25 C21 20 25 16 30 16 Z"
              fill="#0E1D3B"
              stroke="rgba(0,212,255,0.38)"
              strokeWidth="1.2"
            />
          </svg>

          {/* Centerpiece KINETIC TUTORIALS Typography & Reflection Composition */}
          <div className="relative z-10 flex flex-col items-center justify-center px-6 text-center">
            {/* Specular Light Reflection Overlay (sweeps across logo as dead-star passes in Scene 4) */}
            <div className="relative overflow-visible">
              {/* KINETIC — Bright Neon Green */}
              <div
                className={`font-display font-extrabold tracking-[0.14em] leading-none select-none text-[clamp(2.6rem,9.5vw,6.8rem)] text-[#39FF14] ${
                  reducedMotion ? '' : 'kt-kinetic-glow'
                }`}
                style={{
                  textShadow:
                    '0 0 12px rgba(57, 255, 20, 0.95), 0 0 32px rgba(57, 255, 20, 0.65), 0 0 72px rgba(57, 255, 20, 0.36)',
                }}
              >
                KINETIC
              </div>

              {/* TUTORIALS — Bright Neon Blue with Chess King "T" and Rotating Black Hole "O" */}
              <div
                className={`mt-2 sm:mt-3 flex items-center justify-center font-display font-extrabold tracking-[0.13em] leading-none select-none text-[clamp(1.75rem,6.4vw,4.55rem)] text-[#00D4FF] ${
                  reducedMotion ? '' : 'kt-tutorials-glow'
                }`}
                style={{
                  textShadow:
                    '0 0 12px rgba(0, 212, 255, 0.95), 0 0 30px rgba(0, 212, 255, 0.65), 0 0 68px rgba(0, 212, 255, 0.35)',
                }}
              >
                <ChessKingT />
                <span>UT</span>
                <BlackHoleO />
                <span>RIALS</span>
              </div>

              {/* Subtle mirrored board light reflection directly below wordmark */}
              <div
                aria-hidden="true"
                className="pointer-events-none mx-auto mt-3 h-[2px] w-[78%] rounded-full opacity-80"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(57, 255, 20, 0.75) 28%, rgba(0, 212, 255, 0.9) 72%, transparent 100%)',
                  boxShadow: '0 0 18px rgba(0, 212, 255, 0.6)',
                }}
              />

              {/* Diagonal Light Reflection Glint synced to Dead Star pass */}
              {!reducedMotion && (
                <div
                  aria-hidden="true"
                  className="kt-logo-reflection pointer-events-none absolute -inset-x-10 -inset-y-6 rounded-2xl mix-blend-screen"
                />
              )}
            </div>

            {/* Tagline — "Learn Today. Lead Tomorrow." */}
            <p
              className={`mt-5 sm:mt-6 font-sans text-xs sm:text-base md:text-lg font-medium tracking-[0.26em] uppercase text-slate-100/95 ${
                reducedMotion ? '' : 'kt-tagline-reveal'
              }`}
              style={{
                textShadow: '0 0 18px rgba(0, 212, 255, 0.45)',
              }}
            >
              Learn Today. Lead Tomorrow.
            </p>
          </div>
        </div>
      </div>

      {/* Scene 4 (2.25s–3.45s): Diagonal Glowing Blue Dead-Star Droplet Streak */}
      {!reducedMotion && (
        <div
          aria-hidden="true"
          className="kt-deadstar-streak pointer-events-none absolute top-0 left-0 z-20"
        >
          <div className="relative flex items-center" style={{ transform: 'rotate(32deg)' }}>
            {/* Tapered motion-blur plasma trail */}
            <div
              className="w-[150px] sm:w-[230px] h-[4px] rounded-full"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(0, 140, 255, 0.25) 35%, rgba(0, 212, 255, 0.85) 82%, rgba(235, 252, 255, 1) 100%)',
                filter: 'blur(1.4px)',
              }}
            />
            {/* Tiny luminous blue dead-star droplet core */}
            <div
              className="-ml-2 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-[#F2FDFF]"
              style={{
                borderRadius: '65% 45% 45% 65% / 50% 50% 50% 50%',
                boxShadow:
                  '0 0 10px 3px rgba(175, 245, 255, 0.95), 0 0 26px 8px rgba(0, 212, 255, 0.8), 0 0 54px 14px rgba(0, 115, 255, 0.45)',
              }}
            />
          </div>
        </div>
      )}

      {/* Minimal Skip Intro Button (always visible from frame 0, bottom-right) */}
      <motion.button
        type="button"
        onClick={handleSkip}
        whileHover={reducedMotion ? undefined : { scale: 1.04 }}
        whileTap={reducedMotion ? undefined : { scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 380, damping: 26 }}
        className="fixed bottom-5 right-5 sm:bottom-7 sm:right-7 z-30 inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#071024]/75 backdrop-blur-md border border-slate-700/80 text-xs sm:text-sm font-medium text-slate-200 hover:text-white hover:border-[#00D4FF]/75 hover:bg-[#0B1836]/85 hover:shadow-[0_0_22px_rgba(0,212,255,0.32)] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D4FF] whitespace-nowrap"
      >
        <span>Skip Intro</span>
        <ArrowRight className="w-3.5 h-3.5 text-[#00D4FF]" />
      </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
