"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Logo } from "@/components/Logo";
import { LocaleTabs } from "@/components/admin/LocaleTabs";
import { PrimaryNavManager } from "@/components/admin/PrimaryNavManager";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { useAdminStore } from "@/lib/cms/client";
import { useContentLang } from "@/lib/cms/use-content-lang";
import { incompleteTranslation, isLocaleValueFilled, readLocaleField, writeLocaleField } from "@/lib/cms/locale";
import { resolveMenuHref, suggestedMenuHref } from "@/lib/cms/menu-href";
import type { CmsI18n, CmsMenuItem, CmsPage, PublishStatus } from "@/lib/cms/types";
import css from "@/app/admin/admin.module.css";
import ui from "./MenuManager.module.css";

const empty: Omit<CmsMenuItem, "id"> = {
  label: "",
  href: "",
  group: "header",
  order: 1,
  parentId: null,
  i18n: {},
};
const menuFields = ["label"];
const pageFields = ["title", "lead", "body"];

type PageDraft = {
  id?: string;
  lead: string;
  body: string;
  status: PublishStatus;
  i18n?: CmsI18n;
};

const emptyPage: PageDraft = { lead: "", body: "", status: "published", i18n: {} };

function isContentHref(href: string) {
  const value = href.trim();
  return value.startsWith("/") && value !== "/" && !/^\/\//.test(value);
}

function draftFromPage(page: CmsPage | undefined): PageDraft {
  if (!page) return { ...emptyPage };
  return { id: page.id, lead: page.lead, body: page.body, status: page.status, i18n: page.i18n ?? {} };
}

function childrenOf(menu: CmsMenuItem[], parentId: string | null) {
  return menu
    .filter((item) => (item.parentId ?? null) === parentId)
    .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label, "ru"));
}

