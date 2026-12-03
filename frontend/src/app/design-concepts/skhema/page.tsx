import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { ConceptPage } from "../_shared/ConceptPage";
import { ConceptSwitch } from "../_shared/ConceptSwitch";
import { Leaders } from "../_shared/FullBlocks";
import { Footer, SiteHeader, Tape, Urgent } from "../_shared/HomeBits";
import { MarketSection, NewsSection, PartnersSection, SectionHead, ServicesSection, SlidesRow } from "../_shared/HomeSections";
import { heroSlides, homeSteps, loadFullHome } from "../_shared/full-home";
import { linkProps, num, pct } from "../_shared/data";
import { mergeCss } from "../_shared/merge-css";
import { EDU_URL } from "@/lib/edu";
import base from "../_shared/full-base.module.css";
import sections from "../_shared/home-sections.module.css";
import own from "./skhema.module.css";
import colorful from "../_shared/colorful.module.css";

/*
 * Концепция 89 — «Схема». Сайт биржи нарисован схемой метро. Три линии — «Рынок» (бирюзовая), «Инвестору»
 * (янтарная), «Эмитенту» (синяя) — пересекаются на станции «Биржа». Станции — разделы сайта, на них живые
 * данные: индекс KSE, число сделок, ближайший аукцион ГЦБ, бумаг в листинге, дата последней новости.
 * «Как начать инвестировать» — поездка по янтарной линии до станции «Первая сделка». Ниже — вся главная.
 * Светлый фон, исходные шрифты сайта.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "89 · Схема" };

const css = mergeCss(base, sections, own, colorful);

const VW = 600;
const VH = 440;

type Line = "market" | "invest" | "issuer";
type Station = { x: number; y: number; line: Line; name: string; href: string; info?: string; side: "t" | "b" | "l" | "r" };

const lines: { id: Line; name: string; points: string }[] = [
  { id: "market", name: "Рынок", points: "30,220 570,220" },
  { id: "invest", name: "Инвестору", points: "40,70 150,70 300,220 450,370 560,370" },
  { id: "issuer", name: "Эмитенту", points: "560,70 450,70 300,220 150,370 40,370" },
];

const pos = (s: { x: number; y: number }) => ({ left: `${(s.x / VW) * 100}%`, top: `${(s.y / VH) * 100}%` }) as CSSProperties;

export default async function SkhemaConcept() {
  const f = await loadFullHome();
  const { data } = f;
  const [first, howTo] = heroSlides;
  const auction = data.auctions[0];
  const lastNews = f.exchangeFeed[0];

  const stations: Station[] = [
    { x: 60, y: 220, line: "market", name: "Индекс KSE", href: "/market/index", info: `${num(data.index.value, 2)} · ${pct(data.index.change)}`, side: "t" },
    { x: 180, y: 220, line: "market", name: "Котировки", href: "/market/quotes", info: `${num(f.priced.length)} бумаг с ценой`, side: "b" },
    { x: 420, y: 220, line: "market", name: "Итоги торгов", href: "/market", info: `${num(data.volume.trades)} сделок · ${data.session.date}`, side: "t" },
    { x: 545, y: 220, line: "market", name: "Архив торгов", href: "/market/archive", side: "b" },
    { x: 60, y: 70, line: "invest", name: "Участники торгов", href: "/members", info: "выбрать брокера", side: "t" },
    { x: 225, y: 145, line: "invest", name: "Учебный центр", href: EDU_URL, side: "l" },
    { x: 375, y: 295, line: "invest", name: "Инвестиции в ГЦБ", href: "/gcb", info: auction ? `аукцион ${auction.date}` : undefined, side: "r" },
    { x: 545, y: 370, line: "invest", name: "Результаты аукционов", href: "/gcb/results", side: "b" },
    { x: 545, y: 70, line: "issuer", name: "Раскрытие информации", href: "/disclosure", side: "t" },
    { x: 375, y: 145, line: "issuer", name: "Листинг", href: "/listing", info: data.listed ? `${num(data.listed)} бумаг` : undefined, side: "r" },
    { x: 225, y: 295, line: "issuer", name: "Новости", href: "/news", info: lastNews ? `последняя ${lastNews.date}` : undefined, side: "l" },
    { x: 60, y: 370, line: "issuer", name: "Статистика", href: "/statistics", side: "b" },
  ];

  return (
    <ConceptPage accent="#2c7e87">
      <div className={css.page}>
        <div className={css.top}>
          <div className={css.wrap}>
            <SiteHeader slug="skhema" css={css} />
          </div>
        </div>

        <main>
          <section className={css.hero} aria-labelledby="skhema-title">
            <div className={`${css.wrap} ${css.heroGrid}`}>
              <div className={css.heroText}>
                <p className={css.kicker}>Схема биржи</p>
                <h1 id="skhema-title">{first.title}</h1>
                <p className={css.lead}>{first.text}</p>
                <div className={css.actions}>
                  <Link href={first.primary.href} className={css.btn}>
                    {first.primary.label}
                  </Link>
                  <Link href={first.secondary.href} className={css.ghostBtn}>
                    {first.secondary.label}
                  </Link>
                </div>
                <ul className={css.legend} aria-label="Линии">
                  {lines.map((l) => (
                    <li key={l.id} data-line={l.id}>
                      <i aria-hidden="true" />
                      {l.name}
                    </li>
                  ))}
                </ul>
              </div>

              <nav className={css.map} aria-label="Схема разделов сайта">
                <svg viewBox={`0 0 ${VW} ${VH}`} aria-hidden="true">
                  {lines.map((l) => (
                    <polyline key={l.id} points={l.points} data-line={l.id} />
                  ))}
                  {stations.map((s) => (
                    <circle key={s.name} cx={s.x} cy={s.y} r={8} data-line={s.line} />
                  ))}
                  <circle cx={300} cy={220} r={22} className={css.hubRing} />
                  <circle cx={300} cy={220} r={13} className={css.hubCore} />
                </svg>
                {stations.map((s) => (
                  <Link key={s.name} href={s.href} {...linkProps(s.href)} className={css.station} data-side={s.side} data-edge={s.x > 500 ? "r" : undefined} data-line={s.line} style={pos(s)}>
                    <b>{s.name}</b>
                    {s.info ? <small>{s.info}</small> : null}
                  </Link>
                ))}
                <Link href="/about" className={`${css.station} ${css.hub}`} data-side="b" style={pos({ x: 300, y: 236 })}>
                  <b>Биржа</b>
                  <small>пересадка</small>
                </Link>
              </nav>
            </div>
          </section>

          <Tape f={f} css={css} />

          <div className={`${css.wrap} ${css.sections}`}>
            <Urgent f={f} css={css} />
            <SlidesRow css={css} />

            <div className={css.lineMark} data-line="market">
              <span>Линия «Рынок»</span>
            </div>
            <MarketSection f={f} css={css} id="skhema-market" />

            <section className={css.section} aria-labelledby="skhema-leaders">
              <SectionHead id="skhema-leaders" title="Лидеры недели" note="Самые загруженные станции недели — объём торгов, тыс. сом." css={css} />
              <div className={css.card}>
                <Leaders f={f} css={css} />
              </div>
            </section>

            <div className={css.lineMark} data-line="invest">
              <span>Линия «Инвестору»</span>
            </div>
            <section className={css.section} aria-labelledby="skhema-steps">
              <SectionHead id="skhema-steps" title={howTo.title} note="Поездка по янтарной линии: четыре станции до первой сделки." more={{ label: howTo.primary.label, href: howTo.primary.href }} css={css} />
              <ol className={css.ride}>
                {homeSteps.map((s, i) => (
                  <li key={s.title}>
                    <span className={css.stop} aria-hidden="true" />
                    <small>Станция {i + 1}</small>
                    <b>{s.title}</b>
                    <span>{s.text}</span>
                    <Link href={s.href} {...linkProps(s.href)}>
                      {s.link} →
                    </Link>
                  </li>
                ))}
                <li className={css.final}>
                  <span className={css.stop} aria-hidden="true" />
                  <small>Конечная</small>
                  <b>Первая сделка</b>
                </li>
              </ol>
            </section>

            <ServicesSection css={css} id="skhema-services" />

            <div className={css.lineMark} data-line="issuer">
              <span>Линия «Эмитенту»</span>
            </div>
            <NewsSection f={f} css={css} id="skhema-news" />
            <PartnersSection f={f} css={css} id="skhema-partners" />
          </div>
        </main>

        <div className={css.foot}>
          <div className={css.wrap}>
            <Footer f={f} css={css} />
          </div>
        </div>

        <ConceptSwitch current="skhema" />
      </div>
    </ConceptPage>
  );
}
