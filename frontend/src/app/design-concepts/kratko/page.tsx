import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ConceptPage } from "../_shared/ConceptPage";
import { ConceptSwitch } from "../_shared/ConceptSwitch";
import { FullChart } from "../_shared/FullChart";
import { Delta } from "../_shared/FullBlocks";
import { Tabs } from "../_shared/Tabs";
import { loadFullHome, marketMenu, siteNav } from "../_shared/full-home";
import { linkProps, num, pct } from "../_shared/data";
import css from "./kratko.module.css";

/*
 * Концепция 76 — «Кратко». Новый вид блока рынка главной (MarketPulse) — спокойный и короткий; главная сайта
 * не меняется. Шрифты — исходные шрифты сайта (без своих). Одна карточка в две колонки: индекс KSE крупно с
 * графиком и три главные цифры дня. Ниже — одна карточка с вкладками «Сделки / Лидеры недели / Аукционы ГЦБ»:
 * одновременно виден один короткий список. Разделы рынка — строкой ссылок. Фирменная бирюза, светлый фон.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "76 · Кратко" };

const LIMIT = 5;

export default async function KratkoConcept() {
  const f = await loadFullHome();
  const { data } = f;
  const trades = f.market.lastTrades.slice(0, LIMIT);
  const leaders = data.leaders.slice(0, LIMIT);
  const auctions = data.auctions.slice(0, LIMIT);

  const facts = [
    { label: "Объём торгов", value: `${num(data.volume.volumeMln, 2)} млн сом` },
    { label: "Сделок за сессию", value: num(data.volume.trades) },
    { label: "Капитализация", value: `${num(data.index.capitalization, 1)} млрд сом` },
  ];

  const empty = (text: string) => <p className={css.muted}>{text}</p>;

  return (
    <ConceptPage accent="#2c7e87">
      <div className={css.page}>
        <header className={css.header}>
          <div className={css.wrap}>
            <Link href="/design-concepts/kratko" className={css.logo} aria-label="Кыргызская фондовая биржа — главная">
              <Image src="/brand/kse-mark.png" alt="" width={34} height={31} priority />
              <span>Кыргызская фондовая биржа</span>
            </Link>
            <nav aria-label="Основные разделы" className={css.nav}>
              {siteNav.map((item) => (
                <Link key={item.label} href={item.href} {...linkProps(item.href)}>
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>

        <main className={css.wrap}>
          <section className={css.market} aria-labelledby="kratko-title">
            <div className={css.head}>
              <h1 id="kratko-title">Рынок сегодня</h1>
              <nav className={css.menu} aria-label="Разделы рынка">
                {marketMenu.map((item) => (
                  <Link key={item.label} href={item.href}>
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>

            <div className={css.card}>
              <div className={css.indexCol}>
                <p className={css.label}>
                  Индекс KSE · {data.session.date} · {data.session.open ? "сессия открыта" : "сессия закрыта"}
                </p>
                <p className={css.value}>
                  {num(data.index.value, 2)} <Delta value={data.index.change} css={css} />
                </p>
                {data.indexSeries.length > 1 ? <FullChart series={data.indexSeries} change={pct(data.index.change)} css={css} /> : null}
              </div>
              <div className={css.factsCol}>
                <dl className={css.facts}>
                  {facts.map((item) => (
                    <div key={item.label}>
                      <dt>{item.label}</dt>
                      <dd>{item.value}</dd>
                    </div>
                  ))}
                </dl>
                <Link href="/market" className={css.btn}>
                  Итоги торгов
                </Link>
              </div>
            </div>

            <div className={`${css.card} ${css.lists}`}>
              <Tabs
                label="Сделки, лидеры, аукционы"
                css={css}
                tabs={[
                  {
                    label: "Сделки сессии",
                    aside: (
                      <Link href="/market" className={css.more}>
                        Все сделки →
                      </Link>
                    ),
                    content: trades.length ? (
                      <ul className={css.list}>
                        {trades.map((t) => (
                          <li key={`${t.ticker}-${t.price}`}>
                            <span>
                              <b>{t.ticker}</b> {t.name}
                            </span>
                            <em>{num(t.price, 2)} сом</em>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      empty("Сделок в последней сессии не было.")
                    ),
                  },
                  {
                    label: "Лидеры недели",
                    aside: (
                      <Link href="/market" className={css.more}>
                        Подробнее →
                      </Link>
                    ),
                    content: leaders.length ? (
                      <ul className={css.list}>
                        {leaders.map((row) => (
                          <li key={row.ticker}>
                            <span>
                              <b>{row.ticker}</b> {row.name}
                            </span>
                            <em>{num(row.volume, 2)} тыс. сом</em>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      empty("За неделю сделок не было.")
                    ),
                  },
                  {
                    label: "Аукционы ГЦБ",
                    aside: (
                      <Link href="/gcb/results" className={css.more}>
                        Результаты →
                      </Link>
                    ),
                    content: auctions.length ? (
                      <ul className={css.list}>
                        {auctions.map((a) => (
                          <li key={`${a.date}-${a.type}`}>
                            <span>
                              <b>{a.date}</b> {a.type}
                            </span>
                            <em>{a.volume}</em>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      empty("Ближайших аукционов нет.")
                    ),
                  },
                ]}
              />
            </div>
          </section>
        </main>

        <footer className={css.footer}>
          <div className={css.wrap}>
            <p>{data.contacts.copyright}</p>
            <p>
              {f.phones[0]} · {f.email}
            </p>
          </div>
        </footer>

        <ConceptSwitch current="kratko" />
      </div>
    </ConceptPage>
  );
}
