"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { slugify } from "@/lib/cms/slug";
import { adminJson, useAdminStore } from "@/lib/cms/client";
import { suggestTags, type NewsTag } from "@/lib/cms/news-tags";
import { useContentLang } from "@/lib/cms/use-content-lang";
import { incompleteTranslation, isLocaleValueFilled, readLocaleField, writeLocaleField } from "@/lib/cms/locale";
import type { CmsIssuer, CmsNews, CmsNewsAttachment, NewsKind, PublishStatus } from "@/lib/cms/types";
import { formatFileSize } from "@/lib/news-content";
import { LocaleDots, LocaleTabs } from "@/components/admin/LocaleTabs";
import { NewsEditor } from "@/components/admin/NewsEditor";
import css from "@/app/admin/admin.module.css";

const empty: Omit<CmsNews, "id" | "createdAt" | "updatedAt"> = {
  slug: "",
  date: "",
  tag: "Биржа",
  kind: "exchange",
  status: "draft",
  title: "",
  excerpt: "",
  body: "",
  photo: "",
  issuerSlug: "",
  attachments: [],
  tags: [],
  i18n: {},
};

/** Тегов у новости — не больше (так же проверяет сервер). */
const TAGS_MAX = 5;

const newsFields = ["title", "body"];

/** Документы новости: те же форматы и предел, что проверяет сервер (media.service.ts). */
const DOC_EXT = ["pdf", "doc", "docx", "xls", "xlsx", "zip"];
const DOC_MAX_BYTES = 20 * 1024 * 1024;

type FieldKey = "title" | "date" | "issuer" | "body";
type FieldErrors = Partial<Record<FieldKey, string>>;

/** Названия полей для списка ошибок у кнопки «Сохранить» (по порядку на форме). */
const fieldLabels: Record<FieldKey, string> = { issuer: "Компания", title: "Заголовок", date: "Дата", body: "Текст новости" };
const fieldOrder: FieldKey[] = ["issuer", "title", "date", "body"];

/** «02.12.2026» — настоящая дата (не 31.02 и не 2.12.26). */
function isValidDate(value: string) {
  const match = value.trim().match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!match) return false;
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

/** Прокрутить к полю с ошибкой и поставить в него курсор. */
function focusField(key: FieldKey) {
  const box = document.querySelector<HTMLElement>(`[data-field="${key}"]`);
  if (!box) return;
  box.scrollIntoView({ behavior: "smooth", block: "center" });
  box.querySelector<HTMLElement>('input, select, [contenteditable="true"]')?.focus({ preventScroll: true });
}

function today() {
  const date = new Date();
  return `${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.${date.getFullYear()}`;
}

/** Для поиска компании: без регистра, кавычек и «ё». */
function searchKey(value: string) {
  return value
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/["«»“”„'`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Название с подсвеченным найденным фрагментом (ищется без учёта регистра и «ё»). */
function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  const lower = text.toLowerCase().replace(/ё/g, "е");
  const at = lower.indexOf(query);
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark>{text.slice(at, at + query.length)}</mark>
      {text.slice(at + query.length)}
    </>
  );
}

/**
 * Выбор компании для новости: выпадающий список с поиском. Печатаете часть названия («банк азии», «оксус») —
 * список сужается; стрелки ↑↓ и Enter выбирают, Esc закрывает. Ищет по названию, коду бумаги и адресу страницы.
 */
