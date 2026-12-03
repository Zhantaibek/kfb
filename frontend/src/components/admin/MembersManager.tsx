"use client";

import { useEffect, useState, type FormEvent } from "react";
import { adminJson, useAdminStore } from "@/lib/cms/client";
import { memberMonogram, memberTone, parseMemberContacts } from "@/components/live/member-contacts";
import css from "@/app/admin/admin.module.css";

/** Участник как его отдаёт сервер (/api/admin/members): контакты одним текстом, как на сайте. */
type Row = { id: string; name: string; details: string; suspended: string; logo: string; published: boolean };

/** Поля формы — по отдельности, чтобы сотрудник не думал о формате текста. */
type Form = {
  id?: string;
  name: string;
  logo: string;
  address: string;
  phones: string;
  emails: string;
  site: string;
  extra: string;
  suspended: boolean;
  suspendedNote: string;
  published: boolean;
};
type FieldKey = "name" | "logo" | "emails" | "site";

const emptyForm: Form = { name: "", logo: "", address: "", phones: "", emails: "", site: "", extra: "", suspended: false, suspendedNote: "", published: true };
const fieldLabels: Record<FieldKey, string> = { name: "Название", logo: "Логотип", emails: "E-mail", site: "Сайт" };

/** Строка с сервера → поля формы: контакты раскладываются тем же разбором, что и на сайте. */
function toForm(row: Row): Form {
  const contacts = parseMemberContacts(row.details);
  return {
    id: row.id,
    name: row.name,
    logo: row.logo,
    address: contacts.address.join("\n"),
    phones: contacts.phones.map((phone) => [phone.value, phone.note].filter(Boolean).join(" ")).join("\n"),
    emails: contacts.emails.join("\n"),
    site: contacts.sites[0] ?? "",
    extra: [...contacts.sites.slice(1), ...contacts.other].join("\n"),
    suspended: Boolean(row.suspended),
    suspendedNote: row.suspended.replace(/^Доступ к торгам приостановлен\s*/i, ""),
    published: row.published,
  };
}

function check(form: Form): Partial<Record<FieldKey, string>> {
  const errors: Partial<Record<FieldKey, string>> = {};
  if (form.name.trim().length < 2) errors.name = "Укажите название компании.";
  const badEmail = form.emails
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((email) => email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
  if (badEmail) errors.emails = `«${badEmail}» — не похоже на e-mail. Адрес вида name@company.kg, по одному в строке.`;
  if (form.site.trim() && !/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(form.site.trim())) errors.site = "Адрес сайта вида www.company.kg.";
  return errors;
}

/** Знак участника: загруженный логотип или буквы названия на цветной плашке — как на сайте. */
function Logo({ name, logo, size = 40 }: { name: string; logo: string; size?: number }) {
  return logo ? (
    // eslint-disable-next-line @next/next/no-img-element -- логотип из медиатеки в админке
    <img
      src={logo}
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size, objectFit: "contain", borderRadius: 10, background: "#fff", border: "1px solid var(--admin-line, #e2e8f0)" }}
    />
  ) : (
    <span
      aria-hidden="true"
      style={{ display: "inline-grid", placeItems: "center", width: size, height: size, flex: "none", borderRadius: 10, background: memberTone(name || "?"), color: "#fff", fontWeight: 800, fontSize: size * 0.36 }}
    >
      {memberMonogram(name || "?")}
    </span>
  );
}

/**
 * Участники торгов (брокеры и дилеры) на странице сайта /members: название, логотип, адрес, телефоны, почта, сайт,
 * статус допуска к торгам. Сохраняется в нашу базу (business_catalog); сайт показывает изменения сразу.
 */
