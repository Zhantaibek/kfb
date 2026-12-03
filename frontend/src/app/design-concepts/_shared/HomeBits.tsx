import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ext, heroSlides, homeServices, homeSteps, siteNav, type loadFullHome } from "./full-home";
import { linkProps, longDate, num } from "./data";

/**
 * Остальные блоки текущей главной для «полных» макетов (варианты 77+): шапка, лента котировок, срочное
 * объявление, слайды первого экрана, аукционы ГЦБ, услуги, шаги, подвал. Разметка общая, оформление и
 * раскладка — из CSS-модуля варианта (prop css), как у FullBlocks.
 * Классы: siteHeader, logo, nav, tape, tapeTrack, urgent, slides, slide, actions, btn, ghostBtn, auctions,
 * services, steps, footer, footGrid, legal, muted.
 */
type Full = Awaited<ReturnType<typeof loadFullHome>>;
type Css = Readonly<Record<string, string>>;

/** Шапка: логотип и разделы сайта. slug — ссылка логотипа ведёт на сам вариант. */
export function SiteHeader({ slug, css, children }: { slug: string; css: Css; children?: ReactNode }) {
  return (
    <header className={css.siteHeader}>
      <Link href={`/design-concepts/${slug}`} className={css.logo} aria-label="Кыргызская фондовая биржа — главная">
        <Image src="/brand/kse-mark.png" alt="" width={36} height={33} priority />
        <span>Кыргызская фондовая биржа</span>
      </Link>
      <nav aria-label="Основные разделы" className={css.nav}>
        {siteNav.map((item) => (
          <Link key={item.label} href={item.href} {...linkProps(item.href)}>
            {item.label}
          </Link>
        ))}
      </nav>
      {children}
    </header>
  );
}

