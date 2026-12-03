import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ConceptPage } from "../_shared/ConceptPage";
import { ConceptSwitch } from "../_shared/ConceptSwitch";
import { FullChart } from "../_shared/FullChart";
import { Delta, Feed, Leaders, MarketTabs, Partners, Trades, TradingRows } from "../_shared/FullBlocks";
import { Auctions, Footer, NewsCards, Services, SiteHeader, Steps, Tape, Urgent } from "../_shared/HomeBits";
import { Tabs } from "../_shared/Tabs";
import { heroSlides, loadFullHome } from "../_shared/full-home";
import { linkProps, num, pct } from "../_shared/data";
import { mergeCss } from "../_shared/merge-css";
import { EDU_URL } from "@/lib/edu";
import base from "../_shared/full-base.module.css";
import own from "./zadachi.module.css";

/*
 * Концепция 85 — «Задачи». Вся главная. Первый экран спрашивает «Что вы хотите сделать?» и сразу даёт восемь
 * фото-плиток с задачами посетителя: купить акции, вложиться в ГЦБ, выйти на листинг, найти отчёт эмитента…
 * Рядом — фото биржи с карточкой индекса. Ниже вся главная: рынок (индекс с графиком и итоги сессии, одна
 * карточка с вкладками котировок, сделок, лидеров и аукционов), новости с фото и новости компаний, услуги,
 * шаги на линии, партнёры, подвал. Исходные шрифты сайта, светлый фон, фирменная бирюза.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "85 · Задачи" };

const css = mergeCss(base, own);

const tasks = [
  { title: "Купить акции", text: "Выбрать брокера и открыть счёт", href: "/members", photo: "/hub/hub-members.jpg" },
  { title: "Вложиться в ГЦБ", text: "Государственные ценные бумаги", href: "/gcb", photo: "/hub/hub-gcb.jpg" },
  { title: "Узнать итоги торгов", text: "Объёмы и сделки за день", href: "/market", photo: "/hub/hub-market.jpg" },
  { title: "Посмотреть котировки", text: "Цены акций, облигаций, металлов", href: "/market/quotes", photo: "/carousel/trading.jpg" },
  { title: "Выйти на листинг", text: "Разместить бумаги компании", href: "/listing", photo: "/hub/hub-listing.jpg" },
  { title: "Найти отчёт эмитента", text: "Центр раскрытия информации", href: "/disclosure", photo: "/hub/hub-disclosure.jpg" },
  { title: "Пройти обучение", text: "Курсы учебного центра", href: EDU_URL, photo: "/hub/hub-education.jpg" },
  { title: "Статистика рынка", text: "Данные и аналитика", href: "/statistics", photo: "/hub/hub-analytics.jpg" },
];

export default async function ZadachiConcept() {
  const f = await loadFullHome();
  const { data } = f;
  const [first, howTo] = heroSlides;

  return (
    <ConceptPage accent="#2c7e87">
      <div className={css.page}>
        <div className={css.top}>
          <div className={css.wrap}>
            <SiteHeader slug="zadachi" css={css} />
          </div>
        </div>
        <Tape f={f} css={css} />

        <main>
          <section className={css.hero} aria-labelledby="zadachi-title">
            <div className={`${css.wrap} ${css.heroGrid}`}>
              <div className={css.heroText}>
                <p className={css.kicker}>Кыргызская фондовая биржа</p>
                <h1 id="zadachi-title">Что вы хотите сделать?</h1>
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
              <div className={css.heroPhoto}>
                <Image src="/hero/kse-entrance-garden.jpg" alt="Здание Кыргызской фондовой биржи" fill priority sizes="(max-width: 900px) 100vw, 45vw" />
                <Link href="/market/index" className={css.badge}>
                  <small>Индекс KSE · {data.session.date}</small>
                  <b>
                    {num(data.index.value, 2)} <Delta value={data.index.change} css={css} />
                  </b>
                </Link>
              </div>
            </div>

            <ul className={`${css.wrap} ${css.tasks}`} aria-label="Задачи">
              {tasks.map((t) => (
                <li key={t.title}>
                  <Link href={t.href} {...linkProps(t.href)}>
                    <Image src={t.photo} alt="" fill sizes="(max-width: 720px) 50vw, 25vw" />
                    <span>
                      <b>{t.title}</b>
                      <small>{t.text}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <div className={`${css.wrap} ${css.sections}`}>
            <Urgent f={f} css={css} />

            <section className={css.section} aria-labelledby="zadachi-market">
              <div className={css.head}>
                <h2 id="zadachi-market">Рынок сегодня</h2>
                <Link href="/market" className={css.more}>
                  Итоги торгов →
                </Link>
              </div>
              <div className={css.pair}>
                <div className={css.card}>
                  <p className={css.muted}>
                    Индекс KSE · {data.session.date} · {data.session.open ? "сессия открыта" : "сессия закрыта"}
                  </p>
                  <p className={css.value}>
                    {num(data.index.value, 2)} <Delta value={data.index.change} css={css} />
                  </p>
                  {data.indexSeries.length > 1 ? <FullChart series={data.indexSeries} change={pct(data.index.change)} css={css} /> : null}
                </div>
                <div className={css.card}>
                  <h3>Итоги сессии</h3>
                  <TradingRows f={f} css={css} />
                </div>
              </div>
              <div className={`${css.card} ${css.wide}`}>
                <Tabs
                  label="Котировки, сделки, лидеры, аукционы"
                  css={css}
                  tabs={[
                    {
                      label: "Котировки",
                      content: <MarketTabs f={f} css={css} limit={6} />,
                      aside: (
                        <Link href="/market/quotes" className={css.more}>
                          Все котировки →
                        </Link>
                      ),
                    },
                    {
                      label: "Сделки сессии",
                      content: <Trades f={f} css={css} limit={6} />,
                      aside: (
                        <Link href="/market" className={css.more}>
                          Все сделки →
                        </Link>
                      ),
                    },
                    { label: "Лидеры недели", content: <Leaders f={f} css={css} /> },
                    {
                      label: "Аукционы ГЦБ",
                      content: <Auctions f={f} css={css} />,
                      aside: (
                        <Link href="/gcb/results" className={css.more}>
                          Результаты →
                        </Link>
                      ),
                    },
                  ]}
                />
              </div>
            </section>

            <section className={css.section} aria-labelledby="zadachi-news">
              <div className={css.head}>
                <h2 id="zadachi-news">Будьте в курсе</h2>
                <Link href="/news" className={css.more}>
                  Все новости →
                </Link>
              </div>
              <div className={css.newsGrid}>
                <NewsCards f={f} css={css} limit={3} />
                <aside className={css.card}>
                  <div className={css.cardHead}>
                    <h3>Новости компаний</h3>
                    <Link href="/disclosure" className={css.more}>
                      Все →
                    </Link>
                  </div>
                  <Feed items={f.companyFeed} css={css} limit={5} />
                </aside>
              </div>
            </section>

            <section className={css.section} aria-labelledby="zadachi-steps">
              <div className={css.head}>
                <h2 id="zadachi-steps">{howTo.title}</h2>
                <Link href={howTo.primary.href} className={css.more}>
                  {howTo.primary.label} →
                </Link>
              </div>
              <Steps css={css} />
            </section>

            <section className={`${css.section} ${css.split}`} aria-labelledby="zadachi-services">
              <div>
                <h2 id="zadachi-services">Наши услуги</h2>
                <p className={css.text}>{f.tagline}</p>
                <Link href="/about" className={css.ghostBtn}>
                  О бирже
                </Link>
              </div>
              <Services css={css} />
            </section>

            <section className={css.section} aria-labelledby="zadachi-partners">
              <div className={css.head}>
                <h2 id="zadachi-partners">Партнёры</h2>
              </div>
              <Partners f={f} css={css} />
            </section>
          </div>
        </main>

        <div className={css.foot}>
          <div className={css.wrap}>
            <Footer f={f} css={css} />
          </div>
        </div>

        <ConceptSwitch current="zadachi" />
      </div>
    </ConceptPage>
  );
}
