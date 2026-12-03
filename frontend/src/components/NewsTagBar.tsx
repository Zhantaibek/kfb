"use client";

import Link from "next/link";
import { tagLabel, type NewsTag } from "@/lib/cms/news-tags";
import { useLang, useTr } from "@/lib/use-tr";
import css from "./NewsTagBar.module.css";

/**
 * Фильтр по тегам на странице «Новости»: «Все» и теги из админки. Выбранный тег отбирает и новости сайта,
 * и архив kse.kg ниже. empty — у новостей сайта такого тега нет (архив при этом может что-то найти).
 */
export function NewsTagBar({ tags, active, empty }: { tags: NewsTag[]; active: string; empty: boolean }) {
  const lang = useLang();
  const tr = useTr();
  if (!tags.length) return null;
  return (
    <nav className={css.bar} id="news-list" aria-label={tr("Теги новостей")}>
      <ul>
        <li>
          <Link href="/news#news-list" aria-current={active ? undefined : "page"} scroll={false}>
            {tr("Все новости")}
          </Link>
        </li>
        {tags.map((tag) => (
          <li key={tag.slug}>
            <Link href={`/news?tag=${encodeURIComponent(tag.slug)}#news-list`} aria-current={tag.slug === active ? "page" : undefined} scroll={false}>
              {tagLabel(tag, lang)}
            </Link>
          </li>
        ))}
      </ul>
      {empty ? <p className={css.empty}>{tr("Среди новостей сайта с этим тегом пока ничего нет — смотрите архив ниже.")}</p> : null}
    </nav>
  );
}
