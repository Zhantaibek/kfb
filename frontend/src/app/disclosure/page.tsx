import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/Forms";
import { PublicMain } from "@/components/PublicMain";
import { loadIssuerData, loadPublicContent } from "@/lib/cms/public";
import { HubCards } from "@/components/landing/HubCards";
import { hubGroupFor } from "@/lib/cms/hub-group";
import type { CmsIssuer, ListingCategoryId } from "@/lib/cms/types";
import css from "./disclosure.module.css";

const perPage = 18;

/** Фильтры над списком: все, в листинге биржи, выпускают облигации, выпускают акции. */
const filters = [
  { id: "", label: "Все эмитенты" },
  { id: "listing", label: "В листинге" },
  { id: "bonds", label: "Облигации" },
  { id: "shares", label: "Акции" },
] as const;
type FilterId = (typeof filters)[number]["id"];

const legalForm = /^(ОАО|ЗАО|АООТ|ОсОО|ОДО|АО|ГП|OAO|ZAO|JSC|CJSC|LLC)\s+/i;

/** «ЗАО "Банк Азии"» → форма «ЗАО» и название «Банк Азии» (без кавычек по краям). */
function splitName(name: string) {
  const trimmed = name.trim();
  const match = trimmed.match(legalForm);
  const form = match ? match[1].replace(/^OAO$/i, "ОАО").replace(/^ZAO$/i, "ЗАО") : "";
  const rest = (match ? trimmed.slice(match[0].length) : trimmed).replace(/^[«"“]+|[»"”]+$/g, "").trim();
  return { form, title: rest || trimmed };
}

const filled = (value: string) => {
  const text = value.trim();
  return text && text !== "-" ? text : "";
};

function securityKind(issuer: CmsIssuer): "bonds" | "shares" | "" {
  const text = issuer.security.toLowerCase();
  if (text.includes("облигац")) return "bonds";
  if (text.includes("акци")) return "shares";
  return "";
}

/** Бирюзовый сайта и приглушённые тона: цвет плашки с буквой — по отрасли, чтобы список не был однотонным. */
const tones = ["#2c7e87", "#3f6f9f", "#b5762a", "#7a55a8", "#5f7f3a", "#b0553f", "#41808f", "#8a6a2f"];

function toneFor(text: string) {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return tones[hash % tones.length];
}

function initial(title: string) {
  const letter = title.match(/[\p{L}\p{N}]/u)?.[0] ?? "?";
  return letter.toUpperCase();
}

const categoryLabel: Record<ListingCategoryId, string> = {
  A: "Листинг A",
  B: "Листинг B",
  C: "Листинг C",
  delisted: "Делистинг",
};

