import { Router } from "express";
import { prisma } from "../../db/prisma";
import { asyncHandler } from "../../middleware/error";
import { compileRules, loadTags, matchTags } from "./news-tags";

/**
 * Рекомендации к странице новости: «Похожие новости», «Читайте также» и темы для поиска.
 *
 * Похожесть — по общим тегам и общим словам заголовка (и подзаголовка открытой новости): слова приводятся к основе
 * («облигаций» и «облигации» → «облига»), служебные слова отбрасываются. Сверху — бонус за ту же компанию,
 * рубрику и вид новости. Теги своих новостей ставит редактор (нет — берутся по ключевым словам), у архива — автоматически. Свои новости сайта (из админки) идут раньше архива kse.kg: архив только дополняет
 * подборку, когда своих похожих мало.
 *
 *   GET /api/public/news/related/:slug?lang=ru → { similar, more, topics }
 * topics — теги для перехода к списку: сначала теги открытой новости, затем остальные (до 8).
 */

const STOP = new Set(
  (
    "года году годы лет этом этой этого который которая которые которых также более менее может могут были было " +
    "будет будут быть свой своих после перед между через около всех всего весь вся наш наша наши ваших ваша " +
    "сумму сумма общую общий общей сроком срок числе части рамках связи целях виде основании согласно является " +
    "состоится состоялось состоялся прошел прошла прошли прошло проведения проведении проведен проведено кроме " +
    "января февраля марта апреля мая июня июля августа сентября октября ноября декабря " +
    "январь февраль март апрель июнь июль август сентябрь октябрь ноябрь декабрь " +
    "сом сомов млн млрд тыс тысяч миллионов миллиона новости новость информация сообщает сообщение " +
    "the and for with from that this year news"
  ).split(" "),
);

const ENDINGS = ["ями", "ами", "ого", "его", "ому", "ему", "ыми", "ими", "ий", "ый", "ой", "ая", "яя", "ое", "ее", "ые", "ие", "ии", "ия", "ей", "ов", "ев", "ах", "ях", "ам", "ям", "ом", "ем", "а", "ы", "и", "е", "у", "ю", "й", "о", "я", "ь"];

/** Грубая основа слова: без окончания, не длиннее 6 букв. «Облигаций» → «облига», «торгов» → «торг». */
export function stem(word: string) {
  let value = word.toLowerCase().replace(/ё/g, "е");
  for (const ending of ENDINGS) {
    if (value.length - ending.length >= 3 && value.endsWith(ending)) {
      value = value.slice(0, -ending.length);
      break;
    }
  }
  return value.slice(0, 6);
}

/** Значимые основы текста: слова от 4 букв (аббревиатуры вроде «ГЦБ», «КФБ» — от 3), без чисел и служебных. */
export function keywords(text: string) {
  const result = new Set<string>();
  for (const raw of text.replace(/<[^>]*>/g, " ").split(/[^\p{L}\p{N}]+/u)) {
    if (!raw || /^\d+$/.test(raw)) continue;
    const isAcronym = raw.length >= 3 && raw.length <= 5 && raw === raw.toUpperCase() && /\p{L}/u.test(raw);
    if (raw.length < 4 && !isAcronym) continue;
    const lower = raw.toLowerCase().replace(/ё/g, "е");
    if (STOP.has(lower)) continue;
    result.add(isAcronym ? lower : stem(lower));
  }
  return result;
}

type Candidate = {
  slug: string;
  date: string;
  tag: string;
  kind: string;
  title: string;
  excerpt: string;
  photo: string;
  issuerSlug: string | null;
  sourceUrl: string | null;
  tags: string[];
  i18n: unknown;
};

/** «ДД.ММ.ГГГГ» или «ГГГГ-ММ-ДД» → «ГГГГ-ММ-ДД» (для сортировки и свежести). */
export function isoDate(value: string) {
  const dotted = value.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  return dotted ? `${dotted[3]}-${dotted[2]}-${dotted[1]}` : value;
}

