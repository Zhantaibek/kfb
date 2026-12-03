type Css = Readonly<Record<string, string>>;

/**
 * Склеивает общий CSS-модуль (full-base.module.css) с модулем варианта: у каждого класса оба имени,
 * поэтому вариант дополняет или переопределяет общее оформление, не повторяя его.
 */
export function mergeCss(base: Css, ...layers: Css[]): Css {
  const out: Record<string, string> = { ...base };
  for (const own of layers) for (const [key, value] of Object.entries(own)) out[key] = out[key] ? `${out[key]} ${value}` : value;
  return out;
}
