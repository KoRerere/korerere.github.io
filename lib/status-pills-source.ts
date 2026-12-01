import {
  type PillStyle,
  type Status,
  statuses,
  statusDots,
  translations,
} from "@/animata/loading/status-pills-data";
import { loadingSourceFiles } from "./loading-source-files";

function pillMarkup(status: Status, style: PillStyle, react: boolean) {
  const className = react ? "className" : "class";
  const customStyle = (name: string, value: number) =>
    react ? `{{ "${name}": ${value} } as CSSProperties}` : `"${name}: ${value}"`;
  const shapes = statusDots(status, style).map(({ x, y, delay }) => {
    const inlineStyle = customStyle("--pill-delay", delay);
    return style === "A"
      ? `      <rect x="${x}" y="${y}" width="1.65" height="1.65" rx=".25" style=${inlineStyle} />`
      : `      <circle cx="${x}" cy="${y}" r=".63" style=${inlineStyle} />`;
  });
  const label =
    style === "A" && status === "Translating"
      ? [
          `    <span ${className}="status-pill-translations" aria-hidden="true">`,
          ...translations.map(
            (text, index) =>
              `      <span style=${customStyle("--pill-language", index)}>${text}</span>`,
          ),
          "    </span>",
        ]
      : [`    <span aria-hidden="true">${status}${style === "B" ? "..." : ""}</span>`];
  return [
    `<div ${className}="status-pills status-pills-single">`,
    `  <span ${className}="status-pill" data-style="${style}" data-status="${status}" role="img" aria-label="${status}">`,
    '    <svg viewBox="0 0 24 24" aria-hidden="true">',
    ...shapes,
    "    </svg>",
    ...label,
    ...(style === "A" && status === "Uploading"
      ? [`    <span ${className}="status-pill-progress" aria-hidden="true"></span>`]
      : []),
    "  </span>",
    "</div>",
  ].join("\n");
}

export function getStatusPillExamples(css: string) {
  const stylesheet = {
    name: "status-pills.css",
    code: css.replace(/^\.status-pills-(?:grid|column|letter) \{[^}]*\}\n*/gm, ""),
  };
  return (["A", "B"] as const).flatMap((style) =>
    statuses.flatMap((status) =>
      loadingSourceFiles({
        variant: `${status.toLowerCase()}-${style.toLowerCase()}`,
        title: `${status} ${style} · Status Pills`,
        component: "StatusPill",
        stylesheet,
        markup: (react) => pillMarkup(status, style, react),
      }),
    ),
  );
}
