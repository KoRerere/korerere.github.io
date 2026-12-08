"use client";

import { useEffect, useRef } from "react";
import { mountThinkingOrb } from "./thinking-orb-engine";
import "./thinking-orb.css";

export type ThinkingOrbProps = {
  size?: number;
  dotColor?: string;
  className?: string;
};

export default function ThinkingOrb({ size = 120, dotColor, className }: ThinkingOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    return mountThinkingOrb(canvas, { size, dotColor });
  }, [size, dotColor]);

  return (
    <div
      className={className ? `thinking-orb ${className}` : "thinking-orb"}
      role="img"
      aria-label="Animated 3D dotted sphere"
    >
      <canvas ref={canvasRef} className="thinking-orb-canvas" />
    </div>
  );
}
