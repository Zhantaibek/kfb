export type NewsKind = "exchange" | "company" | "urgent";
export type PublishStatus = "draft" | "published";
export type AdminRole = "admin" | "editor";
/** На сайт входят только сотрудники биржи: ролей инвестора и эмитента нет. */
export type UserRole = AdminRole;
export type RequestStatus = "new" | "done";
export type LocaleCode = "ky" | "en";
export type CmsI18n = Partial<Record<LocaleCode, Record<string, string>>>;

export function parseI18n(value: unknown): CmsI18n {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const src = value as Record<string, unknown>;
  const out: CmsI18n = {};
  for (const lang of ["ky", "en"] as const) {
    const pack = src[lang];
    if (!pack || typeof pack !== "object" || Array.isArray(pack)) continue;
    const fields: Record<string, string> = {};
    for (const [key, val] of Object.entries(pack as Record<string, unknown>)) {
      if (typeof val === "string") fields[key] = val;
    }
    if (Object.keys(fields).length) out[lang] = fields;
  }
  return out;
}

export function isStaffRole(role: string): role is AdminRole {
  return role === "admin" || role === "editor";
}

/** Документ, прикреплённый к новости (файл загружен через /api/admin/upload). */
export type CmsNewsAttachment = { name: string; url: string; ext: string; size: number };

export type CmsNews = {
  id: string;
  slug: string;
  date: string;
  tag: string;
  kind: NewsKind;
  status: PublishStatus;
  title: string;
  excerpt: string;
  body: string;
  photo: string;
  issuerSlug: string;
  attachments?: CmsNewsAttachment[];
  /** Теги из списка «Теги новостей» (slug). */
  tags?: string[];
  i18n?: CmsI18n;
  createdAt: string;
  updatedAt: string;
};

export function isGeneralNews(item: Pick<CmsNews, "kind">) {
  return item.kind !== "company";
}

export function newsForIssuer(items: CmsNews[], issuerSlug: string) {
  const key = issuerSlug.toLowerCase();
  return items.filter((item) => item.kind === "company" && (item.issuerSlug ?? "").toLowerCase() === key);
}

export type CmsSlide = {
  id: string;
  title: string;
  text: string;
  href: string;
  value: string;
  photo: string;
  order: number;
  i18n?: CmsI18n;
};

export type CmsCareerRow = { org: string; role: string; period: string };

export const managementGroupIds = ["board", "executive"] as const;
export type ManagementGroupId = (typeof managementGroupIds)[number];

export type CmsManagementPerson = {
  id: string;
  slug: string;
  name: string;
  role: string;
  group: ManagementGroupId;
  photo: string;
  bio: string;
  education: string;
  career: CmsCareerRow[];
  order: number;
  status: PublishStatus;
  i18n?: CmsI18n;
  updatedAt: string;
};

/** Ценная бумага Сектора устойчивого развития (зелёные, социальные облигации). */
export type CmsSustainableBond = {
  id: string;
  /** Название выпуска: «ЗАО Банк Азии (1-выпуск)». */
  name: string;
  /** Эмитент в ЦРИ (issuers.slug) — ссылка «Профиль в ЦРИ КФБ». */
  issuerSlug: string;
  regNumber: string;
  /** Описание: «социальная облигация», «зелёная облигация»… */
  kind: string;
  volume: string;
  nominal: string;
  currency: string;
  yieldRate: string;
  startDate: string;
  endDate: string;
  category: string;
  standard: string;
  order: number;
  status: PublishStatus;
  i18n?: CmsI18n;
  updatedAt: string;
};

/** ESG-отчёт компании (PDF загружается с ПК или ссылка на файл). */
export type CmsEsgReport = {
  id: string;
  title: string;
  file: string;
  order: number;
  status: PublishStatus;
  i18n?: CmsI18n;
  updatedAt: string;
};

/** Организация для независимой оценки (верификатор) устойчивых инструментов. */
export type CmsVerifier = {
  id: string;
  name: string;
  site: string;
  order: number;
  status: PublishStatus;
  i18n?: CmsI18n;
  updatedAt: string;
};