export function MenuManager() {
  const { store, error, busy, mutate, upload, setError } = useAdminStore();
  const [editing, setEditing] = useState<Partial<CmsMenuItem> | null>(null);
  const [pageDraft, setPageDraft] = useState<PageDraft | null>(null);
  const [pageOnly, setPageOnly] = useState<Partial<CmsPage> | null>(null);
  const [hrefTouched, setHrefTouched] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  // Дерево бургер-меню — группа «header»; строка навигации шапки («primary») правится отдельным блоком.
  const allMenu = useMemo(() => store?.menu ?? [], [store?.menu]);
  const menu = useMemo(() => allMenu.filter((item) => (item.group || "header") === "header"), [allMenu]);
  const primaryItems = useMemo(() => allMenu.filter((item) => item.group === "primary"), [allMenu]);
  const pages = store?.pages ?? [];
  const sections = useMemo(() => childrenOf(menu, null), [menu]);
  const active = sections.find((item) => item.id === openId) ?? sections[0] ?? null;
  const dropdown = active ? childrenOf(menu, active.id) : [];
  const linked = useMemo(() => new Set(menu.map((item) => item.href)), [menu]);
  const orphans = pages.filter((page) => !linked.has(page.path));
  const contentHref = isContentHref(editing?.href ?? "");

  // Открыли другой пункт или страницу — вкладка языка снова «RU».
  const [lang, setLang] = useContentLang(`${editing?.id ?? ""}|${pageOnly?.id ?? ""}`);

  // Переход с кнопки «Редактировать» на сайте: /admin/menu?edit=/about/strategy.
  // Админка рендерится только в браузере (AdminShell ждёт сессию), поэтому window здесь доступен.
  // Обрабатываем во время рендера, как только пришли данные, — без эффекта.
  const [deepLink, setDeepLink] = useState(() => new URLSearchParams(window.location.search).get("edit"));
  if (store && deepLink) {
    setDeepLink(null);
    const item = menu.find((row) => row.href === deepLink);
    const page = item ? undefined : pages.find((row) => row.path === deepLink);
    if (item) startEdit(item);
    else if (page) setPageOnly(page);
  }

  // Окно формы закрывается клавишей Esc.
  const dialogOpen = Boolean(editing || pageOnly);
  useEffect(() => {
    if (!dialogOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setEditing(null);
      setPageDraft(null);
      setPageOnly(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialogOpen]);

  function attachPage(href: string, keepId: boolean) {
    const match = pages.find((page) => page.path === href);
    if (match) {
      setPageDraft(draftFromPage(match));
      return;
    }
    setPageDraft((current) => (keepId && current?.id ? { ...current, id: current.id } : { ...(current ?? emptyPage), id: undefined }));
  }

  function startCreate(parentId: string | null) {
    const siblings = childrenOf(menu, parentId);
    setPageOnly(null);
    setHrefTouched(false);
    setPageDraft({ ...emptyPage });
    setEditing({ ...empty, parentId, order: siblings.length + 1, href: "" });
    const parent = parentId ? menu.find((item) => item.id === parentId) : undefined;
    if (parent && !parent.parentId) setOpenId(parent.id);
    if (parent?.parentId) setOpenId(parent.parentId);
  }

  function startEdit(item: CmsMenuItem) {
    const broken = !item.href.trim() || item.href.trim() === "/";
    const href = broken ? suggestedMenuHref(menu, item.parentId, item.label) : item.href;
    setPageOnly(null);
    setHrefTouched(!broken);
    setPageDraft(draftFromPage(pages.find((page) => page.path === item.href) ?? pages.find((page) => page.path === href)));
    setEditing(broken ? { ...item, href } : item);
    if (!item.parentId) {
      setOpenId(item.id);
      return;
    }
    const parent = menu.find((row) => row.id === item.parentId);
    setOpenId(parent?.parentId ?? parent?.id ?? item.id);
  }

  function setLabel(label: string) {
    if (!editing) return;
    if (lang !== "ru") {
      setEditing(writeLocaleField(editing, lang, "label", label));
      return;
    }
    setEditing({
      ...editing,
      label,
      href: hrefTouched ? editing.href : suggestedMenuHref(menu, editing.parentId ?? null, label),
    });
  }

  function setParent(parentId: string | null) {
    if (!editing) return;
    setEditing({
      ...editing,
      parentId,
      href: hrefTouched ? editing.href : suggestedMenuHref(menu, parentId, editing.label ?? ""),
    });
  }

  function setPageField(field: "lead" | "body", value: string) {
    setPageDraft((current) => (current ? writeLocaleField(current, lang, field, value) : current));
  }

  async function savePage(href: string, label: string, menuI18n: CmsI18n | undefined, draft: PageDraft) {
    if (!isContentHref(href)) return;
    const target = pages.find((page) => page.path === href) ?? (draft.id ? pages.find((page) => page.id === draft.id) : undefined);
    const i18n: CmsI18n = { ...(draft.i18n ?? target?.i18n ?? {}) };
    for (const code of ["ky", "en"] as const) {
      const title = menuI18n?.[code]?.label?.trim();
      if (!title) continue;
      i18n[code] = { ...(i18n[code] ?? {}), title };
    }
    const item = {
      path: href,
      title: label,
      lead: draft.lead.trim() ? draft.lead : (target?.lead ?? ""),
      body: draft.body.trim() ? draft.body : (target?.body ?? "<p></p>"),
      status: draft.status,
      i18n,
    };
    if (target) await mutate("update", "pages", { ...target, ...item }, target.id);
    else await mutate("create", "pages", item);
  }

  async function save() {
    if (!editing?.label) return;
    const href = resolveMenuHref(menu, editing.parentId ?? null, editing.label, editing.href ?? "");
    if (!href) return;
    const draft = pageDraft ?? emptyPage;
    const translated = {
      label: editing.label ?? "",
      lead: draft.lead,
      body: draft.body,
      i18n: {
        ky: { ...(draft.i18n?.ky ?? {}), label: editing.i18n?.ky?.label ?? "" },
        en: { ...(draft.i18n?.en ?? {}), label: editing.i18n?.en?.label ?? "" },
      },
    };
    const gap = incompleteTranslation(translated, isContentHref(href) ? ["label", "lead", "body"] : menuFields);
    if (gap) {
      setError(gap.message);
      setLang(gap.lang);
      return;
    }
    const item = {
      ...empty,
      ...editing,
      href,
      group: "header",
      order: Number(editing.order) || 1,
      parentId: editing.parentId || null,
    };
    if (editing.id) await mutate("update", "menu", item, editing.id);
    else await mutate("create", "menu", item);
    await savePage(href, editing.label, editing.i18n, draft);
    if (!item.parentId && editing.id) setOpenId(editing.id);
    setEditing(null);
    setPageDraft(null);
  }

  async function saveOrphan() {
    if (!pageOnly?.title || !pageOnly.path) return;
    if (!isLocaleValueFilled(pageOnly.body, "body")) {
      setError("Укажите текст страницы на русском, кыргызском и английском.");
      setLang("ru");
      return;
    }
    const gap = incompleteTranslation(pageOnly, pageFields);
    if (gap) {
      setError(gap.message);
      setLang(gap.lang);
      return;
    }
    const item = {
      path: pageOnly.path,
      title: pageOnly.title,
      lead: pageOnly.lead ?? "",
      body: pageOnly.body ?? "",
      status: pageOnly.status ?? "published",
      i18n: pageOnly.i18n ?? {},
    };
    if (pageOnly.id) await mutate("update", "pages", { ...item }, pageOnly.id);
    else await mutate("create", "pages", item);
    setPageOnly(null);
  }

  async function remove(item: CmsMenuItem) {
    const nested = menu.some((child) => child.parentId === item.id);
    if (!window.confirm(nested ? `Удалить «${item.label}» и все пункты внутри?` : `Удалить «${item.label}»?`)) return;
    await mutate("delete", "menu", undefined, item.id);
    setEditing((current) => (current?.id === item.id ? null : current));
    if (openId === item.id) setOpenId(null);
  }

  async function move(item: CmsMenuItem, dir: -1 | 1) {
    const siblings = childrenOf(menu, item.parentId ?? null);
    const index = siblings.findIndex((row) => row.id === item.id);
    const swap = siblings[index + dir];
    if (!swap) return;
    await mutate("update", "menu", { ...item, order: index + dir + 1 }, item.id);
    await mutate("update", "menu", { ...swap, order: index + 1 }, swap.id);
  }

  return (
    <>
      <p className={css.kicker}>CMS · КФБ</p>
      <h1>Меню и страницы</h1>
      {error ? <p className={css.error}>{error}</p> : null}

      <PrimaryNavManager items={primaryItems} busy={busy} mutate={mutate} setError={setError} />

      <div className={css.menuCanvas}>
        <div className={css.menuBar}>
          <div className={css.menuBarBrand}>
            <Logo className={css.menuBarLogo} />
            <span>КФБ</span>
          </div>
          <nav className={css.menuBarNav} aria-label="Пункты шапки">
            {sections.map((item) => (
              <button
                key={item.id}
                className={css.menuTab}
                data-on={active?.id === item.id ? "true" : undefined}
                type="button"
                onClick={() => setOpenId(item.id)}
              >
                {item.label}
              </button>
            ))}
            <button className={css.menuBarAdd} type="button" onClick={() => startCreate(null)}>
              + пункт шапки
            </button>
          </nav>
        </div>

        {editing ? (
          <Overlay>
          <div
            className={ui.backdrop}
            role="presentation"
            onClick={(event) => {
              if (event.target !== event.currentTarget) return;
              setEditing(null);
              setPageDraft(null);
            }}
          >
          <form
            className={`${css.form} ${ui.dialog}`}
            role="dialog"
            aria-modal="true"
            aria-label={editing.id ? "Изменить пункт меню" : "Новый пункт меню"}
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <div className={ui.dialogHead}>
              <div>
                <small>{editing.id ? "Изменить пункт" : "Новый пункт"}</small>
                <b>{editing.label || "Без названия"}</b>
                <span className={ui.fieldHint}>{formHint(menu, editing)}</span>
              </div>
              <button
                type="button"
                className={ui.close}
                aria-label="Закрыть"
                onClick={() => {
                  setEditing(null);
                  setPageDraft(null);
                }}
              >
                ×
              </button>
            </div>
            <div className={css.fields}>
              <LocaleTabs
                lang={lang}
                onChange={setLang}
                fields={contentHref ? ["label", "lead", "body"] : menuFields}
                i18n={
                  contentHref && pageDraft
                    ? {
                        ky: { ...(pageDraft.i18n?.ky ?? {}), label: editing.i18n?.ky?.label ?? "" },
                        en: { ...(pageDraft.i18n?.en ?? {}), label: editing.i18n?.en?.label ?? "" },
                      }
                    : editing.i18n
                }
                item={contentHref && pageDraft ? { label: editing.label ?? "", lead: pageDraft.lead, body: pageDraft.body } : editing}
              />
              <label className={css.field}>
                <span>Название в меню</span>
                <input
                  value={readLocaleField(editing, lang, "label")}
                  onChange={(event) => setLabel(event.target.value)}
                  required
                />
              </label>
              <label className={css.field}>
                <span>Адрес страницы</span>
                <input
                  list="menu-paths"
                  value={editing.href ?? ""}
                  onChange={(event) => {
                    const href = event.target.value;
                    setHrefTouched(true);
                    setEditing({ ...editing, href });
                    attachPage(href, true);
                  }}
                  placeholder="заполнится сам по названию"
                />
                <small className={ui.fieldHint}>Заполняется автоматически. Менять — только если пункт ведёт на другой сайт или на уже существующую страницу.</small>
                {editing.href?.startsWith("/") && editing.href !== "/" ? (
                  <a className={css.menuFormHint} href={editing.href} target="_blank" rel="noreferrer">
                    Открыть на сайте →
                  </a>
                ) : null}
              </label>
              <label className={`${css.field} ${css.wide}`}>
                <span>Где находится в меню</span>
                <select
                  value={editing.parentId ?? ""}
                  onChange={(event) => setParent(event.target.value || null)}
                >
                  <option value="">В шапке, отдельным пунктом</option>
                  {sections
                    .filter((section) => section.id !== editing.id)
                    .map((section) => (
                      <optgroup key={section.id} label={`Список «${section.label}»`}>
                        <option value={section.id}>В списке «{section.label}»</option>
                        {childrenOf(menu, section.id)
                          .filter((child) => child.id !== editing.id)
                          .map((child) => (
                            <option key={child.id} value={child.id}>
                              В группе «{child.label}»
                            </option>
                          ))}
                      </optgroup>
                    ))}
                </select>
              </label>
              {contentHref && pageDraft ? (
                <>
                  <label className={`${css.field} ${css.wide}`}>
                    <span>Подзаголовок страницы (необязательно)</span>
                    <input value={readLocaleField(pageDraft, lang, "lead")} onChange={(event) => setPageField("lead", event.target.value)} />
                  </label>
                  <div className={css.wide}>
                    <RichTextEditor
                      label="Текст страницы"
                      hint="Этот текст открывается по ссылке пункта. Фото вставляется кнопкой ниже."
                      value={readLocaleField(pageDraft, lang, "body")}
                      onChange={(body) => setPageField("body", body)}
                      media={store?.media}
                      onUpload={async (file) => (await upload(file)).url}
                    />
                  </div>
                  <label className={css.field}>
                    <span>Показывать страницу на сайте</span>
                    <select
                      value={pageDraft.status}
                      onChange={(event) => setPageDraft({ ...pageDraft, status: event.target.value as PublishStatus })}
                    >
                      <option value="published">Да — опубликована</option>
                      <option value="draft">Нет — черновик</option>
                    </select>
                  </label>
                </>
              ) : null}
            </div>
            <datalist id="menu-paths">
              {pages.map((page) => (
                <option key={page.id} value={page.path}>
                  {page.title}
                </option>
              ))}
            </datalist>
            <div className={css.rowActions}>
              <button className={css.primary} disabled={busy} type="submit">
                Сохранить
              </button>
              <button className={css.ghost} type="button" onClick={() => { setEditing(null); setPageDraft(null); }}>
                Отмена
              </button>
            </div>
          </form>
          </div>
          </Overlay>
        ) : null}

        {active ? (
          <div className={css.menuDrop}>
            <div className={css.menuDropHead}>
              <div>
                <small>Раздел шапки · выпадающий список</small>
                <b>{active.label}</b>
                <code>{active.href}</code>
              </div>
              <div className={css.menuActions}>
                <button className={css.ghost} type="button" onClick={() => startEdit(active)}>
                  Изменить раздел
                </button>
                <MoreMenu
                  label={`Действия с разделом «${active.label}»`}
                  actions={[
                    { label: "← Левее", disabled: busy || sections[0]?.id === active.id, run: () => void move(active, -1) },
                    { label: "→ Правее", disabled: busy || sections[sections.length - 1]?.id === active.id, run: () => void move(active, 1) },
                    { label: "Удалить раздел", danger: true, disabled: busy, run: () => void remove(active) },
                  ]}
                />
              </div>
            </div>

            {dropdown.length ? (
              <div className={css.menuDropGrid}>
                {dropdown.map((item) => {
                  const nested = childrenOf(menu, item.id);
                  if (nested.length) {
                    return (
                      <section className={css.menuGroup} key={item.id} data-edit={editing?.id === item.id ? "true" : undefined}>
                        <div className={css.menuGroupTitle}>
                          <button type="button" className={ui.tileButton} onClick={() => startEdit(item)}>
                            <small>Группа в списке</small>
                            <b>{item.label}</b>
                          </button>
                          <ItemActions busy={busy} item={item} siblings={dropdown} onMove={move} onRemove={remove} />
                        </div>
                        <div className={css.menuGroupItems}>
                          {nested.map((child) => (
                            <MenuTile
                              key={child.id}
                              item={child}
                              siblings={nested}
                              busy={busy}
                              editingId={editing?.id}
                              onEdit={startEdit}
                              onMove={move}
                              onRemove={remove}
                            />
                          ))}
                          <button className={css.menuAddTile} type="button" onClick={() => startCreate(item.id)}>
                            + пункт в «{item.label}»
                          </button>
                        </div>
                      </section>
                    );
                  }
                  return (
                    <MenuTile
                      key={item.id}
                      item={item}
                      siblings={dropdown}
                      busy={busy}
                      editingId={editing?.id}
                      onEdit={startEdit}
                      onMove={move}
                      onRemove={remove}
                      onAddInside={() => startCreate(item.id)}
                    />
                  );
                })}
              </div>
            ) : (
              <p className={css.menuEmpty}>На сайте этот пункт без выпадающего списка — только ссылка в шапке.</p>
            )}

            <button className={css.menuAddRow} type="button" onClick={() => startCreate(active.id)}>
              + пункт в список «{active.label}»
            </button>
          </div>
        ) : (
          <p className={css.menuEmpty}>В шапке пока пусто. Добавьте первый пункт справа сверху.</p>
        )}
      </div>

      <section className={css.menuCanvas}>
        <div className={css.menuDropHead}>
          <div>
            <small>Без пункта в шапке</small>
            <b>Отдельные страницы</b>
          </div>
          <button
            className={css.primary}
            type="button"
            onClick={() => {
              setEditing(null);
              setPageDraft(null);
              setPageOnly({ path: "/p/new", title: "", lead: "", body: "", status: "published", i18n: {} });
            }}
          >
            + страница
          </button>
        </div>
        <p className={css.menuEmpty}>Адреса, которых нет в меню. Текст пунктов шапки редактируется выше, в карточке пункта.</p>
        {pageOnly ? (
          <Overlay>
          <div
            className={ui.backdrop}
            role="presentation"
            onClick={(event) => {
              if (event.target === event.currentTarget) setPageOnly(null);
            }}
          >
          <form
            className={`${css.form} ${ui.dialog}`}
            role="dialog"
            aria-modal="true"
            aria-label={pageOnly.id ? "Изменить страницу" : "Новая страница"}
            onSubmit={(event) => {
              event.preventDefault();
              void saveOrphan();
            }}
          >
            <div className={ui.dialogHead}>
              <div>
                <small>{pageOnly.id ? "Изменить страницу" : "Новая страница"}</small>
                <b>{pageOnly.title || "Без названия"}</b>
              </div>
              <button type="button" className={ui.close} aria-label="Закрыть" onClick={() => setPageOnly(null)}>
                ×
              </button>
            </div>
            <div className={css.fields}>
              <LocaleTabs lang={lang} onChange={setLang} i18n={pageOnly.i18n} fields={pageFields} item={pageOnly} />
              <label className={css.field}>
                <span>Заголовок</span>
                <input
                  value={readLocaleField(pageOnly, lang, "title")}
                  onChange={(event) => setPageOnly(writeLocaleField(pageOnly, lang, "title", event.target.value))}
                  required
                />
              </label>
              <label className={css.field}>
                <span>Адрес страницы</span>
                <input value={pageOnly.path ?? ""} onChange={(event) => setPageOnly({ ...pageOnly, path: event.target.value })} required />
                <small className={ui.fieldHint}>Начинается с «/», например /about/history.</small>
              </label>
              <label className={`${css.field} ${css.wide}`}>
                <span>Подзаголовок (необязательно)</span>
                <input
                  value={readLocaleField(pageOnly, lang, "lead")}
                  onChange={(event) => setPageOnly(writeLocaleField(pageOnly, lang, "lead", event.target.value))}
                />
              </label>
              <div className={css.wide}>
                <RichTextEditor
                  label="Текст страницы"
                  value={readLocaleField(pageOnly, lang, "body")}
                  onChange={(body) => setPageOnly(writeLocaleField(pageOnly, lang, "body", body))}
                  media={store?.media}
                  onUpload={async (file) => (await upload(file)).url}
                />
              </div>
            </div>
            <div className={css.rowActions}>
              <button className={css.primary} disabled={busy} type="submit">
                Сохранить
              </button>
              <button className={css.ghost} type="button" onClick={() => setPageOnly(null)}>
                Отмена
              </button>
            </div>
          </form>
          </div>
          </Overlay>
        ) : null}
        {orphans.length ? (
          <div className={css.table}>
            <table>
              <thead>
                <tr>
                  <th>Страница</th>
                  <th>Адрес</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {orphans.map((item) => (
                  <tr key={item.id}>
                    <td>{item.title}</td>
                    <td>{item.path}</td>
                    <td>
                      <div className={css.rowActions}>
                        <button
                          className={css.ghost}
                          type="button"
                          onClick={() => {
                            setEditing(null);
                            setPageDraft(null);
                            setPageOnly(item);
                          }}
                        >
                          Изменить
                        </button>
                        <button className={css.danger} type="button" onClick={() => void mutate("delete", "pages", undefined, item.id)}>
                          Удалить
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </>
  );
}

function formHint(menu: CmsMenuItem[], editing: Partial<CmsMenuItem>) {
  if (!editing.parentId) {
    return editing.id ? "Пункт верхней полоски сайта" : "Новый пункт верхней полоски сайта";
  }
  const parent = menu.find((item) => item.id === editing.parentId);
  if (!parent) return "Пункт меню";
  if (!parent.parentId) {
    return `Появится в выпадающем списке «${parent.label}»`;
  }
  const section = menu.find((item) => item.id === parent.parentId);
  return `Появится в группе «${parent.label}» списка «${section?.label ?? "шапка"}»`;
}

/**
 * Окно поверх всей админки: рендерится прямо в body, чтобы его не обрезали контейнеры страницы.
 * Обёртка с adminRoot — чтобы в портале были переменные цветов админки (--admin-*), как в DocumentViewer.
 */
function Overlay({ children }: { children: ReactNode }) {
  return createPortal(
    <div className={css.adminRoot} style={{ minHeight: 0, background: "none" }}>
      {children}
    </div>,
    document.body,
  );
}

type MoreAction = { label: string; run: () => void; disabled?: boolean; danger?: boolean };

/** Кнопка «⋯» со списком действий; после выбора список закрывается. */
function MoreMenu({ label, actions }: { label: string; actions: MoreAction[] }) {
  const ref = useRef<HTMLDetailsElement>(null);

  // Открыто только одно «⋯»: открыли это — остальные закрываются. Клик мимо или Esc — закрыть.
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const onToggle = () => {
      if (!node.open) return;
      document.querySelectorAll<HTMLDetailsElement>(`details.${ui.more}[open]`).forEach((other) => {
        if (other !== node) other.removeAttribute("open");
      });
    };
    const onPointer = (event: PointerEvent) => {
      if (node.open && !node.contains(event.target as Node)) node.removeAttribute("open");
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && node.open) node.removeAttribute("open");
    };
    node.addEventListener("toggle", onToggle);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      node.removeEventListener("toggle", onToggle);
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <details ref={ref} className={ui.more}>
      <summary aria-label={label} title="Действия">
        ⋯
      </summary>
      <div className={ui.moreList}>
        {actions.map((action) => (
          <button
            key={action.label}
            type="button"
            className={action.danger ? ui.danger : undefined}
            disabled={action.disabled}
            onClick={(event) => {
              event.currentTarget.closest("details")?.removeAttribute("open");
              action.run();
            }}
          >
            {action.label}
          </button>
        ))}
      </div>
    </details>
  );
}

function ItemActions({
  item,
  siblings,
  busy,
  onMove,
  onRemove,
  onAddInside,
}: {
  item: CmsMenuItem;
  siblings: CmsMenuItem[];
  busy: boolean;
  onMove: (item: CmsMenuItem, dir: -1 | 1) => Promise<void>;
  onRemove: (item: CmsMenuItem) => Promise<void>;
  onAddInside?: () => void;
}) {
  const index = siblings.findIndex((row) => row.id === item.id);
  return (
    <MoreMenu
      label={`Действия с «${item.label}»`}
      actions={[
        { label: "↑ Выше", disabled: busy || index <= 0, run: () => void onMove(item, -1) },
        { label: "↓ Ниже", disabled: busy || index === siblings.length - 1, run: () => void onMove(item, 1) },
        ...(onAddInside ? [{ label: "+ Добавить пункт внутрь", run: onAddInside }] : []),
        { label: "Удалить", danger: true, disabled: busy, run: () => void onRemove(item) },
      ]}
    />
  );
}

function MenuTile({
  item,
  siblings,
  busy,
  editingId,
  onAddInside,
  onEdit,
  onMove,
  onRemove,
}: {
  item: CmsMenuItem;
  siblings: CmsMenuItem[];
  busy: boolean;
  editingId?: string;
  onAddInside?: () => void;
  onEdit: (item: CmsMenuItem) => void;
  onMove: (item: CmsMenuItem, dir: -1 | 1) => Promise<void>;
  onRemove: (item: CmsMenuItem) => Promise<void>;
}) {
  return (
    <article className={css.menuTile} data-edit={editingId === item.id ? "true" : undefined}>
      <div className={ui.tileRow}>
        <button type="button" className={ui.tileButton} onClick={() => onEdit(item)}>
          <b>{item.label}</b>
          <small>{item.href}</small>
          <span className={ui.editHint}>Нажмите, чтобы изменить</span>
        </button>
        <ItemActions busy={busy} item={item} siblings={siblings} onMove={onMove} onRemove={onRemove} onAddInside={onAddInside} />
      </div>
    </article>
  );
}
