"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Copies the page URL; the link is the point of this page, so make the result obvious. */
export function ShareButton() {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const share = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setStatus("copied");
    } catch {
      // Older or permission-limited browsers: leave the URL selected so it can be copied by hand.
      setStatus("failed");
    }
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus("idle"), 1800);
  }, []);

  return (
    <button type="button" className="labs-bar__button" onClick={share}>
      {status === "copied" ? "已复制" : status === "failed" ? "请手动复制地址" : "复制链接"}
      <span className="labs-bar__live" role="status" aria-live="polite">
        {status === "copied" ? "链接已复制到剪贴板" : ""}
      </span>
    </button>
  );
}