export type GcbParticipantType = "broker" | "bank";

/** Участник торгов ГЦБ (брокер или банк) — блок «Как купить ГКВ-12 и ГКО-2?». */
export type CmsGcbParticipant = {
  id: string;
  title: string;
  type: GcbParticipantType;
  address: string;
  /** По одному телефону в строке. */
  phones: string;
  /** По одному e-mail в строке. */
  emails: string;
  website: string;
  order: number;
  status: PublishStatus;
  i18n?: CmsI18n;
  updatedAt: string;
};

export type LandingPage = "sustainable" | "gcb";

/** Текстовый блок лендинга («Сектор устойчивого развития», «Инвестиции в ГЦБ»): вёрстка своя, тексты — из админки. */
export type CmsLandingSection = {
  id: string;
  page: LandingPage;
  /** Место блока на странице: hero, about, earn… */
  key: string;
  /** Надпись над заголовком. */
  kicker: string;
  title: string;
  /** Абзацы — через пустую строку. */
  text: string;
  /** Пункты списка — по одному в строке. */
  items: string;
  /** Ссылка кнопки (например, PDF руководства). */
  link: string;
  photo: string;
  order: number;
  i18n?: CmsI18n;
  updatedAt: string;
};

/** Партнёр биржи (блок «Наши партнеры» на главной и страницы /about/partners). */
export type CmsPartner = {
  id: string;
  slug: string;
  /** Короткое обозначение: ГФР, KASE… */
  mark: string;
  /** Тип: «Регулятор», «Биржа-партнёр»… */
  kind: string;
  /** Короткое название на карточке. */
  caption: string;
  /** Полное название. */
  name: string;
  lead: string;
  /** Текст страницы партнёра; абзацы — через пустую строку. */
  body: string;
  site: string;
  logo: string;
  /** Широкий логотип (KASE, Borsa Istanbul) — без обрезки в квадрат. */
  logoWide: boolean;
  order: number;
  status: PublishStatus;
  i18n?: CmsI18n;
  updatedAt: string;
};

export function parseCareer(value: unknown): CmsCareerRow[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const row = entry as Record<string, unknown>;
    const org = typeof row.org === "string" ? row.org : "";
    const role = typeof row.role === "string" ? row.role : "";
    const period = typeof row.period === "string" ? row.period : "";
    if (!org && !role && !period) return [];
    return [{ org, role, period }];
  });
}

export function paragraphs(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/** Эмитент в Центре раскрытия информации (/disclosure/<slug>). */
export type CmsIssuer = {
  id: string;
  slug: string;
  name: string;
  activity: string;
  director: string;
  position: string;
  address: string;
  phone: string;
  registrar: string;
  security: string;
  count: string;
  price: string;
  /** Статус профиля, как на oi.kse.kg: «Активен» и т.п. */
  status: string;
  /** Логотип (/uploads/issuers/…); пусто — плашка с первой буквой названия. */
  logo?: string;
  /** Официальный сайт компании. */
  website?: string;
  order: number;
  updatedAt: string;
};

export const listingCategoryIds = ["A", "B", "C", "delisted"] as const;
export type ListingCategoryId = (typeof listingCategoryIds)[number];

export const listingCategoryTitles: Record<ListingCategoryId, string> = {
  A: "Категория A",
  B: "Категория B",
  C: "Категория C",
  delisted: "Временный делистинг",
};

export type CmsListingDocument = { name: string; url: string };

/** Бумага официального списка КФБ (/listing) вместе с карточкой листинга. */
export type CmsListingEntry = {
  id: string;
  /** Код бумаги в системе КФБ, например MAIR4 */
  code: string;
  category: ListingCategoryId;
  order: number;
  name: string;
  /** slug эмитента в Центре раскрытия информации, если он есть */
  issuerSlug: string;
  security: string;
  price: string;
  cap: string;
  count: string;
  /** Ссылка на анкету/проспект эмитента */
  doc: string;
  /** Торговые символы всех выпусков эмитента */
  symbols: string;
  industry: string;
  activity: string;
  /** Дата прохождения листинга, ГГГГ-ММ-ДД */
  listedAt: string;
  auditor: string;
  registrar: string;
  marketMaker: string;
  documents: CmsListingDocument[];
  updatedAt: string;
};

export function parseListingDocuments(value: unknown): CmsListingDocument[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const row = entry as Record<string, unknown>;
    const name = typeof row.name === "string" ? row.name : "";
    const url = typeof row.url === "string" ? row.url : "";
    return name || url ? [{ name, url }] : [];
  });
}

