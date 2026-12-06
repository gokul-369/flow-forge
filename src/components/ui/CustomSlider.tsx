"use client";

import { useRef, useState } from "react";
import { animated, useSpring } from "@react-spring/web";

interface CustomSliderProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  formatValue?: (val: number) => string;
}

export function CustomSlider({
  value,
  onChange,
  min = 0,
  max = 2,
  step = 0.1,
  label,
  formatValue,
}: CustomSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const pct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));

  const fillSpring = useSpring({
    width: `${pct}%`,
    config: { tension: 420, friction: 32 },
  });

  const thumbSpring = useSpring({
    left: `${pct}%`,
    scale: dragging ? 1.25 : 1,
    config: { tension: 420, friction: 28 },
  });

  function updateFromClientX(clientX: number) {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const raw = min + ratio * (max - min);
    const snapped = Math.round(raw / step) * step;
    const decimals = step < 1 ? 2 : 0;
    onChange(Number(snapped.toFixed(decimals)));
  }

  return (
    <div className="space-y-1.5">
      {label && (
        <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-zinc-400">
          <span>{label}</span>
          <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[11px] text-[#C084FC]">
            {formatValue ? formatValue(value) : step < 1 ? value.toFixed(1) : value}
          </span>
        </div>
      )}
      <div
        ref={trackRef}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) updateFromClientX(e.clientX);
        }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        className="relative flex h-6 cursor-pointer items-center select-none"
      >
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
          <animated.div
            style={fillSpring}
            className="h-full rounded-full bg-gradient-to-r from-[#7C5CFF] to-cyan-400"
          />
        </div>
        <animated.div
          style={{
            left: thumbSpring.left,
            transform: thumbSpring.scale.to((s) => `translateX(-50%) scale(${s})`),
          }}
          className="absolute h-4 w-4 rounded-full border-2 border-white bg-[#7C5CFF] shadow-[0_0_14px_rgba(124,92,255,0.8)]"
        />
      </div>
    </div>
  );
}
