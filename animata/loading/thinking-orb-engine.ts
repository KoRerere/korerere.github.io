export interface ThinkingOrbOptions {
  size?: number;
  radiusRatio?: number;
  dotColor?: string;
}

interface SpherePoint {
  x0: number;
  y0: number;
  z0: number;
  ringParity: number;
}

interface ProjectedPoint {
  sx: number;
  sy: number;
  z: number;
  depth: number;
}

const RINGS = [
  { lat: -72, count: 6 },
  { lat: -52, count: 11 },
  { lat: -34, count: 15 },
  { lat: -17, count: 18 },
  { lat: 0, count: 19 },
  { lat: 17, count: 18 },
  { lat: 34, count: 15 },
  { lat: 52, count: 11 },
  { lat: 72, count: 6 },
] as const;

const HALF_PI = Math.PI * 0.5;
const TWO_PI = Math.PI * 2;

function createLatitudinalSphere(): SpherePoint[] {
  const pts: SpherePoint[] = [];
  RINGS.forEach((ring, ringIdx) => {
    const phi = (ring.lat * Math.PI) / 180;
    const y = Math.sin(phi);
    const r = Math.cos(phi);
    const offset = ringIdx % 2 === 0 ? 0 : Math.PI / ring.count;
    const ringParity = ringIdx % 2 === 0 ? 0.55 : -0.55;
    for (let i = 0; i < ring.count; i++) {
      const theta = (i / ring.count) * TWO_PI + offset;
      pts.push({ x0: r * Math.cos(theta), y0: y, z0: r * Math.sin(theta), ringParity });
    }
  });
  return pts;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 * 0.5;
}

