import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ConceptPage } from "../_shared/ConceptPage";
import { ConceptSwitch } from "../_shared/ConceptSwitch";
import { FullChart } from "../_shared/FullChart";
import { Delta, Feed, Leaders, MarketTabs, Partners, Trades, TradingRows } from "../_shared/FullBlocks";
import { Auctions, Footer, NewsCards, PhotoServices, SiteHeader, Steps, Tape, Urgent, slidePhotos } from "../_shared/HomeBits";
import { heroSlides, loadFullHome } from "../_shared/full-home";
import { num, pct } from "../_shared/data";
import { mergeCss } from "../_shared/merge-css";
import base from "../_shared/full-base.module.css";
import own from "./zanaves.module.css";

/*
 * Концепция 84 — «Занавес». Вся главная. Фото Бишкека и гор Ала-Тоо закреплено на фоне страницы: первый экран —
 * это фото с заголовком и тремя светлыми карточками дня (индекс, объём, сделки). При прокрутке на фото
 * наезжает большой белый «лист» со всей главной: остальные слайды, рынок, котировки, ГЦБ, услуги, новости,
 * шаги, партнёры. В конце лист заканчивается — фото открывается снова, на нём карточка контактов.
 * Исходные шрифты сайта, светлый лист, фирменная бирюза.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "84 · Занавес" };

const css = mergeCss(base, own);

function Block({ label, title, more, children }: { label: string; title: string; more?: { label: string; href: string }; children: ReactNode }) {
  return (
    <section className={css.block} aria-label={title}>
      <header className={css.blockHead}>
        <small>{label}</small>
        <h2>{title}</h2>
        {more ? (
          <Link href={more.href} className={css.more}>
            {more.label} →
          </Link>
        ) : null}
      </header>
      {children}
    </section>
  );
}

export default async function ZanavesConcept() {
  const f = await loadFullHome();
  const { data } = f;
  const [first, ...rest] = heroSlides;

  const day = [
    { label: "Индекс KSE", value: num(data.index.value, 2), delta: data.index.change },
    { label: "Объём торгов", value: `${num(data.volume.volumeMln, 2)} млн сом`, delta: data.volume.volumeChange },
    { label: "Сделок за сессию", value: num(data.volume.trades) },
  ];

  return (
    <ConceptPage accent="#2c7e87">
      <div className={css.page}>
        <div className={css.backdrop} aria-hidden="true">
          <Image src="/hero/bishkek-ala-too.jpg" alt="" fill priority sizes="100vw" />
        </div>

        <section className={css.cover} aria-labelledby="zanaves-title">
          <div className={css.wrap}>
            <SiteHeader slug="zanaves" css={css} />
          </div>
          <div className={`${css.wrap} ${css.coverBody}`}>
            <h1 id="zanaves-title">{first.title}</h1>
            <p>{first.text}</p>
            <div className={css.actions}>
              <Link href={first.primary.href} className={css.btn}>
                {first.primary.label}
              </Link>
              <Link href={first.secondary.href} className={css.ghostBtn}>
                {first.secondary.label}
              </Link>
            </div>
          </div>
          <div className={`${css.wrap} ${css.day}`}>
            {day.map((item) => (
              <div key={item.label}>
                <small>
                  {item.label} · {data.session.date}
                </small>
                <b>
                  {item.value} {item.delta !== undefined ? <Delta value={item.delta} css={css} /> : null}
                </b>
              </div>
            ))}
          </div>
        </section>

        <main className={css.sheet}>
          <Tape f={f} css={css} />
          <div className={css.sheetBody}>
            <Urgent f={f} css={css} />

            <ul className={css.next} aria-label="Главное на бирже">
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

            <Block label="Рынок" title="Индекс KSE и итоги сессии" more={{ label: "Итоги торгов", href: "/market" }}>
              <div className={css.pair}>
                <div className={css.card}>
                  <p className={css.value}>
                    {num(data.index.value, 2)} <Delta value={data.index.change} css={css} />
                  </p>
                  <p className={css.muted}>
                    {data.session.date} · {data.session.open ? "сессия открыта" : "сессия закрыта"} · {data.session.hours}
                  </p>
                  {data.indexSeries.length > 1 ? <FullChart series={data.indexSeries} change={pct(data.index.change)} css={css} /> : null}
                </div>
                <div className={css.card}>
                  <TradingRows f={f} css={css} />
                </div>
              </div>
            </Block>

            <Block label="Котировки" title="Цены и сделки" more={{ label: "Все котировки", href: "/market/quotes" }}>
              <div className={css.pair}>
                <div className={`${css.card} ${css.scroll}`}>
                  <MarketTabs f={f} css={css} limit={6} />
                </div>
                <div className={css.card}>
                  <h3>Сделки последней сессии</h3>
                  <Trades f={f} css={css} limit={6} />
                </div>
              </div>
            </Block>

            <Block label="Неделя и ГЦБ" title="Лидеры недели и аукционы" more={{ label: "Результаты аукционов", href: "/gcb/results" }}>
              <div className={css.pair}>
                <div className={css.card}>
                  <h3>Лидеры недели</h3>
                  <Leaders f={f} css={css} />
                </div>
                <div className={css.card}>
                  <h3>Аукционы ГЦБ</h3>
                  <Auctions f={f} css={css} />
                </div>
              </div>
            </Block>

            <Block label="Услуги" title="Что делает биржа" more={{ label: "О бирже", href: "/about" }}>
              <PhotoServices css={css} />
            </Block>

            <Block label="Новости" title="Будьте в курсе" more={{ label: "Все новости", href: "/news" }}>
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
            </Block>

            <Block label="Инвесторам" title={rest[0].title} more={{ label: rest[0].primary.label, href: rest[0].primary.href }}>
              <Steps css={css} />
            </Block>

            <Block label="Партнёры" title="С кем мы работаем">
              <Partners f={f} css={css} />
            </Block>
          </div>
        </main>

        <section className={css.outro} aria-label="Контакты">
          <div className={css.wrap}>
            <div className={css.contact}>
              <Footer f={f} css={css} />
            </div>
          </div>
        </section>

        <ConceptSwitch current="zanaves" />
      </div>
    </ConceptPage>
  );
}
