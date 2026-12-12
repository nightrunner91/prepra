import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

type Database = NodePgDatabase<typeof schema>;

interface DbCache {
  pool?: Pool;
  db?: Database;
}

// В dev-режиме модуль может перезагружаться, поэтому пул храним глобально.
const globalCache = globalThis as typeof globalThis & {
  __prepraDb?: DbCache;
};

const cache = (globalCache.__prepraDb ??= {});

export function hasDatabaseUrl(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

/**
 * Создаёт пул и drizzle-клиент при первом обращении. Импорт модуля
 * не требует DATABASE_URL: `astro build` и тесты работают без базы.
 */
export function getDb(): Database {
  if (cache.db) return cache.db;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set");
  }

  const pool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

  // Без обработчика ошибка простаивающего клиента роняет процесс.
  pool.on("error", (error) => {
    console.error("[db] idle client error:", error.message);
  });

  cache.pool = pool;
  cache.db = drizzle(pool, { schema });
  return cache.db;
}

/**
 * Ленивый прокси: любое обращение к клиенту инициализирует пул.
 * Нужен Better Auth, который принимает готовый объект базы при конфиге.
 */
export const db = new Proxy({} as Database, {
  get(_target, property) {
    const real = getDb() as unknown as Record<PropertyKey, unknown>;
    const value = real[property];
    return typeof value === "function" ? value.bind(real) : value;
  },
  has(_target, property) {
    return property in (getDb() as object);
  },
});

export async function closeDb(): Promise<void> {
  await cache.pool?.end();
  cache.pool = undefined;
  cache.db = undefined;
}

export { schema };
