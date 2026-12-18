import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import type { DB, Query } from "./db";
export async function openLocal(): Promise<DB> {
  const pg = new PGlite(
    process.env.SANTA_QA === "true" ? "memory://" : ".local-preview",
  );
  if (
    !(
      await pg.query(
        "select 1 from pg_tables where schemaname='public' and tablename='published_results'",
      )
    ).rows.length
  )
    await pg.exec(await readFile("supabase/migrations/005_launch.sql", "utf8"));
  const wrap =
    (db: Pick<PGlite, "query">): Query =>
    async <T>(s: string, p?: unknown[]) =>
      (await db.query<T>(s, p)).rows;
  return { q: wrap(pg), tx: (f) => pg.transaction((t) => f(wrap(t))) };
}
