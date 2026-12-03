import Image from "next/image";
import Link from "next/link";
import { Feed, MarketTabs, Partners, Trades, TradingRows } from "./FullBlocks";
import { Auctions, NewsCards, PhotoServices, slidePhotos } from "./HomeBits";
import { heroSlides, type loadFullHome } from "./full-home";

/**
 * Готовые разделы главной с заголовками для креативных макетов (87+): слайды, рынок, услуги, новости, партнёры.
 * Оформление — home-sections.module.css (через mergeCss), вариант может переопределить своим модулем.
 * Классы: section, head, slides3, photo, trio, stack, card, cardHead, scroll.
 */
type Full = Awaited<ReturnType<typeof loadFullHome>>;
type Css = Readonly<Record<string, string>>;

/** Слайды 2–4 главной карточками с фото. */
export function SlidesRow({ css }: { css: Css }) {
  const [, ...rest] = heroSlides;
  return (
    <ul className={css.slides3} aria-label="Главное на бирже">
      {rest.map((s, i) => (
        <li key={s.title}>
          <Link href={s.primary.href}>
            <span className={css.photo}>
              <Image src={i === 0 ? "/carousel/meeting.jpg" : slidePhotos[i + 1]} alt="" fill sizes="(max-width: 720px) 100vw, 33vw" />
            </span>
            <b>{s.title}</b>
            <span>{s.text}</span>
            <em>{s.primary.label} →</em>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Заголовок раздела: h2, пояснение и ссылка «ещё». */
export function SectionHead({ id, title, more, note, css }: { id: string; title: string; more?: { label: string; href: string }; note?: string; css: Css }) {
  return (
    <div className={css.head}>
      <h2 id={id}>{title}</h2>
      {note ? <p>{note}</p> : null}
      {more ? (
        <Link href={more.href} className={css.more}>
          {more.label} →
        </Link>
      ) : null}
    </div>
  );
}

/** Рынок: итоги сессии, котировки по секциям, сделки, аукционы ГЦБ. */
export function MarketSection({ f, css, id, title = "Рынок сегодня" }: { f: Full; css: Css; id: string; title?: string }) {
  return (
    <section className={css.section} aria-labelledby={id}>
      <SectionHead id={id} title={title} more={{ label: "Итоги торгов", href: "/market" }} css={css} />
      <div className={css.trio}>
        <div className={css.card}>
          <h3>Итоги сессии</h3>
          <TradingRows f={f} css={css} />
        </div>
        <div className={`${css.card} ${css.scroll}`}>
          <h3>Котировки</h3>
          <MarketTabs f={f} css={css} limit={6} />
        </div>
        <div className={css.stack}>
          <div className={css.card}>
            <h3>Сделки сессии</h3>
            <Trades f={f} css={css} limit={4} />
          </div>
          <div className={css.card}>
            <div className={css.cardHead}>
              <h3>Аукционы ГЦБ</h3>
              <Link href="/gcb/results" className={css.more}>
                Результаты →
              </Link>
            </div>
            <Auctions f={f} css={css} />
          </div>
        </div>
      </div>
    </section>
  );
}

export function ServicesSection({ css, id }: { css: Css; id: string }) {
  return (
    <section className={css.section} aria-labelledby={id}>
      <SectionHead id={id} title="Наши услуги" more={{ label: "О бирже", href: "/about" }} css={css} />
      <PhotoServices css={css} />
    </section>
  );
}

export function NewsSection({ f, css, id }: { f: Full; css: Css; id: string }) {
  return (
    <section className={css.section} aria-labelledby={id}>
      <SectionHead id={id} title="Будьте в курсе" more={{ label: "Все новости", href: "/news" }} css={css} />
      <NewsCards f={f} css={css} limit={3} />
      <div className={css.card}>
        <div className={css.cardHead}>
          <h3>Новости компаний</h3>
          <Link href="/disclosure" className={css.more}>
            Все сообщения →
          </Link>
        </div>
        <Feed items={f.companyFeed} css={css} limit={4} />
      </div>
    </section>
  );
}

/** Отрасли эмитентов (фото public/sectors, CREDITS.md) — подпись: отрасль и компания-эмитент. */
const industries = [
  { photo: "/sectors/airport.jpg", label: "Транспорт", company: "Аэропорты Кыргызстана" },
  { photo: "/sectors/power.jpg", label: "Электроэнергетика", company: "Электрические станции" },
  { photo: "/sectors/telecom.jpg", label: "Связь", company: "Кыргызтелеком" },
  { photo: "/sectors/gold-mine.jpg", label: "Горнодобыча", company: "Кыргызалтын" },
  { photo: "/sectors/bank.jpg", label: "Банки", company: "Мбанк и другие" },
  { photo: "/sectors/oil.jpg", label: "Нефтепродукты", company: "Кыргызнефтегаз" },
  { photo: "/sectors/grid.jpg", label: "Энергосети", company: "НЭСК" },
  { photo: "/sectors/sugar.jpg", label: "Пищевая промышленность", company: "Каинды Кант" },
  { photo: "/sectors/printing.jpg", label: "Полиграфия", company: "Учкун" },
];

/** Лента фото «Отрасли эмитентов»: прокручивается вбок, каждая плитка ведёт в листинг. Классы: industry. */
export function IndustryStrip({ css, id, title = "Отрасли эмитентов" }: { css: Css; id: string; title?: string }) {
  return (
    <section className={css.section} aria-labelledby={id}>
      <SectionHead id={id} title={title} note="Компании, чьи бумаги торгуются на бирже." more={{ label: "Листинг", href: "/listing" }} css={css} />
      <ul className={css.industry}>
        {industries.map((item) => (
          <li key={item.photo}>
            <Link href="/listing">
              <Image src={item.photo} alt="" fill sizes="260px" />
              <span>
                <b>{item.label}</b>
                <small>{item.company}</small>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PartnersSection({ f, css, id }: { f: Full; css: Css; id: string }) {
  return (
    <section className={css.section} aria-labelledby={id}>
      <SectionHead id={id} title="Партнёры" more={{ label: "Все партнёры", href: "/about/partners" }} css={css} />
      <Partners f={f} css={css} />
    </section>
  );
}
