import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { createHash } from "node:crypto";
import type { Campaign, PublicWish } from "./shared";
export const env = process.env;
export const local =
  process.env.SANTA_BUILD_LOCAL === "yes" &&
  !env.DATABASE_URL &&
  env.LOCAL_DB === "true";
export const hash = (v: string) => createHash("sha256").update(v).digest("hex");
export type Query = <T = Record<string, string>>(
  sql: string,
  params?: (string | number | boolean | null)[],
) => Promise<T[]>;
export type DB = {
  q: Query;
  tx: <T>(f: (q: Query) => Promise<T>) => Promise<T>;
};

const globals = globalThis as typeof globalThis & { santaDB?: Promise<DB> };
async function run<T>(work: (db: DB) => Promise<T>) {
  if (process.env.SANTA_BUILD_LOCAL === "yes" && local) {
    const { openLocal } = await import("./local-db");
    return work(await (globals.santaDB ??= openLocal()));
  }
  if (!env.DATABASE_URL) throw Error("Missing database configuration");
  // Never reuse a TCP socket across Worker requests.
  const pg = postgres(env.DATABASE_URL, {
    ssl: "verify-full",
    prepare: false,
    max: 1,
    fetch_types: false,
    connect_timeout: 10,
  });
  const wrap =
    (db: Pick<typeof pg, "unsafe">): Query =>
    async <T>(s: string, p?: (string | number | boolean | null)[]) =>
      Array.from(await db.unsafe(s, p)) as T[];
  try {
    return await work({
      q: wrap(pg),
      tx: async <R>(f: (q: Query) => Promise<R>) =>
        (await pg.begin((t) => f(wrap(t)))) as R,
    });
  } finally {
    await pg.end({ timeout: 1 });
  }
}
export const q: Query = async <T>(
  s: string,
  p?: (string | number | boolean | null)[],
) => run((db) => db.q<T>(s, p));
export async function tx<T>(f: (sql: Query) => Promise<T>) {
  return run((db) => db.tx(f));
}
export const supa = () =>
  createClient(env.SUPABASE_URL!, env.SUPABASE_PUBLISHABLE_KEY!, {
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
      "select c.*,to_char(r.announcement_date,'YYYY-MM-DD') announcement_date,r.published_at,to_char(opens,'YYYY-MM-DD') opens,to_char(closes,'YYYY-MM-DD') closes from campaigns c join published_results r using(year) where year=coalesce($1,(select active from site_settings))",
      [y || null],
    )
  )[0];
}
export async function report(y: number, page: string, current = 1) {
  const [counts] = await q<Record<string, number>>(
    `select count(*) submitted,count(*) filter(where status in ('Shortlisted','Contacted')) shortlisted,count(*) filter(where status between 'Selected' and 'Fulfilled') selected,count(*) filter(where status='Fulfilled') fulfilled,count(*) filter(where status<'Shortlisted') pending from wishes where year=$1`,
    [y],
  );
  const wall =
    page === "admin"
      ? []
      : await q<PublicWish>(
          `select p.id,p.summary,to_char(w.created at time zone 'Asia/Kolkata','FMMonth YYYY') submitted_month,case when $2 and r.published_at is not null then w.status end status,case when $2 and r.published_at is not null then i.story end story from public_wishes p join wishes w on w.id=p.wish join publication_consents a on a.wish=w.id join published_results r on r.year=w.year left join impact_stories i on i.wish=w.id where w.year=$1 and a.allowed and p.published and w.status between 'Selected' and 'Fulfilled' order by w.created desc,p.id desc limit $3 offset $4`,
          [y, page === "results", page === "" ? 3 : 10, (current - 1) * 9],
        );
  return { counts, wall: wall.slice(0, 9), more: wall.length > 9, current };
}
export type Report = Awaited<ReturnType<typeof report>>;
