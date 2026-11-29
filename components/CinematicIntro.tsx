'use client';

import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';

const INTRO_STORAGE_KEY = 'kt_cinematic_intro_seen_v2';
const INTRO_DURATION_MS = 4000;
const TOTAL_SEC = 4;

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
    if (
      typeof window !== 'undefined' &&
      window.sessionStorage.getItem(INTRO_STORAGE_KEY) === '1'
    ) {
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

// Precomputed 8x8 chessboard tiles for crisp, high-contrast 3D rendering on all GPUs
const BOARD_TILES = Array.from({ length: 64 }, (_, idx) => {
  const row = Math.floor(idx / 8);
  const col = idx % 8;
  return { idx, row, col, isLight: (row + col) % 2 === 0 };
});

/**
 * Sculptural neon-blue Chess King glyph serving as the leading "T" in TUTORIALS.
 * Rises prominently from the bottom-left during Scene 2 (1.00s - 2.00s) with crown spotlight focus.
 */
function ChessKingT({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <motion.span
      className="relative inline-flex items-end justify-center align-baseline select-none"
      style={{ width: '0.86em', height: '1.12em', marginRight: '0.03em' }}
      aria-label="T"
      initial={
        reducedMotion
          ? { opacity: 1, x: 0, y: 0, scale: 1 }
          : { opacity: 1, x: -34, y: 42, scale: 1.38 }
      }
      animate={
        reducedMotion
          ? { opacity: 1, x: 0, y: 0, scale: 1 }
          : {
              opacity: [1, 1, 1, 1, 1, 1],
              x: [-34, -26, -10, 0, 0, 0],
              y: [42, 34, -8, 0, 0, 0],
              scale: [1.38, 1.44, 1.18, 1, 1, 1],
            }
      }
      transition={{
        duration: TOTAL_SEC,
        times: [0, 0.25, 0.38, 0.5, 0.75, 1],
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      <svg
        viewBox="0 0 80 104"
        className="w-full h-full overflow-visible"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="ktKingFill" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#B8F6FF" />
            <stop offset="42%" stopColor="#00D4FF" />
            <stop offset="100%" stopColor="#006FA6" />
          </linearGradient>
          <linearGradient id="ktKingCore" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ECFCFF" stopOpacity="0.96" />
            <stop offset="50%" stopColor="#00D4FF" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#041935" stopOpacity="0.95" />
          </linearGradient>
          <filter id="ktKingGlow" x="-45%" y="-45%" width="190%" height="190%">
            <feGaussianBlur stdDeviation="2.8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Crown spotlight aura — intensifies during Scene 2 (1.00s - 2.00s) crown focus */}
        <motion.circle
          cx="40"
          cy="18"
          r="24"
          fill="rgba(0, 212, 255, 0.42)"
          initial={reducedMotion ? { opacity: 0.25 } : { opacity: 0.45, scale: 0.9 }}
          animate={
            reducedMotion
              ? { opacity: 0.25 }
              : {
                  opacity: [0.45, 0.95, 1, 0.35, 0.24, 0.24],
                  scale: [0.9, 1.18, 1.25, 0.95, 0.9, 0.9],
                }
          }
          transition={{
            duration: TOTAL_SEC,
            times: [0, 0.26, 0.38, 0.52, 0.75, 1],
            ease: 'easeOut',
          }}
        />

        {/* Royal Cross Finial & Wide Crown Crossbar (forms the top bar of "T") */}
        <g filter="url(#ktKingGlow)">
          <rect x="36.5" y="2" width="7" height="17" rx="2" fill="url(#ktKingFill)" />
          <rect x="28" y="6.5" width="24" height="5.5" rx="2" fill="url(#ktKingFill)" />

          {/* Sculpted Royal Crown Top Bar */}
          <path
            d="M11 22 C11 19 14 17 18 17 L62 17 C66 17 69 19 69 22 L66 30 C65 32.5 62.5 34 60 34 L20 34 C17.5 34 15 32.5 14 30 Z"
            fill="url(#ktKingFill)"
          />
          <path
            d="M18 22.5 L62 22.5"
            stroke="#E8FCFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.9"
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
          <line
            x1="36.5"
            y1="45"
            x2="34.5"
            y2="80"
            stroke="#D6F8FF"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.75"
          />

          {/* Pedestal Base */}
          <path
            d="M20 86 C20 83.5 22 82 25 82 L55 82 C58 82 60 83.5 60 86 L64 95 C64.5 97 63 99 60.5 99 L19.5 99 C17 99 15.5 97 16 95 Z"
            fill="url(#ktKingFill)"
          />
        </g>
      </svg>
    </motion.span>
  );
}

/**
 * Rotating Black Hole singularity with glowing cyan/emerald accretion ring replacing "O".
 */
function BlackHoleO({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <motion.span
      className="relative inline-flex items-center justify-center align-baseline select-none"
      style={{ width: '0.96em', height: '0.96em', margin: '0 0.04em' }}
      aria-label="O"
      initial={reducedMotion ? { scale: 1, opacity: 1 } : { scale: 0.72, opacity: 0.2 }}
      animate={
        reducedMotion
          ? { scale: 1, opacity: 1 }
          : {
              scale: [0.72, 0.78, 0.94, 1.06, 1, 1],
              opacity: [0.2, 0.35, 0.78, 1, 1, 1],
            }
      }
      transition={{
        duration: TOTAL_SEC,
        times: [0, 0.25, 0.5, 0.64, 0.75, 1],
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      {/* Gravitational lensing outer halo */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-[28%] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(0,212,255,0.52) 28%, rgba(57,255,20,0.2) 55%, transparent 75%)',
          filter: 'blur(4px)',
        }}
      />

      {/* Rotating glowing accretion ring */}
      <span
        aria-hidden="true"
        className="kt-blackhole-spin pointer-events-none absolute -inset-[10%] rounded-full"
        style={{
          background:
            'conic-gradient(from 0deg, #A8F6FF 0deg, #00D4FF 75deg, rgba(0,115,255,0.35) 145deg, #39FF14 210deg, #00D4FF 290deg, #A8F6FF 360deg)',
          maskImage:
            'radial-gradient(farthest-side, transparent calc(100% - 22%), #000 calc(100% - 17%), #000 94%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(farthest-side, transparent calc(100% - 22%), #000 calc(100% - 17%), #000 94%, transparent 100%)',
          filter: 'drop-shadow(0 0 8px rgba(0, 212, 255, 0.95))',
        }}
      />

      {/* Tilted relativistic equatorial accretion streak */}
      <span
        aria-hidden="true"
        className="kt-blackhole-disk pointer-events-none absolute -inset-x-[32%] top-[43%] h-[15%] rounded-full"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(0,212,255,0.8) 22%, rgba(235,253,255,0.98) 50%, rgba(0,212,255,0.8) 78%, transparent 100%)',
          filter: 'blur(1px) drop-shadow(0 0 7px rgba(0, 212, 255, 0.9))',
        }}
      />

      {/* Pitch-black Event Horizon core + sharp photon sphere */}
      <span
        aria-hidden="true"
        className="relative z-10 w-[68%] h-[68%] rounded-full bg-black"
        style={{
          boxShadow:
            '0 0 0 1.5px rgba(185, 248, 255, 0.95), 0 0 14px rgba(0, 212, 255, 0.95), inset 0 0 10px rgba(0, 0, 0, 1)',
        }}
      />
    </motion.span>
  );
}

