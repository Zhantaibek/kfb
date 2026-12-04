import { z } from "zod";
import { languageError } from "../../../shared/lang-check";

export const loginSchema = z.object({
  email: z.string().trim().email("Укажите корректный e-mail"),
  password: z.string().min(1, "Укажите пароль"),
});

/** Код из приложения-аутентификатора: 6 цифр (пробелы, как в «123 456», допускаются). */
export const mfaCodeSchema = z.object({
  code: z.string().trim().regex(/^\d{3}\s?\d{3}$/, "Введите 6 цифр из приложения-аутентификатора"),
});

export const mfaLoginSchema = mfaCodeSchema.extend({
  ticket: z.string().min(10).max(500),
});

export const publicRequestSchema = z.object({
  source: z.string().trim().min(1).max(80).default("site"),
  payload: z.record(z.string(), z.string()).default({}),
});

const publishStatus = z.enum(["draft", "published"]);
const newsKind = z.enum(["exchange", "company", "urgent"]);
const i18nSchema = z
  .object({
    ky: z.record(z.string(), z.string().max(500_000)).optional(),
    en: z.record(z.string(), z.string().max(500_000)).optional(),
  })
  .optional()
  .default({});

const htmlI18nFields = new Set(["body"]);

function isLocaleValueFilled(value: unknown, field: string) {
  const text = String(value ?? "");
  if (htmlI18nFields.has(field)) {
    return text
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/\s+/g, " ")
      .trim().length > 0;
  }
  return text.trim().length > 0;
}

/** properNames — поля с именами собственными: перевод обязателен, но эвристика языка к ним не применяется. */
function requireI18n(fields: string[], properNames: string[] = []) {
  return (
    data: { i18n?: { ky?: Record<string, string>; en?: Record<string, string> } } & Record<string, unknown>,
    ctx: z.RefinementCtx,
  ) => {
    for (const field of fields) {
      if (!isLocaleValueFilled(data[field], field)) continue;
      const skipLangCheck = properNames.includes(field);
      const ru = String(data[field] ?? "");
      const ruErr = skipLangCheck ? null : languageError(ru, "ru");
      if (ruErr) {
        ctx.addIssue({ code: "custom", message: ruErr });
        return;
      }
      for (const id of ["ky", "en"] as const) {
        const translated = data.i18n?.[id]?.[field] ?? "";
        // Перевод необязателен: основной язык — русский, без перевода сайт показывает русский текст.
        if (!isLocaleValueFilled(translated, field)) continue;
        const langErr = skipLangCheck ? null : languageError(translated, id, ru);
        if (langErr) {
          ctx.addIssue({ code: "custom", message: langErr });
          return;
        }
      }
    }
  };
}

/**
 * Ссылка из админки: путь сайта (/…, #…, ?…), http(s), mailto или tel. Другие схемы (javascript:, data: …)
 * в href выполнили бы код у того, кто кликнет, — например, у администратора.
 */
