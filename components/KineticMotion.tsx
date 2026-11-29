'use client';

import React, { useRef, useState } from 'react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';

interface MotionBlurRevealProps {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}

/**
 * Optical focus-pull / motion-blur reveal on scroll.
 * Animates only compositor-friendly properties (opacity, transform, filter)
 * and automatically disables blur/motion for prefers-reduced-motion users.
 */
export function MotionBlurReveal({
  children,
  delay = 0,
  y = 18,
  className = '',
}: MotionBlurRevealProps) {
  const reduced = useReducedMotion();

  if (reduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y, filter: 'blur(9px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{
        duration: 0.5,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Razor-thin kinetic scroll progress beam pinned to the bottom edge of the sticky header.
 */
export function KineticScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });
  const reduced = useReducedMotion();

  if (reduced) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] origin-left bg-gradient-to-r from-[#00D4FF] via-[#66E7FF] to-[#39FF14] shadow-[0_0_12px_rgba(0,212,255,0.75)]"
    />
  );
}

interface ScrollParallaxLayerProps {
  children: React.ReactNode;
  offset?: number;
  scaleRange?: [number, number];
  className?: string;
}

/**
 * Spring-damped subtle scroll parallax wrapper for editorial imagery,
 * ambient lighting layers, and feature showcases.
 */
export function ScrollParallaxLayer({
  children,
  offset = 24,
  scaleRange,
  className = '',
}: ScrollParallaxLayerProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 160,
    damping: 28,
    mass: 0.35,
  });

  const y = useTransform(
    smoothProgress,
    [0, 1],
    reduced ? [0, 0] : [-offset, offset]
  );
  const scale = useTransform(
    smoothProgress,
    [0, 1],
    reduced || !scaleRange ? [1, 1] : scaleRange
  );

  return (
    <div ref={ref} className={className}>
      <motion.div
        style={{ y, scale }}
        className="w-full h-full will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
}

interface SpotlightCardProps {
  children: React.ReactNode;
  accent?: 'blue' | 'green';
  className?: string;
}

/**
 * Interactive dark-navy card with cursor-tracked neon spotlight sheen and subtle optical lift.
 */
export function SpotlightCard({
  children,
  accent = 'blue',
  className = '',
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [spot, setSpot] = useState({ x: 50, y: 50, visible: false });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    setSpot({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
      visible: true,
    });
  };

  const glowColor =
    accent === 'green' ? 'rgba(57, 255, 20, 0.14)' : 'rgba(0, 212, 255, 0.16)';
  const borderHover =
    accent === 'green'
      ? 'hover:border-[#39FF14]/55'
      : 'hover:border-[#00D4FF]/60';

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setSpot((prev) => ({ ...prev, visible: false }))}
      className={`group relative overflow-hidden rounded-xl bg-[#0B1224]/92 border border-slate-800/90 ${borderHover} transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_18px_42px_rgba(0,0,0,0.45)] ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: spot.visible ? 1 : 0,
          background: `radial-gradient(360px circle at ${spot.x}% ${spot.y}%, ${glowColor}, transparent 72%)`,
        }}
      />
      <div className="relative z-10 h-full flex flex-col justify-between">{children}</div>
    </div>
  );
}

interface HeroParallaxFrameProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Scroll-linked spring-damped parallax media frame with optical entrance focus-pull.
 */
export function HeroParallaxFrame({ children, className = '' }: HeroParallaxFrameProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 150,
    damping: 26,
    mass: 0.35,
  });
  const y = useTransform(smoothProgress, [0, 1], reduced ? [0, 0] : [-18, 22]);
  const scale = useTransform(smoothProgress, [0, 1], reduced ? [1, 1] : [1.03, 0.99]);

  return (
    <motion.div
      ref={ref}
      initial={reduced ? undefined : { opacity: 0, scale: 0.95, filter: 'blur(10px)' }}
      animate={reduced ? undefined : { opacity: 1, scale: 1, filter: 'blur(0px)' }}
      transition={{ duration: 0.6, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      <motion.div style={{ y, scale }} className="w-full h-full will-change-transform">
        {children}
      </motion.div>
    </motion.div>
  );
}