function IssuerSelect({
  value,
  issuers,
  error,
  onChange,
}: {
  value: string;
  issuers: CmsIssuer[];
  error?: string;
  onChange: (slug: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const issuersByName = useMemo(() => [...issuers].sort((a, b) => a.name.localeCompare(b.name, "ru")), [issuers]);
  const current = value ? issuers.find((item) => item.slug === value) : undefined;
  const q = searchKey(query);
  const found = useMemo(
    () => (q ? issuersByName.filter((item) => searchKey(`${item.name} ${item.security ?? ""} ${item.slug}`).includes(q)) : issuersByName),
    [issuersByName, q],
  );

  // Клик мимо списка — закрыть.
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  // Выделенный стрелками пункт — всегда виден в списке.
  useEffect(() => {
    if (open) listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  function show() {
    setQuery("");
    setActive(Math.max(0, issuersByName.findIndex((item) => item.slug === value)));
    setOpen(true);
  }

  function pick(slug: string) {
    onChange(slug);
    setOpen(false);
    setQuery("");
  }

  function onKey(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return show();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((index) => Math.min(Math.max(index + step, 0), Math.max(found.length - 1, 0)));
    } else if (event.key === "Enter") {
      // Enter в поиске выбирает компанию, а не отправляет форму новости.
      event.preventDefault();
      if (open && found[active]) pick(found[active].slug);
      else if (!open) show();
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
      setQuery("");
    }
  }

  return (
    <div className={`${css.field} ${css.wide}`}>
      <span id="issuer-label">Компания</span>
      <div className={css.combo} ref={boxRef} data-open={open ? "true" : undefined}>
        <input
          role="combobox"
          aria-labelledby="issuer-label"
          aria-expanded={open}
          aria-controls="issuer-list"
          aria-autocomplete="list"
          aria-activedescendant={open && found[active] ? `issuer-${found[active].slug}` : undefined}
          aria-invalid={error ? true : undefined}
          value={open ? query : current?.name ?? ""}
          placeholder={open ? "Начните вводить название…" : "Выберите компанию"}
          onFocus={() => !open && show()}
          onClick={() => !open && show()}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            if (!open) setOpen(true);
          }}
          onKeyDown={onKey}
          autoComplete="off"
        />
        <button
          type="button"
          className={css.comboToggle}
          tabIndex={-1}
          aria-label={open ? "Закрыть список" : "Открыть список компаний"}
          onClick={() => (open ? setOpen(false) : show())}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
        {open ? (
          <ul className={css.comboList} id="issuer-list" role="listbox" ref={listRef} aria-labelledby="issuer-label">
            {found.map((item, index) => (
              <li
                key={item.slug}
                id={`issuer-${item.slug}`}
                role="option"
                data-index={index}
                aria-selected={item.slug === value}
                data-active={index === active ? "true" : undefined}
                onMouseEnter={() => setActive(index)}
                // mousedown, а не click: иначе поле теряет фокус раньше, чем выбор сработает.
                onMouseDown={(event) => {
                  event.preventDefault();
                  pick(item.slug);
                }}
              >
                <Highlight text={item.name} query={q} />
                {item.slug === value ? <span aria-hidden="true"> ✓</span> : null}
              </li>
            ))}
            {!found.length ? <li className={css.comboEmpty}>Ничего не найдено. Проверьте написание или введите часть названия.</li> : null}
          </ul>
        ) : null}
      </div>
      {open ? (
        <small>
          {q ? `Найдено: ${found.length} из ${issuersByName.length}` : `Всего компаний: ${issuersByName.length}`} · ↑↓ — выбрать, Enter — подтвердить, Esc — закрыть
        </small>
      ) : current ? (
        <p className={css.picked}>Дальше напишите новость для «{current.name}».</p>
      ) : null}
      {error ? <p className={css.fieldError}>{error}</p> : null}
    </div>
  );
}

function statusLabel(status: PublishStatus | undefined) {
  return status === "published" ? "Опубликована" : "Черновик";
}

function whereLabel(item: CmsNews, issuers: CmsIssuer[]) {
  if (item.kind === "company") return issuers.find((row) => row.slug === item.issuerSlug)?.name ?? "Компания не выбрана";
  if (item.kind === "urgent") return "Срочно, общая лента";
  return "Общая лента";
}

/** Документы к новости: загрузка на сервер, название, формат и размер, удаление до сохранения. */
function AttachmentsField({
  value,
  onChange,
  upload,
}: {
  value: CmsNewsAttachment[];
  onChange: (next: CmsNewsAttachment[]) => void;
  upload: (file: File) => Promise<{ url: string; name: string }>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const added: CmsNewsAttachment[] = [];
    setBusy(true);
    try {
      for (const file of [...files]) {
        const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
        if (!DOC_EXT.includes(ext)) {
          setError(`«${file.name}»: можно прикрепить PDF, DOC, DOCX, XLS, XLSX или ZIP.`);
          continue;
        }
        if (file.size > DOC_MAX_BYTES) {
          setError(`«${file.name}» больше 20 МБ — сожмите файл или разделите его.`);
          continue;
        }
        const media = await upload(file);
        added.push({ name: file.name.replace(/\.[^.]+$/, ""), url: media.url, ext, size: file.size });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось загрузить документ.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
      if (added.length) onChange([...value, ...added]);
    }
  }

  return (
    <div className={`${css.field} ${css.wide}`}>
      <span>Документы (необязательно)</span>
      <p className={css.picked}>PDF, DOC, DOCX, XLS, XLSX или ZIP до 20 МБ. Посетители увидят их под текстом новости и смогут скачать.</p>
      {value.length ? (
        <ul className={css.attachments}>
          {value.map((item, index) => (
            <li key={item.url}>
              <span className={css.attachmentExt}>{item.ext.toUpperCase()}</span>
              <input
                aria-label="Название документа"
                value={item.name}
                maxLength={300}
                onChange={(event) => onChange(value.map((row, i) => (i === index ? { ...row, name: event.target.value } : row)))}
              />
              <small>{formatFileSize(item.size)}</small>
              <a className={css.ghost} href={item.url} target="_blank" rel="noreferrer">
                Открыть
              </a>
              <button className={css.danger} type="button" onClick={() => onChange(value.filter((_, i) => i !== index))}>
                Убрать
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div>
        <input
          ref={input}
          type="file"
          multiple
          accept=".pdf,.doc,.docx,.xls,.xlsx,.zip"
          disabled={busy}
          onChange={(event) => void add(event.target.files)}
        />
        {busy ? <small className={css.picked}> Загрузка…</small> : null}
      </div>
      {error ? (
        <p className={css.error} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Теги новости: отметить 1–3 из общего списка («Теги новостей»). Подходящие по тексту теги подсказываются —
 * их можно добавить одной кнопкой. Без тегов новость тоже сохранится (теги подберутся по ключевым словам).
 */
function TagsField({ value, tags, text, onChange }: { value: string[]; tags: NewsTag[]; text: string; onChange: (update: (tags: string[]) => string[]) => void }) {
  const suggested = useMemo(() => suggestTags(text, tags).filter((slug) => !value.includes(slug)), [text, tags, value]);
  if (!tags.length) return null;
  const bySlug = new Map(tags.map((tag) => [tag.slug, tag]));
  const full = value.length >= TAGS_MAX;
  // От текущего списка, а не от отрисованного: два быстрых клика подряд не теряют тег.
  const toggle = (slug: string) =>
    onChange((current) => (current.includes(slug) ? current.filter((item) => item !== slug) : current.length >= TAGS_MAX ? current : [...current, slug]));
  return (
    <div className={`${css.field} ${css.wide}`} role="group" aria-labelledby="news-tags-label">
      <span id="news-tags-label">Теги</span>
      <div className={css.tagPicker}>
        {tags.map((tag) => {
          const on = value.includes(tag.slug);
          return (
            <button key={tag.slug} type="button" aria-pressed={on} disabled={!on && full} onClick={() => toggle(tag.slug)}>
              {on ? "✓ " : ""}
              {tag.label}
            </button>
          );
        })}
      </div>
      {suggested.length && !full ? (
        <p className={css.tagSuggest}>
          Подходят по тексту:{" "}
          {suggested.map((slug) => (
            <button key={slug} type="button" onClick={() => toggle(slug)}>
              + {bySlug.get(slug)?.label ?? slug}
            </button>
          ))}
          {suggested.length > 1 ? (
            <button type="button" onClick={() => onChange((current) => [...new Set([...current, ...suggested])].slice(0, TAGS_MAX))}>
              Добавить все
            </button>
          ) : null}
        </p>
      ) : null}
      <small>
        {value.length
          ? `Отмечено: ${value.length} из ${TAGS_MAX}. По тегам сайт подбирает похожие новости и фильтрует раздел «Новости».`
          : "Рекомендуем отметить 1–3 темы: по ним сайт подбирает похожие новости и фильтрует раздел «Новости». Можно и без тегов."}
      </small>
    </div>
  );
}

export function NewsManager() {
  const { store, error, busy, mutate, upload, setError } = useAdminStore();
  const [editing, setEditing] = useState<Partial<CmsNews> | null>(null);
  // Снимок открытой новости — по нему видно, есть ли несохранённые правки.
  const [original, setOriginal] = useState<string>("");
  const [lang, setLang] = useContentLang(editing?.id);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  // На какой вкладке языка ошибка (заголовок и текст бывают на RU, KY, EN) — под полем она видна только на ней.
  const [errorLang, setErrorLang] = useState<typeof lang>("ru");
  const saving = useRef(false);
  // Список тегов (с ключевыми словами — для подсказок); не загрузился — поле тегов просто не показывается.
  const [tagList, setTagList] = useState<NewsTag[]>([]);
  useEffect(() => {
    adminJson<{ rows: NewsTag[] }>("/api/admin/news-tags")
      .then((data) => setTagList(data.rows))
      .catch(() => setTagList([]));
  }, []);

  const rows = useMemo(() => store?.news ?? [], [store]);
  const dirty = editing !== null && JSON.stringify(editing) !== original;

  // Закрытие вкладки с несохранённой новостью — браузер переспросит.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function open(next: Partial<CmsNews> | null) {
    if (dirty && !window.confirm("В открытой новости есть несохранённые изменения. Закрыть её без сохранения?")) return false;
    setEditing(next);
    setOriginal(next ? JSON.stringify(next) : "");
    setFieldErrors({});
    return true;
  }

  function setField(field: string, value: string) {
    if (!editing) return;
    setEditing(writeLocaleField(editing, lang, field, value));
    if (field === "title" || field === "body") setFieldErrors((current) => ({ ...current, [field]: undefined }));
    if (field === "title" || field === "body") setError(null);
  }

  function setKind(kind: NewsKind) {
    if (!editing) return;
    const next: Partial<CmsNews> = { ...editing, kind };
    if (kind === "company") {
      if (!editing.tag || editing.tag === "Биржа") next.tag = "Эмитент";
    } else {
      next.issuerSlug = "";
      if (editing.tag === "Эмитент") next.tag = "Биржа";
    }
    setEditing(next);
  }

  function startCreate(kind: NewsKind) {
    setNotice(null);
    setError(null);
    open({
      ...empty,
      date: today(),
      status: "published",
      kind,
      tag: kind === "company" ? "Эмитент" : "Биржа",
    });
  }

  /** Ошибки найдены: показать их у полей, на нужной вкладке языка, и прокрутить к первой. */
  function showErrors(errors: FieldErrors, onLang: typeof lang) {
    setFieldErrors(errors);
    setErrorLang(onLang);
    setLang(onLang);
    setError("Новость не сохранена — исправьте поля, отмеченные красным.");
    const first = fieldOrder.find((key) => errors[key]);
    if (first) window.setTimeout(() => focusField(first), 60);
  }

  /** Проверка перед отправкой: черновику нужен только заголовок, публикации — текст и переводы. */
  function validate(item: Partial<CmsNews>): boolean {
    const errors: FieldErrors = {};
    if (item.kind === "company" && !item.issuerSlug) errors.issuer = "Выберите компанию, на чьей странице показывать новость.";
    if (!item.title?.trim()) errors.title = "Укажите заголовок на русском (вкладка RU).";
    if (item.date?.trim() && !isValidDate(item.date)) errors.date = "Дата в формате ДД.ММ.ГГГГ, например 02.12.2026.";
    if (item.status === "published" && !isLocaleValueFilled(item.body, "body")) errors.body = "Добавьте текст новости (вкладка RU) или сохраните её как черновик.";
    if (Object.keys(errors).length) {
      showErrors(errors, "ru");
      return false;
    }
    if (item.status === "published") {
      // Язык заполненных переводов проверяем по полю — чтобы показать, где ошибка: «Заголовок» на вкладке KY и т. п.
      // Пустой перевод — не ошибка (обязателен только русский), об этом подсказка у вкладок языков.
      for (const field of newsFields as FieldKey[]) {
        const gap = incompleteTranslation(item, [field]);
        if (gap) {
          showErrors({ [field]: gap.message }, gap.lang);
          return false;
        }
      }
    }
    setFieldErrors({});
    return true;
  }

  async function save() {
    if (!editing || saving.current) return;
    setNotice(null);
    setError(null);
    if (!validate(editing)) return;
    const creating = !editing.id;
    const item = {
      ...empty,
      ...editing,
      date: editing.date || today(),
      slug: editing.slug || slugify(editing.title ?? ""),
      issuerSlug: editing.kind === "company" ? editing.issuerSlug ?? "" : "",
      attachments: (editing.attachments ?? []).map((row) => ({ ...row, name: row.name.trim() || "Документ" })),
      tags: editing.tags ?? [],
    };
    saving.current = true;
    try {
      if (editing.id) await mutate("update", "news", item, editing.id);
      else await mutate("create", "news", item);
      // Сообщение об успехе — только после ответа сервера.
      setEditing(null);
      setOriginal("");
      setNotice(
        creating
          ? item.status === "published"
            ? "Новость опубликована."
            : "Черновик сохранён."
          : "Изменения сохранены.",
      );
    } catch {
      // Текст ошибки сервера уже показан (error); введённое остаётся в форме.
    } finally {
      saving.current = false;
    }
  }

  async function remove(item: CmsNews) {
    if (!window.confirm(`Удалить новость «${item.title}»?`)) return;
    try {
      await mutate("delete", "news", undefined, item.id);
      if (editing?.id === item.id) {
        setEditing(null);
        setOriginal("");
      }
      setNotice("Новость удалена.");
    } catch {
      // сообщение уже в error
    }
  }

  async function uploadCover(file: File) {
    try {
      const uploaded = await upload(file);
      setEditing((current) => (current ? { ...current, photo: uploaded.url } : current));
    } catch {
      // Сообщение уже в error; форма и текст не теряются.
    }
  }

  const publishing = editing?.status === "published";

  return (
    <>
      <p className={css.kicker}>CMS · КФБ</p>
      <h1>Новости</h1>
      <p className={css.lead}>
        Общая новость попадает в ленту биржи. Новость компании видна только на странице этой компании. Обязателен только русский
        текст; кыргызский и английский переводы рекомендуем заполнить — без них на этих версиях сайта новость покажется по-русски.
      </p>
      <div className={css.toolbar}>
        <button className={css.primary} type="button" onClick={() => startCreate("exchange")}>
          + Общая новость
        </button>
        <button className={css.ghost} type="button" onClick={() => startCreate("company")}>
          + Новость компании
        </button>
      </div>
      {error && !editing ? (
        <p className={css.error} role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className={css.notice} role="status">
          {notice}
        </p>
      ) : null}

      {editing ? (
        <form
          className={css.form}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <div className={css.fields}>
            <div className={`${css.wide} ${css.audience}`}>
              <span>Куда попадёт новость</span>
              <div>
                <button type="button" data-on={editing.kind !== "company" ? "true" : undefined} onClick={() => setKind(editing.kind === "urgent" ? "urgent" : "exchange")}>
                  <b>В общую ленту</b>
                  <small>Главная и раздел «Новости»</small>
                </button>
                <button type="button" data-on={editing.kind === "company" ? "true" : undefined} onClick={() => setKind("company")}>
                  <b>На страницу компании</b>
                  <small>Только у выбранной компании</small>
                </button>
              </div>
            </div>
            {editing.kind === "company" ? (
              <div className={css.wide} data-field="issuer" data-field-error={fieldErrors.issuer ? "true" : undefined}>
              <IssuerSelect
                value={editing.issuerSlug ?? ""}
                issuers={store?.issuers ?? []}
                error={fieldErrors.issuer}
                onChange={(issuerSlug) => {
                  setEditing({ ...editing, issuerSlug });
                  setFieldErrors((current) => ({ ...current, issuer: undefined }));
                }}
              />
              </div>
            ) : (
              <label className={`${css.check} ${css.wide}`}>
                <input
                  type="checkbox"
                  checked={editing.kind === "urgent"}
                  onChange={(event) => setKind(event.target.checked ? "urgent" : "exchange")}
                />
                Пометить как срочную
              </label>
            )}
            <LocaleTabs lang={lang} onChange={setLang} i18n={editing.i18n} fields={newsFields} item={editing} />
            <label
              className={`${css.field} ${css.wide}`}
              data-field="title"
              data-field-error={fieldErrors.title && lang === errorLang ? "true" : undefined}
            >
              <span>Заголовок</span>
              <input
                value={readLocaleField(editing, lang, "title")}
                onChange={(event) => setField("title", event.target.value)}
                aria-invalid={fieldErrors.title && lang === errorLang ? true : undefined}
                maxLength={300}
              />
              {fieldErrors.title && lang === errorLang ? <p className={css.fieldError}>{fieldErrors.title}</p> : null}
            </label>
            <label className={css.field} data-field="date" data-field-error={fieldErrors.date ? "true" : undefined}>
              <span>Дата</span>
              <input
                value={editing.date ?? ""}
                onChange={(event) => {
                  setEditing({ ...editing, date: event.target.value });
                  setFieldErrors((current) => ({ ...current, date: undefined }));
                }}
                onBlur={(event) => {
                  const value = event.target.value.trim();
                  if (value && !isValidDate(value)) setFieldErrors((current) => ({ ...current, date: "Дата в формате ДД.ММ.ГГГГ, например 02.12.2026." }));
                }}
                placeholder="ДД.ММ.ГГГГ"
                aria-invalid={fieldErrors.date ? true : undefined}
              />
              {fieldErrors.date ? <p className={css.fieldError}>{fieldErrors.date}</p> : null}
            </label>
            <label className={css.field}>
              <span>Рубрика</span>
              <input value={readLocaleField(editing, lang, "tag")} onChange={(event) => setField("tag", event.target.value)} />
            </label>
            <label className={css.field}>
              <span>Публикация</span>
              <select
                value={editing.status ?? "draft"}
                onChange={(event) => setEditing({ ...editing, status: event.target.value as PublishStatus })}
              >
                <option value="published">Опубликована</option>
                <option value="draft">Черновик</option>
              </select>
            </label>
            <label className={`${css.field} ${css.wide}`}>
              <span>Короткий текст (для списка новостей)</span>
              <input value={readLocaleField(editing, lang, "excerpt")} onChange={(event) => setField("excerpt", event.target.value)} maxLength={2000} />
            </label>
            <div className={css.wide} data-field="body" data-field-error={fieldErrors.body && lang === errorLang ? "true" : undefined}>
              <NewsEditor
                label="Текст новости"
                hint="Оформляйте как в Word: заголовки, списки, ссылки, таблицы, изображения и видео. Текст из Word и Google Docs можно вставлять как есть."
                value={readLocaleField(editing, lang, "body")}
                onChange={(body) => setField("body", body)}
                media={store?.media}
                onUpload={async (file) => (await upload(file)).url}
                error={lang === errorLang ? fieldErrors.body : null}
              />
            </div>
            <TagsField
              value={editing.tags ?? []}
              tags={tagList}
              text={`${editing.title ?? ""} ${editing.excerpt ?? ""} ${editing.body ?? ""}`}
              onChange={(update) => setEditing((current) => (current ? { ...current, tags: update(current.tags ?? []) } : current))}
            />
            <AttachmentsField
              value={editing.attachments ?? []}
              onChange={(attachments) => setEditing((current) => (current ? { ...current, attachments } : current))}
              upload={upload}
            />
            <label className={css.field}>
              <span>Обложка в списке</span>
              <select value={editing.photo ?? ""} onChange={(event) => setEditing({ ...editing, photo: event.target.value })}>
                <option value="">Без обложки</option>
                {(store?.media ?? [])
                  .filter((item) => /\.(jpe?g|png|webp|gif)$/i.test(item.url))
                  .map((item) => (
                    <option key={item.id} value={item.url}>
                      {item.name}
                    </option>
                  ))}
              </select>
            </label>
            <label className={css.field}>
              <span>Загрузить обложку</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadCover(file);
                }}
              />
            </label>
            <details className={`${css.field} ${css.wide}`}>
              <summary>Адрес страницы</summary>
              <input
                value={editing.slug ?? ""}
                onChange={(event) => setEditing({ ...editing, slug: event.target.value })}
                placeholder="заполнится из заголовка"
              />
            </details>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- превью обложки из медиатеки в админке */}
          {editing.photo ? <img className={css.thumb} src={editing.photo} alt="" /> : null}
          {fieldOrder.some((key) => fieldErrors[key]) ? (
            <div className={css.errorSummary} role="alert">
              <b>Новость не сохранена. Исправьте:</b>
              <ul>
                {fieldOrder
                  .filter((key) => fieldErrors[key])
                  .map((key) => (
                    <li key={key}>
                      <button
                        type="button"
                        onClick={() => {
                          if (key === "title" || key === "body") setLang(errorLang);
                          window.setTimeout(() => focusField(key), 30);
                        }}
                      >
                        {fieldLabels[key]}
                        {(key === "title" || key === "body") && errorLang !== "ru" ? ` (${errorLang.toUpperCase()})` : ""}
                      </button>{" "}
                      — {fieldErrors[key]}
                    </li>
                  ))}
              </ul>
            </div>
          ) : error ? (
            <p className={css.errorSummary} role="alert">
              {error}
            </p>
          ) : null}
          <div className={css.rowActions}>
            <button className={css.primary} disabled={busy} type="submit">
              {busy ? "Сохранение…" : publishing ? "Сохранить и опубликовать" : "Сохранить черновик"}
            </button>
            <button className={css.ghost} type="button" onClick={() => open(null)}>
              Отмена
            </button>
            {editing.id ? (
              <button className={css.danger} type="button" disabled={busy} onClick={() => void remove(editing as CmsNews)}>
                Удалить
              </button>
            ) : null}
            {dirty ? <small className={css.picked}>Есть несохранённые изменения</small> : null}
          </div>
        </form>
      ) : null}

      <div className={css.table}>
        <table>
          <thead>
            <tr>
              <th>Статус</th>
              <th>Заголовок</th>
              <th>Где видна</th>
              <th>Фото</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => (
              <tr key={item.id}>
                <td>
                  <span className={css.status} data-on={item.status}>
                    {statusLabel(item.status)}
                  </span>
                </td>
                <td className={css.wrap}>
                  <b>
                    {item.title}
                    <LocaleDots i18n={item.i18n} fields={newsFields} item={item} />
                  </b>
                  <div>
                    {item.date} · {item.tag}
                    {item.tags?.length ? ` · ${item.tags.map((slug) => tagList.find((tag) => tag.slug === slug)?.label ?? slug).join(", ")}` : ""}
                    {item.attachments?.length ? ` · документов: ${item.attachments.length}` : ""}
                  </div>
                </td>
                <td>{whereLabel(item, store?.issuers ?? [])}</td>
                {/* eslint-disable-next-line @next/next/no-img-element -- миниатюра в таблице админки */}
                <td>{item.photo ? <img className={css.thumb} src={item.photo} alt="" /> : "—"}</td>
                <td>
                  <div className={css.rowActions}>
                    <button
                      className={css.ghost}
                      type="button"
                      onClick={() => {
                        setNotice(null);
                        setError(null);
                        open({ ...item, attachments: item.attachments ?? [] });
                      }}
                    >
                      Изменить
                    </button>
                    <button className={css.danger} type="button" disabled={busy} onClick={() => void remove(item)}>
                      Удалить
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