const linkUrl = (max: number, message = "Ссылка: путь сайта (/…) или адрес вида https://…") =>
  z
    .string({ error: "Укажите ссылку" })
    .trim()
    .max(max)
    .regex(/^(?:(?:\/(?!\/)|#|\?)\S*|\/|https?:\/\/\S+|mailto:\S+|tel:[\d\s()+-]+)?$/i, message);

/** Существенный факт, добавленный сотрудником: дата, суть события и ссылка на карточку сообщения. */
export const disclosureItemSchema = z.object({
  issuerSlug: z.string({ error: "Выберите эмитента" }).trim().min(1, "Выберите эмитента").max(160),
  date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Дата в формате ГГГГ-ММ-ДД"),
  title: z.string({ error: "Укажите событие" }).trim().min(1, "Укажите событие").max(500),
  url: z.string().trim().max(500).regex(/^https:\/\/\S+$/i, "Ссылка на сообщение вида https://…"),
});

/** Документ новости: только файл, загруженный в uploads, с разрешённым расширением. */
const newsAttachmentSchema = z.object({
  name: z.string().trim().min(1, "Укажите название документа").max(300),
  url: z
    .string()
    .trim()
    .regex(/^\/uploads\/[A-Za-z0-9-]+\.(pdf|docx?|xlsx?|zip)$/i, "Документ должен быть загружен через форму (PDF, DOC, DOCX, XLS, XLSX, ZIP)"),
  ext: z.string().trim().max(8).default(""),
  size: z.coerce.number().int().min(0).max(50 * 1024 * 1024).default(0),
});

export const newsItemSchema = z
  .object({
    slug: z.string({ error: "Укажите slug" }).trim().min(1, "Укажите slug").max(160),
    date: z.string({ error: "Укажите дату" }).trim().min(1, "Укажите дату").max(40),
    tag: z.string({ error: "Укажите тег" }).trim().min(1, "Укажите тег").max(80),
    kind: newsKind,
    status: publishStatus,
    title: z.string({ error: "Укажите заголовок" }).trim().min(1, "Укажите заголовок").max(300),
    excerpt: z.string().trim().max(2000).default(""),
    body: z.string().max(500_000).default(""),
    photo: z.string().trim().max(500).default(""),
    issuerSlug: z.string().trim().max(160).default(""),
    attachments: z.array(newsAttachmentSchema).max(20, "Не больше 20 документов в одной новости").default([]),
    /** Теги из списка «Теги новостей» (slug); несуществующие отбрасываются при сохранении. */
    tags: z.array(z.string().trim().max(60)).max(5, "Не больше 5 тегов у новости").default([]),
    i18n: i18nSchema,
  })
  // Черновик можно сохранить на одном русском — чтобы не потерять начатый текст;
  // перевод на кыргызский и английский и непустой текст обязательны при публикации.
  .superRefine((data, ctx) => {
    if (data.status !== "published") return;
    if (!isLocaleValueFilled(data.body, "body")) {
      ctx.addIssue({ code: "custom", message: "Добавьте текст новости перед публикацией.", path: ["body"] });
      return;
    }
    requireI18n(["title", "body"])(data, ctx);
  })
  .superRefine((data, ctx) => {
    if (data.kind === "company" && !data.issuerSlug) {
      ctx.addIssue({
        code: "custom",
        message: "Выберите компанию для новости эмитента.",
        path: ["issuerSlug"],
      });
    }
  })
  .transform((data) => ({
    ...data,
    issuerSlug: data.kind === "company" ? data.issuerSlug : "",
  }));

export const slideItemSchema = z
  .object({
    title: z.string({ error: "Укажите заголовок" }).trim().min(1, "Укажите заголовок").max(200),
    text: z.string().trim().max(1000).default(""),
    href: linkUrl(300).default("/"),
    value: z.string().trim().max(120).default(""),
    photo: z.string().trim().max(500).default(""),
    order: z.coerce.number().int().min(0).max(10_000).default(0),
    i18n: i18nSchema,
  })
  .superRefine(requireI18n(["title", "text", "value"]));

export const pageItemSchema = z
  .object({
    path: z.string({ error: "Укажите путь" }).trim().min(1, "Укажите путь").max(200),
    title: z.string({ error: "Укажите заголовок" }).trim().min(1, "Укажите заголовок").max(300),
    lead: z.string().trim().max(2000).default(""),
    body: z.string().max(500_000).default(""),
    status: publishStatus,
    i18n: i18nSchema,
  })
  .superRefine(requireI18n(["title", "lead", "body"]));

export const menuItemSchema = z
  .object({
    label: z.string({ error: "Укажите название" }).trim().min(1, "Укажите название").max(120),
    shortLabel: z.string().trim().max(40, "Короткое название — до 40 символов").default(""),
    href: linkUrl(300).min(1, "Укажите ссылку"),
    group: z.string({ error: "Укажите группу" }).trim().min(1, "Укажите группу").max(80),
    order: z.coerce.number().int().min(0).max(10_000).default(0),
    parentId: z
      .union([z.string().trim().max(80), z.null()])
      .optional()
      .transform((value) => {
        if (!value) return null;
        return value;
      }),
    i18n: i18nSchema,
  });

export const requestItemSchema = z.object({
  source: z.string().trim().min(1).max(80),
  payload: z.record(z.string(), z.string()).default({}),
  status: z.enum(["new", "done"]),
});

export const userItemSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email(),
  role: z.enum(["admin", "editor"]),
  // Пустой пароль при правке — «не менять»; новый пароль — от 12 символов, как у первого админа (data/seed.ts).
  password: z
    .string()
    .max(200)
    .optional()
    .refine((value) => !value || value.length >= 12, "Пароль — не короче 12 символов"),
});

export const mediaItemSchema = z.object({
  name: z.string().trim().min(1).max(200),
  url: z.string().trim().min(1).max(500),
});

export const hubItemSchema = z
  .object({
    href: linkUrl(300).min(1, "Укажите ссылку"),
    title: z.string({ error: "Укажите заголовок" }).trim().min(1, "Укажите заголовок").max(200),
    text: z.string().trim().max(500).default(""),
    photo: z.string().trim().max(500).default(""),
    order: z.coerce.number().int().min(0).max(10_000).default(0),
    i18n: i18nSchema,
  })
  .superRefine(requireI18n(["title", "text"]));

const careerRowSchema = z.object({
  org: z.string().trim().max(500).default(""),
  role: z.string().trim().max(500).default(""),
  period: z.string().trim().max(200).default(""),
});

export const managementItemSchema = z
  .object({
    slug: z.string({ error: "Укажите slug" }).trim().min(1, "Укажите slug").max(160),
    name: z.string({ error: "Укажите ФИО" }).trim().min(1, "Укажите ФИО").max(200),
    role: z.string({ error: "Укажите должность" }).trim().min(1, "Укажите должность").max(200),
    group: z.enum(["board", "executive"], { message: "Выберите орган управления" }),
    photo: z.string().trim().max(500).default(""),
    bio: z.string().max(20_000).default(""),
    education: z.string().max(20_000).default(""),
    career: z
      .array(careerRowSchema)
      .max(60)
      .default([])
      .transform((rows) => rows.filter((row) => row.org || row.role || row.period)),
    order: z.coerce.number().int().min(0).max(10_000).default(0),
    status: publishStatus,
    i18n: i18nSchema,
  })
  .superRefine(requireI18n(["name", "role"], ["name"]));

const plain = (max: number) => z.string().trim().max(max).default("");

const siteUrl = z
  .string()
  .trim()
  .max(300)
  .regex(/^(https?:\/\/\S+)?$/i, "Сайт: ссылка вида https://…")
  .default("");

export const sustainableBondItemSchema = z
  .object({
    name: z.string({ error: "Укажите название выпуска" }).trim().min(1, "Укажите название выпуска").max(200),
    issuerSlug: plain(160),
    regNumber: plain(40),
    kind: plain(120),
    volume: plain(40),
    nominal: plain(40),
    currency: plain(20),
    yieldRate: plain(60),
    startDate: plain(20),
    endDate: plain(20),
    category: plain(10),
    standard: plain(500),
    order: z.coerce.number().int().min(0).max(10_000).default(0),
    status: publishStatus,
    i18n: i18nSchema,
  })
  // Название выпуска — имя эмитента, его можно не переводить.
  .superRefine(requireI18n(["name", "kind", "yieldRate", "standard"], ["name"]));

export const esgReportItemSchema = z
  .object({
    title: z.string({ error: "Укажите название отчёта" }).trim().min(1, "Укажите название отчёта").max(300),
    file: linkUrl(500).default(""),
    order: z.coerce.number().int().min(0).max(10_000).default(0),
    status: publishStatus,
    i18n: i18nSchema,
  })
  .superRefine(requireI18n(["title"]));

export const verifierItemSchema = z
  .object({
    name: z.string({ error: "Укажите название организации" }).trim().min(1, "Укажите название организации").max(200),
    site: siteUrl,
    order: z.coerce.number().int().min(0).max(10_000).default(0),
    status: publishStatus,
    i18n: i18nSchema,
  })
  .superRefine(requireI18n(["name"], ["name"]));

export const gcbParticipantItemSchema = z
  .object({
    title: z.string({ error: "Укажите название" }).trim().min(1, "Укажите название").max(200),
    type: z.enum(["broker", "bank"], { error: "Выберите: брокер или банк" }),
    address: plain(300),
    phones: z.string().trim().max(1000).default(""),
    emails: z.string().trim().max(1000).default(""),
    website: siteUrl,
    order: z.coerce.number().int().min(0).max(10_000).default(0),
    status: publishStatus,
    i18n: i18nSchema,
  })
  .superRefine(requireI18n(["title"], ["title"]));

export const landingSectionItemSchema = z
  .object({
    page: z.enum(["sustainable", "gcb"]),
    key: z.string().trim().min(1).max(60).regex(/^[a-z0-9-]+$/, "Ключ блока: латиница, цифры и «-»"),
    kicker: plain(120),
    title: plain(300),
    text: z.string().trim().max(20_000).default(""),
    items: z.string().trim().max(5_000).default(""),
    link: linkUrl(500).default(""),
    photo: plain(500),
    order: z.coerce.number().int().min(0).max(10_000).default(0),
    i18n: i18nSchema,
  })
  .superRefine(requireI18n(["kicker", "title", "text", "items"]));

export const partnerItemSchema = z
  .object({
    slug: z
      .string({ error: "Укажите адрес страницы (slug)" })
      .trim()
      .min(1, "Укажите адрес страницы (slug)")
      .max(80)
      .regex(/^[a-z0-9-]+$/, "Адрес страницы: латиница в нижнем регистре, цифры и «-»"),
    mark: z.string({ error: "Укажите обозначение" }).trim().min(1, "Укажите обозначение (например, KASE)").max(20),
    kind: plain(80),
    caption: z.string({ error: "Укажите название" }).trim().min(1, "Укажите название на карточке").max(120),
    name: plain(300),
    lead: plain(500),
    body: z.string().max(20_000).default(""),
    site: z
      .string()
      .trim()
      .max(300)
      .regex(/^(https?:\/\/\S+)?$/i, "Сайт партнёра: ссылка вида https://…")
      .default(""),
    logo: plain(500),
    logoWide: z.coerce.boolean().default(false),
    order: z.coerce.number().int().min(0).max(10_000).default(0),
    status: publishStatus,
    i18n: i18nSchema,
  })
  // Названия партнёров (KASE, Borsa Istanbul) — имена собственные: их можно не переводить.
  .superRefine(requireI18n(["kind", "caption", "name", "lead", "body"], ["caption", "name"]));

export const issuerItemSchema = z.object({
  slug: z
    .string({ error: "Укажите slug" })
    .trim()
    .min(1, "Укажите slug")
    .max(160)
    .regex(/^[A-Za-z0-9_-]+$/, "Slug: только латиница, цифры, «_» и «-»"),
  name: z.string({ error: "Укажите наименование" }).trim().min(1, "Укажите наименование").max(300),
  activity: plain(500),
  director: plain(200),
  position: plain(200),
  address: plain(500),
  phone: plain(200),
  registrar: plain(300),
  security: plain(500),
  count: plain(100),
  price: plain(100),
  status: plain(80),
  logo: linkUrl(500, "Логотип: загрузите файл или укажите адрес https://…").default(""),
  website: linkUrl(300, "Сайт: адрес вида https://…").default(""),
  order: z.coerce.number().int().min(0).max(100_000).default(0),
});

const listingDocumentSchema = z.object({
  name: plain(300),
  url: linkUrl(1000).default(""),
});

export const listingItemSchema = z.object({
  code: z
    .string({ error: "Укажите код бумаги" })
    .trim()
    .min(1, "Укажите код бумаги")
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, "Код бумаги: только латиница, цифры, «_» и «-»"),
  category: z.enum(["A", "B", "C", "delisted"], { message: "Выберите категорию листинга" }),
  order: z.coerce.number().int().min(0).max(10_000).default(0),
  name: z.string({ error: "Укажите эмитента" }).trim().min(1, "Укажите эмитента").max(300),
  issuerSlug: plain(160),
  security: plain(500),
  price: plain(100),
  cap: plain(100),
  count: plain(100),
  doc: linkUrl(1000).default(""),
  symbols: plain(300),
  industry: plain(300),
  activity: plain(500),
  listedAt: z
    .string()
    .trim()
    .max(10)
    .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Дата листинга в формате ГГГГ-ММ-ДД")
    .default(""),
  auditor: plain(300),
  registrar: plain(300),
  marketMaker: plain(300),
  documents: z
    .array(listingDocumentSchema)
    .max(100)
    .default([])
    .transform((rows) => rows.filter((row) => row.name || row.url)),
});

