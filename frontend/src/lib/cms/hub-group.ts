/**
 * Группа карточек раздела («Карточки разделов» в админке) по адресу раздела из строки навигации шапки:
 * /about → hub-about, /statistics → hub-statistics, /gcb/invest → hub-gcb-invest.
 * Одна функция и для админки, и для страниц сайта — чтобы группа совпадала.
 */
export function hubGroupFor(href: string) {
  const path = href.trim().replace(/^\/+|\/+$/g, "").replace(/\//g, "-");
  return path ? `hub-${path}` : "";
}

/**
 * Свой раздел сайта со страницей, где можно показать карточки: не внешняя ссылка, не главная и не учебный центр
 * (/education перенаправляет на отдельный сайт учебного центра — карточки там никто не увидит).
 */
export function hasHubPage(href: string) {
  const value = href.trim();
  if (!value.startsWith("/") || value.startsWith("//") || value === "/") return false;
  return value !== "/education" && !value.startsWith("/education/");
}
