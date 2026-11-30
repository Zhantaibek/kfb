import "../../config";

/**
 * Настройки моста к базе QUIK Reports (PostgreSQL). Имена переменных — как в проекте QuikReports, чтобы настройки
 * совпадали. Значения — из .env:
 *   POSTGRES_QUIK_HOST, POSTGRES_QUIK_PORT (5432), POSTGRES_QUIK_DATABASE, POSTGRES_QUIK_USER, POSTGRES_QUIK_PASSWORD;
 *   QUIK_SYNC=off          — выключить синхронизацию (по умолчанию включена, если подключение задано);
 *   QUIK_SYNC_MINUTES      — период опроса, минут (по умолчанию 15).
 *
 * Мост только читает: логину в PostgreSQL достаточно права SELECT.
 */
export const quikConfig = {
  enabled: process.env.QUIK_SYNC !== "off",
  intervalMs: Math.max(1, Number(process.env.QUIK_SYNC_MINUTES ?? 15)) * 60 * 1000,
  host: process.env.POSTGRES_QUIK_HOST?.trim() ?? "",
  port: Number(process.env.POSTGRES_QUIK_PORT ?? 5432) || 5432,
  database: process.env.POSTGRES_QUIK_DATABASE?.trim() ?? "",
  user: process.env.POSTGRES_QUIK_USER?.trim() ?? "",
  password: process.env.POSTGRES_QUIK_PASSWORD ?? "",
  /** Запрос дольше минуты считаем зависшим. */
  timeoutMs: 60_000,
};

export function quikConfigured() {
  return Boolean(quikConfig.host && quikConfig.database && quikConfig.user);
}
