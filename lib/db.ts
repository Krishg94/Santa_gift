import postgres from "postgres";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { createHash } from "node:crypto";
import type { Campaign, PublicWish } from "./shared";
export const env = process.env;
export const local =
  !env.DATABASE_URL && env.LOCAL_DB === "true" && !env.VERCEL;
export const hash = (v: string) => createHash("sha256").update(v).digest("hex");
export type Query = <T = Record<string, string>>(
  sql: string,
  params?: (string | number | boolean | null)[],
) => Promise<T[]>;
type DB = { q: Query; tx: <T>(f: (q: Query) => Promise<T>) => Promise<T> };
async function init(): Promise<DB> {
  if (local) {
    const pg = new PGlite(
      env.SANTA_QA === "true" ? "memory://" : ".local-preview",
    );
    if (
      !(await pg.query("select 1 from pg_tables where tablename='campaigns'"))
        .rows.length
    )
      await pg.exec(await readFile("supabase/migrations/001_core.sql", "utf8"));
    if (
      !(
        await pg.query(
          "select 1 from pg_tables where schemaname='public' and tablename='offers'",
        )
      ).rows.length
    )
      await pg.exec(
        await readFile("supabase/migrations/003_independent.sql", "utf8"),
      );
    if (
      !(
        await pg.query(
          "select 1 from information_schema.columns where table_name='wishes' and column_name='letter'",
        )
      ).rows.length
    )
      await pg.exec(
        await readFile("supabase/migrations/004_private_letters.sql", "utf8"),
      );
    const wrap =
      (db: Pick<PGlite, "query">): Query =>
      async <T>(s: string, p?: unknown[]) =>
        (await db.query<T>(s, p)).rows;
    return { q: wrap(pg), tx: (f) => pg.transaction((t) => f(wrap(t))) };
  }
  if (!env.DATABASE_URL) throw Error("Database configuration missing");
  const pg = postgres(env.DATABASE_URL, {
    ssl: "verify-full",
    prepare: false,
    max: 4,
    idle_timeout: 20,
  });
  const wrap =
    (db: Pick<typeof pg, "unsafe">): Query =>
    async (s, p) =>
      Array.from(await db.unsafe(s, p)) as never;
  return {
    q: wrap(pg),
    tx: async <T>(f: (q: Query) => Promise<T>) =>
      (await pg.begin((t) => f(wrap(t)))) as T,
  };
}
const globals = globalThis as typeof globalThis & { santaDB?: Promise<DB> };
const db = () => (globals.santaDB ??= init());
export const q: Query = async (s, p) => (await db()).q(s, p);
export async function tx<T>(f: (q: Query) => Promise<T>) {
  return (await db()).tx(f);
}
export const supa = () =>
  createClient(env.SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
export async function user() {
  const token = (await cookies()).get("santa")?.value;
  if (!token) return;
  if (local)
    return env.LOCAL_PASSWORD && token === hash("session" + env.LOCAL_PASSWORD)
      ? { id: "00000000-0000-4000-8000-000000000001", role: "admin" }
      : undefined;
  const { data } = await supa().auth.getUser(token);
  if (data.user)
    return (
      await q("select * from admin_profiles where id=$1", [data.user.id])
    )[0];
}
let nextCleanup = 0;
export async function campaign(y?: number) {
  if (Date.now() > nextCleanup) {
    await q("select expire_letters()");
    nextCleanup = Date.now() + 3600000;
  }
  return (
    await q<Campaign>(
      "select c.*,to_char(opens,'YYYY-MM-DD') opens,to_char(closes,'YYYY-MM-DD') closes from campaigns c where year=coalesce($1,(select active from site_settings))",
      [y || null],
    )
  )[0];
}
export async function report(y: number) {
  const [counts] = await q<Record<string, number>>(
    `select count(*) submitted,count(*) filter(where status between 'Shortlisted' and 'Fulfilled') shortlisted,count(*) filter(where status between 'Selected' and 'Fulfilled') selected,count(*) filter(where status='Fulfilled') fulfilled,count(*) filter(where status<'Shortlisted') pending from wishes where year=$1`,
    [y],
  );
  const wall = await q<PublicWish>(
    `select p.id,p.summary,w.status,i.story,f.created fulfilled from public_wishes p join wishes w on w.id=p.wish join publication_consents a on a.wish=w.id left join wish_fulfilments f on f.wish=w.id left join impact_stories i on i.wish=w.id where w.year=$1 and a.allowed and p.published and w.status between 'Selected' and 'Fulfilled' order by w.created desc`,
    [y],
  );
  const [row] = await q(
    "select coalesce(sum(e.amount),0) total from personal_expenses e join wishes w on w.id=e.wish where w.year=$1",
    [y],
  );
  return { counts, wall, spent: Number(row.total) };
}
export type Report = Awaited<ReturnType<typeof report>>;
