/**
 * Режим для слабовидящих: настройки хранятся в localStorage («kse-a11y») и применяются атрибутами на <html>
 * (стили — в globals.css). Тот же код в виде строки (a11yScript) выполняется в layout до гидратации,
 * чтобы страница сразу открывалась крупной / контрастной, без мигания.
 */
export type A11ySettings = {
  /** Масштаб текста, %: 100 — как обычно. */
  zoom: number;
  contrast: boolean;
  gray: boolean;
  invert: boolean;
  ruler: boolean;
  speech: boolean;
};

export const A11Y_KEY = "kse-a11y";
export const ZOOM_STEPS = [100, 115, 130, 150, 175] as const;

export const defaultA11y: A11ySettings = { zoom: 100, contrast: false, gray: false, invert: false, ruler: false, speech: false };

export function parseA11y(raw: string | null): A11ySettings {
  try {
    const data = raw ? (JSON.parse(raw) as Partial<A11ySettings>) : {};
    const zoom = ZOOM_STEPS.includes(data.zoom as (typeof ZOOM_STEPS)[number]) ? (data.zoom as number) : 100;
    return {
      zoom,
      contrast: data.contrast === true,
      gray: data.gray === true,
      invert: data.invert === true,
      ruler: data.ruler === true,
      speech: data.speech === true,
    };
  } catch {
    return defaultA11y;
  }
}

export const isDefaultA11y = (value: A11ySettings) =>
  (Object.keys(defaultA11y) as (keyof A11ySettings)[]).every((key) => value[key] === defaultA11y[key]);

/** Атрибуты на <html>: data-a11y-zoom (+ --a11y-zoom), data-a11y-contrast, -gray, -invert. */
export function applyA11y(value: A11ySettings) {
  const root = document.documentElement;
  const flag = (name: string, on: boolean) => (on ? root.setAttribute(name, "") : root.removeAttribute(name));
  if (value.zoom !== 100) {
    root.setAttribute("data-a11y-zoom", String(value.zoom));
    root.style.setProperty("--a11y-zoom", String(value.zoom / 100));
  } else {
    root.removeAttribute("data-a11y-zoom");
    root.style.removeProperty("--a11y-zoom");
  }
  flag("data-a11y-contrast", value.contrast);
  flag("data-a11y-gray", value.gray);
  flag("data-a11y-invert", value.invert);
}

/** Для <script> в layout: то же, что parseA11y + applyA11y, без зависимостей. */
export const a11yScript = `try{var a=JSON.parse(localStorage.getItem("${A11Y_KEY}")||"{}"),r=document.documentElement;if([115,130,150,175].indexOf(a.zoom)>=0){r.setAttribute("data-a11y-zoom",String(a.zoom));r.style.setProperty("--a11y-zoom",String(a.zoom/100))}if(a.contrast===true)r.setAttribute("data-a11y-contrast","");if(a.gray===true)r.setAttribute("data-a11y-gray","");if(a.invert===true)r.setAttribute("data-a11y-invert","")}catch(e){}`;

// Общее хранилище для кнопки в шапке и для линейки/озвучивания (useSyncExternalStore).
let cache: A11ySettings | null = null;
const listeners = new Set<() => void>();

export function readA11y(): A11ySettings {
  if (!cache) {
    try {
      cache = parseA11y(localStorage.getItem(A11Y_KEY));
    } catch {
      cache = defaultA11y;
    }
  }
  return cache;
}

export function writeA11y(next: A11ySettings) {
  cache = next;
  try {
    if (isDefaultA11y(next)) localStorage.removeItem(A11Y_KEY);
    else localStorage.setItem(A11Y_KEY, JSON.stringify(next));
  } catch {
    // Приватный режим без localStorage — настройки действуют до перезагрузки.
  }
  applyA11y(next);
  listeners.forEach((listener) => listener());
}

export function subscribeA11y(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
