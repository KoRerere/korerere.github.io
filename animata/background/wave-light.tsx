"use client";

import { useEffect, useRef } from "react";
import { mountWaveLight, type WavePalette } from "./wave-light-engine";
import "./wave-light.css";

export type WaveLightProps = {
  palette?: WavePalette;
  ringMode?: boolean;
  interactive?: boolean;
  keyboardShortcuts?: boolean;
  className?: string;
};

export default function WaveLight({
  palette = "colorful",
  ringMode = false,
  interactive = true,
  keyboardShortcuts = false,
  className,
}: WaveLightProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    return mountWaveLight(canvas, {
      palette,
      ringMode,
      interactive,
      keyboardShortcuts,
    });
  }, [palette, ringMode, interactive, keyboardShortcuts]);

  return (
    <div
      className={className ? `wave-light ${className}` : "wave-light"}
      role="img"
      aria-label="Luminous OKLab wave light and edge rim glow animation"
    >
      <canvas ref={canvasRef} className="wave-light-canvas" />
    </div>
  );
}
