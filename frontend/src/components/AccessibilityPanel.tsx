"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { useLang, useTr } from "@/lib/use-tr";
import {
  defaultA11y,
  isDefaultA11y,
  readA11y,
  subscribeA11y,
  writeA11y,
  ZOOM_STEPS,
  type A11ySettings,
} from "@/lib/a11y-settings";
import css from "./AccessibilityPanel.module.css";

const serverSnapshot = () => defaultA11y;

function useA11y() {
  return useSyncExternalStore(subscribeA11y, readA11y, serverSnapshot);
}

const noSubscribe = () => () => {};

type Toggle = {
  key: "contrast" | "gray" | "invert" | "ruler" | "speech";
  label: string;
  icon: ReactNode;
};

const toggles: Toggle[] = [
  {
    key: "contrast",
    label: "Высокий контраст",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 3.5v17a8.5 8.5 0 0 0 0-17Z" fill="currentColor" />
      </svg>
    ),
  },
  {
    key: "gray",
    label: "Ч/б режим",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
        <path d="m3.5 16 5-5 4 4 2.5-2.5 5.5 5.5" />
      </svg>
    ),
  },
  {
    key: "invert",
    label: "Инверсия цветов",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3.5c3 3.6 6 6.8 6 10.2a6 6 0 0 1-12 0c0-3.4 3-6.6 6-10.2Z" />
        <path
          d="M12 19.7a6 6 0 0 0 6-6c0-1.2-.4-2.4-1-3.5L12 13.7Z"
          fill="currentColor"
        />
      </svg>
    ),
  },
  {
    key: "ruler",
    label: "Линейка чтения",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 6.5h16M4 17.5h16" />
        <rect x="3" y="10" width="18" height="4" rx="1.2" />
      </svg>
    ),
  },
  {
    key: "speech",
    label: "Озвучивание текста",
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9.5h3l4.5-4v13L7 14.5H4Z" />
        <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
      </svg>
    ),
  },
];

const eye = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