function Pager({ page, pages, href }: { page: number; pages: number; href: (n: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav className={css.pages} aria-label="Страницы">
      {page > 1 ? (
        <Link className={css.pageStep} href={href(page - 1)} aria-label="Предыдущая страница">
          ←
        </Link>
      ) : (
        <span className={css.pageStep} aria-hidden="true">
          ←
        </span>
      )}
      {Array.from({ length: pages }, (_, index) => {
        const n = index + 1;
        return (
          <Link key={n} href={href(n)} data-on={n === page ? "true" : undefined} aria-current={n === page ? "page" : undefined}>
            {n}
          </Link>
        );
      })}
      {page < pages ? (
        <Link className={css.pageStep} href={href(page + 1)} aria-label="Следующая страница">
          →
        </Link>
      ) : (
        <span className={css.pageStep} aria-hidden="true">
          →
        </span>
      )}
    </nav>
  );
}

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Центр раскрытия информации" };

type Props = { searchParams: Promise<{ page?: string; q?: string; f?: string }> };

export default async function DisclosurePage({ searchParams }: Props) {
  const [{ issuers: all, listing }, { menu }] = await Promise.all([loadIssuerData(), loadPublicContent()]);
  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const filter: FilterId = filters.some((item) => item.id === params.f) ? (params.f as FilterId) : "";

  // Категория листинга эмитента (если его бумаги в листинге биржи).
  const category = new Map<string, ListingCategoryId>();
  for (const entry of listing) {
    if (entry.issuerSlug && !category.has(entry.issuerSlug)) category.set(entry.issuerSlug, entry.category);
  }
  const inListing = (item: CmsIssuer) => {
    const value = category.get(item.slug);
    return Boolean(value && value !== "delisted");
  };
  // Эмитент с акциями и облигациями попадает в оба фильтра.
  const matches = (item: CmsIssuer, id: FilterId) => {
    const text = item.security.toLowerCase();
    if (id === "listing") return inListing(item);
    if (id === "bonds") return text.includes("облигац");
    if (id === "shares") return text.includes("акци");
    return true;
  };
  const counts = Object.fromEntries(filters.map((item) => [item.id, all.filter((issuer) => matches(issuer, item.id)).length])) as Record<
    FilterId,
    number
  >;

  // Поиск по эмитенту, как на kse.kg: без учёта регистра, кавычек и формы собственности в любом месте названия.
  const plain = (text: string) => text.toLowerCase().replace(/[«»"“”]/g, "");
  const issuers = all.filter((item) => matches(item, filter) && (!q || plain(item.name).includes(plain(q))));
  const pages = Math.max(1, Math.ceil(issuers.length / perPage));
  const page = Math.min(Math.max(1, Number(params.page || "1") || 1), pages);
  const rows = issuers.slice((page - 1) * perPage, page * perPage);

  const href = (next: { page?: number; f?: FilterId }) => {
    const query = new URLSearchParams();
    if (q) query.set("q", q);
    const f = next.f ?? filter;
    if (f) query.set("f", f);
    if (next.page && next.page > 1) query.set("page", String(next.page));
    return query.size ? `/disclosure?${query}#issuers` : "/disclosure#issuers";
  };

  return (
    <PublicMain>
      <PageIntro
        crumb={
          <>
            <Link href="/">Главная</Link> / <Link href="/listing">Листинг</Link> / Центр раскрытия информации
          </>
        }
        title="Центр раскрытия информации"
        lead="Отчёты, существенные факты и сведения об эмитентах ценных бумаг. Выберите компанию, чтобы открыть её раскрытия."
      />
      {/* Карточки раздела из админки («Карточки разделов»); нет карточек — блока нет. */}
      <HubCards items={menu} group={hubGroupFor("/disclosure")} />

      <section className={css.board} id="issuers" aria-label="Эмитенты">
        <div className={css.toolbar}>
          <form className={css.search} action="/disclosure" role="search">
            {filter ? <input type="hidden" name="f" value={filter} /> : null}
            <input name="q" type="search" defaultValue={q} placeholder="Поиск по эмитенту" aria-label="Поиск по эмитенту" />
            <button type="submit" aria-label="Найти">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </button>
          </form>
          <nav className={css.filters} aria-label="Фильтр эмитентов">
            {filters.map((item) => (
              <Link
                key={item.id || "all"}
                href={href({ f: item.id, page: 1 })}
                data-on={item.id === filter ? "true" : undefined}
                aria-current={item.id === filter ? "true" : undefined}
              >
                <span>{item.label}</span>
                <b>{counts[item.id]}</b>
              </Link>
            ))}
          </nav>
        </div>

        {q && !issuers.length ? <p className={css.note}>По запросу «{q}» эмитентов не найдено.</p> : null}
        {!q && !issuers.length ? <p className={css.note}>Эмитентов пока нет.</p> : null}

        <ul className={css.cards}>
          {rows.map((item) => {
            const { form, title } = splitName(item.name);
            const activity = filled(item.activity);
            const security = filled(item.security);
            const kind = securityKind(item);
            const listed = category.get(item.slug);
            return (
              <li key={item.slug}>
                <Link className={css.card} href={`/disclosure/${item.slug}`} style={{ "--tone": toneFor(activity || title) } as CSSProperties}>
                  {item.logo ? (
                    <span className={`${css.mono} ${css.monoLogo}`} aria-hidden="true">
                      {/* eslint-disable-next-line @next/next/no-img-element -- логотипы из /uploads разных форматов (SVG/PNG), без оптимизации */}
                      <img src={item.logo} alt="" loading="lazy" decoding="async" />
                    </span>
                  ) : (
                    <span className={css.mono} aria-hidden="true">
                      {initial(title)}
                    </span>
                  )}
                  <span className={css.cardBody}>
                    {form || listed ? (
                      <span className={css.cardMeta}>
                        {form ? <span className={css.form}>{form}</span> : null}
                        {listed ? (
                          <span className={css.listed} data-delisted={listed === "delisted" ? "true" : undefined}>
                            {categoryLabel[listed]}
                          </span>
                        ) : null}
                      </span>
                    ) : null}
                    <span className={css.cardTitle}>{title}</span>
                    {activity ? <span className={css.cardActivity}>{activity}</span> : null}
                    {security ? (
                      <span className={css.security} data-kind={kind || undefined}>
                        <span>{security.charAt(0).toUpperCase() + security.slice(1)}</span>
                      </span>
                    ) : null}
                  </span>
                  <span className={css.arrow} aria-hidden="true">
                    →
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        <Pager page={page} pages={pages} href={(n) => href({ page: n })} />
      </section>
    </PublicMain>
  );
}
