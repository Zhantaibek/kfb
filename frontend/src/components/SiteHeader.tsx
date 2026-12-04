"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HeaderSearch } from "@/components/HeaderSearch";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AccessibilityPanel } from "@/components/AccessibilityPanel";
import { Logo } from "@/components/Logo";
import { useApp } from "@/components/AppProviders";
import { languages } from "@/lib/i18n";
import { type SiteLink } from "@/data/site-nav";
import { useSiteNav } from "@/lib/cms/use-site-nav";
import { toggleDetails } from "@/lib/animate-details";
import ui from "@/app/ui.module.css";

/** Внешние ссылки (в т.ч. отдельная учебная платформа) — полный переход. */
function isExternalHref(href: string) {
  return /^https?:\/\//i.test(href);
}

function AppLink({
  href,
  children,
  className,
  onClick,
  role,
  active,
  title,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  role?: string;
  active?: boolean;
  title?: string;
}) {
  const on = active ? "true" : undefined;
  if (isExternalHref(href)) {
    return (
      <a href={href} className={className} onClick={onClick} role={role} data-on={on} title={title} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className} onClick={onClick} role={role} data-on={on} title={title}>
      {children}
    </Link>
  );
}

/**
 * Выпадашки шапки (язык, кабинет) закрываются сами, когда курсор уходит с кнопки и списка.
 * Небольшая задержка — чтобы меню не мигало, если курсор на миг вышел за край.
 */
function useHoverClose() {
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return {
    onMouseLeave(event: React.MouseEvent<HTMLDetailsElement>) {
      const details = event.currentTarget;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => details.removeAttribute("open"), 200);
    },
    onMouseEnter() {
      window.clearTimeout(timer.current);
    },
  };
}

/**
 * Пока открыто меню, страница под ним не прокручивается и её полоса прокрутки не видна.
 * Ширину пропавшей полосы возвращаем отступом — иначе шапка дёрнулась бы вбок.
 */
function lockPageScroll(lock: boolean) {
  const root = document.documentElement;
  if (lock) {
    const scrollbar = window.innerWidth - root.clientWidth;
    root.style.overflow = "hidden";
    root.style.paddingRight = scrollbar > 0 ? `${scrollbar}px` : "";
  } else {
    root.style.overflow = "";
    root.style.paddingRight = "";
  }
}

function closeDetails(ref: React.RefObject<HTMLDetailsElement | null>) {
  ref.current?.removeAttribute("open");
}

function blurFocus() {
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
}

/** Длительность анимации закрытия меню — та же, что у menuOut/megaOut в ui.module.css. */
const MENU_CLOSE_MS = 240;

/** Разделы-«хабы»: пункт меню горит и на страницах, куда ведут их карточки. */
const hubSections: Record<string, string[]> = { "/statistics": ["/market", "/gcb"] };

