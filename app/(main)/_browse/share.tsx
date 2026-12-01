import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ComponentGallery } from "@/components/component-gallery";
import { getComponentLibrary } from "@/lib/component-library";
import { componentShareHref } from "@/lib/component-share";
import { type ComponentGroupSlug, getLibraryCollections } from "@/lib/component-taxonomy";
import { createPageMetadata } from "@/lib/metadata";

export type ShareParams = Promise<{ category: string; name: string }>;

export function shareParams(group: ComponentGroupSlug) {
  return getComponentLibrary()
    .filter((item) => item.collection === group)
    .map((item) => {
      const segments = componentShareHref(item).split("/").filter(Boolean);
      return { category: segments[1], name: segments[2] };
    });
}

export function findShareItem(group: ComponentGroupSlug, category: string, name: string) {
  return (
    getComponentLibrary().find(
      (item) => componentShareHref(item) === `/${group}/${category}/${name}`,
    ) ?? null
  );
}

export async function shareMetadata(group: ComponentGroupSlug, params: ShareParams) {
  const { category, name } = await params;
  const item = findShareItem(group, category, name);
  if (!item) return {};
  return createPageMetadata({
    title: item.title,
    description: item.description,
    path: componentShareHref(item),
  });
}

export async function SharePreviewPage({
  group,
  params,
}: {
  group: ComponentGroupSlug;
  params: ShareParams;
}) {
  const { category, name } = await params;
  const items = getComponentLibrary();
  const item = items.find((entry) => componentShareHref(entry) === `/${group}/${category}/${name}`);
  if (!item) notFound();
  return (
    <Suspense>
      <ComponentGallery
        items={items}
        collections={getLibraryCollections(items)}
        collectionPage={{ collection: item.collection, section: item.section }}
        sharedItem={item}
      />
    </Suspense>
  );
}
