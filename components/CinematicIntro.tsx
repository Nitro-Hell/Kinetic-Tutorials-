'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import gsap from 'gsap';
import { ArrowRight } from 'lucide-react';
import { createInitialIntroMotionState, type IntroMotionState } from './intro/introTypes';

const ChessboardScene3D = dynamic(() => import('./intro/ChessboardScene3D'), {
  ssr: false,
});

const INTRO_STORAGE_KEY = 'kt_cinematic_intro_seen_v3';

function shouldPlayIntroOnClient(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('replayIntro') === '1' || params.get('intro') === '1') {
      return true;
    }
    if (window.sessionStorage.getItem(INTRO_STORAGE_KEY) === '1') {
      return false;
    }
  } catch {
    // Ignore restricted sessionStorage inside sandboxed iframes
  }
  return true;
}

function markIntroSeenInSession() {
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
    }
  } catch {
    // Ignore storage access restrictions
  }
}

/**
 * Sculptural Neon-Blue Chess King "T" Emblem integrated into TUTORIALS.
 */
function ChessKingLetterT() {
  return (
    <span
      className="relative inline-flex items-end justify-center align-baseline select-none shrink-0"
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
          <linearGradient id="ktIntroKingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#D6FBFF" />
            <stop offset="45%" stopColor="#00D4FF" />
            <stop offset="100%" stopColor="#006FA6" />
          </linearGradient>
          <linearGradient id="ktIntroKingBody" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#EBFCFF" stopOpacity="0.96" />
            <stop offset="52%" stopColor="#00D4FF" stopOpacity="0.78" />
            <stop offset="100%" stopColor="#041935" stopOpacity="0.95" />
          </linearGradient>
          <filter id="ktIntroKingGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <g filter="url(#ktIntroKingGlow)">
          {/* Royal Cross Finial */}
          <rect x="36.5" y="2" width="7" height="17" rx="2" fill="url(#ktIntroKingGrad)" />
          <rect x="28" y="6.5" width="24" height="5.5" rx="2" fill="url(#ktIntroKingGrad)" />

          {/* Wide Royal Crown Crossbar forming the top of "T" */}
          <path
            d="M11 22 C11 19 14 17 18 17 L62 17 C66 17 69 19 69 22 L66 30 C65 32.5 62.5 34 60 34 L20 34 C17.5 34 15 32.5 14 30 Z"
            fill="url(#ktIntroKingGrad)"
          />
          <path
            d="M18 22.5 L62 22.5"
            stroke="#ECFDFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.92"
          />

          {/* Collar Ring */}
          <rect x="26" y="36" width="28" height="5" rx="2.5" fill="url(#ktIntroKingGrad)" />

          {/* Fluted Royal Stem */}
          <path
            d="M31 42 L49 42 L53 84 L27 84 Z"
            fill="url(#ktIntroKingBody)"
            stroke="#00D4FF"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <line
            x1="36.5"
            y1="45"
            x2="34.5"
            y2="80"
            stroke="#DCFAFF"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.78"
          />

          {/* Pedestal Base */}
          <path
            d="M20 86 C20 83.5 22 82 25 82 L55 82 C58 82 60 83.5 60 86 L64 95 C64.5 97 63 99 60.5 99 L19.5 99 C17 99 15.5 97 16 95 Z"
            fill="url(#ktIntroKingGrad)"
          />
        </g>
      </svg>
    </span>
  );
}

/**
 * Rotating Gravitational Black Hole replacing the letter "O" in TUTORIALS.
 */
function BlackHoleLetterO() {
  return (
    <span
      data-testid="intro-blackhole-o"
      className="relative inline-flex items-center justify-center align-baseline select-none shrink-0"
      style={{ width: '0.94em', height: '0.94em', margin: '0 0.04em' }}
      aria-label="O"
    >
      {/* Gravitational lensing outer halo */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -inset-[30%] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(0,212,255,0.58) 28%, rgba(57,255,20,0.22) 56%, transparent 76%)',
          filter: 'blur(4px)',
        }}
      />

      {/* Rotating neon cyan/green accretion ring */}
      <span
        aria-hidden="true"
        className="kt-blackhole-spin pointer-events-none absolute -inset-[10%] rounded-full"
        style={{
          background:
            'conic-gradient(from 0deg, #B4F8FF 0deg, #00D4FF 75deg, rgba(0,115,255,0.38) 145deg, #39FF14 215deg, #00D4FF 290deg, #B4F8FF 360deg)',
          maskImage:
            'radial-gradient(farthest-side, transparent calc(100% - 22%), #000 calc(100% - 17%), #000 94%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(farthest-side, transparent calc(100% - 22%), #000 calc(100% - 17%), #000 94%, transparent 100%)',
          filter: 'drop-shadow(0 0 8px rgba(0, 212, 255, 0.95))',
        }}
      />

      {/* Tilted relativistic equatorial plasma streak */}
      <span
        aria-hidden="true"
        className="kt-blackhole-disk pointer-events-none absolute -inset-x-[34%] top-[43%] h-[15%] rounded-full"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(0,212,255,0.85) 22%, rgba(238,253,255,0.98) 50%, rgba(0,212,255,0.85) 78%, transparent 100%)',
          filter: 'blur(0.8px) drop-shadow(0 0 7px rgba(0, 212, 255, 0.95))',
        }}
      />

      {/* Pitch-black Event Horizon singularity + crisp photon ring */}
      <span
        aria-hidden="true"
        className="relative z-10 w-[68%] h-[68%] rounded-full bg-black"
        style={{
          boxShadow:
            '0 0 0 1.5px rgba(190, 248, 255, 0.98), 0 0 14px rgba(0, 212, 255, 0.95), inset 0 0 10px rgba(0, 0, 0, 1)',
        }}
      />
    </span>
  );
}

