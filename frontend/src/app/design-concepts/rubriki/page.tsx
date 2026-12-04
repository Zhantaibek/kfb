import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ConceptPage } from "../_shared/ConceptPage";
import { ConceptSwitch } from "../_shared/ConceptSwitch";
import { FullChart } from "../_shared/FullChart";
import { Delta, Feed, Leaders, MarketTabs, Partners, Trades, TradingRows } from "../_shared/FullBlocks";
import { Auctions, Footer, NewsCards, PhotoServices, SiteHeader, Steps, Tape, Urgent } from "../_shared/HomeBits";
import { IndustryStrip } from "../_shared/HomeSections";
import { heroSlides, homeServices, loadFullHome } from "../_shared/full-home";
import { num, pct } from "../_shared/data";
import { mergeCss } from "../_shared/merge-css";
import base from "../_shared/full-base.module.css";
import sections from "../_shared/home-sections.module.css";
import own from "./rubriki.module.css";

/*
 * Концепция 92 — «Рубрики». Главная как деловой портал с цветными рубриками. Под шапкой закреплена строка
 * рубрик — «Рынок», «ГЦБ», «Эмитенты», «Инвесторам», «Новости», «О бирже», у каждой свой цвет. Первый экран —
 * заголовок и колонка «Сегодня на бирже»: по одной главной цифре или новости из каждой рубрики. Каждый раздел
 * открывается сплошной цветной плашкой своей рубрики. Деловая палитра, светлый фон, шрифты сайта. Вся главная.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "92 · Рубрики" };

const css = mergeCss(base, sections, own);

const rubrics = [
  { id: "rynok", label: "Рынок", tone: "navy" },
  { id: "gcb", label: "ГЦБ", tone: "ochre" },
  { id: "emitenty", label: "Эмитенты", tone: "wine" },
  { id: "investoram", label: "Инвесторам", tone: "olive" },
  { id: "novosti", label: "Новости", tone: "teal" },
  { id: "o-birzhe", label: "О бирже", tone: "plum" },
] as const;

type RubricId = (typeof rubrics)[number]["id"];

function Rubric({ id, title, lead, more, children }: { id: RubricId; title: string; lead: string; more?: { label: string; href: string }; children: ReactNode }) {
  const r = rubrics.find((x) => x.id === id) ?? rubrics[0];
  return (
    <section id={id} className={css.rubric} data-tone={r.tone} aria-labelledby={`rubriki-${id}`}>
      <header className={css.plate}>
        <div className={css.wrap}>
          <small>{r.label}</small>
          <h2 id={`rubriki-${id}`}>{title}</h2>
          <p>{lead}</p>
          {more ? (
            <Link href={more.href} className={css.plateLink}>
              {more.label} →
            </Link>
          ) : null}
        </div>
      </header>
      <div className={`${css.wrap} ${css.rubricBody}`}>{children}</div>
    </section>
  );
}

export default async function RubrikiConcept() {
  const f = await loadFullHome();
  const { data } = f;
  const [first, howTo, results, listing] = heroSlides;
  const gcbService = homeServices.find((s) => s.href === "/gcb");
  const auction = data.auctions[0];
  const company = f.companyFeed[0];
  const news = f.exchangeFeed[0];

  const today = [
    { tone: "navy", label: "Рынок", href: "/market/index", title: `Индекс KSE ${num(data.index.value, 2)}`, note: <Delta value={data.index.change} css={css} /> },
    { tone: "ochre", label: "ГЦБ", href: "/gcb/results", title: auction ? `Аукцион ${auction.date}` : "Аукционов не запланировано", note: auction ? `${auction.type} · ${auction.volume}` : "" },
    { tone: "wine", label: "Эмитенты", href: company?.href ?? "/disclosure", title: company?.title ?? "Сообщения эмитентов", note: company?.company ?? "" },
    { tone: "olive", label: "Инвесторам", href: "/market", title: `${num(f.market.weekTotal.deals)} сделок за неделю`, note: `${num(f.market.weekTotal.volume, 2)} тыс. сом` },
    { tone: "teal", label: "Новости", href: news?.href ?? "/news", title: news?.title ?? "Новости биржи", note: news?.date ?? "" },
  ];

  return (
    <ConceptPage accent="#1f3a5f">
      <div className={css.page}>
        <div className={css.top}>
          <div className={css.wrap}>
            <SiteHeader slug="rubriki" css={css} />
          </div>
        </div>
        <nav className={css.bar} aria-label="Рубрики главной">
          <div className={css.wrap}>
            {rubrics.map((r) => (
              <a key={r.id} href={`#${r.id}`} data-tone={r.tone}>
                {r.label}
              </a>
            ))}
          </div>
        </nav>

        <main>
          <section className={css.hero} aria-labelledby="rubriki-title">
            <div className={`${css.wrap} ${css.heroGrid}`}>
              <div className={css.heroText}>
                <p className={css.kicker}>Кыргызская фондовая биржа</p>
                <h1 id="rubriki-title">{first.title}</h1>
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
              <aside className={css.today} aria-label="Сегодня на бирже">
                <h2>Сегодня на бирже</h2>
                <ul>
                  {today.map((t) => (
                    <li key={t.label} data-tone={t.tone}>
                      <Link href={t.href}>
                        <small>{t.label}</small>
                        <b>{t.title}</b>
                        {t.note ? <span>{t.note}</span> : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              </aside>
            </div>
          </section>
          <Tape f={f} css={css} />
          {f.urgent.length ? (
            <div className={`${css.wrap} ${css.urgentRow}`}>
              <Urgent f={f} css={css} />
            </div>
          ) : null}

          <Rubric id="rynok" title="Рынок сегодня" lead={`Индекс KSE, итоги сессии ${data.session.date}, котировки и сделки.`} more={{ label: "Итоги торгов", href: "/market" }}>
            <div className={css.pair}>
              <div className={css.card}>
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
            <div className={css.pair}>
              <div className={`${css.card} ${css.scroll}`}>
                <h3>Котировки</h3>
                <MarketTabs f={f} css={css} limit={6} />
              </div>
              <div className={css.card}>
                <h3>Сделки сессии</h3>
                <Trades f={f} css={css} limit={6} />
              </div>
            </div>
          </Rubric>

          <Rubric id="gcb" title="Государственные ценные бумаги" lead="Ближайшие аукционы ГЦБ и результаты прошедших размещений." more={{ label: "Результаты аукционов", href: "/gcb/results" }}>
            <div className={css.pair}>
              <div className={css.card}>
                <h3>Ближайшие аукционы</h3>
                <Auctions f={f} css={css} />
              </div>
              <div className={css.card}>
                <h3>Инвестиции в ГЦБ</h3>
                <p className={css.text}>{gcbService?.text}</p>
                <Link href="/gcb" className={css.ghostBtn}>
                  Инвестируйте в ГЦБ
                </Link>
              </div>
            </div>
          </Rubric>

          <Rubric id="emitenty" title={listing.title} lead={listing.text} more={{ label: listing.secondary.label, href: listing.secondary.href }}>
            <div className={css.pair}>
              <div className={css.card}>
                <div className={css.cardHead}>
                  <h3>Новости компаний</h3>
                  <Link href="/disclosure" className={css.more}>
                    Все сообщения →
                  </Link>
                </div>
                <Feed items={f.companyFeed} css={css} limit={5} />
              </div>
              <div className={css.card}>
                <h3>Листинг</h3>
                <p className={css.text}>Включение компаний в биржевой список, сопровождение эмитентов и публикация отчётов.</p>
                <div className={css.actions}>
                  <Link href={listing.primary.href} className={css.btn}>
                    {listing.primary.label}
                  </Link>
                  <Link href={listing.secondary.href} className={css.ghostBtn}>
                    Раскрытие информации
                  </Link>
                </div>
              </div>
            </div>
            {/* Фото отраслей эмитентов — плитки ведут в листинг. */}
            <div style={{ marginTop: 48 }}>
              <IndustryStrip css={css} id="rubriki-industry" title="Отрасли эмитентов" />
            </div>
          </Rubric>

          <Rubric id="investoram" title={howTo.title} lead={howTo.text} more={{ label: howTo.primary.label, href: howTo.primary.href }}>
            <Steps css={css} />
            <div className={css.pair}>
              <div className={css.card}>
                <h3>Лидеры недели, тыс. сом</h3>
                <Leaders f={f} css={css} />
              </div>
              <div className={css.card}>
                <h3>{results.title}</h3>
                <p className={css.text}>{results.text}</p>
                <div className={css.actions}>
                  <Link href={results.primary.href} className={css.btn}>
                    {results.primary.label}
                  </Link>
                  <Link href={results.secondary.href} className={css.ghostBtn}>
                    {results.secondary.label}
                  </Link>
                </div>
              </div>
            </div>
          </Rubric>

          <Rubric id="novosti" title="Будьте в курсе" lead="Новости биржи и сообщения участников рынка." more={{ label: "Все новости", href: "/news" }}>
            <NewsCards f={f} css={css} limit={3} />
            <div className={css.card}>
              <h3>Лента новостей биржи</h3>
              <Feed items={f.exchangeFeed} css={css} limit={5} />
            </div>
          </Rubric>

          <Rubric id="o-birzhe" title="О бирже" lead={f.tagline} more={{ label: "Подробнее", href: "/about" }}>
            <PhotoServices css={css} />
            <h3 className={css.subhead}>Партнёры</h3>
            <Partners f={f} css={css} />
          </Rubric>
        </main>

        <div className={css.foot}>
          <div className={css.wrap}>
            <Footer f={f} css={css} />
          </div>
        </div>

        <ConceptSwitch current="rubriki" />
      </div>
    </ConceptPage>
  );
}
