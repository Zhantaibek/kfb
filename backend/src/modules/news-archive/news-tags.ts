import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../db/prisma";
import { insertAudit } from "../../db/repositories/cms.repository";
import { AppError, asyncHandler } from "../../middleware/error";
import { validateBody } from "../../middleware/validate";
import { requireSession } from "../auth/auth.service";

/**
 * Теги новостей: фиксированный список (админка «Теги новостей»).
 *
 * Свои новости сайта теги получают от редактора (форма новости подсказывает подходящие). Архив kse.kg (~8 тыс.
 * заголовков) размечается сам — по ключевым словам тегов; разметка архива пересчитывается после каждого
 * изменения списка тегов.
 *
 *   GET  /api/public/news/tags           → [{ slug, label, i18n }]
 *   GET  /api/admin/news-tags            → { rows: [{ slug, label, keywords, i18n, order, own, archive }] }
 *   POST /api/admin/news-tags, PUT/DELETE /api/admin/news-tags/:slug
 */

export type TagRule = { slug: string; keywords: string };

/** «облигац, бонд\nГКО» → ["облигац", "бонд", "гко"]. */
export function keywordList(keywords: string) {
  return keywords
    .split(/[,;\n]+/)
    .map((word) => word.trim().toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " "))
    .filter((word) => word.length >= 2);
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Правила тегов → проверка текста: ключевое слово должно стоять в начале слова («гко» не найдётся в «легко»). */
export function compileRules(rules: TagRule[]) {
  return rules
    .map((rule) => {
      const words = keywordList(rule.keywords);
      if (!words.length) return null;
      return { slug: rule.slug, re: new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${words.map(escapeRegExp).join("|")})`, "u") };
    })
    .filter((rule): rule is { slug: string; re: RegExp } => rule !== null);
}

/** Теги текста по ключевым словам (в порядке списка тегов). */
export function matchTags(text: string, compiled: ReturnType<typeof compileRules>) {
  const normalized = text.replace(/<[^>]*>/g, " ").toLowerCase().replace(/ё/g, "е");
  return compiled.filter((rule) => rule.re.test(normalized)).map((rule) => rule.slug);
}

export async function loadTags() {
  return prisma.newsTag.findMany({ orderBy: [{ order: "asc" }, { label: "asc" }] });
}

/**
 * Пересчитать теги архива kse.kg по текущим ключевым словам. Пишутся только изменившиеся записи —
 * пачками по одинаковому набору тегов.
 */
export async function retagArchive() {
  const compiled = compileRules(await loadTags());
  const rows = await prisma.news.findMany({ where: { sourceUrl: { not: null } }, select: { id: true, title: true, tags: true } });
  const groups = new Map<string, { tags: string[]; ids: string[] }>();
  for (const row of rows) {
    const tags = matchTags(row.title, compiled);
    const key = tags.join(",");
    if (key === row.tags.join(",")) continue;
    const group = groups.get(key) ?? { tags, ids: [] };
    group.ids.push(row.id);
    groups.set(key, group);
  }
  let changed = 0;
  for (const group of groups.values()) {
    for (let i = 0; i < group.ids.length; i += 1000) {
      const ids = group.ids.slice(i, i + 1000);
      await prisma.news.updateMany({ where: { id: { in: ids } }, data: { tags: group.tags } });
      changed += ids.length;
    }
  }
  return { total: rows.length, changed };
}

/** Латиница для адреса: «Устойчивое развитие» → «ustojchivoe-razvitie». */
const TRANSLIT: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "j", к: "k", л: "l", м: "m", н: "n",
  о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "c", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "",
  э: "e", ю: "yu", я: "ya", ө: "o", ү: "u", ң: "n",
};
export function tagSlug(label: string) {
  return (
    label
      .toLowerCase()
      .split("")
      .map((char) => TRANSLIT[char] ?? char)
      .join("")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "tag"
  );
}

const localeLabel = z.object({ label: z.string().trim().max(60, "Перевод тега — до 60 символов").optional() }).optional();

export const tagSchema = z.object({
  label: z.string({ error: "Укажите название тега" }).trim().min(2, "Укажите название тега").max(60, "Название тега — до 60 символов"),
  keywords: z.string().max(2000, "Ключевых слов слишком много").default(""),
  order: z.coerce.number().int().min(0).max(10_000).default(0),
  i18n: z.object({ ky: localeLabel, en: localeLabel }).default({}),
});
export type TagInput = z.infer<typeof tagSchema>;

/** i18n без пустых переводов: { ky: { label } } только если перевод есть. */
function cleanI18n(i18n: TagInput["i18n"]) {
  const out: Record<string, { label: string }> = {};
  for (const lang of ["ky", "en"] as const) {
    const label = i18n[lang]?.label?.trim();
    if (label) out[lang] = { label };
  }
  return out;
}

function duplicate(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export const newsTagsPublicRoutes = Router();

newsTagsPublicRoutes.get(
  "/tags",
  asyncHandler(async (_req, res) => {
    res.json((await loadTags()).map((tag) => ({ slug: tag.slug, label: tag.label, i18n: tag.i18n })));
  }),
);

export const adminNewsTagsRoutes = Router();

adminNewsTagsRoutes.get(
  "/",
  asyncHandler(async (req, res) => {
    await requireSession(req);
    const [tags, counts] = await Promise.all([
      loadTags(),
      prisma.$queryRaw<{ slug: string; own: bigint; archive: bigint }[]>`
        SELECT t AS slug,
               COUNT(*) FILTER (WHERE source_url IS NULL) AS own,
               COUNT(*) FILTER (WHERE source_url IS NOT NULL) AS archive
        FROM news, UNNEST(tags) AS t
        GROUP BY t`,
    ]);
    const bySlug = new Map(counts.map((row) => [row.slug, row]));
    res.json({
      rows: tags.map((tag) => ({
        slug: tag.slug,
        label: tag.label,
        keywords: tag.keywords,
        i18n: tag.i18n,
        order: tag.order,
        own: Number(bySlug.get(tag.slug)?.own ?? 0),
        archive: Number(bySlug.get(tag.slug)?.archive ?? 0),
      })),
    });
  }),
);

adminNewsTagsRoutes.post(
  "/",
  validateBody(tagSchema),
  asyncHandler(async (req, res) => {
    const session = await requireSession(req);
    const input = req.body as TagInput;
    // Адрес тега потом не меняется; занят — добавляем номер.
    const base = tagSlug(input.label);
    let slug = base;
    for (let n = 2; await prisma.newsTag.findUnique({ where: { slug } }); n += 1) slug = `${base}-${n}`;
    try {
      await prisma.newsTag.create({ data: { slug, label: input.label, keywords: input.keywords.trim(), order: input.order, i18n: cleanI18n(input.i18n) } });
    } catch (error) {
      if (duplicate(error)) throw new AppError(`Тег «${input.label}» уже есть`, 409);
      throw error;
    }
    await insertAudit({ action: "create", entity: "news-tags", detail: input.label, actor: session.email });
    res.json({ slug, ...(await retagArchive()) });
  }),
);

adminNewsTagsRoutes.put(
  "/:slug",
  validateBody(tagSchema),
  asyncHandler(async (req, res) => {
    const session = await requireSession(req);
    const slug = String(req.params.slug);
    const input = req.body as TagInput;
    if (!(await prisma.newsTag.findUnique({ where: { slug } }))) throw new AppError("Тег не найден — обновите страницу", 404);
    try {
      await prisma.newsTag.update({ where: { slug }, data: { label: input.label, keywords: input.keywords.trim(), order: input.order, i18n: cleanI18n(input.i18n) } });
    } catch (error) {
      if (duplicate(error)) throw new AppError(`Тег «${input.label}» уже есть`, 409);
      throw error;
    }
    await insertAudit({ action: "update", entity: "news-tags", detail: input.label, actor: session.email });
    res.json({ slug, ...(await retagArchive()) });
  }),
);

adminNewsTagsRoutes.delete(
  "/:slug",
  asyncHandler(async (req, res) => {
    const session = await requireSession(req);
    const slug = String(req.params.slug);
    const tag = await prisma.newsTag.findUnique({ where: { slug } });
    if (!tag) throw new AppError("Тег не найден — обновите страницу", 404);
    await prisma.$transaction([
      prisma.newsTag.delete({ where: { slug } }),
      // Тег снимается со всех новостей (и своих, и архива).
      prisma.$executeRaw`UPDATE news SET tags = array_remove(tags, ${slug}) WHERE ${slug} = ANY(tags)`,
    ]);
    await insertAudit({ action: "delete", entity: "news-tags", detail: tag.label, actor: session.email });
    res.json({ ok: true });
  }),
);
