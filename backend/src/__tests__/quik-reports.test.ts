import assert from "node:assert/strict";
import { test } from "node:test";
import { queryReports, quikErrorMessage, readOnlyProblem } from "../integrations/quik-reports/quik.service";
import { toQuikAuction } from "../integrations/quik-reports/quik.auctions";

test("QUIK Reports: обычные SELECT проходят", () => {
  assert.equal(
    readOnlyProblem(
      `SELECT * FROM public."Params" where "ClassCode" IN ('AUCT_GBA', 'AUCT_GD') and "auction_id" IS NOT NULL ORDER BY "ClassCode" ASC, "SecCode" ASC, "TradeDate" ASC`,
    ),
    null,
  );
  assert.equal(readOnlyProblem("SELECT to_char(\"TradeDate\", 'YYYY-MM-DD') AS d FROM public.\"Params\" WHERE \"SecCode\" = $1"), null);
  // Слова в строках и в именах колонок не мешают.
  assert.equal(readOnlyProblem(`SELECT "Set", note FROM t WHERE note = 'copy into do'`), null);
});

test("QUIK Reports: всё, что пишет или запускает, отклоняется", () => {
  for (const sql of [
    "SELECT 1; DROP TABLE x",
    "SELECT * INTO copy_x FROM x",
    "COPY x TO '/tmp/x'",
    "SELECT pg_sleep(10)",
    "SELECT pg_read_file('/etc/passwd')",
    "SELECT set_config('a', 'b', false)",
    "SELECT 1 -- comment",
    "UPDATE x SET a = 1",
    "DELETE FROM x",
    "DO $$ BEGIN END $$",
  ]) {
    assert.notEqual(readOnlyProblem(sql), null, sql);
  }
});

test("QUIK Reports: аукцион в формате kse.kg — штуки в тыс. сом, нули как «нет сделок»", () => {
  const row = toQuikAuction({
    class_code: "AUCT_GD",
    sec_code: "GD052270712 ",
    trade_date: "2026-07-16",
    auction_id: "8565",
    issuesize: "54343.00000000",
    demand_qty: "23060.00000000",
    sold_qty: "37460.00000000",
    min_yield: "7.0000",
    max_yield: "8.0000",
    avg_yield: "7.877",
  });
  assert.deepEqual(row, {
    date: "2026-07-16",
    classCode: "AUCT_GD",
    kind: "gkv",
    code: "GD052270712",
    auctionId: "8565",
    offer: 5434.3,
    demand: 2306,
    sold: 3746,
    minYield: 7,
    maxYield: 8,
    avgYield: 7.88,
  });
  const empty = toQuikAuction({ class_code: "AUCT_GBA", sec_code: "GBA02270915", trade_date: "2026-07-24", auction_id: "1", issuesize: "0", demand_qty: null, sold_qty: null, min_yield: null, max_yield: null, avg_yield: null });
  assert.equal(empty.kind, "gko");
  assert.equal(empty.offer, null);
  assert.equal(empty.demand, 0);
  assert.equal(empty.sold, 0);
  assert.equal(empty.avgYield, null);
});

test("QUIK Reports: без настроек запрос не уходит, пароль не попадает в текст ошибки", async () => {
  await assert.rejects(queryReports("DELETE FROM x"), /Только чтение/);
  if (!process.env.POSTGRES_QUIK_HOST) await assert.rejects(queryReports("SELECT 1 AS x"), /не настроен/);
  assert.equal(quikErrorMessage(new Error("password authentication\n  failed")), "password authentication failed");
});