type Facts = { words: Set<string>; tags: string[]; tag: string; kind: string; issuerSlug: string | null };

/** Похожесть новости на открытую: 0 — ничего общего. */
export function similarity(target: Facts, candidate: Facts & { own: boolean }) {
  let shared = 0;
  for (const word of candidate.words) if (target.words.has(word)) shared += 1;
  const sharedTags = candidate.tags.filter((tag) => target.tags.includes(tag)).length;
  const sameIssuer = Boolean(target.issuerSlug && target.issuerSlug === candidate.issuerSlug);
  if (!shared && !sharedTags && !sameIssuer) return 0;
  let score = shared / Math.sqrt(Math.max(1, target.words.size) * Math.max(1, candidate.words.size));
  // Общий тег — сильный признак одной темы (до двух тегов).
  score += Math.min(2, sharedTags) * 0.22;
  if (sameIssuer) score += 0.6;
  if (target.tag && target.tag.toLowerCase() === candidate.tag.toLowerCase()) score += 0.08;
  if (target.kind === candidate.kind) score += 0.05;
  if (candidate.own) score += 0.12;
  return score;
}

/** Заголовки об одном и том же: почти все значимые слова совпадают (≥ 80 %). */
export function sameHeadline(a: Set<string>, b: Set<string>) {
  if (!a.size || !b.size) return false;
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  return shared / Math.max(a.size, b.size) >= 0.8;
}

function present(item: Candidate) {
  return {
    slug: item.slug,
    date: isoDate(item.date).replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3.$2.$1"),
    tag: item.tag,
    kind: item.kind,
    title: item.title,
    excerpt: item.excerpt,
    photo: item.photo,
    // Архивная новость открывается на kse.kg, своя — у нас.
    url: item.sourceUrl ?? "",
    i18n: item.sourceUrl ? {} : item.i18n,
  };
}

const select = { slug: true, date: true, tag: true, kind: true, title: true, excerpt: true, photo: true, issuerSlug: true, sourceUrl: true, tags: true, i18n: true } as const;

export const newsRelatedRoutes = Router();

