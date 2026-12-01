"use client";

import * as Dialog from "@radix-ui/react-dialog";
import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown, Copy, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LibraryPreview } from "@/components/library-preview";
import type { LibraryComponent } from "@/lib/component-library";
import { getPreviewFraming } from "@/lib/component-preview-layout";
import {
  getComponentPrompt,
  type PromptTarget,
  promptTargets,
  variantLabel,
} from "@/lib/component-prompts";
import type { SourceImplementation } from "@/lib/component-source";
import "./collection-modal.css";

type SourceFile = {
  implementation?: SourceImplementation;
  variant?: string;
  path: string;
  name: string;
  language: string;
  lines: number;
  code: string;
  html: string;
};

type SourceStatus = "loading" | "ready" | "error";

type SourceState = { status: SourceStatus; files: SourceFile[]; slug: string };

const sourceCache = new Map<string, SourceFile[]>();
/** Keep a handful of opened components; a source payload can be a few hundred kilobytes. */
const SOURCE_CACHE_LIMIT = 8;

function rememberSource(slug: string, files: SourceFile[]) {
  sourceCache.set(slug, files);
  if (sourceCache.size <= SOURCE_CACHE_LIMIT) return;
  const oldest = sourceCache.keys().next().value;
  if (oldest) sourceCache.delete(oldest);
}

const implementationOrder: SourceImplementation[] = ["React", "Vue", "Vanilla"];
const implementationLabels: Record<SourceImplementation, string> = {
  React: "React",
  Vue: "Vue",
  Vanilla: "原生",
};

const promptLogos: Record<PromptTarget, string> = {
  Codex: "codex.webp",
  "Claude Code": "claude.ico",
  Cursor: "cursor.png",
  Replit: "replit.png",
  Lovable: "lovable.png",
  "Bolt.new": "bolt.png",
  "v0 by Vercel": "v0.png",
};

function PromptTargetLabel({ target }: { target: PromptTarget }) {
  return (
    <span className="component-modal-target-label">
      <img src={`/ai-tools/${promptLogos[target]}`} alt="" width={16} height={16} />
      {target}
    </span>
  );
}