/** Бегущая лента котировок последней сессии. */
export function Tape({ f, css }: { f: Full; css: Css }) {
  if (!f.priced.length) return null;
  return (
    <div className={css.tape} aria-label="Котировки последней сессии">
      <div className={css.tapeTrack}>
        {[...f.priced, ...f.priced].map((item, i) => (
          <Link key={`${item.ticker}-${i}`} href={item.href} aria-hidden={i >= f.priced.length || undefined} tabIndex={i >= f.priced.length ? -1 : undefined}>
            <b>{item.ticker}</b> {num(item.price, 2)}
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Срочные объявления (если есть). */
export function Urgent({ f, css }: { f: Full; css: Css }) {
  if (!f.urgent.length) return null;
  return (
    <aside className={css.urgent} aria-label="Срочное объявление">
      <b>Срочно</b>
      {f.urgent.map((item) => (
        <Link key={item.key} href={item.href} {...ext(item.external)}>
          <small>{longDate(item.date)}</small> {item.title}
        </Link>
      ))}
    </aside>
  );
}

/** Слайды первого экрана главной: заголовок, текст, две кнопки. limit — сколько показать. */
export function Slides({ css, limit = 4 }: { css: Css; limit?: number }) {
  return (
    <div className={css.slides}>
      {heroSlides.slice(0, limit).map((s) => (
        <article key={s.title} className={css.slide}>
          <h3>{s.title}</h3>
          <p>{s.text}</p>
          <div className={css.actions}>
            <Link href={s.primary.href} className={css.btn}>
              {s.primary.label}
            </Link>
            <Link href={s.secondary.href} className={css.ghostBtn}>
              {s.secondary.label}
            </Link>
          </div>
        </article>
      ))}
    </div>
  );
}

/** Ближайшие аукционы ГЦБ. */
export function Auctions({ f, css }: { f: Full; css: Css }) {
  const list = f.data.auctions;
  if (!list.length) return <p className={css.muted}>Ближайших аукционов нет.</p>;
  return (
    <ul className={css.auctions}>
      {list.map((a) => (
        <li key={`${a.date}-${a.type}`}>
          <time>{a.date}</time>
          <b>{a.type}</b>
          <span>{a.volume}</span>
          <em>{a.status}</em>
        </li>
      ))}
    </ul>
  );
}

/** «Наши услуги». */
export function Services({ css }: { css: Css }) {
  return (
    <ul className={css.services}>
      {homeServices.map((s) => (
        <li key={s.title}>
          <Link href={s.href} {...linkProps(s.href)}>
            <b>{s.title}</b>
            <span>{s.text}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** «Как начать инвестировать» — четыре шага. */
export function Steps({ css }: { css: Css }) {
  return (
    <ol className={css.steps}>
      {homeSteps.map((s, i) => (
        <li key={s.title}>
          <small>{String(i + 1).padStart(2, "0")}</small>
          <b>{s.title}</b>
          <span>{s.text}</span>
          <Link href={s.href} {...linkProps(s.href)}>
            {s.link} →
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** Фото к слайдам первого экрана (по порядку heroSlides) — снимки сайта из public/hero (CREDITS.md). */
export const slidePhotos = ["/hero/kse-entrance-garden.jpg", "/hero/bishkek-ala-too.jpg", "/hero/market-charts.jpg", "/hero/issuer-signing.jpg"];

/** Фото к услугам (по порядку homeServices). */
export const servicePhotos = ["/hub/hub-market.jpg", "/hub/hub-listing.jpg", "/hub/hub-gcb.jpg", "/carousel/gold.jpg", "/hub/hub-disclosure.jpg", "/hub/hub-education.jpg"];

/** «Наши услуги» плитками с фото. Классы: photoServices, photo. */
export function PhotoServices({ css }: { css: Css }) {
  return (
    <ul className={css.photoServices}>
      {homeServices.map((s, i) => (
        <li key={s.title}>
          <Link href={s.href} {...linkProps(s.href)}>
            <span className={css.photo}>
              <Image src={servicePhotos[i]} alt="" fill sizes="(max-width: 720px) 100vw, 33vw" />
            </span>
            <b>{s.title}</b>
            <span>{s.text}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Новости биржи карточками с фото (из нашей CMS; без фото — обложка по теме). Классы: newsCards, photo. */
export function NewsCards({ f, css, limit = 4 }: { f: Full; css: Css; limit?: number }) {
  const list = f.data.news.slice(0, limit);
  if (!list.length) return <p className={css.muted}>Пока нет новостей.</p>;
  return (
    <ul className={css.newsCards}>
      {list.map((n) => (
        <li key={n.slug}>
          <Link href={`/news/${n.slug}`}>
            <span className={css.photo}>
              <Image src={n.photo} alt="" fill sizes="(max-width: 720px) 100vw, 40vw" />
            </span>
            <small>
              {longDate(n.date)}
              {n.tag ? ` · ${n.tag}` : ""}
            </small>
            <b>{n.title}</b>
            <span>{n.excerpt}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Подвал: о бирже, контакты, соцсети, копирайт и лицензия. */
export function Footer({ f, css }: { f: Full; css: Css }) {
  const { data } = f;
  return (
    <footer className={css.footer}>
      <div className={css.footGrid}>
        <div>
          <b>Кыргызская фондовая биржа</b>
          <p>{f.tagline}</p>
        </div>
        <div>
          <b>Контакты</b>
          {f.phones.map((phone) => (
            <a key={phone} href={`tel:${phone.replace(/[^\d+]/g, "")}`}>
              {phone}
            </a>
          ))}
          <a href={`mailto:${f.email}`}>{f.email}</a>
          <span>{f.address}</span>
        </div>
        <div>
          <b>Мы в соцсетях</b>
          {f.socials.length ? (
            f.socials.map((s) => (
              <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer">
                {s.label} ↗
              </a>
            ))
          ) : (
            <span>Ссылки на соцсети задаются в админке</span>
          )}
        </div>
      </div>
      <p className={css.legal}>
        {data.contacts.copyright}
        {data.contacts.license ? ` · Лицензия ${data.contacts.license}` : ""}
      </p>
    </footer>
  );
}
