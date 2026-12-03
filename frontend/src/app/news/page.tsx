import Link from "next/link";
import type { Metadata } from "next";
import { NewsList } from "@/components/NewsList";
import { NewsArchive } from "@/components/NewsArchive";
import { NewsTagBar } from "@/components/NewsTagBar";
import { PageIntro } from "@/components/Forms";
import { isGeneralNews } from "@/lib/cms/types";
import { loadNewsTags, loadPublicContent } from "@/lib/cms/public";
import { PublicMain } from "@/components/PublicMain";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Новости" };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() ?? "";

export default async function NewsPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; tag?: string | string[] }> }) {
  const [content, tags, params] = await Promise.all([loadPublicContent(), loadNewsTags(), searchParams]);
  // ?q= — поиск по архиву; ?tag= — новости с тегом (теги со страницы новости ведут сюда).
  const q = first(params.q).slice(0, 100);
  const wanted = first(params.tag);
  const tag = tags.find((item) => item.slug === wanted);
  const general = content.news.filter(isGeneralNews);
  const items = tag ? general.filter((item) => item.tags?.includes(tag.slug)) : general;

  return (
    <PublicMain>
      <PageIntro
        crumb={
          <>
            <Link href="/">Главная</Link> / Новости
          </>
        }
        title="Пресс-центр"
        lead="Новости биржи и срочные объявления. Сообщения эмитентов публикуются на страницах компаний."
      />
      <NewsTagBar tags={tags} active={tag?.slug ?? ""} empty={Boolean(tag) && !items.length} />
      <NewsList items={items} />
      {/* Новости прежнего сайта: только заголовки, полный текст — на kse.kg. */}
      <NewsArchive key={`${q}|${tag?.slug ?? ""}`} initialQuery={q} tag={tag?.slug} />
    </PublicMain>
  );
}
