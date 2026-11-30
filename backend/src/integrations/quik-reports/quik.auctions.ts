import { prisma } from "../../db/prisma";
import { quikConfig, quikConfigured } from "./quik.config";
import { queryReports, quikErrorMessage } from "./quik.service";

/**
 * Результаты аукционов ГЦБ из торговой системы QUIK (база QUIK Reports) — в формате kse.kg/ru/AuctionResult:
 * предложение, спрос, продажа (тыс. сом), доходность min / max / средневзвешенная по удовлетворённым заявкам.
 *
 * Список аукционов — как задан биржей:
 *   public."Params" WHERE "ClassCode" IN ('AUCT_GBA','AUCT_GD') AND "auction_id" IS NOT NULL
 *   ORDER BY "ClassCode", "SecCode", "TradeDate"
 * По каждому аукциону (класс + бумага + день торгов):
 *   предложение — Params.issuesize (объём выпуска на аукцион, шт.);
 *   спрос       — заявки на покупку (Orders, Operation = «Купля»): у снятых — только исполненная часть (Qty − Balance);
 *   продажа     — сделки аукциона (AllTrades), шт.;
 *   доходность  — min / max / средневзвешенная по количеству по этим сделкам (нулевая доходность не учитывается).
 * Штуки → тыс. сом: × номинал 100 сом / 1000 (как в итогах kse.kg и в архиве из Oracle).
 * Дата — строкой ГГГГ-ММ-ДД прямо из базы, без сдвига часового пояса.
 *
 * Раз в QUIK_SYNC_MINUTES минут снимок кладётся в kse_snapshots (key = quik-auctions). Если QUIK недоступна —
 * прежний снимок остаётся, в строку пишется ошибка.
 */

export const QUIK_AUCTIONS_KEY = "quik-auctions";
const SOURCE_URL = 'quik-reports://public."Params"+"Orders"+"AllTrades"';
/** Номинал ГЦБ, сом. */
const NOMINAL = 100;

const SAME_AUCTION = `x."ClassCode" = p."ClassCode" AND x."SecCode" = p."SecCode" AND x."TradeDate"::date = p."TradeDate"::date`;

const AUCTIONS_SQL = `SELECT p."ClassCode" AS class_code, p."SecCode" AS sec_code, to_char(p."TradeDate", 'YYYY-MM-DD') AS trade_date,
 p.auction_id, p.issuesize,
 (SELECT SUM(CASE WHEN x."State" = 'Снята' THEN x."Qty" - COALESCE(x."Balance", 0) ELSE x."Qty" END) FROM public."Orders" x
   WHERE ${SAME_AUCTION} AND x."Operation" = 'Купля') AS demand_qty,
 (SELECT SUM(x."Qty") FROM public."AllTrades" x WHERE ${SAME_AUCTION}) AS sold_qty,
 (SELECT MIN(x."Yield") FROM public."AllTrades" x WHERE ${SAME_AUCTION} AND x."Yield" > 0) AS min_yield,
 (SELECT MAX(x."Yield") FROM public."AllTrades" x WHERE ${SAME_AUCTION} AND x."Yield" > 0) AS max_yield,
 (SELECT SUM(x."Yield" * x."Qty") / NULLIF(SUM(x."Qty"), 0) FROM public."AllTrades" x WHERE ${SAME_AUCTION} AND x."Yield" > 0) AS avg_yield
FROM public."Params" p
WHERE p."ClassCode" IN ('AUCT_GBA', 'AUCT_GD') AND p."auction_id" IS NOT NULL
ORDER BY p."ClassCode" ASC, p."SecCode" ASC, p."TradeDate" ASC`;

export type QuikAuction = {
  /** ГГГГ-ММ-ДД */
  date: string;
  classCode: string;
  /** gko — облигации (AUCT_GBA), gkv — векселя (AUCT_GD). */
  kind: "gko" | "gkv";
  code: string;
  auctionId: string;
  /** Объём предложения, тыс. сом. */
  offer: number | null;
  /** Спрос, тыс. сом. */
  demand: number | null;
  /** Продажа, тыс. сом. */
  sold: number | null;
  /** Доходность по удовлетворённым заявкам, %. */
  minYield: number | null;
  maxYield: number | null;
  avgYield: number | null;
};