/** Ссылка на соцсеть в подвале: пусто (иконка скрыта) или https-адрес. */
const socialUrl = z
  .string()
  .trim()
  .max(300)
  .regex(/^(https?:\/\/\S+)?$/i, "Ссылка на соцсеть должна начинаться с https://")
  .default("");

export const settingsItemSchema = z
  .object({
    tagline: z.string().trim().max(500).default(""),
    address: z.string().trim().max(500).default(""),
    phones: z.string().trim().max(1000).default(""),
    emails: z.string().trim().max(500).default(""),
    fax: z.string().trim().max(80).default(""),
    facebookUrl: socialUrl,
    instagramUrl: socialUrl,
    telegramUrl: socialUrl,
    license: z.string().trim().max(200).default(""),
    copyright: z.string().trim().max(300).default(""),
    eduUrl: linkUrl(500).default(""),
    disclosurePhone: z.string().trim().max(80).default(""),
    eduPhone: z.string().trim().max(80).default(""),
    i18n: i18nSchema,
  })
  .superRefine(requireI18n(["tagline", "address", "license", "copyright"]));

const mutableCollections = z.enum([
  "news",
  "slides",
  "media",
  "pages",
  "menu",
  "hubs",
  "management",
  "partners",
  "sustainableBonds",
  "esgReports",
  "verifiers",
  "gcbParticipants",
  "landingSections",
  "issuers",
  "listing",
  "settings",
  "requests",
  "users",
]);

export const mutateSchema = z.object({
  op: z.enum(["create", "update", "delete"]),
  collection: mutableCollections,
  id: z.string().min(1).optional(),
  item: z.record(z.string(), z.unknown()).optional(),
});

export const itemSchemas = {
  news: newsItemSchema,
  slides: slideItemSchema,
  pages: pageItemSchema,
  menu: menuItemSchema,
  hubs: hubItemSchema,
  management: managementItemSchema,
  partners: partnerItemSchema,
  sustainableBonds: sustainableBondItemSchema,
  esgReports: esgReportItemSchema,
  verifiers: verifierItemSchema,
  gcbParticipants: gcbParticipantItemSchema,
  landingSections: landingSectionItemSchema,
  issuers: issuerItemSchema,
  listing: listingItemSchema,
  settings: settingsItemSchema,
  requests: requestItemSchema,
  users: userItemSchema,
  media: mediaItemSchema,
} as const;

export type MutableCollection = z.infer<typeof mutableCollections>;
