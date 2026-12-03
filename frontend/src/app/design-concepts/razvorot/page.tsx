import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ConceptPage } from "../_shared/ConceptPage";
import { ConceptSwitch } from "../_shared/ConceptSwitch";
import { FullChart } from "../_shared/FullChart";
import { Delta, Feed, Leaders, MarketTabs, Partners, Trades, TradingRows } from "../_shared/FullBlocks";
import { Auctions, Footer, NewsCards, PhotoServices, SiteHeader, Steps, Tape, Urgent, slidePhotos } from "../_shared/HomeBits";
import { heroSlides, loadFullHome, marketMenu } from "../_shared/full-home";
import { num, pct } from "../_shared/data";
import { mergeCss } from "../_shared/merge-css";
import base from "../_shared/full-base.module.css";
import own from "./razvorot.module.css";
import { HeroSplit } from "./HeroSplit";

/*
 * Концепция 83 — «Разворот». Вся главная. Первый экран — слайдер «разворотом»: фото слайда на половину
 * экрана, справа текст, кнопки и список всех четырёх слайдов с полосой времени. Дальше разделы главной
 * идут «зигзагом», как развороты журнала: заголовок раздела с номером и пояснением то слева, то справа,
 * напротив — содержимое. Рынок, котировки, сделки, лидеры, ГЦБ, услуги с фото, новости с фото, новости
 * компаний, шаги с фото, партнёры. Исходные шрифты сайта, светлый фон, фирменная бирюза.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "83 · Разворот" };

const css = mergeCss(base, own);

function Spread({ n, title, lead, more, flip, tint, children }: { n: number; title: string; lead?: string; more?: { label: string; href: string }; flip?: boolean; tint?: boolean; children: ReactNode }) {
  return (
    <section className={`${css.spread} ${flip ? css.flip : ""} ${tint ? css.tint : ""}`} aria-labelledby={`razvorot-${n}`}>
      <div className={`${css.wrap} ${css.spreadGrid}`}>
        <header className={css.side}>
          <small>{String(n).padStart(2, "0")}</small>
          <h2 id={`razvorot-${n}`}>{title}</h2>
          {lead ? <p>{lead}</p> : null}
          {more ? (
            <Link href={more.href} className={css.more}>
              {more.label} →
            </Link>
          ) : null}
        </header>
        <div className={css.body}>{children}</div>
      </div>
    </section>
  );
}

export default async function RazvorotConcept() {
  const f = await loadFullHome();
  const { data } = f;
  const slides = heroSlides.map((s, i) => ({ ...s, photo: slidePhotos[i] }));
  const howTo = heroSlides[1];

  return (
    <ConceptPage accent="#2c7e87">
      <div className={css.page}>
        <div className={css.top}>
          <div className={css.wrap}>
            <SiteHeader slug="razvorot" css={css} />
          </div>
        </div>
        <Tape f={f} css={css} />

        <main>
          <HeroSplit slides={slides} css={css} />

          {f.urgent.length ? (
            <div className={`${css.wrap} ${css.urgentRow}`}>
              <Urgent f={f} css={css} />
            </div>
          ) : null}

          <Spread n={1} title="Рынок сегодня" lead={`Индекс KSE · ${data.session.date} · ${data.session.open ? "сессия открыта" : "сессия закрыта"}`} more={{ label: "Итоги торгов", href: "/market" }}>
            <div className={css.pair}>
              <div>
                <p className={css.value}>
                  {num(data.index.value, 2)} <Delta value={data.index.change} css={css} />
                </p>
                {data.indexSeries.length > 1 ? <FullChart series={data.indexSeries} change={pct(data.index.change)} css={css} /> : null}
              </div>
              <TradingRows f={f} css={css} />
            </div>
            <nav className={css.links} aria-label="Разделы рынка">
              {marketMenu.map((item) => (
                <Link key={item.label} href={item.href}>
                  {item.label}
                </Link>
              ))}
            </nav>
          </Spread>

          <Spread n={2} title="Котировки и сделки" lead="Цены по секциям рынка и сделки последней торговой сессии." more={{ label: "Все котировки", href: "/market/quotes" }} flip tint>
            <div className={css.pair}>
              <div className={css.scroll}>
                <MarketTabs f={f} css={css} limit={6} />
              </div>
              <div>
                <h3>Сделки сессии</h3>
                <Trades f={f} css={css} limit={6} />
              </div>
            </div>
          </Spread>

          <Spread n={3} title="Лидеры недели и ГЦБ" lead="Бумаги с наибольшим объёмом за неделю и ближайшие аукционы государственных ценных бумаг." more={{ label: "Результаты аукционов", href: "/gcb/results" }}>
            <div className={css.pair}>
              <div>
                <h3>Лидеры недели</h3>
                <Leaders f={f} css={css} />
              </div>
              <div>
                <h3>Аукционы ГЦБ</h3>
                <Auctions f={f} css={css} />
              </div>
            </div>
          </Spread>

          <Spread n={4} title="Наши услуги" lead="Чем занимается Кыргызская фондовая биржа." more={{ label: "О бирже", href: "/about" }} flip tint>
            <PhotoServices css={css} />
          </Spread>

          <Spread n={5} title="Будьте в курсе" lead="Новости биржи и сообщения компаний-эмитентов." more={{ label: "Все новости", href: "/news" }}>
            <NewsCards f={f} css={css} limit={3} />
            <div className={css.company}>
              <div className={css.companyHead}>
                <h3>Новости компаний</h3>
                <Link href="/disclosure" className={css.more}>
                  Все сообщения →
                </Link>
              </div>
              <Feed items={f.companyFeed} css={css} limit={4} />
            </div>
          </Spread>

          <Spread n={6} title={howTo.title} lead={howTo.text} more={{ label: howTo.primary.label, href: howTo.primary.href }} flip tint>
            <div className={css.stepsPair}>
              <span className={css.photo}>
                <Image src="/carousel/meeting.jpg" alt="" fill sizes="(max-width: 900px) 100vw, 30vw" />
              </span>
              <Steps css={css} />
            </div>
          </Spread>

          <Spread n={7} title="Партнёры" lead="Организации, с которыми работает биржа." more={{ label: "Все партнёры", href: "/about/partners" }}>
            <Partners f={f} css={css} />
          </Spread>
        </main>

        <div className={css.foot}>
          <div className={css.wrap}>
            <Footer f={f} css={css} />
          </div>
        </div>

        <ConceptSwitch current="razvorot" />
      </div>
    </ConceptPage>
  );
}
