import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ConceptPage } from "../_shared/ConceptPage";
import { ConceptSwitch } from "../_shared/ConceptSwitch";
import { FullChart } from "../_shared/FullChart";
import { Delta, Feed, Leaders, Partners, QuotesTable } from "../_shared/FullBlocks";
import { Auctions, Footer, NewsCards, Services, SiteHeader, Steps, Tape, Urgent } from "../_shared/HomeBits";
import { IndustryStrip, SlidesRow } from "../_shared/HomeSections";
import { heroSlides, loadFullHome } from "../_shared/full-home";
import { num, pct } from "../_shared/data";
import { mergeCss } from "../_shared/merge-css";
import base from "../_shared/full-base.module.css";
import sections from "../_shared/home-sections.module.css";
import own from "./otchet.module.css";

/*
 * Концепция 91 — «Годовой отчёт». Главная свёрстана как годовой отчёт биржи: обложка с ключевыми показателями
 * под цветными линейками, затем пронумерованные главы — структура торгов (две составные полосы: первичный и
 * вторичный рынок, листинг и нелистинг), индекс KSE с минимумом и максимумом периода, состав рынка по видам
 * бумаг, лидеры и аукционы, хроника новостей, направления, шаги, услуги, партнёры. Деловая палитра —
 * тёмно-синий, бирюза, бордовый, охра, оливковый, сливовый. Светлый фон, шрифты сайта. Вся главная.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "91 · Годовой отчёт" };

const css = mergeCss(base, sections, own);

const tones = ["navy", "teal", "wine", "ochre", "olive", "plum"];

function Chapter({ n, title, more, children }: { n: number; title: string; more?: { label: string; href: string }; children: ReactNode }) {
  return (
    <section className={css.chapter} data-tone={tones[(n - 1) % tones.length]} aria-labelledby={`otchet-${n}`}>
      <header className={css.chapterHead}>
        <span>{String(n).padStart(2, "0")}</span>
        <h2 id={`otchet-${n}`}>{title}</h2>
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

/** Составная полоса: доли частей одного итога (например, первичный и вторичный рынок). */
function Split({ rows }: { rows: { label: string; value: number; tone: string }[] }) {
  const total = rows.reduce((sum, r) => sum + r.value, 0);
  return (
    <div className={css.split}>
      <div className={css.splitBar} role="img" aria-label={rows.map((r) => `${r.label}: ${num(r.value, 4)}`).join(", ")}>
        {total > 0 ? (
          rows.map((r) => (r.value > 0 ? <i key={r.label} data-tone={r.tone} style={{ "--p": `${(r.value / total) * 100}%` } as CSSProperties} /> : null))
        ) : (
          <em>Сделок не было</em>
        )}
      </div>
      <ul className={css.splitLegend}>
        {rows.map((r) => (
          <li key={r.label} data-tone={r.tone}>
            <i aria-hidden="true" />
            {r.label} <b>{num(r.value, 4)}</b> {total > 0 ? <small>{Math.round((r.value / total) * 100)}%</small> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function OtchetConcept() {
  const f = await loadFullHome();
  const { data } = f;
  const [first, howTo] = heroSlides;

  const row = (label: string) => data.tradingRows.find((r) => r.label.toLowerCase().startsWith(label))?.value ?? 0;
  const series = data.indexSeries;
  const values = series.map((p) => p.value);
  const types = [
    { label: "Акции", type: "stock", tone: "navy" },
    { label: "Облигации", type: "bond", tone: "plum" },
    { label: "ГЦБ", type: "gcb", tone: "ochre" },
    { label: "Драгметаллы", type: "metal", tone: "olive" },
  ].map((t) => ({ ...t, count: data.instruments.filter((i) => i.type === t.type).length }));
  const maxType = Math.max(1, ...types.map((t) => t.count));

  const kpis = [
    { label: "Индекс KSE", value: num(data.index.value, 2), note: <Delta value={data.index.change} css={css} />, tone: "navy" },
    { label: "Капитализация, млрд сом", value: num(data.index.capitalization, 1), note: data.session.date, tone: "teal" },
    { label: "Объём торгов сессии, млн сом", value: num(data.volume.volumeMln, 2), note: <Delta value={data.volume.volumeChange} css={css} />, tone: "wine" },
    { label: "Сделок за неделю", value: num(f.market.weekTotal.deals), note: `${num(f.market.weekTotal.papers)} бумаг с объёмом`, tone: "ochre" },
  ];

  return (
    <ConceptPage accent="#1f3a5f">
      <div className={css.page}>
        <div className={css.top}>
          <div className={css.wrap}>
            <SiteHeader slug="otchet" css={css} />
          </div>
        </div>

        <main>
          <section className={css.cover} aria-labelledby="otchet-title">
            <div className={`${css.wrap} ${css.coverGrid}`}>
              <div className={css.coverText}>
                <p className={css.kicker}>Обзор рынка · сессия {data.session.date}</p>
                <h1 id="otchet-title">{first.title}</h1>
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
              <dl className={css.kpis}>
                {kpis.map((k) => (
                  <div key={k.label} data-tone={k.tone}>
                    <dt>{k.label}</dt>
                    <dd>{k.value}</dd>
                    <dd className={css.kpiNote}>{k.note}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
          <Tape f={f} css={css} />

          <div className={`${css.wrap} ${css.body}`}>
            <Urgent f={f} css={css} />

            <Chapter n={1} title="Структура торгов последней сессии" more={{ label: "Итоги торгов", href: "/market" }}>
              <div className={css.twoCol}>
                <div>
                  <h3>Первичный и вторичный рынок</h3>
                  <Split
                    rows={[
                      { label: "Первичный", value: row("первич"), tone: "navy" },
                      { label: "Вторичный", value: row("вторич"), tone: "teal" },
                    ]}
                  />
                </div>
                <div>
                  <h3>Листинг и нелистинг</h3>
                  <Split
                    rows={[
                      { label: "Листинг", value: row("листинг"), tone: "wine" },
                      { label: "Нелистинг", value: row("нелистинг"), tone: "ochre" },
                    ]}
                  />
                </div>
              </div>
            </Chapter>

            <Chapter n={2} title="Индекс KSE" more={{ label: "Подробнее", href: "/market/index" }}>
              <div className={css.indexRow}>
                <div className={css.chartBox}>{series.length > 1 ? <FullChart series={series} change={pct(data.index.change)} css={css} /> : <p className={css.muted}>Нет данных для графика.</p>}</div>
                <dl className={css.facts}>
                  <div>
                    <dt>На {data.session.date}</dt>
                    <dd>{num(data.index.value, 2)}</dd>
                  </div>
                  <div>
                    <dt>Максимум периода</dt>
                    <dd>{values.length ? num(Math.max(...values), 2) : "—"}</dd>
                  </div>
                  <div>
                    <dt>Минимум периода</dt>
                    <dd>{values.length ? num(Math.min(...values), 2) : "—"}</dd>
                  </div>
                  <div>
                    <dt>Период</dt>
                    <dd className={css.small}>{series.length ? `${series[0].date} — ${series.at(-1)?.date}` : "—"}</dd>
                  </div>
                </dl>
              </div>
            </Chapter>

            <Chapter n={3} title="Состав рынка" more={{ label: "Все котировки", href: "/market/quotes" }}>
              <div className={css.compRow}>
                <ul className={css.comp} aria-label="Бумаг по видам">
                  {types.map((t) => (
                    <li key={t.type} data-tone={t.tone} style={{ "--p": `${(t.count / maxType) * 100}%` } as CSSProperties}>
                      <span>{t.label}</span>
                      <i aria-hidden="true" />
                      <b>{num(t.count)}</b>
                    </li>
                  ))}
                </ul>
                <div className={css.scroll}>
                  <QuotesTable f={f} css={css} limit={8} />
                </div>
              </div>
              {/* Фото отраслей — как иллюстрации в годовом отчёте. */}
              <div style={{ marginTop: 48 }}>
                <IndustryStrip css={css} id="otchet-industry" title="Эмитенты по отраслям" />
              </div>
            </Chapter>

            <Chapter n={4} title="Лидеры недели и аукционы ГЦБ" more={{ label: "Результаты аукционов", href: "/gcb/results" }}>
              <div className={css.twoCol}>
                <div>
                  <h3>Лидеры недели, тыс. сом</h3>
                  <Leaders f={f} css={css} />
                </div>
                <div>
                  <h3>Ближайшие аукционы</h3>
                  <Auctions f={f} css={css} />
                </div>
              </div>
            </Chapter>

            <Chapter n={5} title="Хроника" more={{ label: "Все новости", href: "/news" }}>
              <NewsCards f={f} css={css} limit={3} />
              <div className={css.twoCol}>
                <div>
                  <h3>Новости биржи</h3>
                  <Feed items={f.exchangeFeed} css={css} limit={4} />
                </div>
                <div>
                  <h3>Новости компаний</h3>
                  <Feed items={f.companyFeed} css={css} limit={4} />
                </div>
              </div>
            </Chapter>

            <Chapter n={6} title="Направления">
              <SlidesRow css={css} />
            </Chapter>

            <Chapter n={7} title={howTo.title} more={{ label: howTo.primary.label, href: howTo.primary.href }}>
              <Steps css={css} />
            </Chapter>

            <Chapter n={8} title="Наши услуги" more={{ label: "О бирже", href: "/about" }}>
              <p className={css.tagline}>{f.tagline}</p>
              <Services css={css} />
            </Chapter>

            <Chapter n={9} title="Партнёры">
              <Partners f={f} css={css} />
            </Chapter>
          </div>
        </main>

        <div className={css.foot}>
          <div className={css.wrap}>
            <Footer f={f} css={css} />
          </div>
        </div>

        <ConceptSwitch current="otchet" />
      </div>
    </ConceptPage>
  );
}
