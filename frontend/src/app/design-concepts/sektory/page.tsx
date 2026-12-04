import type { Metadata } from "next";
import Link from "next/link";
import { ConceptPage } from "../_shared/ConceptPage";
import { ConceptSwitch } from "../_shared/ConceptSwitch";
import { FullChart } from "../_shared/FullChart";
import { Delta, Feed, Leaders, Partners, Trades, TradingRows } from "../_shared/FullBlocks";
import { Auctions, Footer, NewsCards, Services, SiteHeader, Steps, Tape, Urgent } from "../_shared/HomeBits";
import { IndustryStrip, SectionHead, SlidesRow } from "../_shared/HomeSections";
import { heroSlides, loadFullHome } from "../_shared/full-home";
import { num, pct } from "../_shared/data";
import { mergeCss } from "../_shared/merge-css";
import base from "../_shared/full-base.module.css";
import sections from "../_shared/home-sections.module.css";
import own from "./sektory.module.css";

/*
 * Концепция 90 — «Секторы». Строгая деловая главная, где у каждой секции рынка свой цвет, и этот цвет проходит
 * через всю страницу: акции — тёмно-синий, облигации — сливовый, ГЦБ — охра, драгметаллы — оливковый.
 * Под первым экраном — четыре карточки секций с живыми данными (бумаг с ценой, лидер по объёму, объём
 * сессии); в таблице котировок у каждой бумаги цветная метка секции. Новости биржи — бордовые, компаний —
 * синие. Приглушённая деловая палитра, светлый фон, исходные шрифты сайта. Вся главная.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "90 · Секторы" };

const css = mergeCss(base, sections, own);

const sectors = [
  { type: "stock", label: "Акции", href: "/market/quotes" },
  { type: "bond", label: "Облигации", href: "/market/quotes" },
  { type: "gcb", label: "ГЦБ", href: "/gcb" },
  { type: "metal", label: "Драгметаллы", href: "/market/metals" },
] as const;
const sectorName: Record<string, string> = { stock: "Акции", bond: "Облигации", gcb: "ГЦБ", metal: "Драгметаллы" };

export default async function SektoryConcept() {
  const f = await loadFullHome();
  const { data } = f;
  const [first, howTo] = heroSlides;

  const cards = sectors.map((s) => {
    const rows = data.instruments.filter((item) => item.type === s.type);
    const priced = rows.filter((item) => item.price > 0);
    const leader = [...priced].sort((a, b) => b.volume - a.volume)[0];
    return { ...s, total: rows.length, priced: priced.length, volume: priced.reduce((sum, item) => sum + item.volume, 0), leader };
  });
  const quotes = [...f.priced].sort((a, b) => b.volume - a.volume).slice(0, 10);

  return (
    <ConceptPage accent="#1f3a5f">
      <div className={css.page}>
        <div className={css.top}>
          <div className={css.wrap}>
            <SiteHeader slug="sektory" css={css} />
          </div>
        </div>
        <Tape f={f} css={css} />

        <main>
          <section className={css.hero} aria-labelledby="sektory-title">
            <div className={`${css.wrap} ${css.heroGrid}`}>
              <div className={css.heroText}>
                <p className={css.kicker}>Кыргызская фондовая биржа</p>
                <h1 id="sektory-title">{first.title}</h1>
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
              <div className={css.indexCard}>
                <p className={css.muted}>
                  Индекс KSE · {data.session.date} · {data.session.open ? "сессия открыта" : "сессия закрыта"}
                </p>
                <p className={css.value}>
                  {num(data.index.value, 2)} <Delta value={data.index.change} css={css} />
                </p>
                {data.indexSeries.length > 1 ? <FullChart series={data.indexSeries} change={pct(data.index.change)} css={css} /> : null}
              </div>
            </div>
          </section>

          <div className={`${css.wrap} ${css.sections}`}>
            <section className={css.sectorRow} aria-label="Секции рынка">
              {cards.map((c) => (
                <Link key={c.type} href={c.href} className={css.sector} data-s={c.type}>
                  <span className={css.sectorHead}>{c.label}</span>
                  <span className={css.sectorBody}>
                    <span>
                      <b>{num(c.priced)}</b> бумаг с ценой из {num(c.total)}
                    </span>
                    <span>
                      Объём сессии <b>{num(c.volume, 2)}</b> тыс. сом
                    </span>
                    {c.leader ? (
                      <span className={css.sectorLeader}>
                        Лидер: <b>{c.leader.ticker}</b> · {num(c.leader.price, 2)}
                      </span>
                    ) : (
                      <span className={css.muted}>Сделок не было</span>
                    )}
                  </span>
                  <span className={css.sectorMore}>Перейти →</span>
                </Link>
              ))}
            </section>

            <Urgent f={f} css={css} />

            <section className={css.section} aria-labelledby="sektory-quotes">
              <SectionHead id="sektory-quotes" title="Котировки" note="Бумаги последней сессии по объёму торгов; цвет метки — секция рынка." more={{ label: "Все котировки", href: "/market/quotes" }} css={css} />
              <div className={css.tableCard}>
                <table className={css.table}>
                  <thead>
                    <tr>
                      <th scope="col">Бумага</th>
                      <th scope="col" className={css.left}>
                        Эмитент
                      </th>
                      <th scope="col">Секция</th>
                      <th scope="col">Цена</th>
                      <th scope="col">Объём, тыс.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {quotes.map((q) => (
                      <tr key={q.ticker} data-s={q.type}>
                        <th scope="row">
                          <Link href={q.href}>
                            <i className={css.mark} aria-hidden="true" />
                            <b>{q.ticker}</b>
                          </Link>
                        </th>
                        <td className={css.left}>{q.issuer || q.name}</td>
                        <td>
                          <span className={css.chip}>{sectorName[q.type]}</span>
                        </td>
                        <td>{num(q.price, 2)}</td>
                        <td>{q.volume ? num(q.volume, 2) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className={css.section} aria-labelledby="sektory-session">
              <SectionHead id="sektory-session" title="Итоги сессии" more={{ label: "Итоги торгов", href: "/market" }} css={css} />
              <div className={css.trio}>
                <div className={css.card} data-tone="navy">
                  <h3>Сводка</h3>
                  <TradingRows f={f} css={css} />
                </div>
                <div className={css.card} data-tone="teal">
                  <h3>Сделки сессии</h3>
                  <Trades f={f} css={css} limit={5} />
                  <h3 className={css.sub}>Лидеры недели</h3>
                  <Leaders f={f} css={css} />
                </div>
                <div className={css.card} data-tone="ochre">
                  <div className={css.cardHead}>
                    <h3>Аукционы ГЦБ</h3>
                    <Link href="/gcb/results" className={css.more}>
                      Результаты →
                    </Link>
                  </div>
                  <Auctions f={f} css={css} />
                </div>
              </div>
            </section>

            {/* Фото отраслей эмитентов — плитки ведут в листинг. */}
            <IndustryStrip css={css} id="sektory-industry" />

            <SlidesRow css={css} />

            <section className={css.section} aria-labelledby="sektory-news">
              <SectionHead id="sektory-news" title="Новости" more={{ label: "Все новости", href: "/news" }} css={css} />
              <NewsCards f={f} css={css} limit={3} />
              <div className={css.newsCols}>
                <div className={css.card} data-tone="wine">
                  <h3>Новости биржи</h3>
                  <Feed items={f.exchangeFeed} css={css} limit={4} />
                </div>
                <div className={css.card} data-tone="navy">
                  <div className={css.cardHead}>
                    <h3>Новости компаний</h3>
                    <Link href="/disclosure" className={css.more}>
                      Все сообщения →
                    </Link>
                  </div>
                  <Feed items={f.companyFeed} css={css} limit={4} />
                </div>
              </div>
            </section>

            <section className={css.section} aria-labelledby="sektory-steps">
              <SectionHead id="sektory-steps" title={howTo.title} more={{ label: howTo.primary.label, href: howTo.primary.href }} css={css} />
              <Steps css={css} />
            </section>

            <section className={css.section} aria-labelledby="sektory-services">
              <SectionHead id="sektory-services" title="Наши услуги" more={{ label: "О бирже", href: "/about" }} css={css} />
              <Services css={css} />
            </section>

            <section className={css.section} aria-labelledby="sektory-partners">
              <SectionHead id="sektory-partners" title="Партнёры" css={css} />
              <Partners f={f} css={css} />
            </section>
          </div>
        </main>

        <div className={css.foot}>
          <div className={css.wrap}>
            <Footer f={f} css={css} />
          </div>
        </div>

        <ConceptSwitch current="sektory" />
      </div>
    </ConceptPage>
  );
}
