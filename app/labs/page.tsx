import type { Metadata, Viewport } from "next";

import { ShareButton } from "@/app/labs/share-button";

import "./labs.css";

const DEMO_PATH = "/labs/smart-lid/index.html";

export const metadata: Metadata = {
  // The shared link resolves against this page's own host, not the library's canonical domain.
  metadataBase: new URL("https://korerere.github.io"),
  // Absolute: this page is a standalone prototype and does not borrow the library masthead.
  title: { absolute: "Smart Lid · 0.9″ OLED 交互原型" },
  description:
    "0.9 英寸 1:2 OLED 瓶盖屏的交互原型：温度、饮水、UV 与两步解锁手势，可直接在浏览器里操作。",
  openGraph: {
    type: "website",
    title: "Smart Lid · 0.9″ OLED 交互原型",
    description: "0.9 英寸 1:2 OLED 瓶盖屏的交互原型，可直接在浏览器里操作。",
    images: [{ url: "/labs/share.png", width: 1200, height: 630, alt: "Smart Lid 交互原型" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Smart Lid · 0.9″ OLED 交互原型",
    description: "0.9 英寸 1:2 OLED 瓶盖屏的交互原型，可直接在浏览器里操作。",
    images: ["/labs/share.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#08080a",
};

export default function LabsPage() {
  return (
    <main className="labs-shell">
      <header className="labs-bar">
        <p className="labs-bar__title">
          <span className="labs-bar__mark">Smart Lid</span>
          <span className="labs-bar__spec">0.9″ · 1:2 · 10.2 × 20.4 mm</span>
        </p>
        <div className="labs-bar__actions">
          <ShareButton />
          <a className="labs-bar__open" href={DEMO_PATH} target="_blank" rel="noreferrer">
            全屏打开 <span aria-hidden="true">↗</span>
          </a>
        </div>
      </header>
      <div className="labs-frame">
        <iframe
          className="labs-frame__demo"
          src={DEMO_PATH}
          title="Smart Lid 0.9 英寸 OLED 交互原型"
        />
      </div>
    </main>
  );
}