export type QuikAuctionsSnapshot = { rows: QuikAuction[] };

const num = (value: unknown) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

/** Штуки → тыс. сом (номинал 100 сом); пусто — null. */
const thousands = (pieces: unknown) => {
  const n = num(pieces);
  return n === null ? null : Math.round((n * NOMINAL) / 10) / 100;
};

/** Доходность: до двух знаков; ноль и пусто — null («нет сделок»). */
const percent = (value: unknown) => {
  const n = num(value);
  return n === null || n === 0 ? null : Math.round(n * 100) / 100;
};

export function toQuikAuction(row: Record<string, unknown>): QuikAuction {
  const classCode = String(row.class_code ?? "");
  const offer = thousands(row.issuesize);
  return {
    date: String(row.trade_date ?? ""),
    classCode,
    kind: classCode === "AUCT_GD" ? "gkv" : "gko",
    code: String(row.sec_code ?? "").trim(),
    auctionId: String(row.auction_id ?? "").trim(),
    offer: offer === 0 ? null : offer,
    demand: thousands(row.demand_qty) ?? 0,
    sold: thousands(row.sold_qty) ?? 0,
    minYield: percent(row.min_yield),
    maxYield: percent(row.max_yield),
    avgYield: percent(row.avg_yield),
  };
}

export async function loadQuikAuctions(): Promise<QuikAuctionsSnapshot> {
  const rows = await queryReports(AUCTIONS_SQL);
  return { rows: rows.map(toQuikAuction).filter((row) => row.date && row.code) };
}

let running: Promise<SyncResult> | null = null;

export type SyncResult = { ok: true; rows: number } | { ok: false; error: string };

async function syncOnce(): Promise<SyncResult> {
  const now = new Date();
  try {
    const snapshot = await loadQuikAuctions();
    await prisma.kseSnapshot.upsert({
      where: { key: QUIK_AUCTIONS_KEY },
      create: { key: QUIK_AUCTIONS_KEY, data: snapshot, sourceUrl: SOURCE_URL, fetchedAt: now, checkedAt: now, error: null },
      update: { data: snapshot, sourceUrl: SOURCE_URL, fetchedAt: now, checkedAt: now, error: null },
    });
    return { ok: true, rows: snapshot.rows.length };
  } catch (error) {
    const message = quikErrorMessage(error);
    // Данные не трогаем — только отмечаем неудачную попытку.
    await prisma.kseSnapshot.updateMany({ where: { key: QUIK_AUCTIONS_KEY }, data: { checkedAt: now, error: message } });
    return { ok: false, error: message };
  }
}

/** Одна синхронизация; повторный вызов во время работы ждёт текущую, а не запускает вторую. */
export function syncQuikAuctions() {
  running ??= syncOnce().finally(() => {
    running = null;
  });
  return running;
}

export async function readQuikAuctions() {
  const row = await prisma.kseSnapshot.findUnique({ where: { key: QUIK_AUCTIONS_KEY } });
  if (!row) return null;
  return {
    data: row.data as QuikAuctionsSnapshot,
    fetchedAt: row.fetchedAt.toISOString(),
    checkedAt: row.checkedAt.toISOString(),
    error: row.error,
  };
}

export function quikSyncStatus() {
  return { enabled: quikConfig.enabled, configured: quikConfigured(), intervalMinutes: quikConfig.intervalMs / 60_000 };
}

/** Запуск при старте бэкенда (если подключение задано и QUIK_SYNC не off) и далее по расписанию. */
export function startQuikSync() {
  if (!quikConfig.enabled || !quikConfigured()) return;
  const run = () =>
    void syncQuikAuctions().then((result) => {
      if (result.ok) console.log(`QUIK sync: аукционов ${result.rows}`);
      else console.warn(`QUIK sync: ${result.error}`);
    });
  setTimeout(run, 5_000);
  setInterval(run, quikConfig.intervalMs).unref();
}
