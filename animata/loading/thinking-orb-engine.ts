export interface ThinkingOrbOptions {
  size?: number;
  radiusRatio?: number;
  dotColor?: string;
}

interface SpherePoint {
  x0: number;
  y0: number;
  z0: number;
}

interface ProjectedPoint {
  sx: number;
  sy: number;
  z: number;
  depth: number;
}

type Axis = "x" | "y" | "z";

interface SliceMove {
  axis: Axis;
  /** 1: coord > threshold, -1: coord < -threshold, 0: |coord| <= threshold */
  side: -1 | 0 | 1;
  threshold: number;
  angle: number;
}

const RINGS = [
  { lat: -68, count: 8 },
  { lat: -46, count: 12 },
  { lat: -23, count: 16 },
  { lat: 0, count: 16 },
  { lat: 23, count: 16 },
  { lat: 46, count: 12 },
  { lat: 68, count: 8 },
] as const;

const HALF_PI = Math.PI * 0.5;
const TWO_PI = Math.PI * 2;

// 8 discrete 90° slice turns, followed by their exact inverses in reverse order.
// Because rotating around an axis preserves that axis's coordinate, reversing the
// sequence guarantees every dot snaps back to the exact solved lat/lon grid.
const SCRAMBLE_MOVES: readonly SliceMove[] = [
  { axis: "y", side: 1, threshold: 0.14, angle: HALF_PI },
  { axis: "x", side: 1, threshold: 0.14, angle: -HALF_PI },
  { axis: "z", side: -1, threshold: 0.14, angle: HALF_PI },
  { axis: "y", side: 0, threshold: 0.36, angle: -HALF_PI },
  { axis: "x", side: -1, threshold: 0.14, angle: HALF_PI },
  { axis: "z", side: 1, threshold: 0.14, angle: -HALF_PI },
  { axis: "y", side: -1, threshold: 0.14, angle: HALF_PI },
  { axis: "x", side: 0, threshold: 0.36, angle: HALF_PI },
];

const ALL_MOVES: readonly SliceMove[] = [
  ...SCRAMBLE_MOVES,
  ...[...SCRAMBLE_MOVES].reverse().map((m) => ({ ...m, angle: -m.angle })),
];

// Cadence measured from reference video:
// ~0.72s calm solved spin, then crisp ~0.20s slice turns with ~0.04s beats.
const HOLD_DURATION = 0.72;
const MOVE_ACTIVE = 0.2;
const MOVE_PAUSE = 0.04;
const MOVE_STEP = MOVE_ACTIVE + MOVE_PAUSE;
const CYCLE_DURATION = HOLD_DURATION + ALL_MOVES.length * MOVE_STEP;

function createLatitudinalSphere(): SpherePoint[] {
  const pts: SpherePoint[] = [];
  for (const ring of RINGS) {
    const phi = (ring.lat * Math.PI) / 180;
    const y = Math.sin(phi);
    const r = Math.cos(phi);
    for (let i = 0; i < ring.count; i++) {
      const theta = (i / ring.count) * TWO_PI;
      pts.push({ x0: r * Math.cos(theta), y0: y, z0: r * Math.sin(theta) });
    }
  }
  return pts;
}

function easeInOutQuart(t: number): number {
  return t < 0.5 ? 8 * t * t * t * t : 1 - (-2 * t + 2) ** 4 * 0.5;
}

function matchesSlice(coord: number, side: -1 | 0 | 1, threshold: number): boolean {
  if (side === 1) return coord > threshold;
  if (side === -1) return coord < -threshold;
  return Math.abs(coord) <= threshold;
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
    const ct = t % CYCLE_DURATION;
    let completedMoves = 0;
    let activeMoveIndex = -1;
    let activeProgress = 0;

    if (ct >= HOLD_DURATION) {
      const moveTime = ct - HOLD_DURATION;
      const idx = Math.floor(moveTime / MOVE_STEP);
      completedMoves = Math.min(idx, ALL_MOVES.length);
      if (idx < ALL_MOVES.length) {
        const local = moveTime - idx * MOVE_STEP;
        if (local < MOVE_ACTIVE) {
          activeMoveIndex = idx;
          activeProgress = easeInOutQuart(local / MOVE_ACTIVE);
        } else {
          completedMoves = idx + 1;
        }
      }
    }

    // Continuous smooth global spin matching reference (~1.15 rad/s Y, gentle downward-facing tilt).
    const rotYAngle = t * 1.15;
    const cosY = Math.cos(rotYAngle);
    const sinY = Math.sin(rotYAngle);

    const rotXAngle = -0.3 + Math.sin(t * 0.8) * 0.05;
    const cosX = Math.cos(rotXAngle);
    const sinX = Math.sin(rotXAngle);

    const activeMove = activeMoveIndex >= 0 ? ALL_MOVES[activeMoveIndex] : null;
    const activeAngle = activeMove ? activeMove.angle * activeProgress : 0;
    const activeCos = activeMove ? Math.cos(activeAngle) : 1;
    const activeSin = activeMove ? Math.sin(activeAngle) : 0;

    for (let i = 0; i < count; i++) {
      const pt = points[i];
      let x = pt.x0;
      let y = pt.y0;
      let z = pt.z0;

      // Apply all completed 90° turns (exact cos=0, sin=±1).
      for (let m = 0; m < completedMoves; m++) {
        const move = ALL_MOVES[m];
        const coord = move.axis === "x" ? x : move.axis === "y" ? y : z;
        if (!matchesSlice(coord, move.side, move.threshold)) continue;
        const s = move.angle > 0 ? 1 : -1;
        if (move.axis === "x") {
          const ny = -z * s;
          const nz = y * s;
          y = ny;
          z = nz;
        } else if (move.axis === "y") {
          const nx = z * s;
          const nz = -x * s;
          x = nx;
          z = nz;
        } else {
          const nx = -y * s;
          const ny = x * s;
          x = nx;
          y = ny;
        }
      }

      // Apply current in-flight snappy slice turn.
      if (activeMove) {
        const coord = activeMove.axis === "x" ? x : activeMove.axis === "y" ? y : z;
        if (matchesSlice(coord, activeMove.side, activeMove.threshold)) {
          if (activeMove.axis === "x") {
            const ny = y * activeCos - z * activeSin;
            const nz = y * activeSin + z * activeCos;
            y = ny;
            z = nz;
          } else if (activeMove.axis === "y") {
            const nx = x * activeCos + z * activeSin;
            const nz = -x * activeSin + z * activeCos;
            x = nx;
            z = nz;
          } else {
            const nx = x * activeCos - y * activeSin;
            const ny = x * activeSin + y * activeCos;
            x = nx;
            y = ny;
          }
        }
      }

      // Global Y rotation + X tilt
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
      const alpha = 0.16 + 0.84 * d.depth ** 1.5;
      const r = (0.58 + 0.74 * d.depth ** 1.25) * dotScale;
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
