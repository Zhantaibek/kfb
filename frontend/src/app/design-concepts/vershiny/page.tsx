import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { ConceptPage } from "../_shared/ConceptPage";
import { ConceptSwitch } from "../_shared/ConceptSwitch";
import { Delta, Feed, MarketTabs, Partners, Trades, TradingRows } from "../_shared/FullBlocks";
import { Auctions, Footer, NewsCards, PhotoServices, SiteHeader, Tape, Urgent, slidePhotos } from "../_shared/HomeBits";
import { heroSlides, homeSteps, loadFullHome } from "../_shared/full-home";
import { linkProps, num } from "../_shared/data";
import { mergeCss } from "../_shared/merge-css";
import base from "../_shared/full-base.module.css";
import own from "./vershiny.module.css";
import colorful from "../_shared/colorful.module.css";

/*
 * Концепция 86 — «Вершины». Данные биржи нарисованы горами Ала-Тоо. На первом экране график индекса KSE на
 * всю ширину — это горный хребет: средний хребет — индекс, дальний — капитализация; на самой высокой точке
 * флажок «максимум периода», на последней — «сегодня». Лидеры недели — горная гряда, где высота вершины —
 * объём торгов бумагой. «Как начать инвестировать» — маршрут восхождения: четыре стоянки до вершины
 * «первая сделка». Остальное — вся главная. Светлое небо, фирменная бирюза, исходные шрифты сайта.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "86 · Вершины" };

const css = mergeCss(base, own, colorful);

const W = 1440;
const H = 340;

type Point = { x: number; y: number };

/** Поля слева и справа, чтобы флажки на крайних точках не обрезались. */
const PAD = 0.06;

/** Точки ряда → координаты хребта в рамке W×H: верх хребта между top и bottom. */
function ridge(values: number[], top: number, bottom: number): Point[] {
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  return values.map((v, i) => ({ x: (PAD + (i / Math.max(1, values.length - 1)) * (1 - 2 * PAD)) * W, y: bottom - ((v - min) / span) * (bottom - top) }));
}

/** Детерминированный «шум» 0..1 по номеру точки — один и тот же при каждой загрузке. */
const noise = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Хребет по точкам ряда: между соседними днями — зубцы, чтобы линия выглядела горами, а не ступеньками.
 * Сами точки ряда (дни) не сдвигаются — флажки стоят точно на значениях.
 */
function jagged(points: Point[], amp: number, seed: number): Point[] {
  const out: Point[] = [{ x: 0, y: points[0].y + amp * 1.5 }];
  points.forEach((p, i) => {
    out.push(p);
    const next = points[i + 1];
    if (!next) return;
    const steps = 4;
    for (let j = 1; j < steps; j++) {
      const t = j / steps;
      const dip = (j % 2 ? 1 : -0.4) * amp * (0.5 + noise(seed + i * steps + j));
      out.push({ x: p.x + (next.x - p.x) * t, y: p.y + (next.y - p.y) * t + dip });
    }
  });
  out.push({ x: W, y: (points.at(-1)?.y ?? H) + amp * 1.5 });
  return out;
}

function area(points: Point[]) {
  return `M0 ${H} L${points.map((p) => `${p.x.toFixed(1)} ${Math.min(H, p.y).toFixed(1)}`).join(" L")} L${W} ${H} Z`;
}

/** Декоративный ближний хребет: детерминированные «зубцы», чтобы рисунок не менялся от загрузки к загрузке. */
function foothills(): Point[] {
  return Array.from({ length: 25 }, (_, i) => {
    const wave = Math.sin(i * 1.7) * 0.5 + Math.sin(i * 0.63 + 1) * 0.5;
    return { x: (i / 24) * W, y: 300 - wave * 26 - (i % 2 ? 0 : 12) };
  });
}

const at = (p: Point) => ({ left: `${(p.x / W) * 100}%`, top: `${(p.y / H) * 100}%` }) as CSSProperties;

