import { AppProviders } from "@/components/AppProviders";
import { MarketDataProvider } from "@/components/MarketDataProvider";
import { loadMarketData } from "@/lib/market-data";
import { SiteChrome } from "@/components/SiteChrome";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { Manrope, Montserrat, Nunito_Sans, Unbounded } from "next/font/google";
import type { ReactNode } from "react";
import { a11yScript } from "@/lib/a11y-settings";
import "./globals.css";

const sans = Manrope({
  variable: "--font-sans",
  subsets: ["latin", "cyrillic"],
  display: "swap",
});

const display = Unbounded({
  subsets: ["latin", "cyrillic"],
  variable: "--font-display",
});

// Надпись «Kyrgyz Stock Exchange» на заставке при входе.
const brand = Montserrat({
  subsets: ["latin"],
  weight: ["700"],
  variable: "--font-brand",
  display: "swap",
});

/**
 * Шрифт сайта — Avenir. Он платный и есть только на Mac/iPhone (там берётся системный), поэтому для Windows и
 * Android подставляется Nunito Sans — ближайший к нему бесплатный шрифт. Чуть жирнее обычного: текст 500,
 * заголовки 800. Макеты /design-concepts (метка data-original-fonts) остаются на Manrope и Unbounded.
 */
const avenirFallback = Nunito_Sans({ subsets: ["latin", "cyrillic"], weight: ["400", "500", "600", "700", "800", "900"], display: "swap" });
const avenir = `"Avenir Next", Avenir, ${avenirFallback.style.fontFamily}, system-ui, sans-serif`;
const siteFontCss = `html:not(:has([data-original-fonts])){--font-sans:${avenir};--font-display:${avenir};}
html:not(:has([data-original-fonts])) body{font-weight:500;}
html:not(:has([data-original-fonts])) :is(h1,h2,h3){font-weight:800;}`;

const baseMetadata: Metadata = {
  metadataBase: new URL("https://kse.kg"),
  title: {
    default: "Кыргызская фондовая биржа — финансовый рынок Кыргызстана",
    template: "%s | Кыргызская фондовая биржа",
  },
  description:
    "Официальный портал Кыргызской фондовой биржи: котировки, итоги торгов, листинг, раскрытие информации и инвестиции в ГЦБ.",
  keywords: [
    "Кыргызская фондовая биржа",
    "КФБ",
    "KSE",
    "котировки",
    "ценные бумаги",
    "ГЦБ",
    "Кыргызстан",
  ],
  icons: {
    icon: "/brand/kse-mark.jpg",
    apple: "/brand/kse-mark.jpg",
  },
  openGraph: {
    type: "website",
    locale: "ru_KG",
    siteName: "Кыргызская фондовая биржа",
    title: "Кыргызская фондовая биржа",
    description:
      "Финансовый рынок Кыргызстана — котировки, листинг и раскрытие информации.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Кыргызская фондовая биржа",
    description: "Котировки, листинг и раскрытие информации.",
  },
};

/**
 * Canonical и og:url — адрес самой страницы (путь передаёт src/proxy.ts), а не главной для всех.
 * Страница может переопределить их в своей metadata.
 */
export async function generateMetadata(): Promise<Metadata> {
  const path = (await headers()).get("x-pathname") || "/";
  return {
    ...baseMetadata,
    alternates: { canonical: path },
    openGraph: { ...baseMetadata.openGraph, url: path },
  };
}

const themeScript = `try{var t=localStorage.getItem("kse-theme");if(t==="dark"||t==="light"){document.documentElement.setAttribute("data-theme",t)}else{document.documentElement.setAttribute("data-theme","dark")}}catch(e){}try{if(sessionStorage.getItem("kse-splash")){document.documentElement.setAttribute("data-splash","seen")}}catch(e){}`;

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Живые данные kse.kg для бегущей строки, подвала и главной (или демо, если их ещё нет).
  const market = await loadMarketData();
  return (
    <html
      lang="ru"
      className={`${sans.variable} ${display.variable} ${brand.variable}`}
      data-theme="dark"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        {/* Обычный inline-скрипт, а не next/script: beforeInteractive в App Router ставится в очередь и выполняется
            только после загрузки JS — до этого на миг была видна заставка (тёмный фон) и тема по умолчанию. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript + a11yScript }} />
        <style>{siteFontCss}</style>
      </head>
      <body>
        <AppProviders>
          <MarketDataProvider value={market}>
            <SiteChrome>{children}</SiteChrome>
          </MarketDataProvider>
        </AppProviders>
      </body>
    </html>
  );
}