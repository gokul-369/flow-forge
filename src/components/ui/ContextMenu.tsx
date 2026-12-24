"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { animated, useSpring } from "@react-spring/web";

export interface ContextMenuItem {
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  onClick: () => void;
}

interface ContextMenuProps {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
}

export function ContextMenu({ x, y, items, onClose }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  const spring = useSpring({
    from: { opacity: 0, scale: 0.92, y: -4 },
    to: { opacity: 1, scale: 1, y: 0 },
    config: { tension: 380, friction: 26 },
  });

  useEffect(() => {
    function handleDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("mousedown", handleDown);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleDown);
      document.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  return (
    <animated.div
      ref={ref}
      style={{
        top: y,
        left: x,
        opacity: spring.opacity,
        transform: spring.scale.to((s) => `scale(${s}) translateY(${spring.y.get()}px)`),
      }}
      className="canvas-card fixed z-50 min-w-[180px] rounded-xl p-1.5 shadow-xl"
    >
      {items.map((item) => (
        <button
          type="button"
          key={item.label}
          onClick={() => {
            item.onClick();
            onClose();
          }}
          className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
            item.danger
              ? "text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/15"
              : "text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-200 dark:hover:bg-white/[0.06] dark:hover:text-white"
          }`}
        >
          {item.icon}
          <span>{item.label}</span>
        </button>
      ))}
    </animated.div>
  );
}
