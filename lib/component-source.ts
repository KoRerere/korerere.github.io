import { readFile } from "node:fs/promises";
import { extname, join, posix } from "node:path";
import { getPixelOrbitExamples } from "./pixel-orbit-source";
import { getStatusPillExamples } from "./status-pills-source";

export type ComponentSourceLanguage = "tsx" | "ts" | "jsx" | "js" | "css" | "json" | "html" | "vue";

export const sourceImplementations = ["React", "Vue", "Vanilla"] as const;
export type SourceImplementation = (typeof sourceImplementations)[number];

export type ComponentSourceFile = {
  implementation: SourceImplementation;
  variant?: string;
  /** Repo-relative path, e.g. `animata/card/card-stack.tsx`. */
  path: string;
  /** The file name alone, for the code header and file tabs. */
  name: string;
  language: ComponentSourceLanguage;
  lines: number;
  code: string;
};

const languageByExtension: Record<string, ComponentSourceLanguage> = {
  ".tsx": "tsx",
  ".ts": "ts",
  ".jsx": "jsx",
  ".js": "js",
  ".css": "css",
  ".json": "json",
  ".html": "html",
  ".vue": "vue",
};

/** The modal is a quick look, not a second installation page. Keep the bundle short. */
const MAX_FILES = 8;
const MAX_BYTES = 160_000;

/** Can this path be served as component source? Only the component and its helpers. */
function isSourcePath(path: string) {
  return (
    (path.startsWith("animata/") || path.startsWith("hooks/")) && !path.split("/").includes("..")
  );
}

function languageFor(path: string) {
  return languageByExtension[extname(path).toLowerCase()];
}

async function loadCandidate(path: string) {
  if (!isSourcePath(path)) return null;
  if (!languageFor(path)) return null;
  try {
    const code = await readFile(join(process.cwd(), path), "utf8");
    if (!code || code.length > MAX_BYTES) return null;
    return { path, code };
  } catch {
    return null;
  }
}

/** Resolve an import written without an extension the way the bundler would. */
async function resolveFile(path: string) {
  const normalized = posix.normalize(path);
  if (!isSourcePath(normalized)) return null;
  if (extname(normalized)) return loadCandidate(normalized);
  for (const extension of [".tsx", ".ts", ".jsx", ".js"]) {
    const loaded = await loadCandidate(`${normalized}${extension}`);
    if (loaded) return loaded;
  }
  for (const extension of [".tsx", ".ts"]) {
    const loaded = await loadCandidate(`${normalized}/index${extension}`);
    if (loaded) return loaded;
  }
  return null;
}

/** Collect static and dynamic imports, plus CSS `@import`. */
function importsIn(source: string) {
  const specifiers = new Set<string>();
  const patterns = [
    /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?["']([^"']+)["']/g,
    /import\s*\(\s*["']([^"']+)["']\s*\)/g,
    /@import\s+(?:url\()?\s*["']([^"']+)["']/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) specifiers.add(match[1]);
  }
  return [...specifiers];
}

/**
 * The files behind one component: its source, co-located stylesheet, and the hooks it imports.
 * Dependencies from `components/ui` and `lib` are intentionally left out; they are the site's
 * foundation, not this component's architecture.
 */
