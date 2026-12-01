import {
  type ShareParams,
  SharePreviewPage,
  shareMetadata,
  shareParams,
} from "@/app/(main)/_browse/share";

export const dynamicParams = false;

export function generateStaticParams() {
  const params = shareParams("sections");
  // Static export needs one route even before the first component exists.
  return params.length ? params : [{ category: "__empty__", name: "__empty__" }];
}

export function generateMetadata({ params }: { params: ShareParams }) {
  return shareMetadata("sections", params);
}

export default function Page({ params }: { params: ShareParams }) {
  return <SharePreviewPage group="sections" params={params} />;
}
