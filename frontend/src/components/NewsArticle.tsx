"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { PageIntro } from "@/components/Forms";
import { RichHtml } from "@/components/RichHtml";
import { PublicMain } from "@/components/PublicMain";
import { socialIcons } from "@/components/social-icons";
import { mediaSrc } from "@/lib/cms/media-src";
import { formatFileSize } from "@/lib/news-content";
import { useLang, useTr } from "@/lib/use-tr";
import { useLocalized, useLocalizedList } from "@/lib/cms/use-localized";
import { useSiteNav } from "@/lib/cms/use-site-nav";
import { tagLabel } from "@/lib/cms/news-tags";
import type { RelatedByLang, RelatedNewsItem } from "@/lib/cms/public";
import type { CmsNews } from "@/lib/cms/types";
import ui from "@/app/ui.module.css";
import css from "./NewsArticle.module.css";

/** Метка рубрики в подборках: цвет — по виду новости. */
function badge(item: RelatedNewsItem) {
  if (item.kind === "urgent") return { label: "Срочно", tone: "urgent" };
  if (item.kind === "company") return { label: "Компания", tone: "company" };
  if (/аналит/i.test(item.tag)) return { label: "Аналитика", tone: "analytics" };
  return { label: "Биржа", tone: "exchange" };
}

/** Фото для карточки без своего фото — по теме заголовка, из фотографий сайта (сначала самые подходящие). */
function fallbackPhotos(item: RelatedNewsItem) {
  const text = `${item.title} ${item.tag}`;
  const general = ["/hub/hub-news.jpg", "/carousel/city.jpg", "/carousel/office.jpg", "/carousel/meeting.jpg", "/hero/bishkek-ala-too.jpg"];
  if (/ГЦБ|государствен|казначей|облигац|аукцион/i.test(text)) return ["/hub/hub-gcb.jpg", "/carousel/trading.jpg", "/hero/market-charts.jpg", ...general];
  if (/обзор торгов|итоги торгов|торг/i.test(text)) return ["/hub/hub-market.jpg", "/hero/market-charts.jpg", "/carousel/trading.jpg", ...general];
  if (/листинг/i.test(text)) return ["/hub/hub-listing.jpg", "/hero/issuer-signing.jpg", ...general];
  if (/аналит|индекс/i.test(text)) return ["/hub/hub-analytics.jpg", "/hero/market-charts.jpg", ...general];
  if (/устойчив|ESG|зел[её]н/i.test(text)) return ["/landing/sust-banner.jpg", "/landing/sust-project-earth.jpg", ...general];
  if (item.kind === "company") return ["/hub/hub-disclosure.jpg", "/hero/issuer-signing.jpg", ...general];
  return general;
}

/** Фото карточек «Читайте также»: своё фото новости или подходящее по теме — без повторов в одном списке. */
function cardPhotos(items: RelatedNewsItem[]) {
  const used = new Set<string>();
  return items.map((item) => {
    const photo = item.photo || fallbackPhotos(item).find((src) => !used.has(src)) || "/hub/hub-news.jpg";
    used.add(photo);
    return photo;
  });
}

