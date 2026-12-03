import type { NewsTag } from "@/lib/cms/news-tags";
import type {
  CmsIssuer,
  CmsListingEntry,
  CmsNews,
  CmsPage,
  CmsSiteSettings,
  DisclosureEvent,
  IssuerData,
  PublicContent,
} from "@/lib/cms/types";

const apiUrl = process.env.API_URL ?? "http://localhost:4000";

const emptySettings: CmsSiteSettings = {
  id: "site",
  tagline: "",
  address: "",
  phones: "",
  emails: "",
  fax: "",
  facebookUrl: "",
  instagramUrl: "",
  telegramUrl: "",
  license: "",
  copyright: "",
  eduUrl: "",
  disclosurePhone: "",
  eduPhone: "",
  i18n: {},
  updatedAt: "",
};

export async function loadPublicContent(): Promise<PublicContent> {
  try {
    return await getPublicContent();
  } catch {
    return { news: [], slides: [], media: [], pages: [], menu: [], hubs: [], management: [], partners: [], sustainableBonds: [], esgReports: [], verifiers: [], gcbParticipants: [], landingSections: [], settings: emptySettings };
  }
}

export async function getPublicContent(): Promise<PublicContent> {
  const response = await fetch(`${apiUrl}/api/public/content`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error("CMS API недоступен");
  }
  return (await response.json()) as PublicContent;
}

export async function loadIssuerData(): Promise<IssuerData> {
  try {
    const response = await fetch(`${apiUrl}/api/public/issuers`, { cache: "no-store" });
    if (!response.ok) throw new Error("CMS API недоступен");
    return (await response.json()) as IssuerData;
  } catch {
    return { issuers: [], listing: [] };
  }
}

/** События эмитента из базы (синхронизация с kse.kg + добавленные в админке). API недоступен — пустой список. */
export async function loadDisclosures(slug: string): Promise<DisclosureEvent[]> {
  try {
    const response = await fetch(`${apiUrl}/api/public/disclosure/${encodeURIComponent(slug)}`, { cache: "no-store" });
    if (!response.ok) throw new Error("CMS API недоступен");
    return (await response.json()) as DisclosureEvent[];
  } catch {
    return [];
  }
}

export function findIssuer(data: IssuerData, slug: string): CmsIssuer | undefined {
  const key = slug.toLowerCase();
  return data.issuers.find((item) => item.slug.toLowerCase() === key);
}

export function findListingBySlug(data: IssuerData, slug: string): CmsListingEntry | undefined {
  const key = slug.toLowerCase();
  return data.listing.find((item) => item.issuerSlug.toLowerCase() === key);
}

export function findNews(content: PublicContent, slug: string): CmsNews | undefined {
  return content.news.find((item) => item.slug === slug);
}

export function findPage(content: PublicContent, slug: string): CmsPage | undefined {
  return findPageByPath(content, `/p/${slug}`) ?? findPageByPath(content, `/${slug}`);
}

export function findPageByPath(content: PublicContent, path: string): CmsPage | undefined {
  const clean = path.startsWith("/") ? path.replace(/\/$/, "") || "/" : `/${path}`;
  return content.pages.find((item) => item.path === clean || item.path === path);
}

/** Новость в подборке рекомендаций: своя (url пустой — /news/slug) или архивная (url — на kse.kg). Дата — ДД.ММ.ГГГГ. */
export type RelatedNewsItem = Pick<CmsNews, "slug" | "date" | "tag" | "kind" | "title" | "excerpt" | "photo" | "i18n"> & { url: string };
/** Тег в подборке: own — тег самой открытой новости (они идут первыми). */
export type RelatedTopic = NewsTag & { own: boolean };
export type RelatedNews = { similar: RelatedNewsItem[]; more: RelatedNewsItem[]; topics: RelatedTopic[] };
export type RelatedByLang = Record<"ru" | "ky" | "en", RelatedNews>;

/**
 * «Похожие новости», «Читайте также» и темы для страницы новости — на всех языках сайта (архив kse.kg вёлся
 * отдельно на каждом). API недоступен — пустые подборки, страница новости откроется и без них.
 */
export async function loadRelatedNews(slug: string): Promise<RelatedByLang> {
  const empty: RelatedNews = { similar: [], more: [], topics: [] };
  const get = async (lang: string) => {
    try {
      const response = await fetch(`${apiUrl}/api/public/news/related/${encodeURIComponent(slug)}?lang=${lang}`, { cache: "no-store" });
      return response.ok ? ((await response.json()) as RelatedNews) : empty;
    } catch {
      return empty;
    }
  };
  const [ru, ky, en] = await Promise.all([get("ru"), get("ky"), get("en")]);
  return { ru, ky, en };
}

/** Список тегов новостей для сайта (фильтр на странице «Новости»). API недоступен — пустой список. */
export async function loadNewsTags(): Promise<NewsTag[]> {
  try {
    const response = await fetch(`${apiUrl}/api/public/news/tags`, { cache: "no-store" });
    return response.ok ? ((await response.json()) as NewsTag[]) : [];
  } catch {
    return [];
  }
}
