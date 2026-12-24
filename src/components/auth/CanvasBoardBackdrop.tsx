"use client";

import { useEffect, useRef } from "react";

interface Pulse {
  pathIdx: number;
  t: number;
  speed: number;
  color: string;
}

interface RouteSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx1: number;
  cy1: number;
  cx2: number;
  cy2: number;
}

function cubicPoint(s: RouteSegment, t: number) {
  const u = 1 - t;
  const x =
    u * u * u * s.x1 +
    3 * u * u * t * s.cx1 +
    3 * u * t * t * s.cx2 +
    t * t * t * s.x2;
  const y =
    u * u * u * s.y1 +
    3 * u * u * t * s.cy1 +
    3 * u * t * t * s.cy2 +
    t * t * t * s.y2;
  return { x, y };
}

/**
 * Interactive drafting-board backdrop tailored to FlowForge's artist canvas aesthetic.
 * Renders a crisp dot-matrix + blueprint grid that reacts to cursor proximity,
 * subtle panning parallax, and faint schematic workflow signal traces.
 */
export function CanvasBoardBackdrop({ isDark }: { isDark: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const darkRef = useRef(isDark);

  useEffect(() => {
    darkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 1;
    let h = 1;
    let dpr = 1;
    let routes: RouteSegment[] = [];

    const buildRoutes = () => {
      // Schematic bezier workflow tracks framing the central login portal
      routes = [
        // Left upper -> portal left mid
        { x1: -20, y1: h * 0.22, cx1: w * 0.16, cy1: h * 0.22, cx2: w * 0.22, cy2: h * 0.44, x2: w * 0.36, y2: h * 0.44 },
        // Left lower -> portal left low
        { x1: -20, y1: h * 0.74, cx1: w * 0.14, cy1: h * 0.74, cx2: w * 0.22, cy2: h * 0.57, x2: w * 0.36, y2: h * 0.57 },
        // Left ambient outer trace
        { x1: w * 0.08, y1: -20, cx1: w * 0.08, cy1: h * 0.28, cx2: w * 0.18, cy2: h * 0.38, x2: w * 0.18, y2: h * 0.65 },
        // Portal right mid -> right upper
        { x1: w * 0.64, y1: h * 0.44, cx1: w * 0.78, cy1: h * 0.44, cx2: w * 0.84, cy2: h * 0.24, x2: w + 20, y2: h * 0.24 },
        // Portal right low -> right lower
        { x1: w * 0.64, y1: h * 0.57, cx1: w * 0.78, cy1: h * 0.57, cx2: w * 0.85, cy2: h * 0.76, x2: w + 20, y2: h * 0.76 },
        // Right ambient vertical trace
        { x1: w * 0.89, y1: h + 20, cx1: w * 0.89, cy1: h * 0.68, cx2: w * 0.80, cy2: h * 0.52, x2: w * 0.80, y2: h * 0.26 },
        // Subtle top horizontal bus
        { x1: w * 0.18, y1: h * 0.14, cx1: w * 0.38, cy1: h * 0.14, cx2: w * 0.62, cy2: h * 0.14, x2: w * 0.82, y2: h * 0.14 },
        // Subtle bottom horizontal bus
        { x1: w * 0.18, y1: h * 0.87, cx1: w * 0.38, cy1: h * 0.87, cx2: w * 0.62, cy2: h * 0.87, x2: w * 0.82, y2: h * 0.87 },
      ];
    };

    const pulses: Pulse[] = [
      { pathIdx: 0, t: 0.1, speed: 0.22, color: "#10b981" }, // trigger emerald
      { pathIdx: 1, t: 0.55, speed: 0.18, color: "#6366f1" }, // agent indigo
      { pathIdx: 2, t: 0.3, speed: 0.14, color: "#6366f1" },
      { pathIdx: 3, t: 0.25, speed: 0.2, color: "#f59e0b" }, // router amber
      { pathIdx: 4, t: 0.7, speed: 0.17, color: "#8b5cf6" }, // output violet
      { pathIdx: 5, t: 0.45, speed: 0.13, color: "#6366f1" },
      { pathIdx: 6, t: 0.0, speed: 0.12, color: "#6366f1" },
      { pathIdx: 7, t: 0.5, speed: 0.11, color: "#10b981" },
    ];

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildRoutes();
    };

    resize();
    window.addEventListener("resize", resize);

    let mx = w * 0.5;
    let my = h * 0.5;
    let tx = mx;
    let ty = my;
    let panX = 0;
    let panY = 0;
    let hasPointer = false;

    const onPointerMove = (e: PointerEvent) => {
      hasPointer = true;
      tx = e.clientX;
      ty = e.clientY;
    };
    const onPointerLeave = () => {
      hasPointer = false;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", onPointerLeave);

    let rafId = 0;
    let lastNow = performance.now();

    const draw = (now: number) => {
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;
      const dark = darkRef.current;

      const damp = 1 - Math.exp(-6 * dt);
      mx += (tx - mx) * damp;
      my += (ty - my) * damp;

      const targetPanX = hasPointer ? (mx / w - 0.5) * -14 : 0;
      const targetPanY = hasPointer ? (my / h - 0.5) * -14 : 0;
      panX += (targetPanX - panX) * (1 - Math.exp(-3.5 * dt));
      panY += (targetPanY - panY) * (1 - Math.exp(-3.5 * dt));

      // 1. Exact FlowForge main app canvas tokens (--canvas-bg from globals.css)
      ctx.fillStyle = dark ? "#0f1014" : "#eef0f4";
      ctx.fillRect(0, 0, w, h);

      // Subtle architectural ambient wash matching FlowForge's indigo studio accent
      const centerGlow = ctx.createRadialGradient(
        w * 0.5,
        h * 0.48,
        40,
        w * 0.5,
        h * 0.48,
        Math.max(w, h) * 0.62
      );
      if (dark) {
        centerGlow.addColorStop(0, "rgba(99, 102, 241, 0.06)");
        centerGlow.addColorStop(0.55, "rgba(21, 22, 30, 0.0)");
        centerGlow.addColorStop(1, "rgba(10, 11, 15, 0.45)");
      } else {
        centerGlow.addColorStop(0, "rgba(79, 70, 229, 0.05)");
        centerGlow.addColorStop(0.6, "rgba(238, 240, 244, 0.0)");
        centerGlow.addColorStop(1, "rgba(209, 213, 219, 0.35)");
      }
      ctx.fillStyle = centerGlow;
      ctx.fillRect(0, 0, w, h);

      // 2. Crisp major blueprint grid lines matching --canvas-grid
      const major = 100;
      const oxMajor = ((panX % major) + major) % major;
      const oyMajor = ((panY % major) + major) % major;
      ctx.strokeStyle = dark ? "rgba(99, 102, 241, 0.08)" : "rgba(148, 163, 184, 0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = oxMajor; x < w; x += major) {
        ctx.moveTo(Math.round(x) + 0.5, 0);
        ctx.lineTo(Math.round(x) + 0.5, h);
      }
      for (let y = oyMajor; y < h; y += major) {
        ctx.moveTo(0, Math.round(y) + 0.5);
        ctx.lineTo(w, Math.round(y) + 0.5);
      }
      ctx.stroke();

      // 3. Signature FlowForge dot matrix matching --canvas-dot (20px grid like body in globals.css)
      const step = 20;
      const ox = ((panX % step) + step) % step;
      const oy = ((panY % step) + step) % step;
      const spotR = 165;
      const spotRSq = spotR * spotR;

      ctx.fillStyle = dark ? "rgba(56, 59, 78, 0.85)" : "rgba(156, 163, 175, 0.65)";
      for (let x = ox; x < w; x += step) {
        for (let y = oy; y < h; y += step) {
          ctx.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);
        }
      }

      if (hasPointer) {
        const startX = Math.max(ox, Math.floor((mx - spotR - ox) / step) * step + ox);
        const startY = Math.max(oy, Math.floor((my - spotR - oy) / step) * step + oy);
        const endX = Math.min(w, mx + spotR);
        const endY = Math.min(h, my + spotR);
        for (let x = startX; x <= endX; x += step) {
          for (let y = startY; y <= endY; y += step) {
            const dx = x - mx;
            const dy = y - my;
            const dSq = dx * dx + dy * dy;
            if (dSq < spotRSq) {
              const strength = 1 - Math.sqrt(dSq) / spotR;
              const size = 1.4 + strength * 2.0;
              ctx.fillStyle = dark
                ? `rgba(99, 102, 241, ${(0.22 + strength * 0.62).toFixed(3)})`
                : `rgba(79, 70, 229, ${(0.2 + strength * 0.52).toFixed(3)})`;
              ctx.beginPath();
              ctx.arc(x, y, size * 0.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      // 4. Precision drafting crosshairs at major intersections
      ctx.strokeStyle = dark ? "rgba(99, 102, 241, 0.2)" : "rgba(79, 70, 229, 0.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = oxMajor; x < w; x += major) {
        for (let y = oyMajor; y < h; y += major) {
          ctx.moveTo(x - 3.5, y);
          ctx.lineTo(x + 3.5, y);
          ctx.moveTo(x, y - 3.5);
          ctx.lineTo(x, y + 3.5);
        }
      }
      ctx.stroke();

      // 5. Schematic workflow routing traces & anchor sockets
      ctx.save();
      ctx.translate(panX * 0.6, panY * 0.6);

      ctx.strokeStyle = dark ? "rgba(99, 102, 241, 0.22)" : "rgba(79, 70, 229, 0.2)";
      ctx.lineWidth = 1.25;
      ctx.setLineDash([5, 6]);
      for (const r of routes) {
        ctx.beginPath();
        ctx.moveTo(r.x1, r.y1);
        ctx.bezierCurveTo(r.cx1, r.cy1, r.cx2, r.cy2, r.x2, r.y2);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Junction rings at key corners matching --canvas-bg & --accent-primary
      ctx.fillStyle = dark ? "#0f1014" : "#eef0f4";
      ctx.strokeStyle = dark ? "rgba(99, 102, 241, 0.5)" : "rgba(79, 70, 229, 0.45)";
      ctx.lineWidth = 1.5;
      const anchors = [
        [w * 0.18, h * 0.14],
        [w * 0.82, h * 0.14],
        [w * 0.18, h * 0.87],
        [w * 0.82, h * 0.87],
        [w * 0.18, h * 0.65],
        [w * 0.80, h * 0.26],
      ];
      for (const [ax, ay] of anchors) {
        ctx.beginPath();
        ctx.arc(ax, ay, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Animated data-packet pulses cruising along workflow paths
      if (!prefersReduced) {
        for (const p of pulses) {
          p.t = (p.t + p.speed * dt) % 1;
          const r = routes[p.pathIdx];
          if (!r) continue;
          const pt = cubicPoint(r, p.t);
          const fade = Math.sin(p.t * Math.PI);

          const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, 12);
          g.addColorStop(0, p.color);
          g.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = fade * (dark ? 0.65 : 0.45);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 12, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = fade * (dark ? 0.95 : 0.8);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      ctx.restore();

      if (!prefersReduced) {
        rafId = requestAnimationFrame(draw);
      } else {
        rafId = 0;
      }
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onPointerLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 h-full w-full"
    />
  );
}