/**
 * KINETIC TUTORIALS — 4.0-Second Three.js + React Three Fiber + GSAP Cinematic Intro
 *
 * Single Authoritative GSAP Timeline (0.00s - 4.00s):
 * - 0.00s – 1.00s: Dark cinematic 3D chessboard, flanking pieces & 3D KINETIC composition appear at low angle.
 * - 1.00s – 2.00s: Procedural 3D Chess King rises with crown glow; camera sweeps from low angle to top-down;
 *                  complete neon KINETIC TUTORIALS logo + tagline reveal cleanly by the 2.00s mark.
 * - 2.00s – 3.00s: Radiant Neon Green KINETIC, Neon Blue TUTORIALS, rotating Black-Hole O & tagline hold in focus.
 * - 3.00s – 4.00s: Glowing blue star-droplet streaks diagonally across the logo with specular reflection, then clean fade-out.
 */
export function CinematicIntro() {
  const [phase, setPhase] = useState<'idle' | 'playing' | 'done'>('idle');
  const [sceneReady, setSceneReady] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  // Shared mutable state driven exclusively by GSAP and read inside R3F useFrame
  const motionStateRef = useRef<IntroMotionState>(createInitialIntroMotionState());
  const timelineRef = useRef<gsap.core.Timeline | null>(null);

  // DOM element refs animated strictly by the single GSAP Master Timeline
  const overlayRef = useRef<HTMLDivElement>(null);
  const canvasLayerRef = useRef<HTMLDivElement>(null);
  const logoGroupRef = useRef<HTMLDivElement>(null);
  const kineticWordRef = useRef<HTMLDivElement>(null);
  const tutorialsWordRef = useRef<HTMLDivElement>(null);
  const dividerRef = useRef<HTMLDivElement>(null);
  const taglineRef = useRef<HTMLParagraphElement>(null);
  const specularGlintRef = useRef<HTMLDivElement>(null);
  const dropletRef = useRef<HTMLDivElement>(null);
  const finishIntroRef = useRef<(() => void) | null>(null);

  // Client-only activation (prevents SSR hydration mismatches)
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      if (shouldPlayIntroOnClient()) {
        // Mark the session immediately, so a reload never replays the intro
        markIntroSeenInSession();
        setPhase('playing');
      } else {
        setPhase('done');
      }
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  // Hard failsafe: the intro can never stay on screen longer than 4 seconds
  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = window.setTimeout(() => {
      finishIntroRef.current?.();
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [phase]);

  // Safety timeout: start timeline even if dynamic WebGL chunk takes longer than 1.2s
  useEffect(() => {
    if (phase !== 'playing' || sceneReady) return;
    const fallbackTimer = window.setTimeout(() => {
      setSceneReady(true);
    }, 1200);
    return () => window.clearTimeout(fallbackTimer);
  }, [phase, sceneReady]);

  const handleSceneReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  const handleWebGLUnavailable = useCallback(() => {
    setWebglUnavailable(true);
    setSceneReady(true);
  }, []);

  // Lock page scroll while intro is active and always restore on finish/unmount
  useEffect(() => {
    if (phase !== 'playing') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [phase]);

  const finishIntro = useCallback(() => {
    timelineRef.current?.kill();
    timelineRef.current = null;
    markIntroSeenInSession();
    setPhase('done');
  }, []);

  useEffect(() => {
    finishIntroRef.current = finishIntro;
  }, [finishIntro]);

  const handleSkip = useCallback(() => {
    timelineRef.current?.kill();
    timelineRef.current = null;
    markIntroSeenInSession();

    if (overlayRef.current) {
      gsap.to(overlayRef.current, {
        opacity: 0,
        duration: 0.22,
        ease: 'power2.out',
        onComplete: () => setPhase('done'),
      });
    } else {
      setPhase('done');
    }
  }, []);

  // Master 4.00-second GSAP Timeline — initialized ONLY once overlay refs AND 3D scene are ready
  useEffect(() => {
    if (phase !== 'playing' || !sceneReady) return;

    const overlayEl = overlayRef.current;
    const canvasEl = canvasLayerRef.current;
    const kineticEl = kineticWordRef.current;
    const tutorialsEl = tutorialsWordRef.current;
    const dividerEl = dividerRef.current;
    const taglineEl = taglineRef.current;
    const glintEl = specularGlintRef.current;
    const dropletEl = dropletRef.current;

    if (
      !overlayEl ||
      !canvasEl ||
      !kineticEl ||
      !tutorialsEl ||
      !dividerEl ||
      !taglineEl ||
      !glintEl ||
      !dropletEl
    ) {
      return;
    }

    // Reset 3D motion state cleanly to t = 0
    Object.assign(motionStateRef.current, createInitialIntroMotionState());
    const m = motionStateRef.current;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) {
        // Accessible static top-down showcase with gentle fade
        m.camX = 0;
        m.camY = 10.2;
        m.camZ = 1.15;
        m.lookX = 0;
        m.lookY = 0;
        m.lookZ = 0;
        m.kingY = 0.2;
        m.boardKineticOpacity = 0.14;

        gsap.set(canvasEl, { opacity: 1 });
        gsap.set([kineticEl, tutorialsEl, dividerEl, taglineEl], { opacity: 1, y: 0, scale: 1 });
        gsap.set([glintEl, dropletEl], { opacity: 0 });

        const reducedTl = gsap.timeline({ onComplete: finishIntro });
        reducedTl.to(overlayEl, { opacity: 0, duration: 0.35, ease: 'power2.out' }, 1.65);
        timelineRef.current = reducedTl;
        return;
      }

      // Initial CSS states before t = 0 (strictly GPU-safe opacity & 2D transforms — zero 3D perspective/blur traps)
      gsap.set(overlayEl, { opacity: 1 });
      gsap.set(canvasEl, { opacity: 0 });
      gsap.set(kineticEl, { opacity: 0, y: 24, scale: 0.9 });
      gsap.set(tutorialsEl, { opacity: 0, y: 28, scale: 0.92 });
      gsap.set(dividerEl, { opacity: 0, scaleX: 0 });
      gsap.set(taglineEl, { opacity: 0, y: 14 });
      gsap.set(glintEl, { opacity: 0, xPercent: -90, yPercent: -45 });
      gsap.set(dropletEl, { opacity: 0, left: '-12%', top: '-10%', scale: 0.85 });

      const tl = gsap.timeline({
        defaults: { overwrite: 'auto' },
        onComplete: finishIntro,
      });

      // =========================================================================
      // STAGE 1 (0.00s – 1.00s): Dark cinematic 3D chessboard & KINETIC board appear
      // =========================================================================
      tl.to(canvasEl, { opacity: 1, duration: 0.38, ease: 'power2.out' }, 0.0);
      tl.to(
        m,
        {
          camX: -3.85,
          camY: 2.65,
          camZ: 5.65,
          lookX: -0.2,
          lookY: 0.85,
          lookZ: 0.15,
          kingRotY: 0.48,
          boardNeonIntensity: 1.15,
          duration: 1.0,
          ease: 'sine.inOut',
        },
        0.0
      );

      // =========================================================================
      // STAGE 2 (1.00s – 2.00s): Chess King rises, camera moves low -> top-down,
      // and complete KINETIC TUTORIALS logo + tagline reveal by 2.00s!
      // =========================================================================
      // King majestic rise & crown spotlight surge (1.00s -> 1.72s)
      tl.to(
        m,
        {
          kingY: 1.38,
          kingScale: 1.24,
          kingRotY: 1.35,
          kingGlow: 1.55,
          duration: 0.72,
          ease: 'power3.out',
        },
        1.0
      );
      // King settles smoothly onto glowing base as camera locks overhead (1.72s -> 2.00s)
      tl.to(
        m,
        {
          kingY: 0.24,
          kingScale: 1.02,
          kingRotY: 1.57,
          kingGlow: 0.95,
          duration: 0.28,
          ease: 'power2.inOut',
        },
        1.72
      );

      // Smooth cinematic camera arc from low bottom-left angle to centered top-down view
      tl.to(
        m,
        {
          camX: 0.0,
          camY: 10.35,
          camZ: 1.15,
          lookX: 0.0,
          lookY: 0.0,
          lookZ: 0.0,
          duration: 1.0,
          ease: 'power3.inOut',
        },
        1.0
      );

      // Hand off 3D board-plane KINETIC engraving into crisp centered CSS neon logo
      tl.to(m, { boardKineticOpacity: 0.12, duration: 0.52, ease: 'power2.out' }, 1.42);

      // Complete Neon Green KINETIC + Neon Blue TUTORIALS + Black-Hole O + Tagline
      // finish revealing strictly by t = 2.00s!
      tl.to(
        kineticEl,
        { opacity: 1, y: 0, scale: 1, duration: 0.44, ease: 'power3.out' },
        1.38
      );
      tl.to(
        tutorialsEl,
        { opacity: 1, y: 0, scale: 1, duration: 0.44, ease: 'power3.out' },
        1.48
      );
      tl.to(
        dividerEl,
        { opacity: 0.92, scaleX: 1, duration: 0.36, ease: 'power2.out' },
        1.6
      );
      tl.to(
        taglineEl,
        { opacity: 1, y: 0, duration: 0.34, ease: 'power2.out' },
        1.66
      );

      // =========================================================================
      // STAGE 3 (2.00s – 3.00s): Full Neon Green KINETIC, Neon Blue TUTORIALS,
      // rotating Black-Hole O & tagline radiate cleanly over top-down chessboard
      // =========================================================================
      tl.to(
        m,
        {
          camY: 10.0,
          boardNeonIntensity: 1.5,
          duration: 0.55,
          ease: 'sine.inOut',
        },
        2.0
      );
      tl.to(
        m,
        {
          camY: 10.18,
          boardNeonIntensity: 1.2,
          duration: 0.45,
          ease: 'sine.inOut',
        },
        2.55
      );
      tl.to(
        kineticEl,
        { scale: 1.02, duration: 0.45, ease: 'sine.inOut', yoyo: true, repeat: 1 },
        2.05
      );
      tl.to(
        tutorialsEl,
        { scale: 1.018, duration: 0.45, ease: 'sine.inOut', yoyo: true, repeat: 1 },
        2.1
      );

      // =========================================================================
      // STAGE 4 (3.00s – 4.00s): Glowing blue star-droplet streaks diagonally
      // top-left -> bottom-right across the logo, followed by crisp exit at 4.00s
      // =========================================================================
      tl.to(dropletEl, { opacity: 1, scale: 1, duration: 0.1, ease: 'power1.out' }, 3.0);
      tl.to(
        dropletEl,
        {
          left: '112%',
          top: '108%',
          scale: 1.06,
          duration: 0.74,
          ease: 'power1.inOut',
        },
        3.02
      );
      tl.to(dropletEl, { opacity: 0, duration: 0.12, ease: 'power1.in' }, 3.68);

      // Synchronized diagonal specular reflection sweeping across the KINETIC TUTORIALS logo
      tl.to(
        glintEl,
        {
          opacity: 0.88,
          xPercent: 0,
          yPercent: 0,
          duration: 0.24,
          ease: 'power2.out',
        },
        3.22
      );
      tl.to(
        glintEl,
        {
          opacity: 0,
          xPercent: 90,
          yPercent: 45,
          duration: 0.26,
          ease: 'power2.in',
        },
        3.46
      );

      // Synchronized 3D cyan light streaking diagonally across the 3D chessboard
      tl.to(
        m,
        {
          dropletLightIntensity: 26,
          duration: 0.16,
          ease: 'power2.out',
        },
        3.04
      );
      tl.to(
        m,
        {
          dropletLightX: 5.5,
          dropletLightZ: 4.2,
          duration: 0.72,
          ease: 'power1.inOut',
        },
        3.04
      );
      tl.to(
        m,
        {
          dropletLightIntensity: 0,
          duration: 0.18,
          ease: 'power2.in',
        },
        3.62
      );

      // Final clean fade-out completing at exact 4.00s
      tl.to(overlayEl, { opacity: 0, duration: 0.22, ease: 'power2.inOut' }, 3.78);

      // Play the full choreography in about 2.4 seconds instead of 4
      tl.timeScale(1.7);

      timelineRef.current = tl;
    }, overlayRef);

    return () => {
      timelineRef.current?.kill();
      timelineRef.current = null;
      ctx.revert();
    };
  }, [phase, sceneReady, finishIntro]);

  if (phase !== 'playing') {
    return null;
  }

  return (
    <div
      ref={overlayRef}
      data-testid="cinematic-intro"
      role="region"
      aria-label="Kinetic Tutorials Opening Presentation"
      className="fixed inset-0 z-[9999] w-screen h-[100dvh] overflow-hidden bg-[#020612] select-none"
    >
      {/* Layer 0 (z-10): Live Three.js / React Three Fiber 3D Chessboard, Rising King & Camera Rig */}
      <div
        ref={canvasLayerRef}
        data-testid="intro-canvas-layer"
        className="absolute inset-0 z-10 w-full h-full"
      >
        <ChessboardScene3D
          motionStateRef={motionStateRef}
          onReady={handleSceneReady}
          onWebGLUnavailable={handleWebGLUnavailable}
        />

        {/* Procedural fallback backdrop rendered ONLY if browser lacks WebGL */}
        {webglUnavailable && (
          <div
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center bg-[#020612]"
          >
            <div className="w-[min(86vw,680px)] h-[min(86vw,680px)] grid grid-cols-8 grid-rows-8 rounded-2xl overflow-hidden border border-[#00D4FF]/40 shadow-[0_0_70px_rgba(0,212,255,0.28)]">
              {Array.from({ length: 64 }, (_, i) => {
                const isLight = (Math.floor(i / 8) + (i % 8)) % 2 === 0;
                return (
                  <div
                    key={i}
                    className={
                      isLight
                        ? 'bg-[#17305E] border-[0.5px] border-cyan-400/15'
                        : 'bg-[#060D1E] border-[0.5px] border-cyan-400/10'
                    }
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Subtle radial edge vignette so the neon logo pops crisply over the 3D chessboard */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 72% 62% at 50% 50%, rgba(2, 6, 18, 0.28) 0%, rgba(2, 6, 18, 0.62) 78%, rgba(2, 5, 14, 0.88) 100%)',
          }}
        />
      </div>

      {/* Layer 1 (z-20): Pure CSS Neon KINETIC TUTORIALS Logo, Black-Hole O & Tagline */}
      <div className="pointer-events-none relative z-20 w-full h-full flex items-center justify-center px-4 sm:px-6">
        <div
          ref={logoGroupRef}
          className="relative flex flex-col items-center justify-center text-center max-w-full"
        >
          <div className="relative overflow-visible">
            {/* Neon Green KINETIC */}
            <div
              ref={kineticWordRef}
              data-testid="intro-logo-kinetic"
              className="opacity-0 kt-neon-green-text font-display font-extrabold tracking-[0.14em] leading-none text-[clamp(2.4rem,9vw,6.25rem)]"
            >
              KINETIC
            </div>

            {/* Neon Blue TUTORIALS with Chess King "T" and Black-Hole "O" */}
            <div
              ref={tutorialsWordRef}
              data-testid="intro-logo-tutorials"
              className="opacity-0 kt-neon-blue-text mt-2 sm:mt-3 flex items-center justify-center font-display font-extrabold tracking-[0.12em] leading-none text-[clamp(1.6rem,5.8vw,4.15rem)]"
            >
              <ChessKingLetterT />
              <span>UT</span>
              <BlackHoleLetterO />
              <span>RIALS</span>
            </div>

            {/* Luminous neon divider line */}
            <div
              ref={dividerRef}
              aria-hidden="true"
              className="opacity-0 mx-auto mt-3.5 sm:mt-4 h-[2px] w-[82%] rounded-full origin-center"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(57, 255, 20, 0.9) 28%, rgba(0, 212, 255, 0.96) 72%, transparent 100%)',
                boxShadow: '0 0 18px rgba(0, 212, 255, 0.72)',
              }}
            />

            {/* Stage 4 Specular Reflection Sweep across logo */}
            <div
              ref={specularGlintRef}
              aria-hidden="true"
              className="opacity-0 pointer-events-none absolute -inset-x-8 -inset-y-5 rounded-2xl mix-blend-screen"
              style={{
                background:
                  'linear-gradient(120deg, transparent 15%, rgba(0, 212, 255, 0.18) 38%, rgba(232, 253, 255, 0.72) 50%, rgba(57, 255, 20, 0.2) 62%, transparent 85%)',
                filter: 'blur(8px)',
              }}
            />
          </div>

          {/* Tagline */}
          <p
            ref={taglineRef}
            data-testid="intro-tagline"
            className="opacity-0 kt-tagline-glow mt-4 sm:mt-5 font-sans text-xs sm:text-base md:text-lg font-semibold tracking-[0.25em] uppercase text-slate-100"
          >
            Learn Today. Lead Tomorrow.
          </p>
        </div>
      </div>

      {/* Layer 2 (z-30): Stage 4 Glowing Blue Star-Droplet Diagonal Streak (3.00s - 3.80s) */}
      <div
        ref={dropletRef}
        data-testid="intro-star-droplet"
        aria-hidden="true"
        className="opacity-0 pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2 will-change-transform"
      >
        <div className="relative flex items-center" style={{ transform: 'rotate(33deg)' }}>
          {/* Luminous tapered plasma tail */}
          <div
            className="w-[140px] sm:w-[220px] h-[4px] rounded-full"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(0, 140, 255, 0.3) 34%, rgba(0, 212, 255, 0.92) 82%, rgba(238, 253, 255, 1) 100%)',
              filter: 'blur(1.2px)',
            }}
          />
          {/* Tiny glowing blue star-droplet core */}
          <div
            className="-ml-2 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-[#F2FDFF]"
            style={{
              borderRadius: '65% 45% 45% 65% / 50% 50% 50% 50%',
              boxShadow:
                '0 0 10px 3px rgba(185, 248, 255, 0.98), 0 0 26px 8px rgba(0, 212, 255, 0.85), 0 0 54px 14px rgba(0, 115, 255, 0.5)',
            }}
          />
        </div>
      </div>

      {/* Layer 3 (z-50): Minimal Skip Intro Button — solid dark surface (no backdrop-blur over WebGL) */}
      <button
        type="button"
        data-testid="intro-skip-btn"
        onClick={handleSkip}
        className="fixed bottom-5 right-5 sm:bottom-7 sm:right-7 z-50 inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#071024]/92 border border-[#00D4FF]/45 text-xs sm:text-sm font-semibold text-slate-100 hover:text-white hover:border-[#00D4FF] hover:bg-[#0D1E42] hover:shadow-[0_0_22px_rgba(0,212,255,0.4)] active:scale-95 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D4FF] whitespace-nowrap cursor-pointer"
      >
        <span>Skip Intro</span>
        <ArrowRight className="w-3.5 h-3.5 text-[#00D4FF]" />
      </button>
    </div>
  );
}
