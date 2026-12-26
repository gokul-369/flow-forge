"use client";

import { useEffect, useRef } from "react";

interface SignalPulse {
  x: number;
  y: number;
  dx: number;
  dy: number;
  speed: number;
  length: number;
  color: string;
  life: number;
  maxLife: number;
}

/**
 * Lightweight animated Canvas2D circuit grid for FlowForge's hero:
 * - Crisp blueprint grid intersections
 * - Glowing indigo/emerald/amber signal packets traveling along orthogonal tracks
 * - Subtle cursor-proximity node glow
 */
export function HeroCircuitCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const step = 28;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let tx = -9999;
    let ty = -9999;
    let mx = -9999;
    let my = -9999;
    let hasPointer = false;

    const pulses: SignalPulse[] = [];
    const palette = ["#6366f1", "#10b981", "#f59e0b", "#8b5cf6"];

    function spawnPulse() {
      if (width < 100 || height < 100) return;
      const cols = Math.floor(width / step);
      const rows = Math.floor(height / step);
      const horizontal = Math.random() > 0.45;
      const color = palette[Math.floor(Math.random() * palette.length)];

      if (horizontal) {
        const row = Math.floor(Math.random() * Math.max(1, rows)) * step;
        const dir = Math.random() > 0.5 ? 1 : -1;
        pulses.push({
          x: dir > 0 ? 0 : width,
          y: row,
          dx: dir,
          dy: 0,
          speed: 140 + Math.random() * 140,
          length: 55 + Math.random() * 65,
          color,
          life: 0,
          maxLife: width / 140 + 1,
        });
      } else {
        const col = Math.floor(Math.random() * Math.max(1, cols)) * step;
        const dir = Math.random() > 0.5 ? 1 : -1;
        pulses.push({
          x: col,
          y: dir > 0 ? 0 : height,
          dx: 0,
          dy: dir,
          speed: 110 + Math.random() * 110,
          length: 45 + Math.random() * 55,
          color,
          life: 0,
          maxLife: height / 110 + 1,
        });
      }
    }

    // Pre-rendered offscreen dot-matrix canvas so base grid is 1 drawImage() call per frame
    const dotCanvas = document.createElement("canvas");
    const dotCtx = dotCanvas.getContext("2d");
    let cachedIsDark: boolean | null = null;

    function rebuildDotCache(dark: boolean) {
      if (!dotCtx || width < 1 || height < 1) return;
      cachedIsDark = dark;
      dotCanvas.width = Math.round(width * dpr);
      dotCanvas.height = Math.round(height * dpr);
      dotCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dotCtx.clearRect(0, 0, width, height);
      dotCtx.fillStyle = dark ? "rgba(99, 102, 241, 0.16)" : "rgba(79, 70, 229, 0.14)";
      for (let gx = 0; gx <= width; gx += step) {
        for (let gy = 0; gy <= height; gy += step) {
          dotCtx.fillRect(gx - 0.6, gy - 0.6, 1.2, 1.2);
        }
      }
    }

    function resize() {
      if (!canvas || !ctx) return;
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rebuildDotCache(document.documentElement.classList.contains("dark"));
    }

    function onPointerMove(e: PointerEvent) {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      tx = e.clientX - rect.left;
      ty = e.clientY - rect.top;
      if (!hasPointer) {
        mx = tx;
        my = ty;
        hasPointer = true;
      }
    }

    function onPointerLeave() {
      hasPointer = false;
    }

    resize();
    for (let i = 0; i < 8; i++) spawnPulse();

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave);

    let isVisible = true;
    const io = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
      },
      { threshold: 0.01 },
    );
    io.observe(canvas);

    let rafId = 0;
    let last = performance.now();
    let spawnAcc = 0;

    function draw(now: number) {
      rafId = requestAnimationFrame(draw);
      if (!ctx || !isVisible) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;

      const isDark = document.documentElement.classList.contains("dark");
      if (cachedIsDark !== isDark) {
        rebuildDotCache(isDark);
      }

      ctx.clearRect(0, 0, width, height);

      if (hasPointer) {
        const damp = 1 - Math.exp(-9 * dt);
        mx += (tx - mx) * damp;
        my += (ty - my) * damp;
      }

      // Single-blit cached base dot matrix
      ctx.drawImage(dotCanvas, 0, 0, width, height);

      // Exact Login-style bounded cursor proximity dot highlight (tiny, fast, 60fps)
      if (hasPointer) {
        const spotR = 165;
        const spotRSq = spotR * spotR;
        const startX = Math.max(0, Math.floor((mx - spotR) / step) * step);
        const startY = Math.max(0, Math.floor((my - spotR) / step) * step);
        const endX = Math.min(width, mx + spotR);
        const endY = Math.min(height, my + spotR);

        for (let gx = startX; gx <= endX; gx += step) {
          for (let gy = startY; gy <= endY; gy += step) {
            const dx = gx - mx;
            const dy = gy - my;
            const dSq = dx * dx + dy * dy;
            if (dSq < spotRSq) {
              const strength = 1 - Math.sqrt(dSq) / spotR;
              const size = 1.4 + strength * 2.0;
              ctx.fillStyle = isDark
                ? `rgba(99, 102, 241, ${(0.22 + strength * 0.62).toFixed(3)})`
                : `rgba(79, 70, 229, ${(0.2 + strength * 0.52).toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(gx, gy, size * 0.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      if (!reduced) {
        spawnAcc += dt;
        if (spawnAcc > 0.35 && pulses.length < 14) {
          spawnAcc = 0;
          spawnPulse();
        }

        for (let i = pulses.length - 1; i >= 0; i--) {
          const p = pulses[i];
          p.x += p.dx * p.speed * dt;
          p.y += p.dy * p.speed * dt;
          p.life += dt;

          const tailX = p.x - p.dx * p.length;
          const tailY = p.y - p.dy * p.length;
          const grad = ctx.createLinearGradient(tailX, tailY, p.x, p.y);
          grad.addColorStop(0, "rgba(0,0,0,0)");
          grad.addColorStop(1, p.color);

          ctx.save();
          ctx.globalAlpha = isDark ? 0.58 : 0.42;
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();

          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (
            p.x < -120 ||
            p.x > width + 120 ||
            p.y < -120 ||
            p.y > height + 120 ||
            p.life > p.maxLife
          ) {
            pulses.splice(i, 1);
          }
        }
      }
    }

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full [mask-image:radial-gradient(ellipse_at_center,black_45%,transparent_88%)]"
    />
  );
}
