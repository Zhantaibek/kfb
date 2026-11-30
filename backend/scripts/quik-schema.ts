/**
 * Разведка базы QUIK Reports (PostgreSQL): какие там таблицы и колонки.
 *
 *   npm run quik:schema              (из папки backend; настройки — POSTGRES_QUIK_* в .env)
 *   npm run quik:schema -- --no-samples   без примеров строк, только структура
 *
 * Только чтение: все запросы идут через мост quik.service.ts (один SELECT, транзакция READ ONLY с откатом).
 * Результат — файл quik-schema.json в текущей папке:
 *   version     — версия PostgreSQL;
 *   tables      — [{ schema, name, type, rows (оценка), columns: [{ name, type }] }];
 *   candidates  — таблицы, похожие на бумаги, классы и аукционы;
 *   samples     — по 3 строки из каждого кандидата (не больше 40 таблиц). Сделки, заявки и счета клиентов не выбираются.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { closeReports, queryReports, quikErrorMessage } from "../src/integrations/quik-reports/quik.service";

const withSamples = !process.argv.includes("--no-samples");

const CANDIDATE = /emit|issuer|firm|compan|secur|sec_?code|class|instr|isin|auction|auct|param/i;
/** Сделки, заявки, счета, клиенты — примеры строк из них не берём (там данные участников). */
const PRIVATE = /trade|deal|order|client|account|acc_|money|limit|position|user|login|pass|portfolio/i;

type Column = { name: string; type: string };
type Table = { schema: string; name: string; type: string; rows: number | null; columns: Column[] };

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));

function plain(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (Buffer.isBuffer(value)) return `0x${value.subarray(0, 16).toString("hex")}${value.length > 16 ? "…" : ""}`;
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "string" && value.length > 200) return `${value.slice(0, 200)}…`;
  return value;
}

/** "схема"."таблица" с экранированием кавычек. */
const quoteName = (schema: string, name: string) => `"${schema.replace(/"/g, '""')}"."${name.replace(/"/g, '""')}"`;

async function main() {
  const [{ version } = { version: "" }] = await queryReports("SELECT version() AS version");
  console.log(text(version));

  const columns = await queryReports(
    "SELECT c.table_schema AS sch, c.table_name AS tbl, t.table_type AS kind, c.column_name AS col, c.data_type AS dtype FROM information_schema.columns c JOIN information_schema.tables t ON t.table_schema = c.table_schema AND t.table_name = c.table_name WHERE c.table_schema NOT IN ('pg_catalog', 'information_schema') ORDER BY c.table_schema, c.table_name, c.ordinal_position",
  );
  const counts = await queryReports(
    "SELECT n.nspname AS sch, c.relname AS tbl, c.reltuples::bigint AS cnt FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind = 'r'",
  );
  const countOf = new Map(counts.map((row): [string, number] => [`${text(row.sch)}.${text(row.tbl)}`, Number(row.cnt)]));

  const tables = new Map<string, Table>();
  for (const row of columns) {
    const key = `${text(row.sch)}.${text(row.tbl)}`;
    let table = tables.get(key);
    if (!table) {
      table = { schema: text(row.sch), name: text(row.tbl), type: text(row.kind) === "VIEW" ? "view" : "table", rows: countOf.get(key) ?? null, columns: [] };
      tables.set(key, table);
    }
    table.columns.push({ name: text(row.col), type: text(row.dtype) });
  }
  const all = [...tables.values()];
  console.log(`таблиц и представлений: ${all.length}`);

  const candidates = all.filter((table) => CANDIDATE.test(table.name));
  console.log(`похожи на бумаги, классы и аукционы: ${candidates.length}`);

  const samples: Record<string, unknown> = {};
  if (withSamples) {
    for (const table of candidates.filter((item) => !PRIVATE.test(item.name)).slice(0, 40)) {
      const name = `${table.schema}.${table.name}`;
      try {
        const rows = await queryReports(`SELECT * FROM ${quoteName(table.schema, table.name)} LIMIT 3`);
        samples[name] = rows.map((row) => Object.fromEntries(Object.entries(row).map(([column, value]) => [column, plain(value)])));
      } catch (error) {
        samples[name] = { error: quikErrorMessage(error) };
      }
    }
  }

  const file = path.resolve(process.cwd(), "quik-schema.json");
  writeFileSync(
    file,
    JSON.stringify({ createdAt: new Date().toISOString(), version: text(version), tables: all, candidates: candidates.map((t) => `${t.schema}.${t.name}`), samples }, null, 2),
  );
  console.log(`готово: ${file}`);
}

main()
  .catch((error: unknown) => {
    console.error(`QUIK Reports: ${quikErrorMessage(error)}`);
    process.exitCode = 1;
  })
  .finally(() => closeReports());