function navOn(pathname: string, href: string) {
  if (hubSections[href]?.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) return pathname !== "/gcb/invest";
  if (!href || href === "/" || isExternalHref(href)) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Шапка подбирает плотность под своё место: если строка разделов налезает на логотип или кнопки,
 * по шагам включаются более компактные варианты (плотнее отступы → знак вместо полного логотипа → оба;
 * шрифт не уменьшается),
 * в крайнем случае строка разделов скрывается — они всегда есть в бургере. Так помещается на любом
 * языке и ширине, без подбора брейкпоинтов под длину названий.
 */
const FIT_LEVELS = ["", "tight", "mark", "mark tight", "hidden"] as const;
const FIT_GAP = 20;

function fitHeader(header: HTMLElement) {
  const brand = header.querySelector<HTMLElement>(`.${ui.brand}`);
  const nav = header.querySelector<HTMLElement>(`.${ui.nav}`);
  const actions = header.querySelector<HTMLElement>(`.${ui.headerActions}`);
  if (!brand || !nav || !actions) return;
  for (const level of FIT_LEVELS) {
    if (level) header.setAttribute("data-fit", level);
    else header.removeAttribute("data-fit");
    const navBox = nav.getBoundingClientRect();
    if (!navBox.width) return; // строка разделов скрыта стилями (телефоны, планшеты)
    const fits =
      navBox.left >= brand.getBoundingClientRect().right + FIT_GAP &&
      navBox.right <= actions.getBoundingClientRect().left - FIT_GAP &&
      nav.scrollWidth <= Math.ceil(navBox.width) + 1;
    if (fits) return;
  }
}

function translateNav(items: SiteLink[], translate: (text: string) => string): SiteLink[] {
  return items.map((item) => ({
    ...item,
    label: translate(item.label),
    children: item.children ? translateNav(item.children, translate) : undefined,
  }));
}

export function SiteHeader() {
  const { label, lang, setLang, adminUser, logout, tr } = useApp();
  const pathname = usePathname();
  // primary — строка навигации шапки (как на kse.kg), nav — полное меню в бургере. Оба из БД.
  const { nav, primary } = useSiteNav();
  const menus = nav.map((menu) => ({
    ...menu,
    label: tr(menu.label),
    items: translateNav(menu.items, tr),
  }));
  const menuRef = useRef<HTMLDetailsElement>(null);
  const hoverClose = useHoverClose();

  function closeMenus() {
    blurFocus();
    closeDetails(menuRef);
  }

  /**
   * Закрытие меню крестиком или кликом по затемнению — с обратной анимацией: панель уезжает и гаснет,
   * затем снимаем open. Повторный клик по кнопке во время закрытия оставляет меню открытым.
   */
  function closeMenuAnimated() {
    const menu = menuRef.current;
    if (!menu?.open) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      closeMenus();
      return;
    }
    menu.dataset.closing = "";
    window.setTimeout(() => {
      if (menu.dataset.closing === undefined) return;
      delete menu.dataset.closing;
      closeMenus();
    }, MENU_CLOSE_MS);
  }

  function onMenuSummaryClick(event: React.MouseEvent<HTMLElement>) {
    const menu = menuRef.current;
    if (!menu?.open) return;
    event.preventDefault();
    if (menu.dataset.closing !== undefined) delete menu.dataset.closing;
    else closeMenuAnimated();
  }

  const headerRef = useRef<HTMLElement>(null);
  const navKey = primary.map((item) => item.short || item.label).join("|");

  // Плотность шапки — по фактической ширине (окно, язык, загрузка шрифтов, пункты меню из БД).
  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    let frame = 0;
    const run = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => fitHeader(header));
    };
    fitHeader(header);
    const observer = new ResizeObserver(run);
    observer.observe(header);
    void document.fonts?.ready.then(run);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [lang, navKey, adminUser]);

  // Переход на другую страницу пересоздаёт меню без события toggle — снимаем блокировку прокрутки сами.
  useEffect(() => () => lockPageScroll(false), [pathname]);

  useEffect(() => {
    closeMenus();
  }, [pathname]);

  return (
    <header className={ui.header} ref={headerRef}>
      <Link className={ui.brand} href="/" aria-label={tr("Кыргызская фондовая биржа — главная")}>
        <Logo variant="lockup" className={ui.logoLockup} priority />
        <Logo className={ui.logoMarkMobile} priority />
      </Link>

      <nav className={ui.nav} aria-label={tr("Основная навигация")}>
        {primary.map((item) => {
          // В строке шапки — короткое название (если задано в админке), полное — во всплывающей подсказке.
          const full = tr(item.label);
          const text = item.short ? tr(item.short) : full;
          return (
            <AppLink
              key={item.href + item.label}
              className={ui.navLink}
              href={item.href}
              active={navOn(pathname, item.href)}
              title={text !== full ? full : undefined}
            >
              {text}
            </AppLink>
          );
        })}
      </nav>

      <div className={ui.headerActions}>
        {/* Язык */}
        <details className={ui.drop} name="kse-header" key={pathname + "-lang"} {...hoverClose}>
          <summary className={ui.langBtn}>
            {lang === "ky" ? "KY" : lang === "en" ? "EN" : "RU"}
          </summary>
          <div className={ui.dropPanel}>
            {languages.map((item) => (
              <button
                key={item.id}
                type="button"
                data-active={item.id === lang}
                onClick={() => setLang(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </details>

        <HeaderSearch />

        <AccessibilityPanel />

        <ThemeToggle />

        {/* Войти — только для сотрудников (админ, редактор) */}
        {adminUser ? (
          <details className={ui.drop} name="kse-header" key={pathname + "-cab"} {...hoverClose}>
            <summary className={ui.cabinetBtn}>{tr("Админ-панель")}</summary>
            <div className={ui.dropPanel}>
              <Link href="/admin">{tr("Админ-панель")}</Link>
              <button type="button" onClick={() => void logout()}>
                {label("logout")}
              </button>
            </div>
          </details>
        ) : (
          <Link className={ui.cabinetBtn} href="/login">
            {label("login")}
          </Link>
        )}

        {/* Бургер-меню */}
        <details
          className={`${ui.drop} ${ui.menu}`}
          name="kse-header"
          ref={menuRef}
          key={pathname + "-menu"}
          onToggle={(event) => lockPageScroll(event.currentTarget.open)}
        >
          <summary aria-label={label("menu")} onClick={onMenuSummaryClick}>
            <i />
            <i />
            <i />
          </summary>
          <nav className={ui.menuPanel} aria-label={tr("Все разделы")}>
            <p>{label("menu")}</p>
            {menus.map((group) =>
              group.items.length ? (
                <details key={group.key} className={ui.menuGroup}>
                  <summary onClick={toggleDetails}>{group.label}</summary>
                  {group.items.flatMap((item) =>
                    item.children?.length
                      ? item.children.map((child) => (
                          <AppLink key={child.href} href={child.href} onClick={closeMenus}>
                            {child.label}
                          </AppLink>
                        ))
                      : [
                          <AppLink key={item.href + item.label} href={item.href} onClick={closeMenus}>
                            {item.label}
                          </AppLink>,
                        ],
                  )}
                </details>
              ) : (
                <AppLink key={group.key} href={group.href} onClick={closeMenus}>
                  {group.label}
                </AppLink>
              ),
            )}
          </nav>
          {/* На компьютере — панель на всю ширину с колонками по группам, как на kse.kg. */}
          <nav className={ui.megaPanel} aria-label={tr("Все разделы")}>
            <div className={ui.megaGrid}>
              {menus.map((group) => (
                <section key={group.key} className={ui.megaCol}>
                  <AppLink className={ui.megaHead} href={group.href} onClick={closeMenus}>
                    {group.label}
                  </AppLink>
                  {group.items.map((item) =>
                    item.children?.length ? (
                      <details key={item.href + item.label} className={ui.megaSub}>
                        <summary onClick={toggleDetails}>{item.label}</summary>
                        {item.children.map((child) => (
                          <AppLink key={child.href + child.label} href={child.href} onClick={closeMenus}>
                            {child.label}
                          </AppLink>
                        ))}
                      </details>
                    ) : (
                      <AppLink key={item.href + item.label} href={item.href} onClick={closeMenus}>
                        {item.label}
                      </AppLink>
                    ),
                  )}
                </section>
              ))}
            </div>
          </nav>
          <button className={ui.megaBackdrop} type="button" aria-label={label("menu")} tabIndex={-1} onClick={closeMenuAnimated} />
        </details>
      </div>
    </header>
  );
}