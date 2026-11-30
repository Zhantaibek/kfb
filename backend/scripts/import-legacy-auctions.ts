/**
 * Перенос результатов аукционов ГЦБ из локальной базы старого сайта www.kse.kg (MySQL, таблица mod_auction_result)
 * в нашу таблицу gcb_auctions — это то, что kse.kg показывает на /ru/AuctionResult.
 *
 *   npx tsx scripts/import-legacy-auctions.ts [контейнер]     (по умолчанию kse-site-db-1)
 *
 * Данные читаются из запущенного Docker-контейнера с MySQL старого сайта (только SELECT); пароль берётся
 * из переменных окружения самого контейнера и в скрипт не попадает.
 *
 * Колонки mod_auction_result → gcb_auctions:
 *   date0 (ДД/ММ/ГГГГ) → date; shortname → security_code; pred → supply (предложение, тыс. сом);
 *   s_volume → demand (спрос); ud_volume → satisfied (продано); min/max/avg_profit → min/max/avg_yield;
 *   cupontax → coupon_rate; auction_id → legacy_id.
 * Пустые значения — null. Ключ — (date, security_code): строка, уже пришедшая из Oracle, обновляется значениями kse.kg
 * (это официальные итоги), повторный запуск не плодит дубли.
 */
import "../src/config";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/db/prisma";

const container = process.argv[2] ?? "kse-site-db-1";

const SQL =
  "SELECT auction_id, date0, shortname, pred, s_volume, ud_volume, min_profit, max_profit, avg_profit, cupontax FROM mod_auction_result ORDER BY auction_id";

/** Значение из MySQL: «NULL», пусто и «''» (значение по умолчанию ud_volume) — null; «13,5» → 13.5. */
export function legacyDecimal(raw: string | undefined) {
  const value = (raw ?? "").replace(/'/g, "").replace(/\s/g, "").replace(",", ".");
  if (value === "" || value === "NULL") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** «23/10/2026» → «2026-10-23»; иначе null. */
export function legacyDate(raw: string) {
  const m = raw.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

function readRows() {
  // Пароль подставляется оболочкой внутри контейнера из его переменных окружения.
  const shell = 'P="${MYSQL_ROOT_PASSWORD:-$MYSQL_PASSWORD}"; U=root; [ -z "$MYSQL_ROOT_PASSWORD" ] && U="$MYSQL_USER"; ' +
    `mysql -u"$U" -p"$P" --default-character-set=utf8 -B -N kse -e "${SQL}" 2>/dev/null`;
  const out = execFileSync("docker", ["exec", container, "sh", "-c", shell], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return out.split(/\r?\n/).filter(Boolean).map((line) => line.split("\t"));
}

async function main() {
  const rows = readRows();
  if (!rows.length) throw new Error(`в ${container} нет строк mod_auction_result (контейнер запущен?)`);

  let skipped = 0;
  const items = rows.flatMap(([id, date0, code, pred, demand, sold, ymin, ymax, yavg, coupon]) => {
    const date = legacyDate(date0 ?? "");
    const securityCode = (code ?? "").trim();
    if (!date || !securityCode) {
      skipped++;
      return [];
    }
    const dec = (raw: string | undefined) => {
      const n = legacyDecimal(raw);
      return n === null ? null : new Prisma.Decimal(n);
    };
    return [
      {
        legacyId: Number(id),
        date: new Date(`${date}T00:00:00Z`),
        securityCode,
        supply: dec(pred),
        demand: dec(demand),
        satisfied: dec(sold),
        minYield: dec(ymin),
        maxYield: dec(ymax),
        avgYield: dec(yavg),
        couponRate: dec(coupon),
      },
    ];
  });

  let created = 0;
  let updated = 0;
  for (const item of items) {
    const { date, securityCode, ...data } = item;
    const existing = await prisma.gcbAuction.findUnique({ where: { date_securityCode: { date, securityCode } } });
    // legacy_id уникален: если он уже занят другой строкой (не должно быть) — не трогаем его.
    const owner = await prisma.gcbAuction.findUnique({ where: { legacyId: data.legacyId } });
    const safe = owner && owner.id !== existing?.id ? { ...data, legacyId: undefined } : data;
    if (existing) {
      await prisma.gcbAuction.update({ where: { id: existing.id }, data: safe });
      updated++;
    } else {
      await prisma.gcbAuction.create({ data: { id: randomUUID(), date, securityCode, ...safe } });
      created++;
    }
  }
  console.log(`mod_auction_result: прочитано ${rows.length}, добавлено ${created}, обновлено ${updated}, пропущено ${skipped}`);
  console.log(`всего в gcb_auctions: ${await prisma.gcbAuction.count()}`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
