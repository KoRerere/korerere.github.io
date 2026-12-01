import type { ComponentSourceFile } from "./component-source";

export function loadingSourceFiles({
  variant,
  title,
  component,
  stylesheet,
  markup,
}: {
  variant: string;
  title: string;
  component: string;
  stylesheet: { name: string; code: string };
  markup: (react: boolean) => string;
}): ComponentSourceFile[] {
  const indent = (source: string, count: number) =>
    source
      .split("\n")
      .map((line) => " ".repeat(count) + line)
      .join("\n");
  const examples = [
    {
      implementation: "React",
      name: `${component}.tsx`,
      language: "tsx",
      code: `import type { CSSProperties } from "react";
import "./${stylesheet.name}";

export default function ${component}() {
  return (
${indent(markup(true), 4)}
  );
}
`,
    },
    {
      implementation: "Vue",
      name: `${component}.vue`,
      language: "vue",
      code: `<template>
${indent(markup(false), 2)}
</template>

<style scoped src="./${stylesheet.name}"></style>
`,
    },
    {
      implementation: "Vanilla",
      name: "index.html",
      language: "html",
      code: `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <link rel="stylesheet" href="./${stylesheet.name}">
</head>
<body>
${indent(markup(false), 2)}
</body>
</html>
`,
    },
  ] as const;
  return examples.flatMap(({ implementation, ...file }) =>
    [file, { ...stylesheet, language: "css" as const }].map((entry) => ({
      ...entry,
      variant,
      implementation,
      path: `examples/${variant}/${implementation.toLowerCase()}/${entry.name}`,
      lines: entry.code.trimEnd().split("\n").length,
    })),
  );
}
