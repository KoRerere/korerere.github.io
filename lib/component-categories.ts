import { componentCategories, getCollectionHref } from "@/lib/component-taxonomy";
import { publishedCategoryItemCount } from "@/lib/published-docs";

export type ComponentCategory = {
  slug: string;
  title: string;
  href: string;
  count: number;
};

/**
 * The complete category frame, including empty ones, so the library can start with no
 * components and fill in as docs are added.
 */
export function getComponentCategories(): ComponentCategory[] {
  return Object.entries(componentCategories)
    .map(([slug, category]) => ({
      slug,
      title: category.title,
      href: getCollectionHref(category.group, category.path),
      count: publishedCategoryItemCount(slug),
    }))
    .sort((a, b) => a.title.localeCompare(b.title));
}
