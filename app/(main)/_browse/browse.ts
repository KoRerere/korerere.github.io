import type { Metadata } from "next";
import {
  type ComponentGroupSlug,
  categoryAtPath,
  componentCategories,
  componentGroups,
  getCollectionHref,
} from "@/lib/component-taxonomy";
import { buildCategoryMetadata, createPageMetadata } from "@/lib/metadata";
import { getPublishedDoc } from "@/lib/published-docs";

export type CategoryParams = Promise<{ category: string }>;

/** Every category in a group, including empty ones, so the frame has all of its routes. */
export function categoryParams(group: ComponentGroupSlug) {
  return Object.entries(componentCategories).flatMap(([, category]) =>
    category.group === group ? [{ category: category.path }] : [],
  );
}

export function groupMetadata(group: ComponentGroupSlug): Metadata {
  const { title, description, href } = componentGroups.find((item) => item.slug === group)!;
  return createPageMetadata({
    title: { absolute: `Animated React ${title} (Tailwind CSS) | Animata` },
    description: `${description} Free to copy into any React or Next.js project. MIT licensed.`,
    path: href,
  });
}

export async function categoryMetadata(
  group: ComponentGroupSlug,
  params: CategoryParams,
): Promise<Metadata> {
  const slug = categoryAtPath(group, (await params).category);
  if (!slug) return {};
  const category = componentCategories[slug];
  const doc = getPublishedDoc(slug);
  if (doc) return buildCategoryMetadata(doc, getCollectionHref(group, slug));
  return createPageMetadata({
    title: category.title,
    description: category.title,
    path: getCollectionHref(group, category.path),
  });
}
