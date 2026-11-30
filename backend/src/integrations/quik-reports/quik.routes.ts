import { Router } from "express";
import { asyncHandler } from "../../middleware/error";
import { requireSession } from "../../modules/auth/auth.service";
import { quikSyncStatus, readQuikAuctions, syncQuikAuctions } from "./quik.auctions";

/** Публично: последний снимок результатов аукционов ГЦБ из QUIK Reports. */
export const publicQuikRoutes = Router();

publicQuikRoutes.get(
  "/auctions",
  asyncHandler(async (_req, res) => {
    const snapshot = await readQuikAuctions();
    if (!snapshot) {
      res.status(404).json({ error: "Данных из QUIK ещё нет" });
      return;
    }
    res.json(snapshot);
  }),
);

/** Админка: состояние синхронизации и запуск вручную. */
export const adminQuikRoutes = Router();

adminQuikRoutes.get(
  "/status",
  asyncHandler(async (req, res) => {
    await requireSession(req);
    const snapshot = await readQuikAuctions();
    res.json({
      ...quikSyncStatus(),
      fetchedAt: snapshot?.fetchedAt ?? null,
      checkedAt: snapshot?.checkedAt ?? null,
      error: snapshot?.error ?? null,
      rows: snapshot?.data.rows.length ?? 0,
    });
  }),
);

adminQuikRoutes.post(
  "/sync",
  asyncHandler(async (req, res) => {
    await requireSession(req);
    res.json(await syncQuikAuctions());
  }),
);
