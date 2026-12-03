import type { CmsI18n } from "@/lib/cms/types";

/**
 * Теги новостей (список ведётся в админке «Теги новостей»). label — по-русски, переводы — в i18n.ky/en.label.
 * keywords приходят только в админку: по ним форма новости подсказывает теги (как сервер размечает архив).
 */
export type NewsTag = { slug: string; label: string; i18n?: CmsI18n; keywords?: string; order?: number };

/** Название тега на языке сайта; перевода нет — русское. */
export function tagLabel(tag: Pick<NewsTag, "label" | "i18n">, lang: string) {
  if (lang === "ky" || lang === "en") return tag.i18n?.[lang]?.label?.trim() || tag.label;
  return tag.label;
}

/** «облигац, бонд\nГКО» → ["облигац", "бонд", "гко"] — как на сервере (news-tags.ts). */
export function keywordList(keywords: string) {
  return keywords
    .split(/[,;\n]+/)
    .map((word) => word.trim().toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " "))
    .filter((word) => word.length >= 2);
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Теги, подходящие тексту по ключевым словам (ключевое слово — в начале слова). */
export function suggestTags(text: string, tags: NewsTag[]) {
  const normalized = text.replace(/<[^>]*>/g, " ").toLowerCase().replace(/ё/g, "е");
  return tags
    .filter((tag) => {
      const words = keywordList(tag.keywords ?? "");
      if (!words.length) return false;
      return new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${words.map(escapeRegExp).join("|")})`, "u").test(normalized);
    })
    .map((tag) => tag.slug);
}
