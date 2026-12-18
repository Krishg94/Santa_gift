import { q, user, type Report } from "../lib/db";
import { type Campaign, states, date } from "../lib/shared";
import { drafts, faq, intro } from "../lib/content";
import { Action } from "./client";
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
type Row = {
  notes: string;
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
    `select w.id,w.applicant,w.email,w.letter,w.notes,w.status,w.created,a.allowed,p.summary,p.published,i.story from wishes w join publication_consents a on a.wish=w.id left join public_wishes p on p.wish=w.id left join impact_stories i on i.wish=w.id where w.year=$1 and w.token is not null order by w.created desc`,
    [c.year],
  );
  const full = actor.role === "admin";
  return (
    <div className="admin">
      <Action op="logout" label="Sign out" reload />
      <div className="reviewCounts">
        {Object.entries(r.counts).map(([k, v]) => (
          <div key={k}>
            <b>{v}</b>
            {k === "pending" ? "Pending reviews" : k}
          </div>
        ))}
      </div>
      {full && (
        <details>
          <summary>
            Results · {c.published_at ? "Published" : "Private"}
          </summary>
          <p>
            Planned for {c.announcement_date}. Only selected or fulfilled
            entries with approved wording can appear. The date alone does not
            publish anything.
          </p>
          <Action
            op="results"
            reload
            label={c.published_at ? "Withdraw results" : "Publish results"}
          >
            {!c.published_at && (
              <>
                <input type="hidden" name="publish" value="on" />
                <Toggle
                  name="confirm"
                  title="I have contacted selected applicants and reviewed the announcement."
                />
              </>
            )}
          </Action>
        </details>
      )}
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
                  Email the person who submitted the wish ↗
                </a>
                <p>
                  For a child’s wish, communicate only with their parent or
                  legal guardian using the submission email. Never contact the
                  child directly. If the contact is unclear, pause outreach.
                  Mark Contacted after sending.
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
            {w.status === "Shortlisted" && (
              <Toggle
                name="contacted"
                title="I emailed the submitter privately. For a child’s wish, I contacted only their parent or legal guardian."
              />
            )}
            <Field
              type="area"
              name="notes"
              title="Internal notes · private"
              value={w.notes || ""}
            />
            <h3>Optional anonymous result</h3>
            <p>
              {w.allowed
                ? "Applicant approved this wording."
                : "Private until approved by the applicant through tracking."}{" "}
              Changing the wording requires fresh approval. For a child’s wish,
              only a parent or legal guardian can approve sharing. Remove names,
              contact details, schools, locations and any clues that could
              identify the child, even with permission.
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
              title="Request approval for the Wish Wall and Results. A summary can appear on the wall after consent. Results also require campaign publication."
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
                name="announcement"
                title="Announcement"
                value={c.announcement}
              />
              <Field
                type="date"
                name="announcement_date"
                title="Planned results date"
                value={c.announcement_date}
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
