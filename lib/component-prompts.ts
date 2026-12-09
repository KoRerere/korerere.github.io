export const promptTargets = {
  Codex:
    "Inspect the repository first, reuse existing components and theme tokens, then implement and verify the result in the project.",
  "Claude Code":
    "Inspect the repository conventions and relevant files, make a focused change, and run the project's checks.",
  Cursor:
    "Use the open workspace as context. Locate the right component and stylesheet, implement the effect, and verify the preview.",
  Replit:
    "Create a runnable preview using the existing stack. If there is no app, use a minimal browser-based demo.",
  Lovable:
    "Build the preview as a reusable React component and use the existing design tokens and responsive layout.",
  "Bolt.new":
    "Use the existing project stack and make the implementation runnable in the browser preview.",
  "v0 by Vercel":
    "Build a reusable React component for the existing Next.js project and integrate its theme tokens and responsive styles.",
} as const;

export type PromptTarget = keyof typeof promptTargets;

type MotionNotes = {
  keywords: string[];
  details: string[];
  variants?: Record<string, readonly [string, string]>;
};

const motionNotes: Record<string, MotionNotes> = {
  "text/platform-rotation": {
    keywords: ["Icon + word rotation", "Staggered letters", "Blur crossfade", "Centered layout"],
    details: [
      "Alternate ChatGPT and Codex as icon-and-word pairs. Center each pair independently so the shorter label remains centered, and keep the stage height stable.",
      "Use Inter at weight 600, tight tracking around -0.039em, and an icon box about 1.21 times the font size. Use responsive sizing.",
      "Crossfade the icons and stagger characters by roughly 45 ms. Let outgoing characters drift down with blur and scale while incoming characters rise into focus.",
      "Loop the two states over roughly five seconds. Under reduced motion, show the first pair as a static row.",
    ],
  },
  "loading/pixel-orbit": {
    keywords: ["Pixel sphere", "SVG tiles", "Staggered pulse", "Continuous loop"],
    details: [
      "Construct a globe silhouette from twelve small, skewed SVG quadrilaterals, leaving gaps between them. Center an English status label beneath it.",
      "Use soft gray (#646870) on a light surface and a pale theme foreground on a dark surface.",
      "Easing should be continuous at the loop boundary. Keep the tile layout static in reduced-motion mode.",
    ],
    variants: {
      thinking: [
        "Brightness wave",
        "Send a soft opacity and scale wave across neighboring tiles, roughly 1.45 seconds per loop.",
      ],
      searching: [
        "Scanning highlight",
        "Sweep a bright highlight across a dim, persistent sphere in a roughly 1.25-second loop.",
      ],
      exploring: [
        "Tile rotation",
        "Stagger subtle tile rotations while the tiles grow and return to rest.",
      ],
      deciding: [
        "Coordinated pulse",
        "Use a near-synchronized swell, a short hold, and a smooth release.",
      ],
      generating: [
        "Spring-like build",
        "Bring tiles into prominence with a small scale overshoot and a gentle return.",
      ],
      extracting: [
        "Radial contraction",
        "Scale tiles toward and away from the center of the sphere rather than their individual centers.",
      ],
      accelerating: [
        "Fast scan",
        "Use the scanning highlight with a shorter, roughly 0.8-second cycle and tighter stagger.",
      ],
      defining: [
        "Skew settles",
        "Ease tile skew and scale into the fully formed sphere before repeating.",
      ],
    },
  },
  "loading/status-pills": {
    keywords: ["Status pill", "Animated dot pattern", "Light + dark", "CSS loop"],
    details: [
      "Keep the icon on the left and the status label vertically centered in a compact, rounded pill.",
      "Keep the pill width steady as its contents animate. Use restrained surface and foreground tokens for light and dark themes.",
      "Stagger brightness and size between dots. Freeze the graphic and keep the status label readable when reduced motion is enabled.",
    ],
    variants: {
      "thinking-a": [
        "Amber matrix",
        "Use a 6×6 amber square grid and move a gentle diagonal pulse across it.",
      ],
      "translating-a": [
        "Translation crossfade",
        "Use an amber LED matrix. Cycle the label through English, Japanese, Russian, and French with a short vertical fade and no width shift.",
      ],
      "syncing-a": [
        "Mirrored pulse",
        "Pulse the amber matrix from the center across paired columns in a roughly 1.3-second loop.",
      ],
      "uploading-a": [
        "Upload percentage",
        "Sweep a warm square matrix upward and show a tabular 0–100% count on the right. Pause briefly at 100% before restarting the demo.",
      ],
      "thinking-b": [
        "Dotted orbit",
        "Trace a soft pulse around a gray dotted orbit beside the monospaced Thinking… label.",
      ],
      "translating-b": [
        "Monospaced status",
        "Use a gray dotted orbit with a slower sweep beside the stable monospaced Translating… label.",
      ],
      "syncing-b": [
        "Quick orbit",
        "Use a tighter, quicker gray highlight around the dotted orbit beside the monospaced Syncing… label.",
      ],
      "uploading-b": [
        "Quiet progress indicator",
        "Use a gray dotted orbit beside the monospaced Uploading… label.",
      ],
    },
  },
  "loading/thinking-orb": {
    keywords: [
      "3D dotted sphere",
      "Rubik's slice turns",
      "2D Canvas",
      "Light + dark",
      "Reduced motion",
    ],
    details: [
      "Render a standalone 2D canvas 3D dotted orb (default 120×120) with no background container or text.",
      "Construct the orb from 7 latitudinal rings with 4-fold symmetry (counts 8, 12, 16, 16, 16, 12, 8 = 88 points) projected with perspective (fov 3.2) and sorted back-to-front by Z depth, scaling dot alpha and radius by depth.",
      "Animate a 4.56-second Rubik's-sphere cycle: hold the aligned globe for 0.72s while spinning smoothly (1.15 rad/s Y, -0.3 rad X tilt), execute 8 crisp 0.20s 90° slice turns across X/Y/Z hemispheres and center bands (quartic ease-in-out with 0.04s beats), then play the exact 8 inverse turns in reverse so every dot snaps back cleanly onto the solved grid.",
      "Adapt dot color automatically to light (#18181b) and dark (#ffffff) themes, pause offscreen via IntersectionObserver, and render a single static sphere frame under prefers-reduced-motion.",
    ],
  },
  "background/wave-light": {
    keywords: [
      "WebGL2 shader",
      "OKLab gradient",
      "Edge rim glow",
      "Sparkle particles",
      "Click to launch",
    ],
    details: [
      "Render a full-bleed WebGL2 canvas on a deep dark backdrop (#0d0d0f) using two premultiplied-alpha passes: a full-screen luminous wave + edge rim fragment shader and an additive point-sprite sparkle particle pass.",
      "Model wave kinematics with a ~0.45 s anticipation inhale, a ~2.35 s cubic-bezier (0.22, 1, 0.36, 1) outward expansion with a sine-bent wavefront, a soft trailing rim fade, and a crisp specular hairline that lingers briefly before clearing, looping after a ~0.6 s pause.",
      "Interpolate all wave and rim colors in OKLab space with blue-noise/interleaved-gradient dithering to prevent banding. Support five palettes (colorful, green, ocean, sunset, mono) with chromatic ahead/behind tint shifts and a bright near-white core crest.",
      "Trace a continuous superellipse rounded-rect perimeter (corner radius ~32) so the edge rim glows unevenly via seven drifting Gaussian lumps and a subtle shimmer pulse.",
      "Emit ~72 golden-ratio distributed sparkle particles that gather during anticipation, then drift outward with lateral sine sway and twinkling alpha.",
      "Allow clicking anywhere to launch a wave from that point (sweeping vertical wave near the bottom edge, radial ring wave elsewhere), plus optional keyboard shortcuts (1–5 for palettes, M for mode, Space to re-trigger). Under prefers-reduced-motion, render a single calm static frame.",
    ],
  },
};

