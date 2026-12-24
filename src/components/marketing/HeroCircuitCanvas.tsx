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
    const step = 44;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let pointerX = -9999;
    let pointerY = -9999;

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

    function resize() {
      if (!canvas || !ctx) return;
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function onPointerMove(e: PointerEvent) {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      pointerX = e.clientX - rect.left;
      pointerY = e.clientY - rect.top;
    }

    function onPointerLeave() {
      pointerX = -9999;
      pointerY = -9999;
    }

    resize();
    for (let i = 0; i < 8; i++) spawnPulse();

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave);

    let rafId = 0;
    let last = performance.now();
    let spawnAcc = 0;

    function draw(now: number) {
      if (!ctx) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;

      const isDark = document.documentElement.classList.contains("dark");
      ctx.clearRect(0, 0, width, height);

      // Subtle blueprint grid dots + pointer proximity highlight
      const dotColor = isDark ? "rgba(99, 102, 241, 0.16)" : "rgba(79, 70, 229, 0.14)";
      const hotRadius = 170;

      for (let gx = 0; gx <= width; gx += step) {
        for (let gy = 0; gy <= height; gy += step) {
          const dist = Math.hypot(gx - pointerX, gy - pointerY);
          if (dist < hotRadius) {
            const intensity = 1 - dist / hotRadius;
            ctx.fillStyle = isDark
              ? `rgba(129, 140, 248, ${(0.22 + intensity * 0.65).toFixed(2)})`
              : `rgba(79, 70, 229, ${(0.18 + intensity * 0.55).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(gx, gy, 1.3 + intensity * 1.4, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = dotColor;
            ctx.fillRect(gx - 0.75, gy - 0.75, 1.5, 1.5);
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

      rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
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
