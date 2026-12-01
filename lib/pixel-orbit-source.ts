import { type State, states, tiles } from "@/animata/loading/pixel-orbit-data";
import type { ComponentSourceFile } from "./component-source";
import { loadingSourceFiles } from "./loading-source-files";

const animations: Record<State, string> = {
  Thinking: "wave",
  Searching: "scan",
  Exploring: "explore",
  Deciding: "decide",
  Generating: "generate",
  Extracting: "extract",
  Accelerating: "scan",
  Defining: "define",
};

function stateStyles(css: string, state: State) {
  const keyframe = "pixel-orbit-" + animations[state];
  return (
    css
      .split(/(?<=^\})\n+/m)
      .filter((block) => {
        const rule = block.trimStart();
        if (rule.startsWith("@keyframes ")) return rule.startsWith(`@keyframes ${keyframe} {`);
        if (rule.startsWith(".pixel-orbit-grid")) return false;
        if (rule.includes("[data-orbit-state="))
          return rule.includes(`[data-orbit-state="${state}"]`);
        return Boolean(rule);
      })
      .join("\n\n")
      .trim() + "\n"
  );
}

export function getPixelOrbitExamples(css: string): ComponentSourceFile[] {
  return states.flatMap((state) => {
    const variant = state.toLowerCase();
    const markup = (react: boolean) => {
      const className = react ? "className" : "class";
      const polygons = tiles.map(([points, order], index) => {
        const style = react
          ? `{{ "--order": ${order}, "--tile": ${index} } as CSSProperties}`
          : `"--order: ${order}; --tile: ${index}"`;
        return `      <polygon points="${points}" style=${style} />`;
      });
      return [
        `<div ${className}="pixel-orbit pixel-orbit-single" role="img" aria-label="${state}">`,
        `  <div ${className}="pixel-orbit-state" data-orbit-state="${state}" aria-hidden="true">`,
        `    <svg viewBox="0 0 112 112" ${className}="pixel-orbit-shape">`,
        ...polygons,
        "    </svg>",
        `    <span>${state}</span>`,
        "  </div>",
        "</div>",
      ].join("\n");
    };
    return loadingSourceFiles({
      variant,
      title: `${state} · Pixel Orbit`,
      component: "PixelOrbit",
      stylesheet: { name: "pixel-orbit.css", code: stateStyles(css, state) },
      markup,
    });
  });
}
