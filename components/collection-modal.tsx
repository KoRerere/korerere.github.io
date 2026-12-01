"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { ArrowUpRight, Check, Copy, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { LibraryPreview } from "@/components/library-preview";
import type { LibraryComponent } from "@/lib/component-library";
import { getPreviewFraming } from "@/lib/component-preview-layout";
import "./collection-modal.css";

type SourceFile = {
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

function languageLabel(language: string) {
  return language.toUpperCase();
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
  const [language, setLanguage] = useState<string>();
  const [fileIndex, setFileIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const slug = item?.href.replace(/^\/docs\//, "") ?? "";

  // Reset the code panel whenever a different component opens.
  useEffect(() => {
    if (!open || !item) return;
    setLanguage(undefined);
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

  const languages = useMemo(
    () => [...new Set(source.files.map((file) => file.language))],
    [source.files],
  );
  const activeLanguage =
    language && languages.includes(language) ? language : (languages[0] ?? "tsx");
  const languageFiles = source.files.filter((file) => file.language === activeLanguage);
  const activeFile = languageFiles[Math.min(fileIndex, languageFiles.length - 1)];

  function chooseLanguage(next: string) {
    setLanguage(next);
    setFileIndex(0);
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
                <p className="component-modal-kicker">
                  {item.group}
                  <span aria-hidden="true">/</span>
                  {item.categoryTitle}
                </p>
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

              <div className="component-modal-preview-foot">
                <span className="component-modal-hint">Live preview</span>
                <Link href={item.href} className="component-modal-open">
                  Open full page
                  <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>

            <section className="component-modal-code" aria-label={`${item.title} source code`}>
              <div className="component-modal-code-bar">
                <div className="component-modal-code-actions">
                  {languages.length > 1 ? (
                    <div
                      className="component-modal-languages"
                      role="group"
                      aria-label="Code language"
                    >
                      {languages.map((entry) => (
                        <button
                          key={entry}
                          type="button"
                          aria-pressed={entry === activeLanguage}
                          className="component-modal-language-tab"
                          onClick={() => chooseLanguage(entry)}
                        >
                          {languageLabel(entry)}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span className="component-modal-language-static">
                      {languageLabel(activeLanguage)}
                    </span>
                  )}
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
              </div>

              {languageFiles.length > 1 ? (
                <div className="component-modal-files" role="group" aria-label="Source files">
                  {languageFiles.map((file, index) => (
                    <button
                      key={file.path}
                      type="button"
                      aria-pressed={index === Math.min(fileIndex, languageFiles.length - 1)}
                      className="component-modal-file"
                      onClick={() => setFileIndex(index)}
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
                  <p className="component-modal-code-error">
                    Source unavailable. Open the full page to read the code.
                  </p>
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
