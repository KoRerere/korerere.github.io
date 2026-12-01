import { type BundledLanguage, createHighlighter, type Highlighter } from "shiki";
import { getComponentLibrary } from "@/lib/component-library";
import { getComponentSource } from "@/lib/component-source";

/** Static export: every source response is generated with the site. */
export const dynamic = "force-static";
export const dynamicParams = false;

const LANGUAGES = ["tsx", "ts", "jsx", "js", "css", "json", "html", "vue"] as const;
const THEMES = { light: "github-light", dark: "github-dark" } as const;

let highlighter: Promise<Highlighter> | undefined;
function getHighlighter() {
  // One highlighter per build worker; Shiki loads grammars and themes on first use.
  highlighter ??= createHighlighter({ themes: [...Object.values(THEMES)], langs: [...LANGUAGES] });
  return highlighter;
}

function sourceSlug(href: string) {
  return href.replace(/^\/docs\//, "");
}

export function generateStaticParams() {
  const params = getComponentLibrary().map((item) => {
    const parts = sourceSlug(item.href).split("/");
    return { slug: [...parts.slice(0, -1), `${parts.at(-1)}.json`] };
  });
  // A static export needs at least one route handler at build time. The framework may start
  // with no components; this sentinel resolves to 404 and disappears once content exists.
  return params.length ? params : [{ slug: ["_empty.json"] }];
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const path = slug.join("/");
  if (!path.endsWith(".json")) return new Response("Not found", { status: 404 });

  const files = await getComponentSource(path.slice(0, -".json".length));
  if (!files || files.length === 0) return new Response("Not found", { status: 404 });

  const shiki = await getHighlighter();
  const highlighted = await Promise.all(
    files.map(async (file) => ({
      ...file,
      html: await shiki.codeToHtml(file.code, {
        lang: file.language as BundledLanguage,
        themes: THEMES,
        // The page owns the panel and both themes; Shiki only supplies the token variables.
        defaultColor: false,
      }),
    })),
  );

  return Response.json(
    { files: highlighted },
    { headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" } },
  );
}