/** Кнопка «Режим для слабовидящих» в шапке и панель настроек. */
export function AccessibilityPanel() {
  const tr = useTr();
  const settings = useA11y();
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  // Панель открыта только на той странице, где её открыли: переход по ссылке её закрывает.
  const open = openOn === pathname;
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // Панель — в <body> (портал): у шапки backdrop-filter, внутри неё position: fixed считался бы от шапки.
  const [place, setPlace] = useState<{ top: number; right: number } | null>(
    null,
  );
  const speechSupported = useSyncExternalStore(
    noSubscribe,
    () => "speechSynthesis" in window,
    () => true,
  );

  useEffect(() => {
    if (!open) return;
    const measure = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (rect)
        setPlace({
          top: Math.round(rect.bottom + 12),
          right: Math.max(10, Math.round(document.documentElement.clientWidth - rect.right)),
        });
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, { passive: true });
    requestAnimationFrame(() =>
      panelRef.current
        ?.querySelector<HTMLElement>("button:not(:disabled)")
        ?.focus(),
    );
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpenOn(null);
      buttonRef.current?.focus();
    };
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        !wrapRef.current?.contains(target) &&
        !panelRef.current?.contains(target)
      )
        setOpenOn(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const update = (patch: Partial<A11ySettings>) =>
    writeA11y({ ...readA11y(), ...patch });
  // Шаг считаем от сохранённого значения, а не от отрисованного: быстрые двойные нажатия не теряются.
  const zoomBy = (delta: number) => {
    const at = ZOOM_STEPS.indexOf(
      readA11y().zoom as (typeof ZOOM_STEPS)[number],
    );
    const next =
      ZOOM_STEPS[Math.min(ZOOM_STEPS.length - 1, Math.max(0, at + delta))];
    update({ zoom: next });
  };
  const step = ZOOM_STEPS.indexOf(settings.zoom as (typeof ZOOM_STEPS)[number]);
  const active = !isDefaultA11y(settings);
  const close = () => {
    setOpenOn(null);
    buttonRef.current?.focus();
  };

  return (
    <div className={css.wrap} ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className={`icon-ghost ${css.trigger}`}
        data-on={active || undefined}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={tr("Режим для слабовидящих")}
        title={tr("Режим для слабовидящих")}
        onClick={() => setOpenOn(open ? null : pathname)}
      >
        {eye}
      </button>

      {open && place
        ? createPortal(
            <div
              className={css.panel}
              ref={panelRef}
              role="dialog"
              aria-labelledby={titleId}
              style={
                {
                  "--panel-top": `${place.top}px`,
                  "--panel-right": `${place.right}px`,
                } as CSSProperties
              }
            >
              <div className={css.head}>
                <span className={css.headIcon}>{eye}</span>
                <h2 id={titleId}>{tr("Режим для слабовидящих")}</h2>
                <button
                  type="button"
                  className={css.close}
                  aria-label={tr("Закрыть")}
                  onClick={close}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="m6 6 12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>

              <div
                className={css.size}
                role="group"
                aria-label={tr("Размер шрифта")}
              >
                <button
                  type="button"
                  onClick={() => zoomBy(-1)}
                  disabled={step <= 0}
                  aria-label={tr("Уменьшить размер шрифта")}
                >
                  <b aria-hidden="true">A−</b>
                  <span aria-hidden="true">{tr("Уменьшить")}</span>
                </button>
                <output aria-live="polite">{settings.zoom}%</output>
                <button
                  type="button"
                  onClick={() => zoomBy(1)}
                  disabled={step >= ZOOM_STEPS.length - 1}
                  aria-label={tr("Увеличить размер шрифта")}
                >
                  <b aria-hidden="true">A+</b>
                  <span aria-hidden="true">{tr("Увеличить")}</span>
                </button>
              </div>

              <ul className={css.list}>
                {toggles.map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings[item.key]}
                      disabled={item.key === "speech" && !speechSupported}
                      className={css.row}
                      onClick={() =>
                        update({ [item.key]: !readA11y()[item.key] })
                      }
                    >
                      <span className={css.rowIcon}>{item.icon}</span>
                      <span className={css.rowLabel}>{tr(item.label)}</span>
                      <span className={css.switch} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>

              {settings.speech ? (
                <p className={css.hint}>
                  {tr(
                    "Нажмите на абзац или выделите текст — он прозвучит вслух. Esc — остановить.",
                  )}
                </p>
              ) : null}
              {!speechSupported ? (
                <p className={css.hint}>
                  {tr("Браузер не поддерживает озвучивание текста.")}
                </p>
              ) : null}

              <button
                type="button"
                className={css.reset}
                onClick={() => writeA11y(defaultA11y)}
                disabled={!active}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v3.7h3.7" />
                </svg>
                {tr("Сбросить настройки")}
              </button>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

const voiceLang = (lang: string) =>
  lang === "en" ? "en" : lang === "ky" ? "ky" : "ru";

/** Не озвучиваем щелчки по ссылкам, кнопкам, полям и самой панели. */
const SKIP =
  "a, button, input, select, textarea, label, summary, [role=button], [role=dialog], [contenteditable]";
const BLOCK =
  "p, h1, h2, h3, h4, h5, h6, li, td, th, dt, dd, blockquote, figcaption, caption";

/**
 * Линейка чтения и озвучивание — работают на всех страницах сайта, пока включены в панели.
 * Монтируется один раз в SiteChrome.
 */
export function AccessibilityTools() {
  const settings = useA11y();
  const lang = useLang();
  const rulerRef = useRef<HTMLDivElement>(null);

  // Линейка: светлая полоса под курсором, остальной экран слегка затемнён.
  useEffect(() => {
    if (!settings.ruler) return;
    const move = (event: PointerEvent) => {
      const ruler = rulerRef.current;
      if (!ruler) return;
      ruler.style.transform = `translateY(${event.clientY}px)`;
      ruler.hidden = false;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [settings.ruler]);

  // Озвучивание: щелчок по абзацу или выделенный текст читаются вслух голосом языка сайта.
  useEffect(() => {
    if (!settings.speech || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    let marked: Element | null = null;
    const unmark = () => {
      marked?.removeAttribute("data-a11y-reading");
      marked = null;
    };
    const speak = (text: string, element: Element | null) => {
      const clean = text.replace(/\s+/g, " ").trim().slice(0, 4000);
      if (!clean) return;
      synth.cancel();
      unmark();
      const utterance = new SpeechSynthesisUtterance(clean);
      const code = voiceLang(lang);
      const voices = synth.getVoices();
      // Кыргызского голоса в браузерах обычно нет — читаем русским.
      const voice =
        voices.find((item) => item.lang.toLowerCase().startsWith(code)) ??
        (code === "ky"
          ? voices.find((item) => item.lang.toLowerCase().startsWith("ru"))
          : undefined);
      utterance.lang = voice?.lang ?? (code === "en" ? "en-US" : "ru-RU");
      if (voice) utterance.voice = voice;
      utterance.rate = 0.95;
      utterance.onend = unmark;
      utterance.onerror = unmark;
      if (element) {
        marked = element;
        element.setAttribute("data-a11y-reading", "");
      }
      synth.speak(utterance);
    };

    const onUp = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (!target || target.closest("[role=dialog]")) return;
      const selected = window.getSelection()?.toString() ?? "";
      if (selected.trim().length > 1) {
        speak(selected, null);
        return;
      }
      if (target.closest(SKIP)) return;
      const block =
        target.closest(BLOCK) ??
        (target.children.length === 0 && target.textContent?.trim()
          ? target
          : null);
      if (block && (block.textContent?.length ?? 0) < 6000)
        speak(block.textContent ?? "", block);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      synth.cancel();
      unmark();
    };
    document.addEventListener("mouseup", onUp);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mouseup", onUp);
      document.removeEventListener("keydown", onKey);
      synth.cancel();
      unmark();
    };
  }, [settings.speech, lang]);

  return settings.ruler ? (
    <div className={css.ruler} ref={rulerRef} hidden aria-hidden="true" />
  ) : null;
}
