import { q, tx, campaign, env, local, supa, user, hash } from "../../lib/db";
import { wish, contact, states, policies } from "../../lib/shared";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";
const result = (message: string, more: object = {}) =>
  Response.json({ message, ...more });
const bad = (message: string) => Response.json({ message }, { status: 400 });
const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const moderated = z
  .string()
  .trim()
  .max(800)
  .refine((v) => !/@|https?:|www\.|(?:\d[\s-]*){7}/i.test(v));
export async function POST(req: Request) {
  try {
    if (
      req.headers.get("origin") !==
        (env.SITE_URL ||
          (local
            ? "http://" + req.headers.get("host")
            : new URL(req.url).origin)) ||
      Number(req.headers.get("content-length")) > 65536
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
    if (Array.from(form.values()).some((v) => typeof v !== "string"))
      return bad("Only text fields are accepted.");
    const ip =
      req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-real-ip") ||
      "local";
    const [limit] = await q(
      "insert into limits(key) values($1) on conflict(key) do update set n=limits.n+1 returning n",
      [
        hash(
          ip +
            Math.floor(Date.now() / 600000) +
            (["submit", "login", "track"].includes(op) ? op : "other"),
        ),
      ],
    );
    if (
      Number(limit.n) > (["submit", "login"].includes(op) ? 6 : 60) ||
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
                  ? " · Thank you for writing. We’re sorry we couldn’t fulfil this wish."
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
    return await tx(async (sql) => {
      await sql("select year from campaigns where year=$1 for update", [y]);
      if (op === "review") {
        const status = z.enum(states).parse(d.status),
          id = z.uuid().parse(d.id);

        const [w] = await sql(
          "select w.status,w.applicant,w.letter,p.summary,i.story from wishes w left join public_wishes p on p.wish=w.id left join impact_stories i on i.wish=w.id where w.id=$1 and w.year=$2 and w.token is not null for update of w",
          [id, y],
        );
        if (!w || (w.status === "Fulfilled" && status !== w.status))
          return bad("This record cannot be reopened.");
        if (status !== w.status) {
          if (
            status === "Contacted" &&
            (w.status !== "Shortlisted" || d.contacted !== "on")
          )
            return bad(
              "Shortlist first, then confirm you sent the private email.",
            );
          if (status === "Selected" && w.status !== "Contacted")
            return bad(
              "Contact the shortlisted applicant privately and save Contacted before selecting.",
            );
          if (status === "Fulfilled" && w.status !== "Selected")
            return bad(
              "Select the contacted applicant before marking fulfilled.",
            );
        }
        const summary = moderated.parse(d.summary || ""),
          story = status === "Fulfilled" ? moderated.parse(d.story || "") : "";
        const text = (summary + " " + story).toLowerCase();
        if (
          (w.letter && text.includes(w.letter.trim().toLowerCase())) ||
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
        if (status !== w.status)
          await sql("update wishes set status=$1 where id=$2", [status, id]);
        if (d.notes !== undefined)
          await sql("update wishes set notes=$1 where id=$2", [
            z.string().trim().max(2000).parse(d.notes),
            id,
          ]);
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
      } else if (op === "results") {
        if (d.publish === "on") {
          if (!d.confirm)
            return bad("Confirm you are ready to publish results.");
          await sql(
            "update published_results set published_at=now(),published_by=$1 where year=$2",
            [actor.id, y],
          );
        } else {
          await sql(
            "update published_results set published_at=null,published_by=null where year=$1",
            [y],
          );
        }
      } else if (op === "settings") {
        const fields = ["intro", "faq", ...Object.keys(policies)];
        await sql(
          "update campaigns set announcement=$1,opens=$2,closes=$3,content=$4::text::jsonb where year=$5",
          [
            d.announcement.slice(0, 400),

            d.opens,
            d.closes,

            JSON.stringify(
              Object.fromEntries(
                fields.map((k) => [k, z.string().max(12000).parse(d[k])]),
              ),
            ),
            y,
          ],
        );
        await sql(
          "update published_results set announcement_date=$1 where year=$2",
          [z.iso.date().parse(d.announcement_date), y],
        );
      } else if (op === "campaign") {
        const year = z.coerce.number().int().min(2026).max(2100).parse(d.year);
        await sql(
          "insert into campaigns(year,opens,closes) values($1,$2,$3) on conflict do nothing",
          [year, year + "-12-01", year + "-12-31"],
        );
        await sql(
          "insert into published_results(year,announcement_date) values($1,$2) on conflict do nothing",
          [year, year + "-12-25"],
        );
        await sql("update site_settings set active=$1", [year]);
      } else return bad("Action unavailable.");
      await sql(
        "insert into audit_logs(actor,action,target,year) values($1,$2,$3,$4)",
        [
          actor.id,
          op === "results"
            ? d.publish === "on"
              ? "Published results"
              : "Withdrew results"
            : op,
          op === "review" || op === "erase"
            ? d.id
            : op === "campaign"
              ? d.year
              : null,
          y,
        ],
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
        : "Unable to complete this request. Check your details and try again.",
    );
  }
}