export function MembersManager() {
  const { upload } = useAdminStore();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [editing, setEditing] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");

  async function reload() {
    const data = await adminJson<{ rows: Row[] }>("/api/admin/members");
    setRows(data.rows);
  }

  useEffect(() => {
    reload().catch((err) => setError(err instanceof Error ? err.message : "Не удалось загрузить участников."));
  }, []);

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setEditing((current) => (current ? { ...current, [key]: value } : current));
    if (key in fieldLabels) setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function open(form: Form | null) {
    setEditing(form);
    setErrors({});
    setError(null);
    setNotice(null);
    if (form) window.setTimeout(() => document.getElementById("member-form")?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  }

  async function uploadLogo(file: File) {
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
      setErrors((current) => ({ ...current, logo: "Логотип — картинка PNG, JPG, WEBP или GIF." }));
      return;
    }
    try {
      const media = await upload(file);
      set("logo", media.url);
    } catch (err) {
      setErrors((current) => ({ ...current, logo: err instanceof Error ? err.message : "Не удалось загрузить логотип." }));
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editing || busy) return;
    const found = check(editing);
    setErrors(found);
    if (Object.keys(found).length) {
      const first = (Object.keys(fieldLabels) as FieldKey[]).find((key) => found[key]);
      window.setTimeout(() => {
        const box = document.querySelector<HTMLElement>(`[data-field="member-${first}"]`);
        box?.scrollIntoView({ behavior: "smooth", block: "center" });
        box?.querySelector<HTMLElement>("input, textarea")?.focus({ preventScroll: true });
      }, 30);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { id, ...body } = editing;
      await adminJson(id ? `/api/admin/members/${encodeURIComponent(id)}` : "/api/admin/members", { method: id ? "PUT" : "POST", body: JSON.stringify(body) });
      await reload();
      setEditing(null);
      setNotice(id ? "Изменения сохранены — на сайте они уже видны." : "Участник добавлен.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: Row) {
    if (!window.confirm(`Удалить участника «${row.name}»? Его не станет на сайте.`)) return;
    try {
      await adminJson(`/api/admin/members/${encodeURIComponent(row.id)}`, { method: "DELETE" });
      await reload();
      if (editing?.id === row.id) setEditing(null);
      setNotice("Участник удалён.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось удалить.");
    }
  }

  const q = query.trim().toLowerCase();
  const list = (rows ?? []).filter((row) => !q || `${row.name} ${row.details}`.toLowerCase().includes(q));
  const errorList = (Object.keys(fieldLabels) as FieldKey[]).filter((key) => errors[key]);
  const field = (key: FieldKey) => ({ "data-field": `member-${key}`, "data-field-error": errors[key] ? "true" : undefined });

  return (
    <>
      <p className={css.kicker}>CMS · КФБ</p>
      <h1>Участники торгов</h1>
      <p className={css.lead}>
        Брокеры и дилеры на странице сайта «Участники торгов»: логотип, адрес, телефоны, почта, сайт и допуск к торгам. Изменения видны на
        сайте сразу после сохранения.
      </p>
      <div className={css.toolbar}>
        <button className={css.primary} type="button" onClick={() => open({ ...emptyForm })}>
          + Добавить участника
        </button>
        <label className={css.field} style={{ minWidth: 300 }}>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Поиск по названию, адресу, телефону" aria-label="Поиск участников" />
        </label>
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
        <form id="member-form" className={css.form} noValidate onSubmit={save}>
          <div className={css.fields}>
            <label className={`${css.field} ${css.wide}`} {...field("name")}>
              <span>Название *</span>
              <input
                value={editing.name}
                onChange={(event) => set("name", event.target.value)}
                placeholder='ОсОО "Брокерская компания"'
                maxLength={300}
                aria-invalid={errors.name ? true : undefined}
              />
              {errors.name ? <p className={css.fieldError}>{errors.name}</p> : null}
            </label>
            <div className={`${css.field} ${css.wide}`} {...field("logo")}>
              <span>Логотип</span>
              <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                <Logo name={editing.name} logo={editing.logo} size={56} />
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void uploadLogo(file);
                    event.target.value = "";
                  }}
                />
                {editing.logo ? (
                  <button className={css.ghost} type="button" onClick={() => set("logo", "")}>
                    Убрать логотип
                  </button>
                ) : null}
              </div>
              <small>PNG, JPG, WEBP или GIF до 4 МБ, лучше квадратный. Без логотипа на сайте показываются первые буквы названия.</small>
              {errors.logo ? <p className={css.fieldError}>{errors.logo}</p> : null}
            </div>
            <label className={`${css.field} ${css.wide}`}>
              <span>Адрес</span>
              <textarea value={editing.address} onChange={(event) => set("address", event.target.value)} rows={3} placeholder="г. Бишкек, ул. …, офис …" />
            </label>
            <label className={css.field}>
              <span>Телефоны (по одному в строке)</span>
              <textarea value={editing.phones} onChange={(event) => set("phones", event.target.value)} rows={4} placeholder={"+996 312 00-00-00\n+996 555 00-00-00 моб."} />
            </label>
            <label className={css.field} {...field("emails")}>
              <span>E-mail (по одному в строке)</span>
              <textarea value={editing.emails} onChange={(event) => set("emails", event.target.value)} rows={4} placeholder="info@company.kg" aria-invalid={errors.emails ? true : undefined} />
              {errors.emails ? <p className={css.fieldError}>{errors.emails}</p> : null}
            </label>
            <label className={css.field} {...field("site")}>
              <span>Сайт</span>
              <input value={editing.site} onChange={(event) => set("site", event.target.value)} placeholder="www.company.kg" aria-invalid={errors.site ? true : undefined} />
              {errors.site ? <p className={css.fieldError}>{errors.site}</p> : null}
            </label>
            <label className={css.field}>
              <span>Показывать на сайте</span>
              <select value={editing.published ? "yes" : "no"} onChange={(event) => set("published", event.target.value === "yes")}>
                <option value="yes">Да</option>
                <option value="no">Нет, скрыть</option>
              </select>
            </label>
            <label className={`${css.field} ${css.wide}`}>
              <span>Дополнительно</span>
              <textarea value={editing.extra} onChange={(event) => set("extra", event.target.value)} rows={2} placeholder="Например: бесплатный номер, часы работы" />
            </label>
            <label className={`${css.check} ${css.wide}`}>
              <input type="checkbox" checked={editing.suspended} onChange={(event) => set("suspended", event.target.checked)} />
              Доступ к торгам приостановлен
            </label>
            {editing.suspended ? (
              <label className={`${css.field} ${css.wide}`}>
                <span>Основание</span>
                <input value={editing.suspendedNote} onChange={(event) => set("suspendedNote", event.target.value)} placeholder="Приказом № … от ДД.ММ.ГГГГ" maxLength={300} />
              </label>
            ) : null}
          </div>
          {errorList.length ? (
            <div className={css.errorSummary} role="alert">
              <b>Не сохранено. Исправьте:</b>
              <ul>
                {errorList.map((key) => (
                  <li key={key}>
                    {fieldLabels[key]} — {errors[key]}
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
            <button className={css.primary} type="submit" disabled={busy}>
              {busy ? "Сохранение…" : editing.id ? "Сохранить" : "Добавить участника"}
            </button>
            <button className={css.ghost} type="button" onClick={() => open(null)}>
              Отмена
            </button>
          </div>
        </form>
      ) : null}

      <div className={css.table}>
        <table>
          <thead>
            <tr>
              <th>Участник</th>
              <th>Контакты</th>
              <th>Статус</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {rows === null ? (
              <tr>
                <td colSpan={4}>Загрузка…</td>
              </tr>
            ) : null}
            {list.map((row) => {
              const contacts = parseMemberContacts(row.details);
              return (
                <tr key={row.id}>
                  <td className={css.wrap}>
                    <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <Logo name={row.name} logo={row.logo} />
                      <b>{row.name}</b>
                    </span>
                  </td>
                  <td className={css.wrap}>{[contacts.phones[0]?.value, contacts.emails[0]].filter(Boolean).join(" · ") || "—"}</td>
                  <td>
                    <span className={css.status} data-on={row.published && !row.suspended ? "published" : "draft"}>
                      {!row.published ? "Скрыт" : row.suspended ? "Приостановлен" : "Допущен"}
                    </span>
                  </td>
                  <td>
                    <div className={css.rowActions}>
                      <button className={css.ghost} type="button" onClick={() => open(toForm(row))}>
                        Изменить
                      </button>
                      <button className={css.danger} type="button" onClick={() => void remove(row)}>
                        Удалить
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {rows !== null && !list.length ? (
              <tr>
                <td colSpan={4}>Никого не найдено.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </>
  );
}
