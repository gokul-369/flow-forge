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
    from: { opacity: 0, scale: 0.94, y: 12 },
    enter: { opacity: 1, scale: 1, y: 0 },
    leave: { opacity: 0, scale: 0.95, y: 8 },
    config: { tension: 380, friction: 26 },
  });

  return transitions((style, item) =>
    item ? (
      <animated.div
        style={{ opacity: style.opacity }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-4"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <animated.div
          style={{
            transform: style.scale.to((s) => `scale(${s}) translateY(${style.y.get()}px)`),
          }}
          className={`w-full ${maxWidth} rounded-2xl border border-[#E4E2DA] bg-white p-6 shadow-2xl`}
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
        } bg-zinc-950/25`}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <animated.div
          style={{
            transform: style.x.to((x) => `translateX(${x}%)`),
          }}
          className={`flex h-full w-full ${width} flex-col overflow-y-auto ${
            side === "right" ? "border-l" : "border-r"
          } border-[#E4E2DA] bg-white p-6 shadow-2xl`}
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
      className="relative inline-flex items-center rounded-xl border border-[#E4E2DA] bg-white p-1 shadow-xs"
    >
      <animated.div
        style={pillSpring}
        className="pointer-events-none absolute top-1 bottom-1 rounded-lg bg-zinc-900"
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
              isActive ? "text-white" : "text-zinc-500 hover:text-zinc-900"
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                  isActive ? "bg-white/20 text-white" : "bg-zinc-100 text-zinc-600"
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
