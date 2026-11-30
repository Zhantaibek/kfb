import Link from "next/link";
import type { Metadata } from "next";
import { PageIntro } from "@/components/Forms";
import { PublicMain } from "@/components/PublicMain";
import { loadGcbAuctions, loadQuikAuctions, type AuctionResults, type QuikAuctions } from "@/lib/kse-live";
import { AuctionResultsView, MarketLinks } from "@/components/live/LiveViews";
import css from "@/components/live/live.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Результаты аукционов ГЦБ" };

/**
 * Одна таблица результатов аукционов ГЦБ из двух источников:
 *  — база старого сайта kse.kg: таблица mod_auction_result, перенесена в нашу gcb_auctions
 *    (scripts/import-legacy-auctions.ts);
 *  — торговая система QUIK: база QUIK Reports, Params (AUCT_GBA / AUCT_GD с auction_id).
 * Если аукцион (дата + номер ГЦБ) есть в обоих — остаётся строка из mod_auction_result (официальные итоги).
 */
function mergeAuctions(base: AuctionResults | null, quik: QuikAuctions | null): AuctionResults {
  const rows: AuctionResults["rows"] = (base?.rows ?? []).map((row) => ({ ...row, source: "kse" as const }));
  const known = new Set(rows.map((row) => `${row.date}|${row.code}`));
  for (const row of quik?.data.rows ?? []) {
    const key = `${row.date}|${row.code}`;
    if (known.has(key)) continue;
    known.add(key);
    rows.push({
      date: row.date,
      code: row.code,
      offer: row.offer,
      demand: row.demand,
      sold: row.sold,
      minYield: row.minYield,
      maxYield: row.maxYield,
      avgYield: row.avgYield,
      coupon: null,
      source: "quik",
    });
  }
  rows.sort((a, b) => b.date.localeCompare(a.date) || a.code.localeCompare(b.code));
  return { rows };
}

export default async function Page() {
  const [base, quik] = await Promise.all([loadGcbAuctions(), loadQuikAuctions()]);
  const data = mergeAuctions(base, quik);
  return (
    <PublicMain>
      <PageIntro
        crumb={
          <>
            <Link href="/">Главная</Link> / ГЦБ
          </>
        }
        title="Результаты аукционов ГЦБ"
        lead="Объём предложения, спрос, продажи и доходность по аукционам государственных ценных бумаг."
      />
      {data.rows.length ? <AuctionResultsView data={data} /> : <p className={css.empty}>Результаты аукционов ещё не загружены.</p>}
      <MarketLinks current="/gcb/results" />
    </PublicMain>
  );
}
