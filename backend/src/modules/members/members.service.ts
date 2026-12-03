import { z } from "zod";
import { prisma } from "../../db/prisma";
import { insertAudit } from "../../db/repositories/cms.repository";
import { AppError } from "../../middleware/error";
import type { AdminSession } from "../../../../shared/cms";

/**
 * Участники торгов в админке: добавить, изменить, скрыть, удалить. Хранятся в business_catalog (group = Members),
 * контакты — текстом с подписями («Адрес:», «Телефон:», «E-mail:», «Сайт:»), как у записей, перенесённых со старого
 * сайта: так их одинаково показывает сайт (memberRow) и разбирает на поля форма админки.
 */

const lines = (max: number) =>
  z
    .string()
    .max(max)
    .transform((value) =>
      value
        .split(/\r?\n/)
        .map((line) => line.replace(/[<>]/g, "").trim())
        .filter(Boolean)
        .join("\n"),
    );

export const memberSchema = z.object({
  name: z.string({ error: "Укажите название" }).trim().min(2, "Укажите название компании").max(300),
  address: lines(1000).default(""),
  phones: lines(1000).default(""),
  emails: lines(500)
    .default("")
    .refine((value) => value.split("\n").every((email) => !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)), "E-mail: адрес вида name@company.kg (по одному в строке)"),
  site: z
    .string()
    .trim()
    .max(300)
    .default("")
    .refine((value) => !value || /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(value), "Сайт: адрес вида www.company.kg"),
  extra: lines(2000).default(""),
  suspended: z.boolean().default(false),
  /** Основание приостановки: «Приказом № … от …». */
  suspendedNote: z.string().trim().max(300).default(""),
  logo: z
    .string()
    .trim()
    .max(300)
    .default("")
    .refine((value) => !value || /^\/uploads\/[\w-]+\.(?:png|jpe?g|webp|gif)$/i.test(value), "Логотип: загрузите картинку PNG, JPG, WEBP или GIF"),
  published: z.boolean().default(true),
});
export type MemberInput = z.infer<typeof memberSchema>;

/** Поля формы → описание с подписями (то, что хранит business_catalog.description). */
export function composeDescription(input: MemberInput) {
  const parts: string[] = [];
  if (input.address) parts.push(`Адрес:\n${input.address}`);
  if (input.phones) parts.push(`${input.phones.includes("\n") ? "Телефоны" : "Телефон"}:\n${input.phones}`);
  for (const email of input.emails.split("\n").filter(Boolean)) parts.push(`E-mail: ${email}`);
  if (input.site) parts.push(`Сайт: ${input.site}`);
  if (input.extra) parts.push(input.extra);
  return parts.join("\n");
}

function composeTitle(input: MemberInput) {
  return input.suspended ? `Доступ к торгам приостановлен ${input.suspendedNote}`.trim() : "";
}

export async function listMembersForAdmin() {
  return prisma.catalogEntry.findMany({
    where: { group: "Members" },
    orderBy: { name: "asc" },
    select: { id: true, name: true, title: true, description: true, status: true, logo: true },
  });
}

export async function createMember(session: AdminSession, input: MemberInput) {
  const row = await prisma.catalogEntry.create({
    data: {
      id: crypto.randomUUID(),
      group: "Members",
      name: input.name,
      title: composeTitle(input),
      description: composeDescription(input),
      status: input.published ? "published" : "draft",
      logo: input.logo,
      date: new Date(),
    },
  });
  await insertAudit({ action: "create", entity: "members", detail: input.name, actor: session.email });
  return row;
}

export async function updateMember(session: AdminSession, id: string, input: MemberInput) {
  const existing = await prisma.catalogEntry.findFirst({ where: { id, group: "Members" } });
  if (!existing) throw new AppError("Участник не найден — обновите страницу", 404);
  const row = await prisma.catalogEntry.update({
    where: { id },
    data: {
      name: input.name,
      title: composeTitle(input),
      description: composeDescription(input),
      status: input.published ? "published" : "draft",
      logo: input.logo,
    },
  });
  await insertAudit({ action: "update", entity: "members", detail: input.name, actor: session.email });
  return row;
}

export async function deleteMember(session: AdminSession, id: string) {
  const existing = await prisma.catalogEntry.findFirst({ where: { id, group: "Members" } });
  if (!existing) throw new AppError("Участник не найден — обновите страницу", 404);
  await prisma.catalogEntry.delete({ where: { id } });
  await insertAudit({ action: "delete", entity: "members", detail: existing.name, actor: session.email });
}