export function variantLabel(value: string) {
  return value
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function getComponentPrompt({
  slug,
  title,
  description,
  variant,
  target,
}: {
  slug: string;
  title: string;
  description: string;
  variant: string;
  target: PromptTarget;
}) {
  const notes = motionNotes[slug];
  const selected = notes?.variants?.[variant];
  const variants = Object.keys(notes?.variants ?? {});
  const keywords = [...(notes?.keywords ?? ["Reusable component", "Responsive", "Reduced motion"])];
  if (selected) keywords.push(selected[0]);
  const scope = selected
    ? [`Implement only the ${variantLabel(variant)} state. ${selected[1]}`]
    : variants.map((entry) => {
        const detail = notes.variants?.[entry]?.[1];
        return `${variantLabel(entry)}: ${detail}`;
      });

  const prompt = [
    `Implement ${title}${selected ? ` — ${variantLabel(variant)}` : ""} in my project.`,
    ...(description ? [description] : []),
    "",
    `Keywords: ${keywords.join(", ")}.`,
    "",
    "Design and motion requirements:",
    ...[
      ...(notes?.details ?? [
        "Match the supplied preview and include a stable reduced-motion state.",
      ]),
      ...(variants.length && !selected
        ? [`Show all ${variants.length} states at once in a compact gallery.`]
        : []),
      ...scope,
    ].map((requirement) => `- ${requirement}`),
    "",
    promptTargets[target],
  ].join("\n");

  return { keywords, prompt, variants };
}
