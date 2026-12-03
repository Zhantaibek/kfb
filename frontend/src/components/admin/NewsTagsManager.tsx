"use client";

import { useEffect, useState, type FormEvent } from "react";
import { adminJson } from "@/lib/cms/client";
import { keywordList } from "@/lib/cms/news-tags";
import css from "@/app/admin/admin.module.css";

/** Тег как его отдаёт сервер (/api/admin/news-tags): own — своих новостей с тегом, archive — в архиве kse.kg. */
type Row = { slug: string; label: string; keywords: string; i18n: { ky?: { label?: string }; en?: { label?: string } }; order: number; own: number; archive: number };
type Form = { slug?: string; label: string; ky: string; en: string; keywords: string; order: number };

const emptyForm: Form = { label: "", ky: "", en: "", keywords: "", order: 0 };

const toForm = (row: Row): Form => ({
  slug: row.slug,
  label: row.label,
  ky: row.i18n?.ky?.label ?? "",
  en: row.i18n?.en?.label ?? "",
  keywords: keywordList(row.keywords).join(", "),
  order: row.order,
});

/**
 * Теги новостей — фиксированный список. Редактор выбирает теги в форме новости; архив kse.kg размечается
 * сам по ключевым словам. Изменили ключевые слова — разметка архива пересчитывается при сохранении.
 */
export function NewsTagsManager() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [editing, setEditing] = useState<Form | null>(null);
  const [labelError, setLabelError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function reload() {
    const data = await adminJson<{ rows: Row[] }>("/api/admin/news-tags");
    setRows(data.rows);
  }

  useEffect(() => {
    adminJson<{ rows: Row[] }>("/api/admin/news-tags")
      .then((data) => setRows(data.rows))
      .catch((err) => setError(err instanceof Error ? err.message : "Не удалось загрузить теги."));
  }, []);

  function open(form: Form | null) {
    setEditing(form);
    setLabelError(null);
    setError(null);
    setNotice(null);
    if (form) window.setTimeout(() => document.getElementById("tag-form")?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  }

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setEditing((current) => (current ? { ...current, [key]: value } : current));
    if (key === "label") setLabelError(null);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editing || busy) return;
    const label = editing.label.trim();
    const taken = (rows ?? []).find((row) => row.label.toLowerCase() === label.toLowerCase() && row.slug !== editing.slug);
    const problem = label.length < 2 ? "Укажите название тега." : label.length > 60 ? "Название тега — до 60 символов." : taken ? `Тег «${taken.label}» уже есть.` : null;
    if (problem) {
      setLabelError(problem);
      document.querySelector<HTMLInputElement>('[data-field="tag-label"] input')?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const body = { label, keywords: keywordList(editing.keywords).join(", "), order: editing.order, i18n: { ky: { label: editing.ky.trim() }, en: { label: editing.en.trim() } } };
      const result = await adminJson<{ changed?: number }>(editing.slug ? `/api/admin/news-tags/${encodeURIComponent(editing.slug)}` : "/api/admin/news-tags", {
        method: editing.slug ? "PUT" : "POST",
        body: JSON.stringify(body),
      });
      await reload();
      setEditing(null);
      const archive = result.changed ? ` Разметка архива обновлена: изменилось новостей — ${result.changed}.` : "";
      setNotice(`${editing.slug ? "Тег сохранён." : "Тег добавлен."}${archive}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить тег.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: Row) {
    const used = row.own ? ` Он снимется с ${row.own} новост${row.own === 1 ? "и" : "ей"} сайта.` : "";
    if (!window.confirm(`Удалить тег «${row.label}»?${used}`)) return;
    try {
      await adminJson(`/api/admin/news-tags/${encodeURIComponent(row.slug)}`, { method: "DELETE" });
      await reload();
      if (editing?.slug === row.slug) setEditing(null);
      setNotice("Тег удалён.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось удалить тег.");
    }
  }

  return (
    <>
      <p className={css.kicker}>CMS · КФБ</p>
      <h1>Теги новостей</h1>
      <p className={css.lead}>
        Общий список тегов. Редактор отмечает теги в форме новости (1–3 на новость) — по ним сайт подбирает похожие новости и
        фильтрует раздел «Новости». Архив старого сайта размечается сам — по ключевым словам тега.
      </p>
      <div className={css.toolbar}>
        <button className={css.primary} type="button" onClick={() => open({ ...emptyForm, order: ((rows ?? []).at(-1)?.order ?? 0) + 10 })}>
          + Тег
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
        <form className={css.form} id="tag-form" noValidate onSubmit={(event) => void save(event)}>
          <div className={css.fields}>
            <label className={css.field} data-field="tag-label" data-field-error={labelError ? "true" : undefined}>
              <span>Название *</span>
              <input value={editing.label} onChange={(event) => set("label", event.target.value)} maxLength={60} aria-invalid={labelError ? true : undefined} />
              {labelError ? <p className={css.fieldError}>{labelError}</p> : null}
            </label>
            <label className={css.field}>
              <span>Порядок в списке</span>
              <input type="number" min={0} step={10} value={editing.order} onChange={(event) => set("order", Number(event.target.value) || 0)} />
            </label>
            <label className={css.field}>
              <span>По-кыргызски (необязательно)</span>
              <input value={editing.ky} onChange={(event) => set("ky", event.target.value)} maxLength={60} />
            </label>
            <label className={css.field}>
              <span>По-английски (необязательно)</span>
              <input value={editing.en} onChange={(event) => set("en", event.target.value)} maxLength={60} />
            </label>
            <label className={`${css.field} ${css.wide}`}>
              <span>Ключевые слова — для подсказки в форме новости и разметки архива</span>
              <textarea rows={3} value={editing.keywords} onChange={(event) => set("keywords", event.target.value)} placeholder="облигац, бонд, гко" />
              <small>
                Через запятую. Слово ищется по началу: «облигац» найдёт «облигации» и «облигаций», а «гко» не сработает внутри
                «легко». Можно фразу: «итоги торгов». Пусто — тег ставится только вручную.
              </small>
            </label>
          </div>
          {error ? (
            <p className={css.errorSummary} role="alert">
              {error}
            </p>
          ) : null}
          <div className={css.rowActions}>
            <button className={css.primary} type="submit" disabled={busy}>
              {busy ? "Сохранение…" : editing.slug ? "Сохранить" : "Добавить тег"}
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
              <th>Тег</th>
              <th>Ключевые слова</th>
              <th>Новостей</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {rows === null ? (
              <tr>
                <td colSpan={4}>Загрузка…</td>
              </tr>
            ) : null}
            {(rows ?? []).map((row) => (
              <tr key={row.slug}>
                <td className={css.wrap}>
                  <b>{row.label}</b>
                  <br />
                  <small>{[row.i18n?.ky?.label, row.i18n?.en?.label].filter(Boolean).join(" · ") || "без перевода"}</small>
                </td>
                <td className={css.wrap}>{keywordList(row.keywords).join(", ") || "— только вручную"}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  {row.own} на сайте
                  <br />
                  <small>{row.archive} в архиве</small>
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
            ))}
            {rows !== null && !rows.length ? (
              <tr>
                <td colSpan={4}>Тегов пока нет — добавьте первый.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </>
  );
}
