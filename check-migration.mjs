import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const db = new PGlite();
const apply = async (file) =>
  db.exec(
    await readFile(
      (file.startsWith("005") ? "supabase/migrations/" : "supabase/history/") +
        file +
        ".sql",
      "utf8",
    ),
  );
try {
  await apply("001_core");
  await apply("003_independent");
  await db.exec(`update campaigns set closes=current_date+100,opens=current_date-1;
insert into wishes(year,data,token,fingerprint,status)
select 2026,'{"name":"Legacy","contact":"test@example.org","need":"Letter","city":"Delete","terms":"on"}',gen_random_uuid()::text,gen_random_uuid()::text,s from unnest(enum_range(null::wish_state)) s;
insert into wish_documents(wish,path) select id,'retired.webp' from wishes limit 1;
insert into publication_consents(wish,allowed) select id,true from wishes;
insert into public_wishes(wish,summary,published) select id,'old',true from wishes;`);
  await apply("004_private_letters");
  await db.exec(
    "create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key); insert into brands(name) values('Legacy fixture'); insert into commercial_revenue(brand_name,year,amount,description) values('Legacy fixture',2026,100,'Test fixture');",
  );
  await apply("005_launch");
  await apply("005_launch");
  const rows = async (s) => (await db.query(s)).rows;
  assert.equal((await rows("select * from santa_archive.brands")).length, 1);
  assert.equal((await rows("select * from santa_archive.revenue_004")).length, 1);
  await assert.rejects(rows("insert into admin_profiles values(gen_random_uuid(),'admin')"),/foreign key/);
  assert.equal(
    (
      await rows(
        "select * from pg_tables where schemaname='public' and (not rowsecurity or tablename in ('offers','brands','personal_expenses'))",
      )
    ).length,
    0,
  );
  assert.equal(
    (
      await rows(
        "select * from published_results where published_at is not null",
      )
    ).length,
    0,
  );
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    await assert.rejects(rows("select email from wishes"), /permission denied/);
    await assert.rejects(rows("select expire_letters()"), /permission denied/);
    await db.exec("reset role");
  }
  const wishes = await rows("select * from wishes");
  assert.equal(wishes.length, 10);
  assert.equal(new Set(wishes.map((w) => w.status)).size, 7);
  assert(
    wishes.every(
      (w) =>
        w.letter === "Letter" &&
        w.email === "test@example.org" &&
        !("data" in w),
    ),
  );
  assert.equal(
    (await rows("select * from publication_consents where allowed")).length,
    0,
  );
  assert.equal(
    (await rows("select * from santa_archive.retired_letter_objects")).length,
    1,
  );
  await db.exec(
    "update campaigns set opens=current_date-100,closes=current_date-95;select expire_letters()",
  );
  assert.equal(
    (
      await rows(
        "select * from wishes where applicant is not null or token is not null or email is not null or letter is not null",
      )
    ).length,
    0,
  );
  assert.equal((await rows("select * from public_wishes")).length, 0);
  assert.equal((await rows("select * from wishes")).length, 10);
  console.log("Migration, expiration and anonymous outcome checks passed.");
} finally {
  await db.close();
}
