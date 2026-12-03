import type { Metadata } from "next";
import Link from "next/link";
import { ConceptPage } from "../_shared/ConceptPage";
import { ConceptSwitch } from "../_shared/ConceptSwitch";
import { Delta, Leaders } from "../_shared/FullBlocks";
import { Footer, SiteHeader, Steps, Tape, Urgent } from "../_shared/HomeBits";
import { MarketSection, NewsSection, PartnersSection, SectionHead, ServicesSection, SlidesRow } from "../_shared/HomeSections";
import { heroSlides, loadFullHome } from "../_shared/full-home";
import { num } from "../_shared/data";
import { mergeCss } from "../_shared/merge-css";
import base from "../_shared/full-base.module.css";
import sections from "../_shared/home-sections.module.css";
import own from "./tunduk.module.css";
import colorful from "../_shared/colorful.module.css";

/*
 * Концепция 87 — «Тундук». Рынок нарисован куполом юрты. На первом экране — круг тундука: каждая жердь-уук —
 * бумага последней сессии, длина жерди — объём торгов, на конце — тикер; в центре круга — индекс KSE.
 * Кольцо кереге держит всё вместе. Разделы разделены полосой орнамента «кочкор мүйүз». Тёплый войлочный
 * светлый фон, фирменная бирюза, исходные шрифты сайта. Ниже — вся главная.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "87 · Тундук" };

const css = mergeCss(base, sections, own, colorful);

const R_IN = 76;
const R_RING = 200;
const R_LABEL = 214;

export default async function TundukConcept() {
  const f = await loadFullHome();
  const { data } = f;
  const [first, howTo] = heroSlides;

  // Бумаги по объёму, разнесённые по кругу через равный шаг: крупные жерди не сбиваются в одну сторону.
  const sorted = [...f.priced].sort((a, b) => b.volume - a.volume).slice(0, 24);
  const n = Math.max(1, sorted.length);
  let step = Math.max(1, Math.round(n / 2.618));
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  while (gcd(step, n) !== 1) step += 1;
  const spokes: typeof sorted = new Array(sorted.length);
  sorted.forEach((item, i) => (spokes[(i * step) % n] = item));
  const maxVol = Math.max(1, ...sorted.map((s) => s.volume));

  return (
    <ConceptPage accent="#2c7e87">
      <div className={css.page}>
        <div className={css.top}>
          <div className={css.wrap}>
            <SiteHeader slug="tunduk" css={css} />
          </div>
        </div>

        <main>
          <section className={css.hero} aria-labelledby="tunduk-title">
            <div className={`${css.wrap} ${css.heroGrid}`}>
              <div className={css.heroText}>
                <p className={css.kicker}>Кыргызская фондовая биржа</p>
                <h1 id="tunduk-title">{first.title}</h1>
                <p className={css.lead}>{first.text}</p>
                <div className={css.actions}>
                  <Link href={first.primary.href} className={css.btn}>
                    {first.primary.label}
                  </Link>
                  <Link href={first.secondary.href} className={css.ghostBtn}>
                    {first.secondary.label}
                  </Link>
                </div>
                <p className={css.legend}>
                  <i aria-hidden="true" /> Каждая жердь тундука — бумага последней сессии ({data.session.date}): чем длиннее жердь, тем больше объём торгов.
                </p>
              </div>

              <figure className={css.crown} aria-label={`Индекс KSE ${num(data.index.value, 2)}; ${spokes.length} бумаг последней сессии`}>
                <svg viewBox="-260 -260 520 520" role="presentation">
                  <circle r={R_RING} className={css.kerege} />
                  <circle r={R_RING - 12} className={css.keregeThin} />
                  {spokes.map((s, i) => {
                    const angle = -90 + (i * 360) / n;
                    const rad = (angle * Math.PI) / 180;
                    const len = R_IN + 16 + Math.sqrt(s.volume / maxVol) * (R_RING - R_IN - 34);
                    const x1 = Math.cos(rad) * (R_IN + 4);
                    const y1 = Math.sin(rad) * (R_IN + 4);
                    const x2 = Math.cos(rad) * len;
                    const y2 = Math.sin(rad) * len;
                    const left = angle > 90 && angle < 270;
                    return (
                      <a key={s.ticker} href={s.href} className={css.spoke}>
                        <title>{`${s.ticker} · ${num(s.price, 2)} сом · объём ${num(s.volume, 2)} тыс.`}</title>
                        <line x1={x1} y1={y1} x2={x2} y2={y2} data-c={i % 5} />
                        <circle cx={x2} cy={y2} r={5} />
                        <text transform={`rotate(${left ? angle + 180 : angle}) translate(${left ? -R_LABEL : R_LABEL} 0)`} textAnchor={left ? "end" : "start"} dominantBaseline="middle">
                          {s.ticker}
                        </text>
                      </a>
                    );
                  })}
                  <circle r={R_IN} className={css.core} />
                  <path d={`M${-R_IN} -22 Q0 -64 ${R_IN} -22 M${-R_IN} 22 Q0 64 ${R_IN} 22 M-22 ${-R_IN} Q-64 0 -22 ${R_IN} M22 ${-R_IN} Q64 0 22 ${R_IN}`} className={css.cross} />
                </svg>
                <figcaption className={css.center}>
                  <small>Индекс KSE</small>
                  <b>{num(data.index.value, 2)}</b>
                  <Delta value={data.index.change} css={css} />
                </figcaption>
              </figure>
            </div>
          </section>

          <Tape f={f} css={css} />

          <div className={`${css.wrap} ${css.sections}`}>
            <Urgent f={f} css={css} />
            <SlidesRow css={css} />
            <div className={css.ornament} aria-hidden="true" />
            <MarketSection f={f} css={css} id="tunduk-market" />

            <section className={css.section} aria-labelledby="tunduk-leaders">
              <SectionHead id="tunduk-leaders" title="Лидеры недели" note="Бумаги с наибольшим объёмом торгов за неделю, тыс. сом." css={css} />
              <div className={css.card}>
                <Leaders f={f} css={css} />
              </div>
            </section>

            <div className={css.ornament} aria-hidden="true" />

            <section className={`${css.section} ${css.build}`} aria-labelledby="tunduk-steps">
              <SectionHead id="tunduk-steps" title={howTo.title} note="Как юрта — по частям: четыре шага до первой сделки." more={{ label: howTo.primary.label, href: howTo.primary.href }} css={css} />
              <Steps css={css} />
            </section>

            <ServicesSection css={css} id="tunduk-services" />
            <div className={css.ornament} aria-hidden="true" />
            <NewsSection f={f} css={css} id="tunduk-news" />
            <PartnersSection f={f} css={css} id="tunduk-partners" />
          </div>
        </main>

        <div className={css.foot}>
          <div className={css.ornament} aria-hidden="true" />
          <div className={css.wrap}>
            <Footer f={f} css={css} />
          </div>
        </div>

        <ConceptSwitch current="tunduk" />
      </div>
    </ConceptPage>
  );
}
