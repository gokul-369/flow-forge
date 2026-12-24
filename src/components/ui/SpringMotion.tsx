"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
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
          role="dialog"
          aria-modal="true"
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
          role="dialog"
          aria-modal="true"
          style={{
            transform: style.x.to((x) => `translateX(${x}%) scale(${style.scale.get()})`),
          }}
          className={`canvas-card flex h-full w-full ${width} flex-col overflow-y-auto ${
            side === "right" ? "rounded-l-3xl border-l" : "rounded-r-3xl border-r"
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
  fullWidth = false,
}: {
  tabs: SpringTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  fullWidth?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState({ left: 4, width: 0, ready: false });

  useEffect(() => {
    const measure = () => {
      const el = btnRefs.current[activeId];
      if (el) {
        setPill({ left: el.offsetLeft, width: el.offsetWidth, ready: true });
      }
    };
    measure();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(container);
    return () => ro.disconnect();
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
      className={`canvas-card relative items-center rounded-xl p-1 ${
        fullWidth ? "flex w-full" : "inline-flex"
      }`}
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
            className={`relative z-10 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-1.5 text-xs font-medium transition-colors ${
              fullWidth ? "flex-1" : ""
            } ${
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

export interface SpringMotionConfig {
  mass?: number;
  tension?: number;
  friction?: number;
}

const DEFAULT_HEIGHT_CONFIG: SpringMotionConfig = {
  mass: 0.85,
  tension: 280,
  friction: 26,
};

/**
 * Smoothly animates container height whenever its children resize.
 * Switches to `height: auto` and `overflow: visible` at rest so non-portaled
 * dropdowns (such as CustomSelect) are never clipped.
 */
export function SpringHeight({
  children,
  className = "",
  config = DEFAULT_HEIGHT_CONFIG,
}: {
  children: ReactNode;
  className?: string;
  config?: SpringMotionConfig;
}) {
  const innerRef = useRef<HTMLDivElement | null>(null);
  const lastHeightRef = useRef<number | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  const [isSettled, setIsSettled] = useState(true);

  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;

    const measure = () => {
      const next = el.getBoundingClientRect().height;
      if (lastHeightRef.current === null) {
        lastHeightRef.current = next;
        setHeight(next);
        return;
      }
      if (Math.abs(next - lastHeightRef.current) > 0.5) {
        lastHeightRef.current = next;
        setIsSettled(false);
        setHeight(next);
      }
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const springStyle = useSpring({
    height: height ?? 0,
    immediate: height === null,
    config,
    onRest: () => setIsSettled(true),
  });

  return (
    <animated.div
      style={{
        height: isSettled || height === null ? "auto" : springStyle.height,
        overflow: isSettled || height === null ? "visible" : "hidden",
      }}
      className={className}
    >
      <div ref={innerRef}>{children}</div>
    </animated.div>
  );
}

/**
 * Smoothly expands and collapses conditional content (height + opacity) using
 * ResizeObserver + @react-spring/web. Switches to `overflow: visible` and
 * `height: auto` at rest when open so dropdowns inside are never clipped.
 */
export function SpringCollapse({
  open,
  children,
  className = "",
  innerClassName = "",
  unmountOnExit = false,
  animateOpacity = true,
  config = DEFAULT_HEIGHT_CONFIG,
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  unmountOnExit?: boolean;
  animateOpacity?: boolean;
  config?: SpringMotionConfig;
}) {
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [hasMounted, setHasMounted] = useState(false);
  const [shouldRender, setShouldRender] = useState(open || !unmountOnExit);
  const [measuredHeight, setMeasuredHeight] = useState<number>(0);
  const [settledOpen, setSettledOpen] = useState(open);

  useEffect(() => {
    if (open && !shouldRender) {
      queueMicrotask(() => setShouldRender(true));
    }
    if (!open) {
      queueMicrotask(() => setSettledOpen(false));
    }
  }, [open, shouldRender]);

  useLayoutEffect(() => {
    if (!shouldRender) return;
    const el = innerRef.current;
    if (!el) return;

    const updateHeight = () => {
      const next = el.getBoundingClientRect().height;
      setMeasuredHeight((prev) => (Math.abs(prev - next) > 0.5 ? next : prev));
    };

    updateHeight();
    const ro = new ResizeObserver(updateHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, [shouldRender]);

  useEffect(() => {
    queueMicrotask(() => setHasMounted(true));
  }, []);

  const springStyle = useSpring({
    height: open ? measuredHeight : 0,
    opacity: animateOpacity ? (open ? 1 : 0) : 1,
    immediate: !hasMounted,
    config,
    onStart: () => {
      setSettledOpen(false);
    },
    onRest: () => {
      if (open) {
        setSettledOpen(true);
      } else if (unmountOnExit) {
        setShouldRender(false);
      }
    },
  });

  if (!shouldRender) {
    return null;
  }

  const isAtRestOpen = open && settledOpen;

  return (
    <animated.div
      aria-hidden={!open}
      style={{
        height: isAtRestOpen ? "auto" : springStyle.height,
        opacity: animateOpacity ? springStyle.opacity : 1,
        overflow: isAtRestOpen ? "visible" : "hidden",
        pointerEvents: open ? "auto" : "none",
      }}
      className={className}
    >
      <div ref={innerRef} className={innerClassName}>
        {children}
      </div>
    </animated.div>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
}

export function SpringSegmentedToggle<T extends string>({
  options,
  value,
  onChange,
  className = "",
  buttonClassName = "",
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  buttonClassName?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const hasMeasuredRef = useRef(false);
  const valueRef = useRef(value);
  const lastWidthRef = useRef<number>(0);
  const [pillReady, setPillReady] = useState(false);

  const [spring, api] = useSpring(() => ({
    x: 0,
    width: 0,
    config: { mass: 0.8, tension: 320, friction: 28 },
  }));

  useLayoutEffect(() => {
    valueRef.current = value;
    const btn = btnRefs.current[value];
    if (!btn) return;
    api.start({
      x: btn.offsetLeft,
      width: btn.offsetWidth,
      immediate: !hasMeasuredRef.current,
    });
    hasMeasuredRef.current = true;
    queueMicrotask(() => setPillReady(true));
  }, [value, options.length, api]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    lastWidthRef.current = container.offsetWidth;
    const ro = new ResizeObserver(() => {
      const nextWidth = container.offsetWidth;
      if (Math.abs(nextWidth - lastWidthRef.current) < 1) return;
      lastWidthRef.current = nextWidth;
      const btn = btnRefs.current[valueRef.current];
      if (!btn) return;
      api.start({ x: btn.offsetLeft, width: btn.offsetWidth, immediate: true });
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, [api]);

  return (
    <div
      ref={containerRef}
      className={`relative inline-flex items-center gap-1 rounded-full border p-1 ${className}`}
    >
      {pillReady && (
        <animated.span
          aria-hidden="true"
          style={{
            width: spring.width,
            transform: spring.x.to((x) => `translate3d(${x}px, 0, 0)`),
          }}
          className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-[#4f46e5] shadow-sm dark:bg-[#6366f1]"
        />
      )}
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              btnRefs.current[opt.value] = el;
            }}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`relative z-10 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 ${
              active
                ? "text-white"
                : "text-[#52525b] hover:text-[#18181b] dark:text-[#a1a1aa] dark:hover:text-[#f4f4f5]"
            } ${buttonClassName}`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
