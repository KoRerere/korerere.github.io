"use client";

import { useEffect, useState } from "react";

const TICKS = 22;

/**
 * The native page scrollbar is hidden; this slim segmented rail mirrors progress down the
 * right edge. One tick is foreground, the rest sit in the muted color.
 */
export function PageScrollbar() {
  const [state, setState] = useState({ visible: false, active: 0 });

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const root = document.documentElement;
      const max = root.scrollHeight - window.innerHeight;
      const progress = max > 1 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      const next = {
        visible: max > 1,
        active: Math.round(progress * (TICKS - 1)),
      };
      setState((current) =>
        current.visible === next.visible && current.active === next.active ? current : next,
      );
    };
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(update);
    };

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(document.documentElement);
    observer.observe(document.body);
    update();

    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  if (!state.visible) return null;

  const jump = (index: number) => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: (index / (TICKS - 1)) * max, behavior: "auto" });
  };

  return (
    <nav className="page-scrollbar" aria-label="Page scroll">
      {Array.from({ length: TICKS }, (_, index) => (
        <button
          key={index}
          type="button"
          onClick={() => jump(index)}
          aria-label={`Scroll to ${Math.round((index / (TICKS - 1)) * 100)} percent`}
        >
          <span data-active={index === state.active ? "" : undefined} />
        </button>
      ))}
    </nav>
  );
}