/** Публичные данные эмитентов: отдельный запрос, чтобы не утяжелять общий контент сайта. */
export type IssuerData = {
  issuers: CmsIssuer[];
  listing: CmsListingEntry[];
};

export type CmsMedia = {
  id: string;
  name: string;
  url: string;
  createdAt: string;
};

export type CmsPage = {
  id: string;
  path: string;
  title: string;
  lead: string;
  body: string;
  status: PublishStatus;
  i18n?: CmsI18n;
  updatedAt: string;
};

export type CmsMenuItem = {
  id: string;
  label: string;
  /** Короткое название для строки навигации шапки (пусто — label). Перевод — i18n.ky/en.shortLabel. */
  shortLabel?: string;
  href: string;
  group: string;
  order: number;
  parentId: string | null;
  i18n?: CmsI18n;
};

export type CmsSiteSettings = {
  id: string;
  tagline: string;
  address: string;
  phones: string;
  emails: string;
  fax: string;
  facebookUrl: string;
  instagramUrl: string;
  telegramUrl: string;
  license: string;
  copyright: string;
  eduUrl: string;
  disclosurePhone: string;
  eduPhone: string;
  i18n?: CmsI18n;
  updatedAt: string;
};

export type CmsHomeHub = {
  id: string;
  href: string;
  title: string;
  text: string;
  photo: string;
  order: number;
  i18n?: CmsI18n;
};

export type CmsRequest = {
  id: string;
  source: string;
  payload: Record<string, string>;
  status: RequestStatus;
  createdAt: string;
};

export type CmsUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  password: string;
  /** Включён ли двухфакторный вход (сам секрет наружу не отдаётся). */
  totpEnabled?: boolean;
};

export type CmsVisit = {
  id: string;
  path: string;
  at: string;
};

export type CmsAudit = {
  id: string;
  action: string;
  entity: string;
  detail: string;
  actor: string;
  at: string;
};

export type CmsStore = {
  news: CmsNews[];
  slides: CmsSlide[];
  media: CmsMedia[];
  pages: CmsPage[];
  menu: CmsMenuItem[];
  hubs: CmsHomeHub[];
  management: CmsManagementPerson[];
  partners: CmsPartner[];
  sustainableBonds: CmsSustainableBond[];
  esgReports: CmsEsgReport[];
  verifiers: CmsVerifier[];
  gcbParticipants: CmsGcbParticipant[];
  landingSections: CmsLandingSection[];
  issuers: CmsIssuer[];
  listing: CmsListingEntry[];
  settings: CmsSiteSettings[];
  requests: CmsRequest[];
  users: CmsUser[];
  visits: CmsVisit[];
  audit: CmsAudit[];
};

export type CmsCollection = keyof CmsStore;

/** mfa: вход подтверждён кодом двухфакторной аутентификации (у cookie без него — только пароль). */
export type AuthSession = { id: string; email: string; name: string; role: UserRole; mfa?: boolean };
export type AdminSession = { id: string; email: string; name: string; role: AdminRole; mfa?: boolean };

export type PublicContent = {
  news: CmsNews[];
  slides: CmsSlide[];
  media: CmsMedia[];
  pages: CmsPage[];
  menu: CmsMenuItem[];
  hubs: CmsHomeHub[];
  management: CmsManagementPerson[];
  partners: CmsPartner[];
  sustainableBonds: CmsSustainableBond[];
  esgReports: CmsEsgReport[];
  verifiers: CmsVerifier[];
  gcbParticipants: CmsGcbParticipant[];
  landingSections: CmsLandingSection[];
  settings: CmsSiteSettings;
};
