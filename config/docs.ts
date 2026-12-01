import type { MainNavItem, SidebarNavItem } from "@/types";

interface DocsConfig {
  mainNav: MainNavItem[];
  sidebarNav: SidebarNavItem[];
}

/**
 * The search palette and docs pager read from here. Content is intentionally empty:
 * the framework starts with no components and no docs.
 */
export const docsConfig: DocsConfig = {
  mainNav: [
    { title: "Library", href: "/components" },
    { title: "Effects", href: "/effects" },
    { title: "Sections", href: "/sections" },
  ],
  sidebarNav: [],
};