newsRelatedRoutes.get(
  "/related/:slug",
  asyncHandler(async (req, res) => {
    const slug = String(req.params.slug).slice(0, 200);
    const lang = req.query.lang === "ky" || req.query.lang === "en" ? req.query.lang : "ru";
    const [target, tagList] = await Promise.all([
      prisma.news.findFirst({ where: { slug, status: "published" }, select: { ...select, body: true } }),
      loadTags(),
    ]);
    const rules = compileRules(tagList);
    const tagView = (tags: string[]) => {
      const first = tagList.filter((tag) => tags.includes(tag.slug));
      const rest = tagList.filter((tag) => !tags.includes(tag.slug));
      return [...first, ...rest].slice(0, 8).map((tag) => ({ slug: tag.slug, label: tag.label, i18n: tag.i18n, own: tags.includes(tag.slug) }));
    };
    if (!target) {
      res.json({ similar: [], more: [], topics: tagView([]) });
      return;
    }
    // Свои новости без тегов (старые, или редактор не выбрал) — теги по ключевым словам текста.
    const tagsOf = (item: Candidate, text: string) => (item.tags.length || item.sourceUrl ? item.tags : matchTags(text, rules));
    const targetTags = tagsOf(target, `${target.title} ${target.excerpt} ${target.body}`);
    const targetWords = keywords(`${target.title} ${target.excerpt}`);
    // Для выборки из архива — самые длинные (самые содержательные) основы.
    const stems = [...targetWords].sort((a, b) => b.length - a.length).slice(0, 10);
    const none: Candidate[] = [];

    const [own, archive, sameIssuer, sameTags] = await Promise.all([
      // Свои новости сайта (их немного) — все опубликованные.
      prisma.news.findMany({ where: { sourceUrl: null, status: "published", slug: { not: slug } }, select }),
      // Архив kse.kg (~8 тыс.) — только заголовки с общими словами.
      stems.length
        ? prisma.news.findMany({
            where: {
              sourceUrl: { not: null },
              status: "published",
              lang,
              slug: { not: slug },
              OR: stems.map((word) => ({ title: { contains: word, mode: "insensitive" as const } })),
            },
            orderBy: [{ date: "desc" }, { legacyId: "desc" }],
            take: 400,
            select,
          })
        : none,
      target.issuerSlug
        ? prisma.news.findMany({
            where: { status: "published", lang, issuerSlug: target.issuerSlug, slug: { not: slug } },
            orderBy: [{ date: "desc" }],
            take: 30,
            select,
          })
        : none,
      // Архив с теми же тегами — даже если слова в заголовке другие.
      targetTags.length
        ? prisma.news.findMany({
            where: { sourceUrl: { not: null }, status: "published", lang, slug: { not: slug }, tags: { hasSome: targetTags } },
            orderBy: [{ date: "desc" }, { legacyId: "desc" }],
            take: 200,
            select,
          })
        : none,
    ]);

    const pool = new Map<string, Candidate>();
    for (const item of [...own, ...archive, ...sameIssuer, ...sameTags]) pool.set(item.slug, item);
    const now = Date.now();
    const ranked = [...pool.values()]
      .map((item) => {
        const base = similarity(
          { words: targetWords, tags: targetTags, tag: target.tag, kind: target.kind, issuerSlug: target.issuerSlug },
          {
            words: keywords(item.title),
            tags: tagsOf(item, `${item.title} ${item.excerpt}`),
            tag: item.tag,
            kind: item.kind,
            issuerSlug: item.issuerSlug,
            own: !item.sourceUrl,
          },
        );
        // При равной похожести — свежее выше (за 5 лет бонус сходит на нет).
        const time = Date.parse(isoDate(item.date));
        const fresh = Number.isNaN(time) ? 0 : Math.max(0, 1 - (now - time) / (5 * 365 * 864e5)) * 0.04;
        return { item, score: base ? base + fresh : 0 };
      })
      .filter((row) => row.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((row) => row.item);

    const byDate = (a: Candidate, b: Candidate) => isoDate(b.date).localeCompare(isoDate(a.date));
    // Одна и та же новость бывает и у нас, и в архиве kse.kg (заголовок мог чуть отличаться) — такие повторы пропускаем.
    const used = new Set<string>();
    const shown: Set<string>[] = [keywords(target.title)];
    const take = (items: Candidate[], count: number) => {
      const out: Candidate[] = [];
      for (const item of items) {
        if (out.length >= count) break;
        if (used.has(item.slug)) continue;
        const words = keywords(item.title);
        if (shown.some((other) => sameHeadline(words, other))) continue;
        used.add(item.slug);
        shown.push(words);
        out.push(item);
      }
      return out;
    };
    // Запас на случай, когда похожих мало: свежие новости той же рубрики и просто свежие.
    const [sameKind, latest] = await Promise.all([
      prisma.news.findMany({ where: { status: "published", lang, kind: target.kind, slug: { not: slug } }, orderBy: [{ date: "desc" }], take: 12, select }),
      prisma.news.findMany({ where: { status: "published", lang, kind: { not: "company" }, slug: { not: slug } }, orderBy: [{ date: "desc" }], take: 12, select }),
    ]);
    const ownByDate = [...own].sort(byDate);

    // Похожие: лучшие по похожести; не хватило — свежие той же рубрики.
    const similar = take([...ranked, ...ownByDate.filter((item) => item.kind === target.kind), ...sameKind], 4);

    // «Читайте также»: свои свежие новости (с фото — раньше), затем следующие похожие из архива, затем свежие.
    const ownFresh = [...ownByDate].sort((a, b) => Number(Boolean(b.photo)) - Number(Boolean(a.photo)));
    const more = take([...ownFresh, ...ranked, ...latest], 3);

    res.json({
      similar: similar.map(present),
      more: more.map(present),
      topics: tagView(targetTags),
    });
  }),
);
