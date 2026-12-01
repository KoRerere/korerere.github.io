"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Check, Copy, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LibraryPreview } from "@/components/library-preview";
import type { LibraryComponent } from "@/lib/component-library";
import { getPreviewFraming } from "@/lib/component-preview-layout";
import type { SourceImplementation } from "@/lib/component-source";
import "./collection-modal.css";

type SourceFile = {
  implementation?: SourceImplementation;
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
  const [implementation, setImplementation] = useState<SourceImplementation>();
  const [fileIndex, setFileIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const slug = item?.href.replace(/^\/docs\//, "") ?? "";

  // Reset the code panel whenever a different component opens.
  useEffect(() => {
    if (!open || !item) return;
    setImplementation(undefined);
    setFileIndex(0);
    setCopied(false);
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
  }, [open, item, slug]);

  // A newly opened item must not show the previous item's source for a frame.
  const source: SourceState =
    sourceState.slug === slug ? sourceState : { status: "loading", files: [], slug };

  useEffect(() => {
    return () => clearTimeout(copyTimer.current);
  }, []);

  const implementations = implementationOrder.filter((entry) =>
    source.files.some((file) => (file.implementation ?? "React") === entry),
  );
  const activeImplementation =
    implementation && implementations.includes(implementation)
      ? implementation
      : implementations[0];
  const implementationFiles = source.files.filter(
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
  }

  async function copyCode() {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.code);
      setCopied(true);
      clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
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

              <div className="component-modal-stage">
                <LibraryPreview
                  key={item.href}
                  item={item}
                  framing={{ ...getPreviewFraming(item), maxScale: 1.6 }}
                />
              </div>
            </div>

            <section className="component-modal-code" aria-label={`${item.title} source code`}>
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
                  onClick={copyCode}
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

              <div className="component-modal-code-body" aria-busy={source.status === "loading"}>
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
            </section>
          </Dialog.Content>
        ) : null}
      </Dialog.Portal>
    </Dialog.Root>
  );
}
