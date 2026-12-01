import type { LibraryComponent } from "@/lib/component-library";
import { getCollectionHref } from "@/lib/component-taxonomy";

/** The last path segment of a component doc, e.g. "card-stack". */
export function componentName(item: Pick<LibraryComponent, "href">) {
  return item.href.split("/").filter(Boolean).pop() ?? "";
}

/** The shareable gallery path: /components/cards/card-stack. */
export function componentShareHref(
  item: Pick<LibraryComponent, "href" | "collection" | "section">,
) {
  return `${getCollectionHref(item.collection, item.section)}/${componentName(item)}`;
}

export function findComponentBySharePath(items: LibraryComponent[], pathname: string) {
  const path = pathname.replace(/\/+$/, "");
  return items.find((item) => componentShareHref(item) === path) ?? null;
}
