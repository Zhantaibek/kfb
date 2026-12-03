import assert from "node:assert/strict";
import { test } from "node:test";
import { memberRow } from "../modules/members/members.routes";
import { composeDescription, memberSchema } from "../modules/members/members.service";

test("участник из админки: описание с подписями читается сайтом как раньше", () => {
  const input = memberSchema.parse({
    name: 'ОсОО "Пример Брокер"',
    address: "г.Бишкек, ул. Токтогула, 1",
    phones: "+996 312 00-00-01\n+996 555 00-00-02",
    emails: "info@example.kg",
    site: "www.example.kg",
    suspended: true,
    suspendedNote: "Приказом № 5 от 01.12.2026",
  });
  const description = composeDescription(input);
  assert.match(description, /^Адрес:\nг\.Бишкек/);
  assert.match(description, /Телефоны:\n\+996 312 00-00-01\n\+996 555 00-00-02/);
  assert.match(description, /E-mail: info@example\.kg/);
  assert.match(description, /Сайт: www\.example\.kg/);

  const row = memberRow(input.name, "Доступ к торгам приостановлен Приказом № 5 от 01.12.2026", description);
  assert.equal(row.suspended, "Доступ к торгам приостановлен Приказом № 5 от 01.12.2026");
  assert.ok(row.details.includes("info@example.kg"));
});

test("участник: неверный e-mail, сайт и логотип не с нашего сайта отклоняются", () => {
  assert.equal(memberSchema.safeParse({ name: "Компания", emails: "не почта" }).success, false);
  assert.equal(memberSchema.safeParse({ name: "Компания", site: "javascript:alert(1)" }).success, false);
  assert.equal(memberSchema.safeParse({ name: "Компания", logo: "https://evil.example/logo.png" }).success, false);
  assert.equal(memberSchema.safeParse({ name: "Компания", logo: "/uploads/3f2a9c1e-1111-2222-3333-444455556666.png" }).success, true);
  assert.equal(memberSchema.safeParse({ name: "" }).success, false);
});
