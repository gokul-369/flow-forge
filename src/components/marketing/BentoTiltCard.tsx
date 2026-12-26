"use client";

import { useRef, type ReactNode } from "react";

interface BentoTiltCardProps {
  children: ReactNode;
  className?: string;
  spotlightColor?: string;
}

/**
 * Tactile SaaS Bento card with zero-re-render pointer-reactive 3D tilt and radial spotlight.
 */
export function BentoTiltCard({
  children,
  className = "",
  spotlightColor = "rgba(99, 102, 241, 0.14)",
}: BentoTiltCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const spotRef = useRef<HTMLDivElement | null>(null);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;

    if (spotRef.current) {
      spotRef.current.style.opacity = "1";
      spotRef.current.style.background = `radial-gradient(360px circle at ${px.toFixed(1)}% ${py.toFixed(1)}%, ${spotlightColor}, transparent 70%)`;
    }

    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const rx = ((py - 50) / 50) * -2.2;
      const ry = ((px - 50) / 50) * 2.2;
      el.style.transform = `perspective(950px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-2px)`;
    }
  }

  function handlePointerLeave() {
    if (spotRef.current) {
      spotRef.current.style.opacity = "0";
    }
    if (cardRef.current) {
      cardRef.current.style.transform = "";
    }
  }

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`group relative overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-xs transition-[border-color,box-shadow,transform] duration-200 ease-out hover:border-[#4f46e5]/50 hover:shadow-lg hover:shadow-indigo-500/10 dark:border-[#2c2d3a] dark:bg-[#181920] dark:hover:border-[#6366f1]/50 ${className}`}
    >
      <div
        ref={spotRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200"
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