/** Ссылка на новость подборки: своя — на нашей странице, архивная — на kse.kg в новой вкладке. */
function NewsLink({ item, className, children }: { item: RelatedNewsItem; className: string; children: ReactNode }) {
  if (item.url) {
    return (
      <a className={className} href={item.url} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  return (
    <Link className={className} href={`/news/${item.slug}`}>
      {children}
    </Link>
  );
}

function Meta({ item }: { item: RelatedNewsItem }) {
  const tr = useTr();
  const { label, tone } = badge(item);
  return (
    <span className={css.meta}>
      <span className={css.badge} data-tone={tone}>
        {tr(label)}
      </span>
      <span className={css.date}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="4" y="5.5" width="16" height="14" rx="2" />
          <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
        </svg>
        {item.date}
      </span>
    </span>
  );
}

/**
 * Страница новости: текст слева, справа — «Похожие новости», темы и соцсети; под текстом — «Читайте также».
 * Подборки считает сервер (/api/public/news/related): сначала свои новости сайта, архив kse.kg — дополнением.
 * issuer — эмитент новости компании (для хлебных крошек), страница находит его на сервере.
 */
export function NewsArticle({ item, related, issuer }: { item: CmsNews; related: RelatedByLang; issuer?: { slug: string; name: string } }) {
  const loc = useLocalized(item, ["title", "excerpt", "body", "tag"]);
  const tr = useTr();
  const lang = useLang();
  const { settings } = useSiteNav();
  const picked = related[lang] ?? related.ru;
  const similar = useLocalizedList(picked.similar, ["title", "excerpt", "tag"]);
  const more = useLocalizedList(picked.more, ["title", "excerpt", "tag"]);
  const morePhotos = cardPhotos(more);
  const attachments = item.attachments ?? [];
  const socials = [
    { href: settings.facebookUrl, label: "Facebook", icon: socialIcons.facebook },
    { href: settings.instagramUrl, label: "Instagram", icon: socialIcons.instagram },
    { href: settings.telegramUrl, label: "Telegram", icon: socialIcons.telegram },
  ].filter((social) => social.href);

  return (
    <PublicMain>
      <PageIntro
        crumb={
          issuer ? (
            <>
              <Link href="/">Главная</Link> / <Link href="/disclosure">Центр раскрытия информации</Link> /{" "}
              <Link href={`/disclosure/${issuer.slug}`}>{issuer.name}</Link> / {loc.tag}
            </>
          ) : (
            <>
              <Link href="/">Главная</Link> / <Link href="/news">Новости</Link> / {loc.tag}
            </>
          )
        }
        title={loc.title}
        lead={`${loc.date} · ${loc.tag}`}
      />
      <div className={css.layout}>
        <div className={css.main}>
          {loc.photo ? (
            <div className={css.photo}>
              <Image src={mediaSrc(loc.photo)} alt="" fill sizes="(max-width: 1000px) 100vw, 860px" style={{ objectFit: "cover" }} unoptimized />
            </div>
          ) : null}
          <article className={ui.card}>
            <RichHtml html={loc.body} />
            {attachments.length ? (
              <section className={ui.newsDocs} aria-labelledby="news-docs">
                <h2 id="news-docs">{tr("Документы")}</h2>
                <ul>
                  {attachments.map((doc) => (
                    <li key={doc.url}>
                      <a href={mediaSrc(doc.url)} target="_blank" rel="noopener noreferrer" download>
                        <span className={ui.newsDocExt}>{doc.ext.toUpperCase()}</span>
                        <span>
                          <b>{doc.name}</b>
                          <small>
                            {doc.ext.toUpperCase()}
                            {doc.size ? ` · ${formatFileSize(doc.size)}` : ""}
                          </small>
                        </span>
                        <span className={ui.newsDocAction}>{tr("Скачать")}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </article>

          {more.length ? (
            <section className={css.more} aria-labelledby="news-more">
              <h2 id="news-more">{tr("Читайте также")}</h2>
              <ul>
                {more.map((news, index) => (
                  <li key={news.slug}>
                    <NewsLink item={news} className={css.moreItem}>
                      <span className={css.moreText}>
                        <Meta item={news} />
                        <b>{news.title}</b>
                        {news.excerpt ? <span className={css.moreExcerpt}>{news.excerpt}</span> : null}
                        {news.url ? <span className={css.source}>{tr("Читать на kse.kg")} ↗</span> : null}
                      </span>
                      {/* eslint-disable-next-line @next/next/no-img-element -- фото из медиатеки CMS или сайта, размеры разные */}
                      <img className={css.moreImg} src={mediaSrc(morePhotos[index])} alt="" loading="lazy" />
                    </NewsLink>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <aside className={css.aside}>
          {similar.length ? (
            <section aria-labelledby="news-similar">
              <h2 id="news-similar">{tr("Похожие новости")}</h2>
              <ul className={css.similar}>
                {similar.map((news) => (
                  <li key={news.slug}>
                    <NewsLink item={news} className={css.similarItem}>
                      <Meta item={news} />
                      <span className={css.similarTitle}>{news.title}</span>
                    </NewsLink>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {picked.topics.length ? (
            <section aria-labelledby="news-topics">
              <h2 id="news-topics">{tr("Поиск по тегам")}</h2>
              <ul className={css.topics}>
                {picked.topics.map((topic) => (
                  <li key={topic.slug}>
                    {/* Теги этой новости выделены; все ведут к списку новостей с этим тегом. */}
                    <Link href={`/news?tag=${encodeURIComponent(topic.slug)}#news-list`} data-own={topic.own ? "true" : undefined}>
                      {tagLabel(topic, lang)}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {socials.length ? (
            <section aria-labelledby="news-follow">
              <h2 id="news-follow">{tr("Следите за нами")}</h2>
              <ul className={css.socials}>
                {socials.map((social) => (
                  <li key={social.label}>
                    <a href={social.href} target="_blank" rel="noopener noreferrer">
                      <span className={css.socialIcon}>{social.icon}</span>
                      <span>
                        <b>{social.label}</b>
                        <small>{tr("Новости биржи")}</small>
                      </span>
                      <span className={css.follow}>{tr("Подписаться")}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>
    </PublicMain>
  );
}
