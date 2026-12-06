"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { animated, useSpring, useTransition } from "@react-spring/web";

export function SpringFadeIn({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const styles = useSpring({
    from: { opacity: 0, y: 10 },
    to: { opacity: 1, y: 0 },
    delay,
    config: { tension: 300, friction: 26 },
  });

  return (
    <animated.div style={styles} className={className}>
      {children}
    </animated.div>
  );
}

export function SpringModal({
  open,
  onClose,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const transitions = useTransition(open, {
    from: { opacity: 0, scale: 0.92, y: 16 },
    enter: { opacity: 1, scale: 1, y: 0 },
    leave: { opacity: 0, scale: 0.94, y: 10 },
    config: { tension: 380, friction: 26 },
  });

  return transitions((style, item) =>
    item ? (
      <animated.div
        style={{ opacity: style.opacity }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <animated.div
          style={{
            transform: style.scale.to((s) => `scale(${s}) translateY(${style.y.get()}px)`),
          }}
          className={`glass-panel w-full ${maxWidth} rounded-2xl border border-white/[0.12] p-6 shadow-[0_25px_70px_-15px_rgba(0,0,0,0.85),0_0_40px_-12px_rgba(124,92,255,0.25)]`}
        >
          {children}
        </animated.div>
      </animated.div>
    ) : null
  );
}

export function SpringDrawer({
  open,
  onClose,
  children,
  side = "right",
  width = "max-w-md",
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  side?: "left" | "right";
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const offset = side === "right" ? 100 : -100;
  const transitions = useTransition(open, {
    from: { opacity: 0, x: offset },
    enter: { opacity: 1, x: 0 },
    leave: { opacity: 0, x: offset },
    config: { tension: 340, friction: 30 },
  });

  return transitions((style, item) =>
    item ? (
      <animated.div
        style={{ opacity: style.opacity }}
        className={`fixed inset-0 z-50 flex ${
          side === "right" ? "justify-end" : "justify-start"
        } bg-black/65 backdrop-blur-sm`}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <animated.div
          style={{
            transform: style.x.to((x) => `translateX(${x}%)`),
          }}
          className={`glass-panel flex h-full w-full ${width} flex-col overflow-y-auto ${
            side === "right" ? "border-l" : "border-r"
          } border-white/[0.1] p-6 shadow-2xl`}
        >
          {children}
        </animated.div>
      </animated.div>
    ) : null
  );
}

export interface SpringTabItem {
  id: string;
  label: string;
  icon?: ReactNode;
  badge?: number;
}

export function SpringTabs({
  tabs,
  activeId,
  onChange,
}: {
  tabs: SpringTabItem[];
  activeId: string;
  onChange: (id: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState({ left: 4, width: 0, ready: false });

  useEffect(() => {
    const el = btnRefs.current[activeId];
    if (el) {
      setPill({ left: el.offsetLeft, width: el.offsetWidth, ready: true });
    }
  }, [activeId, tabs]);

  const pillSpring = useSpring({
    left: pill.left,
    width: pill.width,
    opacity: pill.ready ? 1 : 0,
    config: { tension: 360, friction: 30 },
  });

  return (
    <div
      ref={containerRef}
      className="glass-panel relative inline-flex items-center rounded-xl p-1"
    >
      <animated.div
        style={pillSpring}
        className="pointer-events-none absolute top-1 bottom-1 rounded-lg bg-gradient-to-r from-[#7C5CFF] to-[#9F7AEA] shadow-[0_0_16px_rgba(124,92,255,0.4)]"
      />
      {tabs.map((tab) => {
        const isActive = tab.id === activeId;
        return (
          <button
            type="button"
            key={tab.id}
            ref={(node) => {
              btnRefs.current[tab.id] = node;
            }}
            onClick={() => onChange(tab.id)}
            className={`relative z-10 inline-flex items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-medium transition-colors ${
              isActive ? "text-white" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                  isActive ? "bg-white/20 text-white" : "bg-white/[0.06] text-zinc-400"
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