export default async function VershinyConcept() {
  const f = await loadFullHome();
  const { data } = f;
  const [first, howTo, ...rest] = heroSlides;

  const series = data.indexSeries;
  const values = series.map((p) => p.value);
  const caps = series.map((p) => p.cap ?? p.value);
  const hasChart = values.length > 1;
  const indexRidge = hasChart ? ridge(values, 90, 250) : [];
  const capRidge = hasChart ? ridge(caps, 40, 200) : [];
  const peakAt = hasChart ? values.indexOf(Math.max(...values)) : 0;
  const peak = indexRidge[peakAt];
  const today = indexRidge.at(-1);
  const leaders = data.leaders.slice(0, 6);

  return (
    <ConceptPage accent="#2c7e87">
      <div className={css.page}>
        <div className={css.top}>
          <div className={css.wrap}>
            <SiteHeader slug="vershiny" css={css} />
          </div>
        </div>

        <main>
          <section className={css.hero} aria-labelledby="vershiny-title">
            <div className={`${css.wrap} ${css.heroText}`}>
              <div>
                <p className={css.kicker}>Кыргызская фондовая биржа · с 1994 года</p>
                <h1 id="vershiny-title">{first.title}</h1>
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
              <div className={css.sun}>
                <small>{data.session.open ? "Сессия открыта" : "Сессия закрыта"}</small>
                <b>{data.session.hours}</b>
                <small>{data.session.date}</small>
              </div>
            </div>

            <figure className={css.range} aria-label={`Индекс KSE: ${num(data.index.value, 2)}`}>
              <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
                {hasChart ? <path d={area(jagged(capRidge, 22, 7))} className={css.far} /> : null}
                {hasChart ? <path d={area(jagged(indexRidge, 16, 31))} className={css.mid} /> : null}
                <path d={area(foothills())} className={css.near} />
              </svg>
              {peak ? (
                <span className={css.flag} style={at(peak)}>
                  <small>Максимум периода</small>
                  <b>{num(values[peakAt], 2)}</b>
                </span>
              ) : null}
              {today ? (
                <span className={`${css.flag} ${css.today}`} style={at(today)}>
                  <small>Индекс KSE сегодня</small>
                  <b>
                    {num(data.index.value, 2)} <Delta value={data.index.change} css={css} />
                  </b>
                </span>
              ) : null}
              {hasChart ? (
                <figcaption className={css.period}>
                  Хребет — индекс KSE с {series[0].date} по {series.at(-1)?.date}, дальний хребет — капитализация
                </figcaption>
              ) : null}
            </figure>
          </section>

          <Tape f={f} css={css} />

          <div className={`${css.wrap} ${css.sections}`}>
            <Urgent f={f} css={css} />

            <ul className={css.slides3} aria-label="Главное на бирже">
              {[howTo, ...rest].map((s, i) => (
                <li key={s.title}>
                  <Link href={s.primary.href}>
                    <span className={css.photo}>
                      <Image src={i === 0 ? "/carousel/meeting.jpg" : slidePhotos[i + 1]} alt="" fill sizes="(max-width: 720px) 100vw, 33vw" />
                    </span>
                    <b>{s.title}</b>
                    <span>{s.text}</span>
                  </Link>
                </li>
              ))}
            </ul>

            <section className={css.section} aria-labelledby="vershiny-leaders">
              <div className={css.head}>
                <h2 id="vershiny-leaders">Вершины недели</h2>
                <p>Чем выше вершина, тем больше объём торгов бумагой за неделю, тыс. сом.</p>
              </div>
              {leaders.length ? (
                <ol className={css.peaks}>
                  {leaders.map((row) => (
                    <li key={row.ticker} style={{ "--h": `${Math.max(18, (row.volume / f.maxLeader) * 100)}%` } as CSSProperties}>
                      <em>{num(row.volume, 2)}</em>
                      <i aria-hidden="true" />
                      <b>{row.ticker}</b>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className={css.muted}>За неделю сделок не было.</p>
              )}
              <p className={css.week}>
                Итого за неделю <b>{num(f.market.weekTotal.volume, 2)}</b> · сделок <b>{num(f.market.weekTotal.deals)}</b> · бумаг с объёмом{" "}
                <b>{num(f.market.weekTotal.papers)}</b>
              </p>
            </section>

            <section className={css.section} aria-labelledby="vershiny-market">
              <div className={css.head}>
                <h2 id="vershiny-market">Рынок сегодня</h2>
                <Link href="/market" className={css.more}>
                  Итоги торгов →
                </Link>
              </div>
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

            <section className={`${css.section} ${css.climb}`} aria-labelledby="vershiny-steps">
              <div className={css.head}>
                <h2 id="vershiny-steps">{howTo.title}</h2>
                <p>Маршрут к первой сделке — четыре стоянки.</p>
              </div>
              <div className={css.trailWrap}>
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <polyline points="8,96 30,74 52,52 74,30 94,6" />
                </svg>
                <ol className={css.trail}>
                  {homeSteps.map((s, i) => (
                    <li key={s.title}>
                      <span className={css.camp}>{i + 1}</span>
                      <b>{s.title}</b>
                      <span>{s.text}</span>
                      <Link href={s.href} {...linkProps(s.href)}>
                        {s.link} →
                      </Link>
                    </li>
                  ))}
                  <li className={css.summit}>
                    <span className={css.camp} aria-hidden="true">
                      ⚑
                    </span>
                    <b>Вершина — первая сделка</b>
                  </li>
                </ol>
              </div>
            </section>

            <section className={css.section} aria-labelledby="vershiny-services">
              <div className={css.head}>
                <h2 id="vershiny-services">Наши услуги</h2>
                <Link href="/about" className={css.more}>
                  О бирже →
                </Link>
              </div>
              <PhotoServices css={css} />
            </section>

            <section className={css.section} aria-labelledby="vershiny-news">
              <div className={css.head}>
                <h2 id="vershiny-news">Будьте в курсе</h2>
                <Link href="/news" className={css.more}>
                  Все новости →
                </Link>
              </div>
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

            <section className={css.section} aria-labelledby="vershiny-partners">
              <div className={css.head}>
                <h2 id="vershiny-partners">Партнёры</h2>
              </div>
              <Partners f={f} css={css} />
            </section>
          </div>
        </main>

        <div className={css.foot}>
          <svg viewBox={`0 0 ${W} 120`} preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 120 L0 70 L120 40 L210 75 L330 20 L450 80 L560 45 L680 90 L800 30 L900 70 L1020 10 L1130 65 L1250 35 L1350 80 L1440 50 L1440 120 Z" />
          </svg>
          <div className={css.footInner}>
            <div className={css.wrap}>
              <Footer f={f} css={css} />
            </div>
          </div>
        </div>

        <ConceptSwitch current="vershiny" />
      </div>
    </ConceptPage>
  );
}
