/**
 * Контакты участника торгов из текста старого сайта («Адрес:\n…\nТелефон:\n…\nE-mail: …») → адрес, телефоны,
 * почта и сайт по отдельности, чтобы показать их ссылками. Формат у компаний разный, поэтому разбор по строкам:
 * подпись («Адрес:», «Телефоны:», «Факс:») задаёт раздел, почта и сайт узнаются по виду, телефон — по цифрам.
 */
export type MemberPhone = { value: string; href: string; note: string };
export type MemberContacts = { address: string[]; phones: MemberPhone[]; emails: string[]; sites: string[]; other: string[] };

const LABEL = /^(адрес|телефоны?|тел\.?|контакты|факс|e-?mail|email|почта|электронн(?:ый адрес|ая почта)|web\s*сайт|сайт|почтовый индекс)\s*:?\s*/i;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const SITE = /\b(?:https?:\/\/[^\s,;]+|www\.[\w.-]+\.[a-z]{2,}|[\w-]+\.(?:kg|ru|com|org|net|kz)\b)/gi;

/** «+996 (312) 64-03-15 факс» → телефон для ссылки tel: и пометка («факс», «моб.»). */
function phoneOf(line: string, section: string): MemberPhone | null {
  const digits = line.replace(/\D/g, "");
  // В разделе «Телефон» бывают короткие номера (7555), в остальном тексте телефон — от 6 цифр.
  if (digits.length < (section === "phone" ? 4 : 6)) return null;
  const value = line.replace(/\s*\((?:моб\.?|факс)\)|\s*факс\s*$/gi, "").replace(/[,;]\s*$/, "").trim();
  const note = /факс/i.test(line) || section === "fax" ? "факс" : /моб/i.test(line) ? "моб." : "";
  return { value, href: `tel:${line.trim().startsWith("+") ? "+" : ""}${digits}`, note };
}

export function parseMemberContacts(details: string): MemberContacts {
  const out: MemberContacts = { address: [], phones: [], emails: [], sites: [], other: [] };
  let section = "address";
  let city = "";
  for (const raw of details.split(/\r?\n/)) {
    let line = raw.trim();
    if (!line) continue;
    const label = line.match(LABEL);
    if (label) {
      const name = label[1].toLowerCase();
      section = /тел|контакт/.test(name)
        ? "phone"
        : /факс/.test(name)
          ? "fax"
          : /почт(?!ов)|mail|электрон/.test(name)
            ? "email"
            : /сайт/.test(name)
              ? "site"
              : /индекс/.test(name)
                ? "index"
                : "address";
      line = line.slice(label[0].length).trim();
      if (section === "index" && line) out.address.push(`Почтовый индекс ${line}`);
      if (!line || section === "index") continue;
    }
    const emails = line.match(EMAIL) ?? [];
    out.emails.push(...emails);
    const rest = line.replace(EMAIL, "").trim();
    const sites = rest.match(SITE) ?? [];
    out.sites.push(...sites);
    const left = rest.replace(SITE, "").replace(/^[,;:\s]+|[,;:\s]+$/g, "");
    if (!left) continue;
    // «г.Бишкек:» в разделе телефонов — подзаголовок города для следующих номеров.
    if ((section === "phone" || section === "fax") && /^г\.\s*[А-ЯЁ][А-Яа-яЁё-]+$/.test(left)) {
      city = left;
      continue;
    }
    const phone = phoneOf(left, section);
    if (phone && (section === "phone" || section === "fax" || !/[а-яё]{4,}/i.test(left.replace(/факс|моб/gi, "")))) {
      out.phones.push(city ? { ...phone, note: [city, phone.note].filter(Boolean).join(", ") } : phone);
      continue;
    }
    if (section === "address") out.address.push(left);
    else out.other.push(left);
  }
  out.emails = [...new Set(out.emails)];
  out.sites = [...new Set(out.sites.map((site) => site.replace(/[.,]$/, "")))];
  return out;
}

/** Ссылка на сайт: «www.senti.kg» → https://www.senti.kg. */
export function siteHref(site: string) {
  return /^https?:\/\//i.test(site) ? site : `https://${site}`;
}

/** Город из адреса («г.Бишкек, ул. …» → «Бишкек») — для короткой строки в списке. */
export function memberCity(address: string[]) {
  const match = address.join(" ").match(/г\.\s*([А-ЯЁ][а-яё]+(?:-[А-ЯЁ][а-яё]+)?)/);
  return match?.[1] ?? "";
}

const LEGAL = /(?:^|\s)(?:ОсОО|ООО|ЗАО|ОАО|ОAO|НПФ|МФК|ФКК|ИКУК|ФИК|ИК|ФК|Брокерская компания|Финансовая компания|Финансовый центр)(?=\s|$)/gi;

/** Знак компании вместо логотипа: первые буквы названия без формы собственности и кавычек («BNC FINANCE» → «BF»). */
export function memberMonogram(name: string) {
  const words = name
    .replace(/[«»"“”„'()]/g, " ")
    .replace(LEGAL, " ")
    .replace(LEGAL, " ")
    .split(/[\s-]+/)
    .filter((word) => /[\p{L}\d]/u.test(word));
  if (!words.length) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

/** Постоянный цвет знака по названию — из спокойных цветов сайта. */
const TONES = ["#2c7e87", "#1f3a5f", "#5b4a7a", "#8c2f39", "#a8741a", "#4f6b45", "#1d4f55", "#3d6f9e"];
export function memberTone(name: string) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length];
}
