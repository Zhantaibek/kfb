import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { ConceptPage } from "../_shared/ConceptPage";
import { ConceptSwitch } from "../_shared/ConceptSwitch";
import { Delta, Leaders } from "../_shared/FullBlocks";
import { Footer, SiteHeader, Tape, Urgent } from "../_shared/HomeBits";
import { MarketSection, NewsSection, PartnersSection, SectionHead, ServicesSection, SlidesRow } from "../_shared/HomeSections";
import { heroSlides, homeSteps, loadFullHome, typeName } from "../_shared/full-home";
import { linkProps, num } from "../_shared/data";
import { mergeCss } from "../_shared/merge-css";
import base from "../_shared/full-base.module.css";
import sections from "../_shared/home-sections.module.css";
import own from "./kvartaly.module.css";
import colorful from "../_shared/colorful.module.css";

/*
 * Концепция 88 — «Кварталы». Бумаги биржи — дома одной улицы Бишкека на фоне гор. Высота дома — объём торгов
 * бумагой на последней сессии, горящие окна — доля объёма от лидера, на крыше — вывеска с тикером; самые
 * высокие дома стоят в центре квартала. У дороги — табло с индексом KSE. «Как начать инвестировать» —
 * улица из четырёх домов с адресами. Ниже — вся главная. Светлое небо, бирюза, исходные шрифты сайта.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "88 · Кварталы" };

const css = mergeCss(base, sections, own, colorful);

export default async function KvartalyConcept() {
  const f = await loadFullHome();
  const { data } = f;
  const [first, howTo] = heroSlides;

  // Самые высокие — в центре: раскладываем по очереди вправо и влево от середины.
  const top = [...f.priced].sort((a, b) => b.volume - a.volume).slice(0, 15);
  const maxVol = Math.max(1, ...top.map((s) => s.volume));
  const street: typeof top = [];
  top.forEach((item, i) => (i % 2 ? street.unshift(item) : street.push(item)));

  return (
    <ConceptPage accent="#2c7e87">
      <div className={css.page}>
        <div className={css.top}>
          <div className={css.wrap}>
            <SiteHeader slug="kvartaly" css={css} />
          </div>
        </div>

        <main>
          <section className={css.hero} aria-labelledby="kvartaly-title">
            <div className={`${css.wrap} ${css.heroText}`}>
              <p className={css.kicker}>Кыргызская фондовая биржа</p>
              <h1 id="kvartaly-title">{first.title}</h1>
              <p className={css.lead}>{first.text}</p>
              <div className={css.actions}>
                <Link href={first.primary.href} className={css.btn}>
                  {first.primary.label}
                </Link>
                <Link href={first.secondary.href} className={css.ghostBtn}>
                  {first.secondary.label}
                </Link>
              </div>
            </div>

            <div className={css.city}>
              <svg className={css.hills} viewBox="0 0 1440 200" preserveAspectRatio="none" aria-hidden="true">
                <path d="M0 200 L0 120 L140 60 L260 110 L400 30 L540 100 L660 50 L800 120 L940 20 L1080 90 L1200 40 L1330 100 L1440 70 L1440 200 Z" />
              </svg>
              <div className={`${css.wrap} ${css.skyline}`}>
                <Link href="/market/index" className={css.board}>
                  <small>Индекс KSE · {data.session.date}</small>
                  <b>
                    {num(data.index.value, 2)} <Delta value={data.index.change} css={css} />
                  </b>
                </Link>
                <ol className={css.houses} aria-label="Бумаги последней сессии по объёму торгов">
                  {street.map((s, i) => {
                    const share = s.volume / maxVol;
                    return (
                      <li key={s.ticker} style={{ "--h": `${28 + Math.sqrt(share) * 72}%`, "--litf": share.toFixed(3) } as CSSProperties} data-tone={i % 6}>
                        <Link href={s.href} aria-label={`${s.ticker}: ${num(s.price, 2)} сом, объём ${num(s.volume, 2)} тыс. сом`}>
                          <span className={css.sign}>{s.ticker}</span>
                          <span className={css.tip}>
                            <b>{s.ticker}</b> {s.description || typeName[s.type]}
                            <br />
                            {num(s.price, 2)} сом · объём {num(s.volume, 2)} тыс.
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </div>
              <div className={css.road} aria-hidden="true" />
            </div>
            <p className={`${css.wrap} ${css.legend}`}>Дом — бумага последней сессии: высота — объём торгов, горящие окна — доля от лидера. Наведите на дом, чтобы увидеть цену.</p>
          </section>

          <Tape f={f} css={css} />

          <div className={`${css.wrap} ${css.sections}`}>
            <Urgent f={f} css={css} />
            <SlidesRow css={css} />
            <MarketSection f={f} css={css} id="kvartaly-market" />

            <section className={css.section} aria-labelledby="kvartaly-leaders">
              <SectionHead id="kvartaly-leaders" title="Лидеры недели" note="Самые оживлённые адреса недели, тыс. сом." css={css} />
              <div className={css.card}>
                <Leaders f={f} css={css} />
              </div>
            </section>

            <section className={css.section} aria-labelledby="kvartaly-steps">
              <SectionHead id="kvartaly-steps" title={howTo.title} note="Улица инвестора: четыре дома до первой сделки." more={{ label: howTo.primary.label, href: howTo.primary.href }} css={css} />
              <ol className={css.lane}>
                {homeSteps.map((s, i) => (
                  <li key={s.title}>
                    <span className={css.home} aria-hidden="true">
                      <i />
                    </span>
                    <small>ул. Инвестора, {i + 1}</small>
                    <b>{s.title}</b>
                    <span>{s.text}</span>
                    <Link href={s.href} {...linkProps(s.href)}>
                      {s.link} →
                    </Link>
                  </li>
                ))}
              </ol>
            </section>

            <ServicesSection css={css} id="kvartaly-services" />
            <NewsSection f={f} css={css} id="kvartaly-news" />
            <PartnersSection f={f} css={css} id="kvartaly-partners" />
          </div>
        </main>

        <div className={css.foot}>
          <div className={css.wrap}>
            <Footer f={f} css={css} />
          </div>
        </div>

        <ConceptSwitch current="kvartaly" />
      </div>
    </ConceptPage>
  );
}
