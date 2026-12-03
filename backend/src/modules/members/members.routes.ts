import { Router } from "express";
import { prisma } from "../../db/prisma";
import { asyncHandler } from "../../middleware/error";
import { validateBody } from "../../middleware/validate";
import { requireSession } from "../auth/auth.service";
import { createMember, deleteMember, listMembersForAdmin, memberSchema, updateMember } from "./members.service";

/**
 * Участники торгов (брокеры и дилеры) — из нашей базы: business_catalog, group = Members
 * (перенесено из бэкапа старого сайта, scripts/import-legacy-members.ts).
 *
 *   GET /api/public/members → { rows: [{ name, details, suspended, logo }] }
 *   Админка: GET/POST /api/admin/members, PUT/DELETE /api/admin/members/:id (см. members.service.ts).
 * details — адрес и контакты обычным текстом (строки через \n), suspended — пометка «Доступ к торгам приостановлен …».
 */
export const membersRoutes = Router();

const SUSPENDED = /Доступ к торгам приостановлен[^\n]*/i;

const ENTITIES: Record<string, string> = { nbsp: " ", laquo: "«", raquo: "»", quot: '"', amp: "&", lt: "<", gt: ">", ndash: "–", mdash: "—", apos: "'" };

/** HTML-описание старого сайта → текст: абзацы и <br> — переносы строк, сущности раскрыты, пустые строки убраны. */
export function descriptionText(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m)
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

/** Пометка о приостановке бывает в заголовке («… - (Доступ к торгам приостановлен Приказом …)») или в описании. */
export function memberRow(name: string, title: string, description: string) {
  const text = descriptionText(description);
  const suspended = (title.match(SUSPENDED)?.[0] ?? text.match(SUSPENDED)?.[0] ?? "").replace(/[\s)]+$/, "").trim();
  const details = text
    .replace(SUSPENDED, "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
  return { name, details, suspended };
}

membersRoutes.get(
  "/",
  asyncHandler(async (_req, res) => {
    const rows = await prisma.catalogEntry.findMany({ where: { group: "Members", status: "published" }, orderBy: { name: "asc" } });
    res.json({ rows: rows.map((row) => ({ ...memberRow(row.name, row.title, row.description), logo: row.logo })) });
  }),
);

/** Админка: все участники (и скрытые) — с id, статусом и логотипом; добавление, изменение, удаление. */
export const adminMembersRoutes = Router();

adminMembersRoutes.get(
  "/",
  asyncHandler(async (req, res) => {
    await requireSession(req);
    const rows = await listMembersForAdmin();
    res.json({
      rows: rows.map((row) => ({ id: row.id, ...memberRow(row.name, row.title, row.description), logo: row.logo, published: row.status === "published" })),
    });
  }),
);

adminMembersRoutes.post(
  "/",
  validateBody(memberSchema),
  asyncHandler(async (req, res) => {
    const row = await createMember(await requireSession(req), req.body);
    res.json({ id: row.id });
  }),
);

adminMembersRoutes.put(
  "/:id",
  validateBody(memberSchema),
  asyncHandler(async (req, res) => {
    const row = await updateMember(await requireSession(req), String(req.params.id), req.body);
    res.json({ id: row.id });
  }),
);

adminMembersRoutes.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await deleteMember(await requireSession(req), String(req.params.id));
    res.json({ ok: true });
  }),
);
