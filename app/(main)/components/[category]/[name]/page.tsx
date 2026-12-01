import {
  type ShareParams,
  SharePreviewPage,
  shareMetadata,
  shareParams,
} from "@/app/(main)/_browse/share";

export const dynamicParams = false;

export function generateStaticParams() {
  const params = shareParams("components");
  // Static export needs one route even before the first component exists.
  return params.length ? params : [{ category: "__empty__", name: "__empty__" }];
}

export function generateMetadata({ params }: { params: ShareParams }) {
  return shareMetadata("components", params);
}

export default function Page({ params }: { params: ShareParams }) {
  return <SharePreviewPage group="components" params={params} />;
}
