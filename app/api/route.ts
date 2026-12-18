import { q, tx, campaign, env, local, supa, user, hash } from "../../lib/db";
import {
  wish,
  contact,
  price,
  short,
  long,
  states,
  policies,
} from "../../lib/shared";
import { manage } from "../../lib/shop";
import { randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import sharp from "sharp";
import { z } from "zod";
const result = (message: string, more: object = {}) =>
  Response.json({ message, ...more });
const bad = (message: string) => Response.json({ message }, { status: 400 });
const paise = (v: string) => Math.round(Number(price.parse(v)) * 100);
const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const moderated = z
  .string()
  .trim()
  .max(800)
  .refine((v) => !/@|https?:|www\.|(?:\d[\s-]*){7}/i.test(v));
async function upload(file: File, pub = false) {
  if (!file?.size) return null;
  if (
    file.size > 3145728 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  )
    throw Error();
  const img = sharp(await file.arrayBuffer(), { limitInputPixels: 20000000 });
  if (!["jpeg", "png", "webp"].includes((await img.metadata()).format || ""))
    throw Error();
  const bytes = await img
    .rotate()
    .resize({ width: 1800, withoutEnlargement: true })
    .webp()
    .toBuffer();
  const bucket = supa().storage.from(pub ? "approved" : "evidence"),
    path = randomUUID() + ".webp";
  const { error } = await bucket.upload(path, bytes, {
    contentType: "image/webp",
  });
  if (error) throw error;
  return pub ? "/api/media?file=" + path : path;
}
export async function POST(req: Request) {
  try {
    if (
      req.headers.get("origin") !==
        (env.SITE_URL ||
          (local
            ? "http://" + req.headers.get("host")
            : new URL(req.url).origin)) ||
      Number(req.headers.get("content-length")) > 4000000
    )
      return bad("Invalid origin or request size.");
    const form = await req.formData(),
      d = Object.fromEntries(form) as Record<string, string>,
      op = d.op;
    if (
      local &&
      !/^localhost(:[0-9]+)?$|^127[.]0[.]0[.]1(:[0-9]+)?$/.test(
        req.headers.get("host") || "",
      )
    )
      return bad("Local preview only.");
    const ip =
      req.headers.get("x-vercel-forwarded-for") ||
      req.headers.get("x-real-ip") ||
      "local";
    const [limit] = await q(
      "insert into limits(key) values($1) on conflict(key) do update set n=limits.n+1 returning n",
      [
        hash(
          ip +
            Math.floor(Date.now() / 600000) +
            (["submit", "login", "track", "contact"].includes(op)
              ? op
              : "other"),
        ),
      ],
    );
    if (
      Number(limit.n) >
        (["submit", "login", "contact"].includes(op) ? 6 : 60) ||
      d.website
    )
      return bad("Please wait ten minutes before trying again.");
    const c = await campaign(),
      y = c.year;
    if (op === "submit") {
      if (today() < c.opens || today() > c.closes)
        return bad("Applications are closed.");
      const fields = { ...d };
      Reflect.deleteProperty(fields, "op");
      const a = wish.parse(fields),
        token = randomBytes(24).toString("hex");
      const id = await tx(async (sql) => {
        const [w] = await sql(
          "insert into wishes(year,applicant,email,letter,agreed_at,token,fingerprint) values($1,$2,$3,$4,now(),$5,$6) on conflict do nothing returning id",
          [
            y,
            a.name,
            a.email,
            a.letter,
            hash(token),
            hash(
              JSON.stringify([
                a.email,
                a.letter.toLowerCase().replace(/\s/g, ""),
              ]),
            ),
          ],
        );
        if (w)
          await sql(
            "insert into publication_consents(wish,allowed) values($1,false)",
            [w.id],
          );
        return w;
      });
      return id
        ? result(
            "Your wish has been received. Save this private reference now. You’ll need it and your email to track your wish.",
            { token },
          )
        : bad(
            "This wish is already on file. Use your private reference to track it.",
          );
    }
    if (op === "contact") {
      await q("insert into contact_messages(contact,message) values($1,$2)", [
        contact.parse(d.contact),
        long.parse(d.message),
      ]);
      return result("Your message has reached the organizer’s inbox.");
    }

    if (op === "track") {
      return await tx(async (sql) => {
        const [w] = await sql<{
          id: string;
          status: string;
          summary: string;
          story: string;
          allowed: boolean;
          published: boolean;
        }>(
          "select w.id,w.status,p.summary,i.story,a.allowed,p.published from wishes w join publication_consents a on a.wish=w.id left join public_wishes p on p.wish=w.id left join impact_stories i on i.wish=w.id where w.token=$1 and w.email=$2 for update of w",
          [hash(d.token.trim()), contact.parse(d.email)],
        );
        if (!w) return bad("Reference and email do not match.");
        if (d.erase === "confirm") {
          await sql("select erase_letter($1)", [w.id]);
          return result(
            "Your letter and contact details have been deleted. Your reference is no longer active.",
          );
        }
        const draft =
          w.published && ["Selected", "Fulfilled"].includes(w.status)
            ? [w.summary, w.story].filter(Boolean).join("\n\n")
            : "";
        if (d.approve && (!draft || d.approve !== hash(draft)))
          return bad("The wording changed. Check your status again.");
        if (d.approve || d.revoke)
          await sql(
            "update publication_consents set allowed=$1,created=now() where wish=$2",
            [!d.revoke, w.id],
          );
        return result(
          w.status +
            (d.revoke
              ? " · Sharing permission withdrawn."
              : d.approve
                ? " · Sharing approved."
                : w.status === "Not selected"
                  ? " · Thank you for writing. I’m sorry I can’t fulfil this wish."
                  : ""),
          {
            draft,
            version: hash(draft),
            allowed: d.revoke ? false : d.approve ? true : w.allowed,
          },
        );
      });
    }
    const jar = await cookies();
    if (op === "logout") {
      jar.delete("santa");
      return result("Signed out");
    }
    if (op === "login") {
      const token = local
        ? env.LOCAL_PASSWORD &&
          d.password === env.LOCAL_PASSWORD &&
          d.email === "admin@localhost.test"
          ? hash("session" + d.password)
          : null
        : (
            await supa().auth.signInWithPassword({
              email: d.email,
              password: d.password,
            })
          ).data.session?.access_token;
      if (!token) return bad("Sign-in failed.");
      jar.set("santa", token, {
        httpOnly: true,
        sameSite: "strict",
        secure: !local,
        maxAge: 3500,
        path: "/",
      });
      if (!(await user())) {
        jar.delete("santa");
        return bad("Administrator access required.");
      }
      return result("Signed in");
    }
    const actor = await user();
    if (!actor || (actor.role !== "admin" && op !== "review"))
      return bad("Administrator access required.");
    if (op === "file") {
      if (
        !(await q("select 1 from personal_expenses where path=$1", [d.path]))
          .length
      )
        return bad("Receipt unavailable.");
      const { data } = await supa()
        .storage.from("evidence")
        .createSignedUrl(d.path, 60);
      if (!data) throw Error();
      await q(
        "insert into audit_logs(actor,action,target,year) values($1,'file',$2,$3)",
        [actor.id, d.path, y],
      );
      return result("Private link expires in one minute.", {
        url: data.signedUrl,
      });
    }
    return await tx(async (sql) => {
      await sql("select year from campaigns where year=$1 for update", [y]);
      if (op === "review") {
        const status = z.enum(states).parse(d.status),
          id = z.uuid().parse(d.id);

        const [w] = await sql(
          "select w.status,w.applicant,p.summary,i.story from wishes w left join public_wishes p on p.wish=w.id left join impact_stories i on i.wish=w.id where w.id=$1 and w.year=$2 and w.token is not null for update of w",
          [id, y],
        );
        if (!w || (w.status === "Fulfilled" && status !== w.status))
          return bad("This record cannot be reopened.");
        const summary = moderated.parse(d.summary || ""),
          story = status === "Fulfilled" ? moderated.parse(d.story || "") : "";
        const text = (summary + " " + story).toLowerCase();
        if (
          (w.applicant &&
            text.includes(w.applicant.toLowerCase()) &&
            w.applicant.length > 1) ||
          (d.publish &&
            (!["Selected", "Fulfilled"].includes(status) ||
              !summary ||
              !d.checked))
        )
          return bad(
            "Use anonymous wording, select a result and confirm the privacy review.",
          );
        await sql("update wishes set status=$1 where id=$2", [status, id]);
        if (!d.publish || summary !== w.summary || story !== (w.story || ""))
          await sql(
            "update publication_consents set allowed=false where wish=$1",
            [id],
          );
        await sql(
          "insert into public_wishes(wish,summary,published) values($1,$2,$3) on conflict(wish) do update set summary=$2,published=$3",
          [id, summary, !!d.publish],
        );
        if (status === "Fulfilled") {
          await sql(
            "insert into wish_fulfilments(wish) values($1) on conflict do nothing",
            [id],
          );
          await sql(
            "insert into impact_stories(wish,story) values($1,$2) on conflict(wish) do update set story=$2",
            [id, story],
          );
        }
      } else if (op === "erase") {
        if (!d.confirm) return bad("Confirm deletion first.");
        await sql("select erase_letter($1)", [z.uuid().parse(d.id)]);
      } else if (op === "expense") {
        if (
          !(
            await sql(
              "select id from wishes where year=$1 and id=$2 and status between 'Selected' and 'Fulfilled'",
              [y, z.uuid().parse(d.id)],
            )
          ).length
        )
          return bad("Select an eligible wish.");
        await sql(
          "insert into personal_expenses(wish,amount,description,reference,path) values($1,$2,$3,$4,$5)",
          [
            d.id,
            paise(d.amount),
            short.parse(d.description),
            short.parse(d.reference),
            await upload(form.get("receipt") as File),
          ],
        );
      } else if (op === "settings") {
        const fields = ["intro", "faq", ...Object.keys(policies)];
        await sql(
          "update campaigns set announcement=$1,contact=$2,opens=$3,closes=$4,publish_spending=$5,content=$6::text::jsonb where year=$7",
          [
            d.announcement.slice(0, 400),
            d.organizerContact ? contact.parse(d.organizerContact) : "",
            d.opens,
            d.closes,
            !!d.publish_spending,
            JSON.stringify(
              Object.fromEntries(
                fields.map((k) => [k, z.string().max(12000).parse(d[k])]),
              ),
            ),
            y,
          ],
        );
      } else if (op === "campaign") {
        const year = z.coerce.number().int().min(2026).max(2100).parse(d.year);
        await sql(
          "insert into campaigns(year,opens,closes) values($1,$2,$3) on conflict do nothing",
          [year, year + "-12-01", year + "-12-31"],
        );
        await sql("update site_settings set active=$1", [year]);
      } else if (!(await manage(sql, op, d, form, y, upload)))
        return bad("Action unavailable.");
      await sql(
        "insert into audit_logs(actor,action,target,year) values($1,$2,$3,$4)",
        [actor.id, op, d.reference || d.id || d.year || null, y],
      );
      return result("Saved.");
    });
  } catch (e) {
    return bad(
      e instanceof z.ZodError
        ? "Check " +
            (e.issues[0].path.join(".") || "the form") +
            " • " +
            e.issues[0].message
        : "Unable to complete this request. Check configuration, file size and duplicate references.",
    );
  }
}
