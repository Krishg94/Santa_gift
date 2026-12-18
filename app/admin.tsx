import { q, user, type Report } from "../lib/db";
import { type Campaign, states, date, money } from "../lib/shared";
import { drafts, faq, intro } from "../lib/content";
import { Action } from "./client";
import { Commercial } from "./commercial";
import { Filter } from "./tools";
function Field({
  name,
  title,
  value = "",
  type = "text",
}: {
  name: string;
  title: string;
  value?: string;
  type?: string;
}) {
  return (
    <label>
      {title}
      {type === "area" ? (
        <textarea name={name} defaultValue={value} rows={4} />
      ) : (
        <input name={name} defaultValue={value} type={type} />
      )}
    </label>
  );
}
function Toggle({
  name,
  title,
  value,
}: {
  name: string;
  title: string;
  value?: boolean;
}) {
  return (
    <label>
      <input name={name} defaultChecked={value} type="checkbox" />
      {title}
    </label>
  );
}
function FileLink({ path }: { path: string }) {
  return (
    <Action op="file" label="Request private file">
      <input type="hidden" name="path" value={path} />
    </Action>
  );
}
type Row = {
  id: string;
  applicant: string;
  email: string;
  letter: string;
  status: (typeof states)[number];
  created: string;
  allowed: boolean;
  summary: string;
  story: string;
  published: boolean;
};
export default async function Admin({ c, r }: { c: Campaign; r: Report }) {
  const actor = await user();
  if (!actor)
    return (
      <div className="narrow">
        <Action op="login" label="Sign in" reload>
          <Field name="email" title="Administrator email" type="email" />
          <Field name="password" title="Password" type="password" />
        </Action>
      </div>
    );
  const rows = await q<Row>(
    `select w.id,w.applicant,w.email,w.letter,w.status,w.created,a.allowed,p.summary,p.published,i.story from wishes w join publication_consents a on a.wish=w.id left join public_wishes p on p.wish=w.id left join impact_stories i on i.wish=w.id where w.year=$1 and w.token is not null order by w.created desc`,
    [c.year],
  );
  const full = actor.role === "admin";
  return (
    <div className="admin">
      <Action op="logout" label="Sign out" reload />
      <p>
        {Object.entries(r.counts)
          .map(([k, v]) => v + " " + k)
          .join(" · ")}
      </p>
      <p>Personal spending · {money(r.spent)}</p>
      <h2>Review letters</h2>
      <Filter />
      {rows.map((w) => (
        <details
          key={w.id}
          data-review={w.status}
          data-search={[w.applicant, w.email, w.letter].join(" ").toLowerCase()}
        >
          <summary>
            {w.applicant} · {w.status} · {date(w.created)}
          </summary>
          <p className="whitespace-pre-line">{w.letter}</p>
          <p>{w.email || "Legacy entry without an email"}</p>
          {w.email &&
            states.indexOf(w.status) >= 2 &&
            states.indexOf(w.status) <= 5 && (
              <>
                <a
                  href={
                    "mailto:" +
                    encodeURIComponent(w.email).replace("%40", "@") +
                    "?subject=Your%20Christmas%20wish"
                  }
                >
                  Email applicant ↗
                </a>
                <p>
                  Ask privately only for what is necessary to verify or fulfil
                  the shortlisted wish. Mark Contacted after sending.
                </p>
              </>
            )}
          <Action op="review" label="Update wish" reload>
            <input type="hidden" name="id" value={w.id} />
            <label>
              Status
              <select name="status" defaultValue={w.status}>
                {states.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <h3>Optional anonymous result</h3>
            <p>
              {w.allowed
                ? "Applicant approved this wording."
                : "Private until approved by the applicant through tracking."}{" "}
              Changing the wording requires fresh approval. Omit all names and
              identifying details.
            </p>
            <Field
              name="summary"
              title="Edited anonymous summary"
              type="area"
              value={w.summary || ""}
            />
            <Field
              name="story"
              title="Anonymous outcome (fulfilled only)"
              type="area"
              value={w.story || ""}
            />
            <Toggle
              name="checked"
              title="I removed all identifying and sensitive details."
            />
            <Toggle
              name="publish"
              value={w.published}
              title="Offer this selected or fulfilled result for private approval and publish only with consent."
            />
          </Action>
          {full && (
            <Action op="erase" label="Delete personal data" reload>
              <input type="hidden" name="id" value={w.id} />
              <Toggle
                name="confirm"
                title="I verified the deletion request and confirm permanent deletion."
              />
            </Action>
          )}
        </details>
      ))}
      {full && (
        <>
          <details>
            <summary>Personal spending</summary>
            <Action op="expense" reload label="Record expense">
              <Field name="amount" title="Actual amount spent ₹" />
              <Field name="reference" title="Unique bookkeeping reference" />
              <Field name="description" title="Private description" />
              <label>
                Expense wish
                <select name="id">
                  <option value="">Choose wish</option>
                  {rows
                    .filter(
                      (w) =>
                        states.indexOf(w.status) >= 4 &&
                        states.indexOf(w.status) <= 5,
                    )
                    .map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.applicant} · {w.id.slice(0, 8)}
                      </option>
                    ))}
                </select>
              </label>
              <Field
                name="receipt"
                type="file"
                title="Private receipt (JPG, PNG, WebP ≤3 MB)"
              />
            </Action>
            {(
              await q(
                "select path,description,amount,reference from personal_expenses e join wishes w on e.wish=w.id where w.year=$1",
                [c.year],
              )
            ).map((e) => (
              <div key={e.reference}>
                {money(e.amount)} ·{e.description}
                {e.path && <FileLink path={e.path} />}
              </div>
            ))}
          </details>
          <details>
            <summary>Organizer inbox</summary>
            {(
              await q("select * from contact_messages order by created desc")
            ).map((m) => (
              <article key={m.id}>
                {date(m.created)} · {m.contact}
                <p>{m.message}</p>
              </article>
            ))}
          </details>
          <details>
            <summary>Campaign & policies</summary>
            <Action op="settings" reload>
              <Field
                name="opens"
                title="Applications open"
                type="date"
                value={c.opens}
              />
              <Field
                name="closes"
                title="Applications close"
                type="date"
                value={c.closes}
              />
              <Field
                name="organizerContact"
                title="Public organizer email"
                value={c.contact}
              />
              <Field
                name="announcement"
                title="Announcement"
                value={c.announcement}
              />
              <Toggle
                name="publish_spending"
                title="Show total personal spending publicly"
                value={c.publish_spending}
              />
              {Object.entries({ intro, faq, ...drafts }).map(([k, v]) => (
                <Field
                  key={k}
                  name={k}
                  title={k}
                  type="area"
                  value={c.content[k] || v}
                />
              ))}
            </Action>
            <Action op="campaign" label="Create or activate year" reload>
              <Field name="year" title="Campaign year" type="number" />
            </Action>
          </details>
          <Commercial year={c.year} />
        </>
      )}
      <h3>Recent activity</h3>
      {(
        await q(
          "select * from audit_logs where year=$1 order by created desc limit 100",
          [c.year],
        )
      ).map((a) => (
        <p key={a.id}>
          {date(a.created)} · {a.actor} · {a.action} · {a.target}
        </p>
      ))}
    </div>
  );
}