export function CollectionModal({
  item,
  open,
  onOpenChange,
}: {
  item: LibraryComponent | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [sourceState, setSourceState] = useState<SourceState>({
    status: "loading",
    files: [],
    slug: "",
  });
  const [view, setView] = useState<"prompt" | "code">("prompt");
  const [target, setTarget] = useState<PromptTarget>("Codex");
  const [copyError, setCopyError] = useState(false);
  const [implementation, setImplementation] = useState<SourceImplementation>();
  const [variant, setVariant] = useState("");
  const [fileIndex, setFileIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const slug = item?.href.replace(/^\/docs\//, "") ?? "";

  // Reset the code panel whenever a different component opens.
  useEffect(() => {
    if (!open || !item) return;
    setView("prompt");
    setImplementation(undefined);
    setVariant("");
    setFileIndex(0);
    setCopied(false);
    setCopyError(false);
  }, [open, slug]);

  useEffect(() => {
    if (!open || !slug || view !== "code") return;
    const cached = sourceCache.get(slug);
    if (cached) {
      setSourceState({ status: "ready", files: cached, slug });
      return;
    }
    let live = true;
    const controller = new AbortController();
    setSourceState({ status: "loading", files: [], slug });
    fetch(`/api/component-source/${slug}.json`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Source unavailable: ${response.status}`);
        return response.json() as Promise<{ files: SourceFile[] }>;
      })
      .then((payload) => {
        rememberSource(slug, payload.files);
        if (!live) return;
        setSourceState({ status: "ready", files: payload.files, slug });
      })
      .catch((error: unknown) => {
        if (!live || (error as Error).name === "AbortError") return;
        setSourceState({ status: "error", files: [], slug });
      });
    return () => {
      live = false;
      controller.abort();
    };
  }, [open, slug, view]);

  // A newly opened item must not show the previous item's source for a frame.
  const source: SourceState =
    sourceState.slug === slug ? sourceState : { status: "loading", files: [], slug };

  useEffect(() => {
    return () => clearTimeout(copyTimer.current);
  }, []);

  const { keywords, prompt, variants } = getComponentPrompt({
    slug,
    title: item?.title ?? "",
    description: item?.description ?? "",
    variant,
    target,
  });
  const variantFiles = source.files.filter((file) => (file.variant ?? "") === variant);
  const implementations = implementationOrder.filter((entry) =>
    variantFiles.some((file) => (file.implementation ?? "React") === entry),
  );
  const activeImplementation =
    implementation && implementations.includes(implementation)
      ? implementation
      : implementations[0];
  const implementationFiles = variantFiles.filter(
    (file) => (file.implementation ?? "React") === activeImplementation,
  );
  const activeFile = implementationFiles[Math.min(fileIndex, implementationFiles.length - 1)];

  function chooseImplementation(next: SourceImplementation) {
    setImplementation(next);
    chooseFile(0);
  }

  function chooseFile(index: number) {
    setFileIndex(index);
    setCopied(false);
    setCopyError(false);
    clearTimeout(copyTimer.current);
  }

  async function copyText(text: string) {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
      setCopyError(true);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="component-modal-overlay" />
        {item ? (
          <Dialog.Content className="component-modal library-shell">
            <Dialog.Close asChild>
              <button type="button" className="component-modal-close" aria-label="Close preview">
                <X size={18} aria-hidden="true" />
              </button>
            </Dialog.Close>

            <div className="component-modal-preview">
              <div className="component-modal-meta">
                <Dialog.Title className="component-modal-title">{item.title}</Dialog.Title>
                <Dialog.Description className="component-modal-description">
                  {item.description}
                </Dialog.Description>
              </div>

              {variants.length > 0 ? (
                <label className="component-modal-variant">
                  <span>Animation</span>
                  <select
                    value={variant}
                    onChange={(event) => {
                      setVariant(event.target.value);
                      chooseFile(0);
                    }}
                  >
                    <option value="">All {variants.length} states</option>
                    {variants.map((entry) => (
                      <option key={entry} value={entry}>
                        {variantLabel(entry)}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <div className="component-modal-stage">
                <LibraryPreview
                  key={item.href + variant}
                  item={
                    variant ? { ...item, story: item.story.split("--")[0] + "--" + variant } : item
                  }
                  framing={{ ...getPreviewFraming(item), maxScale: 1.6 }}
                />
              </div>
            </div>

            <section className="component-modal-code" aria-label={`${item.title} implementation`}>
              <div className="component-modal-view" role="group" aria-label="Implementation view">
                <button
                  type="button"
                  aria-pressed={view === "prompt"}
                  onClick={() => {
                    setView("prompt");
                    chooseFile(0);
                  }}
                >
                  AI Prompt
                </button>
                <button
                  type="button"
                  aria-pressed={view === "code"}
                  onClick={() => {
                    setView("code");
                    chooseFile(0);
                  }}
                >
                  Source Code
                </button>
              </div>
              {view === "prompt" ? (
                <div className="component-modal-prompt">
                  <div className="component-modal-prompt-actions">
                    <div className="component-modal-variant">
                      <span>Optimize for</span>
                      <Select.Root
                        value={target}
                        onValueChange={(next: PromptTarget) => {
                          setTarget(next);
                          chooseFile(0);
                        }}
                      >
                        <Select.Trigger
                          className="component-modal-target-trigger"
                          aria-label="Optimize for"
                        >
                          <Select.Value>
                            <PromptTargetLabel target={target} />
                          </Select.Value>
                          <Select.Icon>
                            <ChevronDown size={14} aria-hidden="true" />
                          </Select.Icon>
                        </Select.Trigger>
                        <Select.Portal>
                          <Select.Content
                            position="popper"
                            sideOffset={5}
                            align="start"
                            className="component-modal-target-menu library-shell"
                          >
                            <Select.Viewport>
                              {(Object.keys(promptTargets) as PromptTarget[]).map((entry) => (
                                <Select.Item
                                  key={entry}
                                  value={entry}
                                  textValue={entry}
                                  className="component-modal-target-option"
                                >
                                  <Select.ItemText>
                                    <PromptTargetLabel target={entry} />
                                  </Select.ItemText>
                                  <Select.ItemIndicator>
                                    <Check size={13} aria-hidden="true" />
                                  </Select.ItemIndicator>
                                </Select.Item>
                              ))}
                            </Select.Viewport>
                          </Select.Content>
                        </Select.Portal>
                      </Select.Root>
                    </div>
                    <button
                      type="button"
                      className="component-modal-copy component-modal-copy-prompt"
                      onClick={() => copyText(prompt)}
                    >
                      {copied ? (
                        <Check size={14} aria-hidden="true" />
                      ) : (
                        <Copy size={14} aria-hidden="true" />
                      )}
                      {copied ? "Copied" : "Copy prompt"}
                    </button>
                  </div>
                  <ul className="component-modal-keywords" aria-label="Animation keywords">
                    {keywords.map((keyword) => (
                      <li key={keyword}>{keyword}</li>
                    ))}
                  </ul>
                  <pre className="component-modal-prompt-text" tabIndex={0}>
                    {prompt}
                  </pre>
                  {copyError ? (
                    <p role="status">Select the prompt text to copy it manually.</p>
                  ) : null}
                </div>
              ) : (
                <>
                  <div className="component-modal-code-bar">
                    {implementations.length > 0 ? (
                      <div
                        className="component-modal-implementations"
                        role="group"
                        aria-label="实现方式"
                      >
                        {implementations.map((entry) => (
                          <button
                            key={entry}
                            type="button"
                            aria-pressed={entry === activeImplementation}
                            className="component-modal-implementation-tab"
                            onClick={() => chooseImplementation(entry)}
                          >
                            {implementationLabels[entry]}
                          </button>
                        ))}
                      </div>
                    ) : null}
                    <button
                      type="button"
                      className="component-modal-copy"
                      aria-label={copied ? "Copied" : "Copy code"}
                      onClick={() => activeFile && copyText(activeFile.code)}
                      disabled={!activeFile}
                    >
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                      <span>{copied ? "Copied" : "Copy"}</span>
                    </button>
                  </div>

                  {implementationFiles.length > 0 ? (
                    <div className="component-modal-files" role="group" aria-label="源码文件">
                      {implementationFiles.map((file, index) => (
                        <button
                          key={file.path}
                          type="button"
                          aria-pressed={file === activeFile}
                          className="component-modal-file"
                          onClick={() => chooseFile(index)}
                        >
                          {file.name}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  <div
                    className="component-modal-code-body"
                    aria-busy={source.status === "loading"}
                  >
                    {source.status === "loading" ? (
                      <>
                        <span className="sr-only">Loading source</span>
                        <div className="component-modal-loading" aria-hidden="true">
                          {Array.from({ length: 8 }).map((_, index) => (
                            <span key={`line-${String(index)}`} />
                          ))}
                        </div>
                      </>
                    ) : source.status === "error" ? (
                      <p className="component-modal-code-error">Source unavailable.</p>
                    ) : activeFile ? (
                      <div
                        className="component-modal-shiki"
                        // biome-ignore lint/security/noDangerouslySetInnerHtml: Shiki output is generated from this repository's own source at build time.
                        dangerouslySetInnerHTML={{ __html: activeFile.html }}
                      />
                    ) : null}
                  </div>

                  <div className="component-modal-code-foot">
                    <span>{activeFile ? `${activeFile.lines} lines` : "Source"}</span>
                    <span className="component-modal-code-path">{activeFile?.path}</span>
                  </div>
                </>
              )}
            </section>
          </Dialog.Content>
        ) : null}
      </Dialog.Portal>
    </Dialog.Root>
  );
}
