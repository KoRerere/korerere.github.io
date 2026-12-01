import componentDates from "@/config/component-dates.json";
import { getComponentCategories } from "@/lib/component-categories";
import { getComponentPlacement } from "@/lib/component-taxonomy";
import { getPublishedCategoryDocs } from "@/lib/published-docs";

export type LibraryComponent = {
  title: string;
  description: string;
  href: string;
  category: string;
  categoryTitle: string;
  group: string;
  collection: string;
  section: string;
  story: string;
  /** The contributor named in the docs frontmatter, for the card credit. */
  author?: string;
  /** The component reacts to hover itself; the card then leaves the feedback to it. */
  hasHover: boolean;
  /** The day the component was added, for the newest-first order. */
  date: string;
};

/** Read the same example named in the documentation. */
export function getDocStory(body: string) {
  return body.match(/<ComponentPreview\s+name=["']([^"']+)/)?.[1] ?? "";
}

const byNewest = (a: LibraryComponent, b: LibraryComponent) =>
  b.date.localeCompare(a.date) || a.title.localeCompare(b.title);

export function getComponentLibrary(): LibraryComponent[] {
  return getComponentCategories()
    .flatMap((category) =>
      getPublishedCategoryDocs(category.slug).map((doc) => {
        const placement = getComponentPlacement(doc);
        return {
          title: doc.title,
          description: doc.description,
          href: doc.slug,
          category: category.slug,
          categoryTitle: placement.section.title,
          group: placement.collection.title,
          collection: placement.collection.slug,
          section: placement.section.slug,
          story: getDocStory(doc.body),
          author: doc.author,
          hasHover: doc.labels?.some((label) => label.toLowerCase() === "hover") ?? false,
          // Missing from the map means it was added after the last sync: newest of all.
          date:
            (componentDates as Record<string, string>)[doc.slug] ?? doc.dateModified.slice(0, 10),
        };
      }),
    )
    .sort(byNewest);
}
