'use client';

import React, { useEffect, useRef } from 'react';

interface KineticParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  trail: Array<{ x: number; y: number }>;
}

/**
 * Ambient physics-inspired canvas backdrop with directional motion-blur light trails
 * and harmonic wave lines. Automatically respects prefers-reduced-motion.
 */
export function KineticHeroCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let width = 0;
    let height = 0;
    let time = 0;
    const pointer = { x: -1000, y: -1000, active: false };

    const particles: KineticParticle[] = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      particles.length = 0;
      const count = Math.min(34, Math.max(16, Math.floor(width / 44)));
      for (let i = 0; i < count; i++) {
        const isBlue = i % 3 !== 0;
        const speed = 0.65 + (i % 5) * 0.28;
        const angle = (i / count) * Math.PI * 2;
        particles.push({
          x: ((i * 197) % Math.max(1, width)),
          y: ((i * 131) % Math.max(1, height)),
          vx: Math.cos(angle) * speed + 0.55,
          vy: Math.sin(angle) * speed * 0.45,
          radius: isBlue ? 1.8 : 1.5,
          color: isBlue ? '0, 212, 255' : '57, 255, 20',
          alpha: isBlue ? 0.55 : 0.42,
          trail: [],
        });
      }
    };

    resize();
    window.addEventListener('resize', resize);

    const onPointerMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active =
        pointer.x >= 0 && pointer.x <= width && pointer.y >= 0 && pointer.y <= height;
    };
    const onPointerLeave = () => {
      pointer.active = false;
    };
    window.addEventListener('mousemove', onPointerMove, { passive: true });
    window.addEventListener('mouseleave', onPointerLeave);

    const drawWaves = (t: number) => {
      const waveConfigs = [
        { amp: 24, freq: 0.0055, speed: 0.016, yRatio: 0.34, color: 'rgba(0, 212, 255, 0.14)', blur: 8 },
        { amp: 18, freq: 0.0075, speed: -0.012, yRatio: 0.62, color: 'rgba(57, 255, 20, 0.10)', blur: 10 },
        { amp: 12, freq: 0.0095, speed: 0.022, yRatio: 0.48, color: 'rgba(0, 212, 255, 0.08)', blur: 4 },
      ];

      for (const wave of waveConfigs) {
        ctx.save();
        ctx.beginPath();
        ctx.strokeStyle = wave.color;
        ctx.lineWidth = 1.25;
        ctx.shadowColor = wave.color;
        ctx.shadowBlur = wave.blur;

        const baseY = height * wave.yRatio;
        for (let x = 0; x <= width; x += 18) {
          const pointerLift = pointer.active
            ? Math.exp(-Math.pow((x - pointer.x) / 180, 2)) * ((pointer.y - baseY) * 0.08)
            : 0;
          const y =
            baseY +
            Math.sin(x * wave.freq + t * wave.speed) * wave.amp +
            Math.cos(x * wave.freq * 0.5 - t * wave.speed * 0.7) * (wave.amp * 0.35) +
            pointerLift;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }
    };

    const render = () => {
      time += 1;
      ctx.clearRect(0, 0, width, height);

      drawWaves(time);

      for (const p of particles) {
        if (!reducedMotion) {
          if (pointer.active) {
            const dx = pointer.x - p.x;
            const dy = pointer.y - p.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < 28000 && distSq > 40) {
              const dist = Math.sqrt(distSq);
              p.vx += (dx / dist) * 0.018;
              p.vy += (dy / dist) * 0.018;
            }
          }

          // Smooth velocity damping so streaks remain calm and fluid
          const speed = Math.hypot(p.vx, p.vy);
          if (speed > 2.2) {
            p.vx = (p.vx / speed) * 2.2;
            p.vy = (p.vy / speed) * 2.2;
          }

          p.trail.push({ x: p.x, y: p.y });
          if (p.trail.length > 11) p.trail.shift();

          p.x += p.vx;
          p.y += p.vy;

          if (p.x > width + 30) {
            p.x = -20;
            p.trail.length = 0;
          } else if (p.x < -30) {
            p.x = width + 20;
            p.trail.length = 0;
          }
          if (p.y > height + 30) {
            p.y = -20;
            p.trail.length = 0;
          } else if (p.y < -30) {
            p.y = height + 20;
            p.trail.length = 0;
          }
        }

        // Draw directional motion-blur velocity trail
        if (p.trail.length > 1) {
          for (let i = 1; i < p.trail.length; i++) {
            const prev = p.trail[i - 1];
            const curr = p.trail[i];
            const ratio = i / p.trail.length;
            ctx.beginPath();
            ctx.moveTo(prev.x, prev.y);
            ctx.lineTo(curr.x, curr.y);
            ctx.strokeStyle = `rgba(${p.color}, ${(p.alpha * ratio * 0.65).toFixed(3)})`;
            ctx.lineWidth = p.radius * (0.4 + ratio * 0.9);
            ctx.lineCap = 'round';
            ctx.stroke();
          }
        }

        // Glowing leading particle core
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.color}, ${p.alpha})`;
        ctx.shadowColor = `rgba(${p.color}, 0.85)`;
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('mouseleave', onPointerLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full opacity-80"
    />
  );
}
