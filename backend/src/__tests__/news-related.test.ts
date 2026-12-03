import assert from "node:assert/strict";
import { test } from "node:test";
import { searchWords } from "../modules/news-archive/news-archive.routes";
import { isoDate, keywords, sameHeadline, similarity, stem } from "../modules/news-archive/news-related";
import { compileRules, keywordList, matchTags, tagSlug } from "../modules/news-archive/news-tags";

test("основа слова: разные падежи сводятся к одной", () => {
  assert.equal(stem("облигаций"), stem("облигации"));
  assert.equal(stem("торгов"), "торг");
  assert.equal(stem("Аукциона"), stem("аукцион"));
});

test("ключевые слова: без чисел, месяцев и служебных; аббревиатуры остаются", () => {
  const words = keywords("13 ноября 2026 года состоится аукцион ГКВ на сумму 300 млн. сом");
  assert.deepEqual([...words].sort(), ["аукцио", "гкв"].sort());
});

test("похожие: общие слова и та же компания поднимают новость, чужая тема — ноль", () => {
  const target = { words: keywords("Аукцион по размещению казначейских облигаций"), tags: [], tag: "Новости", kind: "exchange", issuerSlug: null };
  const close = similarity(target, { words: keywords("Итоги аукциона казначейских облигаций"), tags: [], tag: "Новости", kind: "exchange", issuerSlug: null, own: false });
  const far = similarity(target, { words: keywords("Обзор торгов за неделю"), tags: [], tag: "Новости", kind: "exchange", issuerSlug: null, own: false });
  assert.ok(close > 0.3);
  assert.equal(far, 0);
  const company = { words: keywords("Годовое собрание акционеров"), tags: [], tag: "", kind: "company", issuerSlug: "kant" };
  assert.ok(similarity(company, { words: keywords("Выплата дивидендов"), tags: [], tag: "", kind: "company", issuerSlug: "kant", own: false }) >= 0.6);
});

test("поиск по архиву понимает основы, даты приводятся к ГГГГ-ММ-ДД", () => {
  assert.deepEqual(searchWords("Обзор торгов"), ["обзор", "торг"]);
  assert.equal(isoDate("02.12.2026"), "2026-12-02");
});

test("теги: общий тег связывает новости даже без общих слов", () => {
  const target = { words: keywords("Выплата купона по ГКО"), tags: ["gcb"], tag: "", kind: "exchange", issuerSlug: null };
  const score = similarity(target, { words: keywords("Расписание размещений на декабрь"), tags: ["gcb"], tag: "", kind: "exchange", issuerSlug: null, own: false });
  assert.ok(score >= 0.22);
});

test("теги по ключевым словам: по началу слова, без ложных совпадений внутри слов", () => {
  const rules = compileRules([
    { slug: "gcb", keywords: "гцб, гко, казначейск" },
    { slug: "obligacii", keywords: "облигац, бонд" },
    { slug: "itogi-torgov", keywords: "обзор торгов\nитоги торгов" },
  ]);
  assert.deepEqual(matchTags("Аукцион казначейских облигаций ГКО-2", rules), ["gcb", "obligacii"]);
  assert.deepEqual(matchTags("Это легко и просто", rules), []);
  assert.deepEqual(matchTags("<p>Обзор торгов</p> за неделю", rules), ["itogi-torgov"]);
  assert.deepEqual(keywordList(" Облигац ;  ё-бонд,\n x"), ["облигац", "е-бонд"]);
  assert.equal(tagSlug("Устойчивое развитие"), "ustojchivoe-razvitie");
  assert.equal(tagSlug("ГЦБ"), "gcb");
});

test("повторы: та же новость с чуть другим заголовком считается той же", () => {
  assert.ok(sameHeadline(keywords("Пришло время инвестировать свои деньги в выгодные ГЦБ"), keywords("Пришло время инвестировать свои деньги выгодные ГЦБ")));
  assert.equal(sameHeadline(keywords("Обзор торгов со 2 по 6 ноября"), keywords("Итоги аукциона облигаций")), false);
});
