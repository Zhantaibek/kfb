import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultA11y, isDefaultA11y, parseA11y } from "../a11y-settings";

test("parseA11y: пусто или мусор — настройки по умолчанию", () => {
  assert.deepEqual(parseA11y(null), defaultA11y);
  assert.deepEqual(parseA11y("{oops"), defaultA11y);
});

test("parseA11y: берёт только допустимые значения", () => {
  const value = parseA11y(JSON.stringify({ zoom: 130, contrast: true, gray: "yes", invert: 1, ruler: true }));
  assert.equal(value.zoom, 130);
  assert.equal(value.contrast, true);
  assert.equal(value.gray, false);
  assert.equal(value.invert, false);
  assert.equal(value.ruler, true);
  assert.equal(parseA11y(JSON.stringify({ zoom: 999 })).zoom, 100);
});

test("isDefaultA11y", () => {
  assert.equal(isDefaultA11y(defaultA11y), true);
  assert.equal(isDefaultA11y({ ...defaultA11y, zoom: 115 }), false);
});
