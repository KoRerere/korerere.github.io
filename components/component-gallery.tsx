"use client";

import { LayoutGrid, Maximize2 } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { CollectionModal } from "@/components/collection-modal";
import {
  galleryFilterActions,
  readGalleryFilters,
  useGalleryFilters,
} from "@/components/gallery-filters";
import { GalleryPagination } from "@/components/gallery-pagination";
import { LibraryPreview } from "@/components/library-preview";
import {
  LibraryLink,
  LibraryBrowseLink as Link,
  useSlidingPill,
} from "@/components/library-transitions";
import { categoryIcons } from "@/lib/category-icons";
import type { LibraryComponent } from "@/lib/component-library";
import { componentShareHref, findComponentBySharePath } from "@/lib/component-share";
import { getCollectionHref, type LibraryCollection } from "@/lib/component-taxonomy";

const PAGE_SIZE = 24;

function matchItems(
  items: LibraryComponent[],
  collection: string | undefined,
  section: string | undefined,
) {
  return items.filter(
    (item) =>
      (!collection || item.collection === collection) && (!section || item.section === section),
  );
}

/**
 * A pen flourish: a dot, a wave rolling toward the note, one loop, and a tail. The end of the
 * gallery has one on each side, mirrored, and they draw themselves in when the note scrolls in.
 */