/** The docs list the real files, which do not always share the demo's slug. */
async function sourceRefsFromDoc(slug: string) {
  try {
    const doc = await readFile(join(process.cwd(), "content", "docs", `${slug}.mdx`), "utf8");
    return [...doc.matchAll(/file=<rootDir>\/(animata\/[^\s`]+)/g)].map((match) => match[1]);
  } catch {
    return [];
  }
}

export async function getComponentSource(slug: string): Promise<ComponentSourceFile[] | null> {
  if (!/^[a-z0-9-]+\/[a-z0-9-]+$/i.test(slug)) return null;
  const name = slug.split("/").at(-1) ?? "";
  const refs = await sourceRefsFromDoc(slug);
  const primaryRef =
    refs.find((ref) => ref.endsWith(`/${name}.tsx`) || ref.endsWith(`/${name}.ts`)) ??
    refs.find((ref) => ref.startsWith("animata/"));
  const primary =
    (primaryRef ? await loadCandidate(primaryRef) : null) ?? (await resolveFile(`animata/${slug}`));
  if (!primary) return null;

  const files: ComponentSourceFile[] = [];
  const seen = new Set<string>();
  const queue = [primary];
  // Files the installation guide lists are part of the component even when it does not import
  // them directly, such as a stylesheet or a shared helper.
  for (const ref of refs) {
    if (ref === primary.path || seen.has(ref)) continue;
    const loaded = await loadCandidate(ref);
    if (loaded) queue.push(loaded);
  }
  const primaryDirectory = posix.dirname(primary.path);

  while (queue.length && files.length < MAX_FILES) {
    const current = queue.shift();
    if (!current || seen.has(current.path)) continue;
    seen.add(current.path);
    const language = languageFor(current.path);
    if (!language) continue;
    files.push({
      implementation: "React",
      path: current.path,
      name: posix.basename(current.path),
      language,
      lines: current.code.split("\n").length,
      code: current.code,
    });

    for (const specifier of importsIn(current.code)) {
      let target: string | null = null;
      if (specifier.startsWith(".")) {
        target = posix.normalize(posix.join(posix.dirname(current.path), specifier));
      } else if (specifier.startsWith("@/hooks/")) {
        target = `hooks/${specifier.slice("@/hooks/".length)}`;
      } else if (specifier.startsWith("@/animata/")) {
        const candidate = `animata/${specifier.slice("@/animata/".length)}`;
        // Shared files in the same category are part of the component; other categories are not.
        if (posix.dirname(candidate) === primaryDirectory) target = candidate;
      }
      if (!target) continue;
      const loaded = await resolveFile(target);
      if (loaded && !seen.has(loaded.path)) queue.push(loaded);
    }
  }

  if (slug === "loading/pixel-orbit") {
    const stylesheet = files.find((file) => file.name === "pixel-orbit.css");
    return stylesheet ? [...files, ...getPixelOrbitExamples(stylesheet.code)] : files;
  }
  if (slug === "loading/status-pills") {
    const stylesheet = files.find((file) => file.name === "status-pills.css");
    return stylesheet ? [...files, ...getStatusPillExamples(stylesheet.code)] : files;
  }
  if (slug === "loading/thinking-orb") {
    const exampleFiles = [
      {
        implementation: "Vue",
        paths: [
          "animata/loading/thinking-orb-examples/vue/ThinkingOrb.vue",
          "animata/loading/thinking-orb-engine.ts",
          "animata/loading/thinking-orb.css",
        ],
      },
      {
        implementation: "Vanilla",
        paths: ["animata/loading/thinking-orb-examples/vanilla/index.html"],
      },
    ] as const;

    for (const { implementation, paths } of exampleFiles) {
      const sources = await Promise.all(paths.map((path) => loadCandidate(path)));
      for (const source of sources) {
        if (!source) continue;
        const language = languageFor(source.path);
        if (!language) continue;
        files.push({
          ...source,
          implementation,
          name: posix.basename(source.path),
          language,
          lines: source.code.split("\n").length,
        });
      }
    }
    return files;
  }
  if (slug === "background/wave-light") {
    const exampleFiles = [
      {
        implementation: "Vue",
        paths: [
          "animata/background/wave-light-examples/vue/WaveLight.vue",
          "animata/background/wave-light-engine.ts",
        ],
      },
      {
        implementation: "Vanilla",
        paths: ["animata/background/wave-light-examples/vanilla/index.html"],
      },
    ] as const;

    for (const { implementation, paths } of exampleFiles) {
      const sources = await Promise.all(paths.map((path) => loadCandidate(path)));
      for (const source of sources) {
        if (!source) continue;
        const language = languageFor(source.path);
        if (!language) continue;
        files.push({
          ...source,
          implementation,
          name: posix.basename(source.path),
          language,
          lines: source.code.split("\n").length,
        });
      }
    }
    return files;
  }
  if (slug !== "text/platform-rotation") return files;

  const exampleDirectory = `animata/${slug}-examples`;
  const exampleFiles = [
    { implementation: "Vue", paths: ["vue/PlatformRotation.vue", "vue/platform-rotation.css"] },
    {
      implementation: "Vanilla",
      paths: [
        "vanilla/index.html",
        "vanilla/platform-rotation.css",
        "vanilla/platform-rotation.js",
      ],
    },
  ] as const;

  for (const { implementation, paths } of exampleFiles) {
    const sources = await Promise.all(
      paths.map((path) => loadCandidate(`${exampleDirectory}/${path}`)),
    );
    for (const source of sources) {
      if (!source) continue;
      const language = languageFor(source.path);
      if (!language) continue;
      files.push({
        ...source,
        implementation,
        name: posix.basename(source.path),
        language,
        lines: source.code.split("\n").length,
      });
    }
  }
  return files;
}
