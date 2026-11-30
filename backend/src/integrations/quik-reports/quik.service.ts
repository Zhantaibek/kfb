import pg from "pg";
import { readOnlyProblem as baseReadOnlyProblem } from "../oracle/oracle.service";
import { quikConfig, quikConfigured } from "./quik.config";

/**
 * Запросы к базе QUIK Reports (PostgreSQL). SQL — только из кода, значения — параметрами $1, $2…,
 * поэтому инъекции исключены. Пароль не попадает ни в логи, ни в тексты ошибок.
 *
 * ТОЛЬКО ЧТЕНИЕ. Мост не может изменить данные — защита в два слоя, как у моста к Oracle:
 *  1. Текст запроса: ровно один SELECT без «;» и комментариев, без слов, которыми что-то меняют или запускают
 *     (общий список из oracle.service.ts + COPY, DO, CALL, pg_-функции записи и т. п.).
 *  2. Транзакция BEGIN READ ONLY — PostgreSQL сам отклонит любую запись; в конце всегда ROLLBACK.
 */

export type QuikRow = Record<string, unknown>;

export class QuikReportsError extends Error {}

const PG_FORBIDDEN =
  /\b(copy|do|call|vacuum|analyze|cluster|reindex|refresh|listen|notify|set|reset|discard|prepare|deallocate|into|pg_sleep|pg_terminate_backend|pg_cancel_backend|pg_read_file|pg_read_binary_file|pg_ls_dir|lo_import|lo_export|dblink\w*|set_config)\b/i;

/** Почему запрос не только для чтения; null — запрос допустим. */
export function readOnlyProblem(query: string): string | null {
  const base = baseReadOnlyProblem(query);
  if (base) return base;
  // Имена в двойных кавычках ("Params", "ClassCode") — идентификаторы, слова в них не проверяем.
  const bare = query.replace(/'(?:[^']|'')*'/g, " STR ").replace(/"(?:[^"]|"")*"/g, " ID ");
  const word = bare.match(PG_FORBIDDEN);
  return word ? `запрещённое слово в запросе: ${word[1].toUpperCase()}` : null;
}

/** Короткая причина ошибки без стека и без учётных данных. */
export function quikErrorMessage(error: unknown) {
  const text = error instanceof Error ? error.message : String(error);
  const clean = quikConfig.password ? text.split(quikConfig.password).join("***") : text;
  return clean.replace(/\s+/g, " ").trim().slice(0, 300) || "неизвестная ошибка";
}

let pool: pg.Pool | null = null;

function getPool() {
  pool ??= new pg.Pool({
    host: quikConfig.host,
    port: quikConfig.port,
    database: quikConfig.database,
    user: quikConfig.user,
    password: quikConfig.password,
    max: 2,
    idleTimeoutMillis: 60_000,
    connectionTimeoutMillis: 20_000,
    statement_timeout: quikConfig.timeoutMs,
    application_name: "kse-site-bridge",
  });
  // Обрыв простаивающего соединения не должен ронять бэкенд.
  pool.on("error", () => undefined);
  return pool;
}

/** Один SELECT; параметры — $1, $2… */
export async function queryReports(query: string, params: (string | number | null)[] = []): Promise<QuikRow[]> {
  const problem = readOnlyProblem(query);
  if (problem) throw new QuikReportsError(`Только чтение: ${problem}`);
  if (!quikConfigured()) throw new QuikReportsError("QUIK Reports не настроен: нет POSTGRES_QUIK_HOST / DATABASE / USER в .env");

  let client: pg.PoolClient | null = null;
  try {
    client = await getPool().connect();
    await client.query("BEGIN READ ONLY");
    const result = await client.query(query, params);
    return result.rows as QuikRow[];
  } catch (error) {
    throw new QuikReportsError(quikErrorMessage(error));
  } finally {
    // Всегда откат: даже если бы запрос что-то изменил, изменение не сохранится.
    await client?.query("ROLLBACK").catch(() => undefined);
    client?.release();
  }
}

/** Закрыть соединения (для разовых скриптов). */
export async function closeReports() {
  const current = pool;
  pool = null;
  await current?.end();
}