function Flourish() {
  return (
    <svg className="collection-flourish" width="96" height="16" viewBox="0 0 96 16" fill="none">
      <circle cx="3" cy="8" r="1.5" fill="currentColor" />
      <path
        d="M7 8C12 3.5 17 3.5 22 8S32 12.5 37 8 47 3.5 52 8C56 11.5 62 12.5 68 10.5 74 8.5 75 3.5 71.5 3 68 2.5 66.5 7 69 10 72 13.5 82 10 93 8"
        pathLength={1}
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Each gallery view gets its own sign-off, picked from its title so it stays put on reload. */
const END_LINES = [
  "You’ve reached the end",
  "This is the end",
  "Want more? Make one",
  "That’s the whole folder",
  "Roll credits",
  "Nothing left to scroll",
  "End of the line",
  "Fin",
  "You scrolled it all",
  "No more where those came from",
  "The rest is up to you",
  "Scroll back up, it’s fine",
  "Out of tiles, not ideas",
  "That’s a wrap",
];

function endLine(title: string) {
  let hash = 0;
  for (const char of title) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return END_LINES[Math.abs(hash) % END_LINES.length];
}

/** Marks the end of the gallery once its last tile has loaded. */
function GalleryEnd({ title }: { title: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setDrawn(true);
      observer.disconnect();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <p ref={ref} className="collection-end" data-drawn={drawn ? "" : undefined}>
      <Flourish />
      <span>{endLine(title)}</span>
      <Flourish />
    </p>
  );
}

/**
 * One tile. Memoized on the item, so changing filters only mounts tiles that enter the
 * results and unmounts those that leave; tiles that stay keep their running preview.
 */
const GalleryTile = memo(function GalleryTile({
  item,
  linkCategory,
  onExpand,
}: {
  item: LibraryComponent;
  linkCategory: boolean;
  onExpand: (item: LibraryComponent) => void;
}) {
  const CategoryIcon = categoryIcons[item.section] ?? LayoutGrid;
  const author = item.author?.trim() || "Animata";
  const authorInitial = (author.match(/[a-z0-9]/i)?.[0] ?? "A").toUpperCase();

  return (
    <li className="collection-item">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: The expand button below is the keyboard path. */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: The expand button below is the keyboard path. */}
      <div
        className="collection-example"
        data-component-hover={item.hasHover ? "true" : undefined}
        onClick={(event) => {
          const target = event.target;
          if (
            target instanceof Element &&
            target.closest(
              "a, button, input, select, textarea, label, [role='button'], [contenteditable='true']",
            )
          )
            return;
          onExpand(item);
        }}
      >
        <div className="collection-stage">
          <LibraryPreview item={item} />
        </div>
        <button
          type="button"
          className="collection-expand"
          aria-label={`Open ${item.title} preview and source`}
          onClick={(event) => {
            event.stopPropagation();
            onExpand(item);
          }}
        >
          <Maximize2 size={14} aria-hidden="true" />
        </button>
        <div className="collection-caption">
          {linkCategory ? (
            <Link
              href={getCollectionHref(item.collection, item.section)}
              className="collection-category"
              prefetch={false}
            >
              <CategoryIcon size={12} aria-hidden="true" />
              <span>{item.categoryTitle}</span>
            </Link>
          ) : (
            <span className="collection-category">
              <CategoryIcon size={12} aria-hidden="true" />
              <span>{item.categoryTitle}</span>
            </span>
          )}
          <h2 className="collection-name">
            <LibraryLink
              href={item.href}
              className="example-link"
              prefetch={false}
              title={item.author ? `Design by ${item.author}` : undefined}
            >
              <span className="collection-title-text">{item.title}</span>
              <span className="collection-avatar" aria-hidden="true">
                {authorInitial}
              </span>
              <span className="sr-only">Design by {author}</span>
            </LibraryLink>
          </h2>
        </div>
      </div>
    </li>
  );
});

const GalleryGrid = memo(function GalleryGrid({
  items,
  pending,
  linkCategory,
  onExpand,
}: {
  items: LibraryComponent[];
  pending: boolean;
  linkCategory: boolean;
  onExpand: (item: LibraryComponent) => void;
}) {
  return (
    <ul className="collection-grid" data-pending={pending || undefined}>
      {items.map((item) => (
        <GalleryTile key={item.href} item={item} linkCategory={linkCategory} onExpand={onExpand} />
      ))}
    </ul>
  );
});

export function ComponentGallery({
  items,
  collections,
  discover = false,
  collectionPage,
  sharedItem,
}: {
  items: LibraryComponent[];
  collections: LibraryCollection[];
  discover?: boolean;
  collectionPage?: { collection: string; section?: string };
  /** A direct share URL opens the dialog for this item on mount. */
  sharedItem?: LibraryComponent | null;
}) {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const [keyboard, setKeyboard] = useState(false);
  const [modalItem, setModalItem] = useState<LibraryComponent | null>(sharedItem ?? null);
  const [modalOpen, setModalOpen] = useState(Boolean(sharedItem));
  const openModal = useCallback((item: LibraryComponent) => {
    setModalItem(item);
    setModalOpen(true);
    const href = componentShareHref(item);
    if (window.location.pathname !== href) {
      window.history.pushState({ ...(window.history.state ?? {}), korayPreview: true }, "", href);
    }
  }, []);
  const closeModal = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) {
        setModalOpen(true);
        return;
      }
      setModalOpen(false);
      if (window.history.state?.korayPreview) {
        window.history.back();
        return;
      }
      if (modalItem && componentShareHref(modalItem) === window.location.pathname) {
        router.replace(getCollectionHref(modalItem.collection, modalItem.section));
      }
    },
    [modalItem, router],
  );
  // Back and Forward move between the gallery and the open dialog.
  useEffect(() => {
    const syncFromUrl = () => {
      const item = findComponentBySharePath(items, window.location.pathname);
      setModalItem(item);
      setModalOpen(Boolean(item));
    };
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, [items]);

  const filtersMounted = useRef(false);
  const immediate = Boolean(reducedMotion || keyboard);
  const resizeTransition = { duration: immediate ? 0 : 0.25, ease: [0.22, 1, 0.36, 1] as const };
  const filters = useGalleryFilters();
  // The active filter and the search field update at once; the grid follows at lower priority.
  const results = useDeferredValue(filters);
  // Only a filter change dims the grid; a page turn should feel immediate.
  const isPending =
    results.collection !== filters.collection || results.section !== filters.section;
  const singleCollection = collections.length === 1 ? collections[0] : undefined;
  const collection =
    singleCollection ??
    collections.find((item) => item.slug === (collectionPage?.collection ?? filters.collection));
  const section = collection?.sections.find(
    (item) => item.slug === (collectionPage?.section ?? filters.section),
  );
  const resultsCollection =
    singleCollection ??
    collections.find((item) => item.slug === (collectionPage?.collection ?? results.collection));
  const resultsSection = resultsCollection?.sections.find(
    (item) => item.slug === (collectionPage?.section ?? results.section),
  );
  // /components shows every component; its category row lists the Components group.
  const chipCollection =
    collection ?? (discover ? undefined : collections.find((item) => item.slug === "components"));
  // On /components every component shows, and the Components tab holds the selection.
  const selectedCategory = collection?.slug ?? (discover ? undefined : "components");
  const categoryRef = useSlidingPill(selectedCategory);
  const sectionRef = useSlidingPill(`${chipCollection?.slug ?? ""}:${section?.slug ?? "all"}`);
  function browseHref(collectionSlug?: string, sectionSlug?: string) {
    return getCollectionHref(collectionSlug, sectionSlug);
  }

  // A filtered URL starts hidden over the unfiltered static grid; reveal once the grid matches it.
  useEffect(() => {
    if (results === readGalleryFilters()) delete document.documentElement.dataset.browseQuery;
  }, [results]);

  useEffect(() => {
    const pointer = () => setKeyboard(false);
    const key = () => setKeyboard(true);
    document.addEventListener("pointerdown", pointer, true);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", pointer, true);
      document.removeEventListener("keydown", key, true);
    };
  }, []);

  // Chip rows fade only at an edge with more chips behind it, so a scrolled row never looks cut.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the subsection row mounts with its collection.
  useEffect(() => {
    const navs = [categoryRef.current, sectionRef.current].flatMap((nav) => (nav ? [nav] : []));
    const cleanups = navs.map((nav) => {
      const update = () => {
        nav.toggleAttribute("data-fade-start", nav.scrollLeft > 1);
        nav.toggleAttribute(
          "data-fade-end",
          nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 1,
        );
      };
      update();
      nav.addEventListener("scroll", update, { passive: true });
      const observer = new ResizeObserver(update);
      observer.observe(nav);
      return () => {
        nav.removeEventListener("scroll", update);
        observer.disconnect();
      };
    });
    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  }, [collection?.slug]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: useSlidingPill returns a stable ref; selection triggers recentering.
  useEffect(() => {
    const observers = [categoryRef.current, sectionRef.current].flatMap((nav) => {
      const active = nav?.querySelector<HTMLElement>("[aria-current]");
      if (!nav || !active) return [];
      const center = (animate: boolean) => {
        const left = Math.max(0, active.offsetLeft - nav.clientWidth / 2 + active.offsetWidth / 2);
        nav.scrollTo({ left, behavior: animate ? "smooth" : "instant" });
      };
      center(filtersMounted.current && !immediate);
      let first = true;
      const observer = new ResizeObserver(() => {
        if (first) {
          first = false;
          return;
        }
        center(false);
      });
      observer.observe(nav);
      return [observer];
    });
    filtersMounted.current = true;
    return () =>
      observers.forEach((observer) => {
        observer.disconnect();
      });
  }, [selectedCategory, section?.slug, immediate]);

  const filtered = useMemo(() => {
    const result = matchItems(items, resultsCollection?.slug, resultsSection?.slug);
    // Newest first: the most recently added component leads, with a stable name tiebreak.
    result.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
    return result;
  }, [items, resultsCollection, resultsSection]);
  // The count follows the active filter at once, ahead of the deferred grid.
  const count = useMemo(
    () => matchItems(items, collection?.slug, section?.slug).length,
    [items, collection, section],
  );

  // The gallery is paginated in place; filters reset to page one through the URL.
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const requestedPage = Math.max(1, Number.parseInt(filters.page, 10) || 1);
  const page = Math.min(requestedPage, pageCount);
  const visible = useMemo(
    () => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filtered, page],
  );
  const showPagination = pageCount > 1;

  // A stale or hand-edited page number settles on the last real page.
  useEffect(() => {
    if (requestedPage > pageCount) galleryFilterActions.setPage(pageCount, "replace");
  }, [requestedPage, pageCount]);

  const goToPage = useCallback(
    (next: number) => {
      if (next < 1 || next > pageCount || next === page) return;
      galleryFilterActions.setPage(next);
      window.scrollTo({ top: 0, behavior: "auto" });
    },
    [page, pageCount],
  );

  const title = section?.title ?? (discover ? "Explore" : (collection?.title ?? "Motion Gallery"));

  return (
    <>
      <main
        id="main-content"
        className="collection"
        data-collection={collection ? "category" : "all"}
      >
        {/* One row: the title and its count, the category tabs when the sidebar is not on screen,
          then filter. It sticks, and the grid starts right under it. */}
        <div className="collection-filter-bars">
          <h1 className="collection-title">
            {title}
            <span className="collection-count">{count}</span>
          </h1>
          <div className="collection-filter-stack">
            <div className="collection-filter-stack-inner">
              {!singleCollection && (
                <div className="collection-toolbar">
                  <nav
                    ref={categoryRef}
                    className="collection-categories t-tabs"
                    aria-label="Component collections"
                  >
                    <span className="t-tabs-pill" aria-hidden="true" />
                    {collections.map((category) => (
                      <Link
                        className="t-tab"
                        key={category.slug}
                        href={browseHref(category.slug)}
                        scroll={false}
                        aria-current={selectedCategory === category.slug ? "page" : undefined}
                      >
                        {category.title}
                      </Link>
                    ))}
                  </nav>
                </div>
              )}
              <AnimatePresence initial={false}>
                {chipCollection && (
                  <motion.div
                    key="subsections"
                    className="collection-subsection-reveal"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={resizeTransition}
                  >
                    <nav
                      ref={sectionRef}
                      className="collection-subsections t-tabs"
                      aria-label={`${chipCollection.title} subsections`}
                    >
                      <span className="t-tabs-pill" aria-hidden="true" />
                      <Link
                        className="t-tab"
                        href={browseHref(chipCollection.slug)}
                        scroll={false}
                        aria-current={!section ? "page" : undefined}
                      >
                        All
                      </Link>
                      {chipCollection.sections.map((item) => (
                        <Link
                          className="t-tab"
                          key={item.slug}
                          href={browseHref(chipCollection.slug, item.slug)}
                          scroll={false}
                          aria-current={section?.slug === item.slug ? "page" : undefined}
                        >
                          {item.title}
                        </Link>
                      ))}
                    </nav>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
        <span role="status" className="sr-only">
          {count} {count === 1 ? "component" : "components"}
        </span>
        <div className="collection-results">
          {filtered.length === 0 ? (
            <div className="collection-empty">
              <p className="collection-empty-title">No components yet</p>
              <p className="collection-empty-body">
                Add a doc in <code>content/docs/&lt;category&gt;/</code> and its source in{" "}
                <code>animata/&lt;category&gt;/</code>.
              </p>
            </div>
          ) : (
            <>
              <GalleryGrid
                items={visible}
                pending={isPending}
                linkCategory={!section}
                onExpand={openModal}
              />
              {showPagination ? (
                <GalleryPagination page={page} pageCount={pageCount} onPageChange={goToPage} />
              ) : (
                <GalleryEnd title={title} />
              )}
            </>
          )}
        </div>
      </main>
      <CollectionModal item={modalItem} open={modalOpen} onOpenChange={closeModal} />
    </>
  );
}
