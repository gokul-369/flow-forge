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
    from: { opacity: 0, y: 12 },
    to: { opacity: 1, y: 0 },
    delay,
    config: { mass: 0.9, tension: 260, friction: 24 },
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
    from: { opacity: 0, scale: 0.86, y: 18, radius: 28 },
    enter: { opacity: 1, scale: 1, y: 0, radius: 16 },
    leave: { opacity: 0, scale: 0.9, y: 12, radius: 24 },
    config: { mass: 0.9, tension: 260, friction: 22 },
  });

  return transitions((style, item) =>
    item ? (
      <animated.div
        style={{ opacity: style.opacity }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 dark:bg-black/65"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <animated.div
          style={{
            borderRadius: style.radius.to((r) => `${r}px`),
            transform: style.scale.to((s) => `scale(${s}) translateY(${style.y.get()}px)`),
          }}
          className={`canvas-card w-full ${maxWidth} p-6 shadow-2xl`}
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
    from: { opacity: 0, x: offset, scale: 0.96 },
    enter: { opacity: 1, x: 0, scale: 1 },
    leave: { opacity: 0, x: offset, scale: 0.97 },
    config: { mass: 0.9, tension: 260, friction: 25 },
  });

  return transitions((style, item) =>
    item ? (
      <animated.div
        style={{ opacity: style.opacity }}
        className={`fixed inset-0 z-50 flex ${
          side === "right" ? "justify-end" : "justify-start"
        } bg-zinc-950/30 dark:bg-black/55`}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <animated.div
          style={{
            transform: style.x.to((x) => `translateX(${x}%) scale(${style.scale.get()})`),
          }}
          className={`canvas-card flex h-full w-full ${width} flex-col overflow-y-auto ${
            side === "right" ? "border-l" : "border-r"
          } p-6 shadow-2xl`}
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
    config: { tension: 320, friction: 26 },
  });

  return (
    <div
      ref={containerRef}
      className="canvas-card relative inline-flex items-center rounded-xl p-1"
    >
      <animated.div
        style={pillSpring}
        className="pointer-events-none absolute top-1 bottom-1 rounded-lg bg-indigo-600 shadow-xs"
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
              isActive
                ? "text-white"
                : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                  isActive
                    ? "bg-white/20 text-white"
                    : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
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