function easeInOutQuart(t: number): number {
  return t < 0.5 ? 8 * t * t * t * t : 1 - (-2 * t + 2) ** 4 * 0.5;
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function readComputedRgb(el: HTMLElement): string {
  const match = getComputedStyle(el).color.match(/\d+/g);
  if (match && match.length >= 3) {
    return `${match[0]}, ${match[1]}, ${match[2]}`;
  }
  return "255, 255, 255";
}

export function mountThinkingOrb(
  canvas: HTMLCanvasElement,
  options: ThinkingOrbOptions = {},
): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const size = options.size ?? 120;
  const radiusRatio = options.radiusRatio ?? 0.43;
  const dotScale = size / 56;
  let dotColor = options.dotColor ?? readComputedRgb(canvas);
  const points = createLatitudinalSphere();
  const count = points.length;

  // Pre-allocate projection buffer to avoid per-frame GC churn.
  const projected: ProjectedPoint[] = Array.from({ length: count }, () => ({
    sx: 0,
    sy: 0,
    z: 0,
    depth: 0,
  }));

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(size * dpr);
  canvas.height = Math.round(size * dpr);
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const cx = size * 0.5;
  const cy = size * 0.5;
  const radius = size * radiusRatio;
  const fov = 3.2;

  const render = (t: number) => {
    const ct = t % 4.2;
    const p1 = easeInOutCubic(clamp01((ct - 0.35) / 0.8));
    const p2 = easeInOutCubic(clamp01((ct - 1.15) / 0.8));
    const p3 = easeInOutCubic(clamp01((ct - 1.95) / 0.8));
    const solve = easeInOutQuart(clamp01((ct - 2.75) / 1.0));
    const inDeform = ct >= 0.35 && ct < 3.75;

    const rotYAngle = t * 0.9;
    const cosY = Math.cos(rotYAngle);
    const sinY = Math.sin(rotYAngle);

    const rotXAngle = 0.24 + Math.sin(t * 0.95) * 0.09;
    const cosX = Math.cos(rotXAngle);
    const sinX = Math.sin(rotXAngle);

    for (let i = 0; i < count; i++) {
      const pt = points[i];
      let x = pt.x0;
      let y = pt.y0;
      let z = pt.z0;

      if (inDeform) {
        const yTwist = p1 * (pt.y0 * 1.45 + pt.ringParity);
        const ctY = Math.cos(yTwist);
        const stY = Math.sin(yTwist);
        const nx1 = x * ctY + z * stY;
        const nz1 = -x * stY + z * ctY;
        x = nx1;
        z = nz1;

        if (p2 > 0) {
          const bandX = x > 0.32 ? 1 : x < -0.32 ? -1 : 0;
          if (bandX !== 0) {
            const ax = p2 * bandX * HALF_PI;
            const cx2 = Math.cos(ax);
            const sx2 = Math.sin(ax);
            const ny2 = y * cx2 - z * sx2;
            const nz2 = y * sx2 + z * cx2;
            y = ny2;
            z = nz2;
          }
        }

        if (p3 > 0) {
          const bandZ = z > 0.32 ? 1 : z < -0.32 ? -1 : 0;
          if (bandZ !== 0) {
            const az = p3 * bandZ * HALF_PI;
            const cz3 = Math.cos(az);
            const sz3 = Math.sin(az);
            const nx3 = x * cz3 - y * sz3;
            const ny3 = x * sz3 + y * cz3;
            x = nx3;
            y = ny3;
          }
        }

        if (solve > 0) {
          const inv = 1 - solve;
          const lx = x * inv + pt.x0 * solve;
          const ly = y * inv + pt.y0 * solve;
          const lz = z * inv + pt.z0 * solve;
          const invLen = 1 / (Math.hypot(lx, ly, lz) || 1);
          x = lx * invLen;
          y = ly * invLen;
          z = lz * invLen;
        }
      }

      const gx = x * cosY + z * sinY;
      const gz1 = -x * sinY + z * cosY;
      const gy = y * cosX - gz1 * sinX;
      const gz = y * sinX + gz1 * cosX;

      const scale = fov / (fov - gz);
      const slot = projected[i];
      slot.sx = cx + gx * radius * scale;
      slot.sy = cy + gy * radius * scale;
      slot.z = gz;
      slot.depth = (gz + 1) * 0.5;
    }

    projected.sort((a, b) => a.z - b.z);

    ctx.clearRect(0, 0, size, size);
    for (let i = 0; i < count; i++) {
      const d = projected[i];
      const alpha = 0.14 + 0.86 * d.depth ** 1.55;
      const r = (0.52 + 0.72 * d.depth ** 1.25) * dotScale;
      ctx.beginPath();
      ctx.arc(d.sx, d.sy, r, 0, TWO_PI);
      ctx.fillStyle = `rgba(${dotColor}, ${alpha.toFixed(3)})`;
      ctx.fill();
    }
  };

  let themeObserver: MutationObserver | null = null;
  if (!options.dotColor) {
    themeObserver = new MutationObserver(() => {
      dotColor = readComputedRgb(canvas);
      if (reducedMotion) render(0);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  render(0);

  if (reducedMotion) {
    return () => {
      themeObserver?.disconnect();
    };
  }

  let rafId = 0;
  let elapsed = 0;
  let lastTime = 0;
  let isVisible = true;
  let isDocumentVisible = !document.hidden;

  const tick = (now: number) => {
    if (!isVisible || !isDocumentVisible) {
      rafId = 0;
      lastTime = 0;
      return;
    }
    if (!lastTime) lastTime = now;
    elapsed += Math.min((now - lastTime) / 1000, 0.25);
    lastTime = now;
    render(elapsed);
    rafId = requestAnimationFrame(tick);
  };

  const syncLoop = () => {
    if (isVisible && isDocumentVisible) {
      if (!rafId) {
        lastTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
      lastTime = 0;
    }
  };

  const observer = new IntersectionObserver(
    ([entry]) => {
      isVisible = entry.isIntersecting;
      syncLoop();
    },
    { threshold: 0.01 },
  );
  observer.observe(canvas);

  const onVisibilityChange = () => {
    isDocumentVisible = !document.hidden;
    syncLoop();
  };
  document.addEventListener("visibilitychange", onVisibilityChange);

  syncLoop();

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    observer.disconnect();
    themeObserver?.disconnect();
    document.removeEventListener("visibilitychange", onVisibilityChange);
  };
}