/**
 * Coordinated 4.00-Second Cinematic Brand Opening Animation for KINETIC TUTORIALS.
 *
 * Strict Sequential 4-Stage Timeline:
 * - 0.00–1.00s (0.00–0.25): Dark cinematic chessboard from low bottom-left angle, KINETIC + Chess King clearly visible.
 * - 1.00–2.00s (0.25–0.50): Chess King rises from bottom-left with crown focus; camera sweeps up into top-down view.
 * - 2.00–3.00s (0.50–0.75): Complete neon green KINETIC + neon blue TUTORIALS (King T + Black Hole O) & tagline reveal.
 * - 3.00–4.00s (0.75–1.00): Glowing blue star-droplet streaks top-left → bottom-right with reflection sweep; logo stays stable.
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
    setExiting(true);
    markIntroSeen();
  }, []);

  useEffect(() => {
    if (storeState !== 'play') return;

    const holdMs = reducedMotion ? 1100 : INTRO_DURATION_MS;
    const exitTimer = window.setTimeout(() => {
      setExiting(true);
      markIntroSeen();
    }, holdMs);

    return () => {
      window.clearTimeout(exitTimer);
    };
  }, [storeState, reducedMotion]);

  const showOverlay = storeState === 'play';

  return (
    <AnimatePresence>
      {showOverlay && (
        <motion.div
          key="kinetic-cinematic-intro-v2"
          role="region"
          aria-label="Kinetic Tutorials Opening Presentation"
          initial={{ opacity: 1 }}
          animate={{ opacity: exiting ? 0 : 1 }}
          exit={
            reducedMotion
              ? { opacity: 0, transition: { duration: 0.2 } }
              : {
                  opacity: 0,
                  scale: 1.025,
                  transition: { duration: 0.38, ease: [0.22, 1, 0.36, 1] },
                }
          }
          className="fixed inset-0 z-50 overflow-hidden bg-[#02050E]"
        >
          {/* Layer 0: Deep midnight-blue studio backdrop & atmospheric fog */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 85% 75% at 50% 48%, rgba(10, 26, 62, 0.88) 0%, rgba(4, 10, 26, 0.96) 62%, #010309 100%)',
            }}
          />
          <div
            aria-hidden="true"
            className="kt-intro-fog pointer-events-none absolute -bottom-24 -left-24 w-[62vw] h-[52vh] rounded-full blur-3xl opacity-40"
            style={{
              background:
                'radial-gradient(circle, rgba(0, 212, 255, 0.28) 0%, rgba(10, 26, 58, 0.14) 56%, transparent 78%)',
            }}
          />
          <div
            aria-hidden="true"
            className="kt-intro-fog pointer-events-none absolute -top-24 -right-20 w-[56vw] h-[48vh] rounded-full blur-3xl opacity-30"
            style={{
              background:
                'radial-gradient(circle, rgba(57, 255, 20, 0.22) 0%, rgba(0, 120, 210, 0.12) 55%, transparent 78%)',
              animationDelay: '-2s',
            }}
          />

          {/* Layer 1 (z-10): 3D Perspective Camera Stage — NO filter/opacity on perspective wrapper to prevent GPU 3D clipping */}
          <div
            className="relative z-10 w-full h-full flex items-center justify-center"
            style={{ perspective: '1100px' }}
          >
            {/* Synchronized Camera Rig:
                0.00-1.00s: Low-angle bottom-left view of chessboard
                1.00-2.00s: Lifts upward into smooth top-down perspective
                2.00-4.00s: Locked top-down view with subtle cinematic breathing */}
            <motion.div
              className="relative w-full h-full flex items-center justify-center will-change-transform"
              initial={
                reducedMotion
                  ? { rotateX: 0, rotateZ: 0, scale: 1, x: '0%', y: '0%' }
                  : { rotateX: 56, rotateZ: -15, scale: 1.18, x: '-4%', y: '7%' }
              }
              animate={
                reducedMotion
                  ? { rotateX: 0, rotateZ: 0, scale: 1, x: '0%', y: '0%' }
                  : {
                      rotateX: [56, 54, 24, 0, 0, 0],
                      rotateZ: [-15, -14, -5, 0, 0, 0],
                      scale: [1.18, 1.2, 1.07, 1, 1, 1.015],
                      x: ['-4%', '-3%', '-1%', '0%', '0%', '0%'],
                      y: ['7%', '5%', '1.5%', '0%', '0%', '0%'],
                    }
              }
              transition={{
                duration: TOTAL_SEC,
                times: [0, 0.25, 0.39, 0.5, 0.75, 1],
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {/* High-Contrast Glossy 8x8 Dark Cinematic Chessboard (clearly visible from 0.00s through 4.00s) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-[min(92vw,760px)] h-[min(92vw,760px)] max-h-[82vh] max-w-[82vh] rounded-2xl overflow-hidden border border-[#00D4FF]/30 shadow-[0_0_80px_rgba(0,212,255,0.22),0_30px_90px_rgba(0,0,0,0.85)]"
              >
                <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
                  {BOARD_TILES.map((tile) => (
                    <div
                      key={tile.idx}
                      className="border-[0.5px] border-cyan-400/12"
                      style={{
                        background: tile.isLight
                          ? 'linear-gradient(135deg, rgba(28, 52, 98, 0.88) 0%, rgba(14, 28, 58, 0.94) 100%)'
                          : 'linear-gradient(135deg, rgba(6, 13, 30, 0.96) 0%, rgba(3, 7, 18, 0.99) 100%)',
                      }}
                    />
                  ))}
                </div>

                {/* Glossy chessboard reflections from neon green KINETIC & neon blue TUTORIALS */}
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(ellipse 68% 42% at 50% 42%, rgba(57, 255, 20, 0.22) 0%, transparent 66%), radial-gradient(ellipse 70% 44% at 50% 60%, rgba(0, 212, 255, 0.26) 0%, transparent 68%)',
                  }}
                />
                {/* Soft edge vignette framing the board cleanly into midnight-black space */}
                <div
                  className="absolute inset-0"
                  style={{
                    boxShadow: 'inset 0 0 65px 18px rgba(2, 5, 14, 0.82)',
                  }}
                />
              </div>

              {/* Subtle Flanking Chess Silhouette Pieces on Board Edges for Cinematic Depth */}
              <svg
                aria-hidden="true"
                viewBox="0 0 60 90"
                className="pointer-events-none hidden sm:block absolute left-[12%] top-[22%] w-10 h-16 opacity-35"
              >
                <path
                  d="M20 18 L24 18 L24 25 L29 25 L29 18 L33 18 L33 25 L38 25 L38 18 L42 18 L42 32 L38 36 L41 72 L46 80 L16 80 L21 72 L24 36 L20 32 Z"
                  fill="#0D1E42"
                  stroke="rgba(57,255,20,0.48)"
                  strokeWidth="1.4"
                />
              </svg>
              <svg
                aria-hidden="true"
                viewBox="0 0 60 90"
                className="pointer-events-none hidden sm:block absolute right-[12%] bottom-[20%] w-10 h-16 opacity-35"
              >
                <path
                  d="M30 16 C35 16 39 20 39 25 C39 29 36 32 34 34 L41 72 L46 80 L14 80 L19 72 L26 34 C24 32 21 29 21 25 C21 20 25 16 30 16 Z"
                  fill="#0D1E42"
                  stroke="rgba(0,212,255,0.52)"
                  strokeWidth="1.4"
                />
              </svg>

              {/* Centerpiece KINETIC TUTORIALS Composition (positioned cleanly above chessboard tiles) */}
              <motion.div
                className="relative z-20 flex flex-col items-center justify-center px-5 text-center"
                initial={reducedMotion ? { filter: 'blur(0px)' } : { filter: 'blur(0.4px)' }}
                animate={
                  reducedMotion
                    ? { filter: 'blur(0px)' }
                    : {
                        // Subtle motion blur ONLY during camera movement (1.00s - 1.80s), crystal sharp before & after
                        filter: [
                          'blur(0.4px)',
                          'blur(0.4px)',
                          'blur(1.8px)',
                          'blur(0px)',
                          'blur(0px)',
                          'blur(0px)',
                        ],
                      }
                }
                transition={{
                  duration: TOTAL_SEC,
                  times: [0, 0.25, 0.38, 0.5, 0.75, 1],
                  ease: 'easeInOut',
                }}
              >
                <div className="relative overflow-visible">
                  {/* KINETIC — Integrated on Chessboard at 0.00s, intensifies to brilliant Neon Green in Scene 3 (2.00-3.00s) */}
                  <motion.div
                    className="font-display font-extrabold tracking-[0.14em] leading-none select-none text-[clamp(2.5rem,9.2vw,6.4rem)] text-[#39FF14]"
                    style={{
                      textShadow:
                        '0 0 12px rgba(57, 255, 20, 0.95), 0 0 32px rgba(57, 255, 20, 0.65), 0 0 68px rgba(57, 255, 20, 0.35)',
                    }}
                    initial={reducedMotion ? { opacity: 1, scale: 1 } : { opacity: 0.78, scale: 0.96 }}
                    animate={
                      reducedMotion
                        ? { opacity: 1, scale: 1 }
                        : {
                            opacity: [0.78, 0.85, 0.92, 1, 1, 1],
                            scale: [0.96, 0.97, 0.99, 1.02, 1, 1],
                          }
                    }
                    transition={{
                      duration: TOTAL_SEC,
                      times: [0, 0.25, 0.5, 0.63, 0.75, 1],
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  >
                    KINETIC
                  </motion.div>

                  {/* TUTORIALS — Chess King "T" visible from 0.00s; full Neon Blue TUTORIALS + Black Hole "O" illuminates in Scene 3 (2.00-3.00s) */}
                  <div
                    className="mt-2 sm:mt-3 flex items-center justify-center font-display font-extrabold tracking-[0.13em] leading-none select-none text-[clamp(1.7rem,6.1vw,4.35rem)] text-[#00D4FF]"
                    style={{
                      textShadow:
                        '0 0 12px rgba(0, 212, 255, 0.95), 0 0 30px rgba(0, 212, 255, 0.65), 0 0 64px rgba(0, 212, 255, 0.35)',
                    }}
                  >
                    <ChessKingT reducedMotion={reducedMotion} />
                    <motion.span
                      initial={reducedMotion ? { opacity: 1 } : { opacity: 0.16 }}
                      animate={
                        reducedMotion
                          ? { opacity: 1 }
                          : { opacity: [0.16, 0.22, 0.45, 1, 1, 1] }
                      }
                      transition={{
                        duration: TOTAL_SEC,
                        times: [0, 0.25, 0.5, 0.64, 0.75, 1],
                        ease: [0.22, 1, 0.36, 1],
                      }}
                    >
                      UT
                    </motion.span>
                    <BlackHoleO reducedMotion={reducedMotion} />
                    <motion.span
                      initial={reducedMotion ? { opacity: 1 } : { opacity: 0.16 }}
                      animate={
                        reducedMotion
                          ? { opacity: 1 }
                          : { opacity: [0.16, 0.22, 0.45, 1, 1, 1] }
                      }
                      transition={{
                        duration: TOTAL_SEC,
                        times: [0, 0.25, 0.5, 0.64, 0.75, 1],
                        ease: [0.22, 1, 0.36, 1],
                      }}
                    >
                      RIALS
                    </motion.span>
                  </div>

                  {/* Luminous reflection horizon line beneath logo — expands in Scene 3 (2.00-3.00s) */}
                  <motion.div
                    aria-hidden="true"
                    className="pointer-events-none mx-auto mt-3.5 h-[2px] w-[80%] rounded-full origin-center"
                    style={{
                      background:
                        'linear-gradient(90deg, transparent 0%, rgba(57, 255, 20, 0.85) 28%, rgba(0, 212, 255, 0.95) 72%, transparent 100%)',
                      boxShadow: '0 0 18px rgba(0, 212, 255, 0.65)',
                    }}
                    initial={reducedMotion ? { scaleX: 1, opacity: 0.85 } : { scaleX: 0.25, opacity: 0.2 }}
                    animate={
                      reducedMotion
                        ? { scaleX: 1, opacity: 0.85 }
                        : {
                            scaleX: [0.25, 0.35, 0.6, 1, 1, 1],
                            opacity: [0.2, 0.3, 0.55, 0.9, 0.85, 0.85],
                          }
                    }
                    transition={{
                      duration: TOTAL_SEC,
                      times: [0, 0.25, 0.5, 0.66, 0.75, 1],
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  />

                  {/* Specular light glint sweeping across the logo ONLY during Scene 4 (3.20s - 3.65s) as the star-droplet passes */}
                  {!reducedMotion && (
                    <motion.div
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-x-10 -inset-y-6 rounded-2xl mix-blend-screen"
                      style={{
                        background:
                          'linear-gradient(90deg, transparent 0%, rgba(0, 212, 255, 0.1) 30%, rgba(220, 252, 255, 0.55) 50%, rgba(57, 255, 20, 0.16) 70%, transparent 100%)',
                        filter: 'blur(10px)',
                      }}
                      initial={{ opacity: 0, x: '-75%', y: '-35%', rotate: -26 }}
                      animate={{
                        opacity: [0, 0, 0.78, 0, 0],
                        x: ['-75%', '-70%', '0%', '72%', '75%'],
                        y: ['-35%', '-32%', '0%', '35%', '38%'],
                      }}
                      transition={{
                        duration: TOTAL_SEC,
                        times: [0, 0.79, 0.86, 0.94, 1],
                        ease: 'easeInOut',
                      }}
                    />
                  )}
                </div>

                {/* Tagline — "Learn Today. Lead Tomorrow." fades in smoothly during Scene 3 (2.15s - 2.85s) */}
                <motion.p
                  className="mt-5 sm:mt-6 font-sans text-xs sm:text-base md:text-lg font-medium tracking-[0.26em] uppercase text-slate-100"
                  style={{
                    textShadow: '0 0 18px rgba(0, 212, 255, 0.55)',
                  }}
                  initial={reducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
                  animate={
                    reducedMotion
                      ? { opacity: 1, y: 0 }
                      : {
                          opacity: [0, 0, 0, 1, 1, 1],
                          y: [14, 14, 12, 0, 0, 0],
                        }
                  }
                  transition={{
                    duration: TOTAL_SEC,
                    times: [0, 0.25, 0.54, 0.72, 0.75, 1],
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  Learn Today. Lead Tomorrow.
                </motion.p>
              </motion.div>
            </motion.div>
          </div>

          {/* Layer 2 (z-30): Scene 4 ONLY (3.00s - 3.92s) — Glowing Blue Star-Droplet Diagonal Streak (Top-Left -> Bottom-Right) */}
          {!reducedMotion && (
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 z-30 will-change-transform"
              initial={{ opacity: 0, x: '-22vw', y: '-16vh', scale: 0.85 }}
              animate={{
                opacity: [0, 0, 1, 1, 0, 0],
                x: ['-22vw', '-18vw', '-4vw', '104vw', '118vw', '118vw'],
                y: ['-16vh', '-12vh', '-2vh', '96vh', '108vh', '108vh'],
                scale: [0.85, 0.9, 1, 1.06, 0.9, 0.9],
              }}
              transition={{
                duration: TOTAL_SEC,
                times: [0, 0.745, 0.77, 0.94, 0.98, 1],
                ease: [0.25, 0.46, 0.45, 0.94],
              }}
            >
              <div className="relative flex items-center" style={{ transform: 'rotate(33deg)' }}>
                {/* Subtle blue motion-blur plasma trail */}
                <div
                  className="w-[150px] sm:w-[230px] h-[4px] rounded-full"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 0%, rgba(0, 140, 255, 0.28) 34%, rgba(0, 212, 255, 0.88) 82%, rgba(235, 252, 255, 1) 100%)',
                    filter: 'blur(1.5px)',
                  }}
                />
                {/* Tiny luminous blue star-droplet core */}
                <div
                  className="-ml-2 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-[#F2FDFF]"
                  style={{
                    borderRadius: '65% 45% 45% 65% / 50% 50% 50% 50%',
                    boxShadow:
                      '0 0 10px 3px rgba(175, 245, 255, 0.95), 0 0 26px 8px rgba(0, 212, 255, 0.82), 0 0 54px 14px rgba(0, 115, 255, 0.48)',
                  }}
                />
              </div>
            </motion.div>
          )}

          {/* Layer 3 (z-40): Minimal Skip Intro Button — visible & functional from 0.00s to 4.00s on mobile & desktop */}
          <motion.button
            type="button"
            onClick={handleSkip}
            whileHover={reducedMotion ? undefined : { scale: 1.04 }}
            whileTap={reducedMotion ? undefined : { scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            className="fixed bottom-5 right-5 sm:bottom-7 sm:right-7 z-40 inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#071024]/78 backdrop-blur-md border border-slate-700/80 text-xs sm:text-sm font-medium text-slate-200 hover:text-white hover:border-[#00D4FF]/75 hover:bg-[#0B1836]/90 hover:shadow-[0_0_22px_rgba(0,212,255,0.34)] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D4FF] whitespace-nowrap"
          >
            <span>Skip Intro</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#00D4FF]" />
          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
