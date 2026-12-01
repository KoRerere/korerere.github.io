import type { MetadataRoute } from "next";

import { docs as allDocs } from "#site/content";
import { getComponentCategories } from "@/lib/component-categories";
import { componentGroups } from "@/lib/component-taxonomy";
import { isCategoryIndexDoc } from "@/lib/published-docs";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const domain = process.env.NEXT_PUBLIC_APP_URL;
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${domain}/`, lastModified: now },
    { url: `${domain}/components`, lastModified: now },
    { url: `${domain}/effects`, lastModified: now },
    { url: `${domain}/sections`, lastModified: now },
  ];

  const browseRoutes: MetadataRoute.Sitemap = [
    ...componentGroups
      .filter((group) => group.href !== "/components")
      .map((group) => ({ url: `${domain}${group.href}`, lastModified: now })),
    ...getComponentCategories().map((category) => ({
      url: `${domain}${category.href}`,
      lastModified: now,
    })),
  ];

  const docRoutes = allDocs.flatMap((doc) =>
    doc.published && !isCategoryIndexDoc(doc)
      ? [{ url: `${domain}${doc.slug}`, lastModified: doc.date ?? doc.dateModified ?? now }]
      : [],
  );

  return [...staticRoutes, ...browseRoutes, ...docRoutes];
}
