"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { AudioLines, LayoutGrid, Menu, PanelLeft, Search, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CommandMenu } from "@/components/command-menu";
import { useGalleryFilters } from "@/components/gallery-filters";
import { LibraryBrowseLink as Link } from "@/components/library-transitions";
import { ModeToggle } from "@/components/mode-toggle";
import { useMounted } from "@/hooks/use-mounted";
import { categoryIcons } from "@/lib/category-icons";
import { browseViews, type LibraryCollection, type LibrarySection } from "@/lib/component-taxonomy";
import { toggleSidebar, useSidebarCollapsed } from "@/lib/sidebar-state";

const galleryLinks = [
  { href: "/components", label: "Library", collection: "components" },
  { href: "/effects", label: "Effects", collection: "effects" },
  { href: "/sections", label: "Sections", collection: "sections" },
];

const mobileQuery = "(max-width: 767px)";
function subscribeToViewport(onChange: () => void) {
  const media = window.matchMedia(mobileQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}
function getMobileSnapshot() {
  return window.matchMedia(mobileQuery).matches;
}
function getServerSnapshot() {
  return false;
}

function SidebarCategoryLink({
  category,
  selected,
}: {
  category: LibrarySection;
  selected: boolean;
}) {
  const Icon = categoryIcons[category.slug] ?? LayoutGrid;
  return (
    <Link
      href={category.href}
      scroll={false}
      prefetch={false}
      className="sidebar-link"
      aria-current={selected ? "page" : undefined}
    >
      <Icon aria-hidden="true" />
      <span className="sidebar-link-text">{category.title}</span>
      <span className="sidebar-count">{category.count}</span>
    </Link>
  );
}

export function LibraryNavigation({ collections }: { collections: LibraryCollection[] }) {
  const pathname = usePathname().replace(/\/$/, "") || "/";
  const mounted = useMounted();
  const { collection: urlCollection, section: urlSection } = useGalleryFilters();
  // The static HTML has no query; highlight URL filters once hydrated.
  const collectionQuery = mounted ? urlCollection : "";
  const sectionQuery = mounted ? urlSection : "";
  const documentCollection = collections.find((group) =>
    group.sections.some((section) => section.items.some((item) => item.href === pathname)),
  );
  const documentSection = documentCollection?.sections.find((section) =>
    section.items.some((item) => item.href === pathname),
  );
  const legacyView = browseViews[pathname];
  // A share URL is a category path plus the component name.
  const shareView = collections
    .flatMap((group) => group.sections.map((section) => ({ group, section })))
    .find(({ section }) => pathname.startsWith(`${section.href}/`));
  const browsePage = pathname === "/" || pathname === "/components";
  const activeCollection =
    documentCollection?.slug ??
    legacyView?.collection ??
    shareView?.group.slug ??
    (browsePage ? collectionQuery : "");
  const activeSection =
    documentSection?.slug ??
    legacyView?.section ??
    shareView?.section.slug ??
    (browsePage ? sectionQuery : "");
  const totalCount = collections.reduce(
    (total, group) => total + group.sections.reduce((sum, section) => sum + section.count, 0),
    0,
  );
  const isMobile = useSyncExternalStore(subscribeToViewport, getMobileSnapshot, getServerSnapshot);
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const collapsed = useSidebarCollapsed();
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.key === "\\" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        toggleSidebar();
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);
  const previousPath = useRef(`${pathname}:${activeCollection}:${activeSection}`);
  const navigationRef = useRef<HTMLElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: Remeasure the active link after route or filter selection changes.
  useEffect(() => {
    if (isMobile && !open) return;
    const navigation = navigationRef.current;
    const active = Array.from(navigation?.querySelectorAll('a[aria-current="page"]') ?? []).pop();
    if (!navigation || !active) return;
    const bounds = navigation.getBoundingClientRect();
    const activeBounds = active.getBoundingClientRect();
    if (activeBounds.top < bounds.top || activeBounds.bottom > bounds.bottom)
      navigation.scrollTop += activeBounds.top - bounds.top - navigation.clientHeight / 2;
  }, [pathname, activeCollection, activeSection, isMobile, open]);
  useEffect(() => {
    if (previousPath.current !== `${pathname}:${activeCollection}:${activeSection}`) {
      setOpen(false);
      previousPath.current = `${pathname}:${activeCollection}:${activeSection}`;
    }
  }, [pathname, activeCollection, activeSection]);
  useEffect(() => {
    if (!isMobile) setOpen(false);
  }, [isMobile]);
  const headerCollection = activeCollection || (browsePage ? "components" : undefined);
  const navigation = (
    <>
      {isMobile ? (
        <div className="library-sidebar-brand">
          <Dialog.Close className="sidebar-dismiss" aria-label="Close navigation">
            <X size={20} />
          </Dialog.Close>
        </div>
      ) : null}
      <div className="sidebar-search">
        <Search size={16} aria-hidden="true" />
        <CommandMenu />
      </div>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Native links support keyboard activation. */}
      <nav
        ref={navigationRef}
        aria-label="Library navigation"
        className="library-sidebar-nav"
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) setOpen(false);
        }}
      >
        <div className="sidebar-primary sidebar-all">
          <Link
            href="/components"
            scroll={false}
            prefetch={false}
            className="sidebar-link"
            aria-current={browsePage ? "page" : undefined}
          >
            <LayoutGrid aria-hidden="true" />
            <span className="sidebar-link-text">All</span>
            <span className="sidebar-count">{totalCount}</span>
          </Link>
        </div>
        {collections.map((group) => (
          <div key={group.slug} className="sidebar-primary">
            {group.sections.map((category) => {
              const holdsPage = category.items.some((item) => item.href === pathname);
              const selected =
                !browsePage &&
                (holdsPage || (activeCollection === group.slug && activeSection === category.slug));
              return (
                <SidebarCategoryLink
                  key={`${group.slug}/${category.slug}`}
                  category={category}
                  selected={selected}
                />
              );
            })}
          </div>
        ))}
      </nav>
    </>
  );
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <header className="library-header">
        <div className="library-header-brand">
          <Link href="/" aria-label="Koray Motion home" className="library-wordmark">
            <span className="library-brand-icon">
              <AudioLines size={18} aria-hidden="true" />
            </span>
            Koray Motion
          </Link>
          <button
            type="button"
            className="sidebar-toggle header-sidebar-toggle"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            aria-controls="library-navigation"
            title={`${collapsed ? "Expand" : "Collapse"} sidebar (⌘\\)`}
            onClick={toggleSidebar}
          >
            <PanelLeft size={16} aria-hidden="true" />
          </button>
        </div>
        <nav className="library-header-nav" aria-label="Gallery views">
          {galleryLinks.map(({ href, label, collection }) => (
            <Link
              key={href}
              href={href}
              aria-current={headerCollection === collection ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="library-header-tools">
          <ModeToggle />
          <Dialog.Trigger asChild>
            <button type="button" className="library-menu" aria-label="Open categories">
              <Menu size={20} aria-hidden="true" />
            </button>
          </Dialog.Trigger>
        </div>
      </header>
      {!isMobile && (
        <aside id="library-navigation" className="library-sidebar">
          {navigation}
        </aside>
      )}
      <AnimatePresence>
        {open && isMobile && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay forceMount asChild>
              <motion.div
                className="library-navigation-scrim"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: reduceMotion ? 0 : 0.15 } }}
                transition={{ duration: reduceMotion ? 0 : 0.25 }}
              />
            </Dialog.Overlay>
            <Dialog.Content forceMount asChild aria-describedby={undefined}>
              <motion.aside
                id="library-navigation"
                className="library-shell library-sidebar library-sidebar-mobile"
                initial={{ x: reduceMotion ? 0 : "-100%", opacity: reduceMotion ? 0 : 1 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{
                  x: reduceMotion ? 0 : "-100%",
                  opacity: reduceMotion ? 0 : 1,
                  transition: { duration: reduceMotion ? 0 : 0.25, ease: [0.22, 1, 0.36, 1] },
                }}
                transition={
                  reduceMotion ? { duration: 0.12 } : { type: "spring", bounce: 0, duration: 0.32 }
                }
              >
                <Dialog.Title className="sr-only">Component library navigation</Dialog.Title>
                {navigation}
              </motion.aside>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
