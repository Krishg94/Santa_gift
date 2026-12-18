# Be Someone’s Santa

Be Someone’s Santa is an independent Christmas initiative. Visitors can write a free letter without an account. Each selected wish requires private contact. Posting a summary requires separate approval, and announcing results is a manual admin action.

The public pages are Home, Make a Wish, Wish Wall, Results, How It Works, About, Privacy and Terms. The organizer signs in at /admin. The seven original WebP scenes illustrate the campaign and do not depict recipients.

## Supabase setup

1. Back up any existing data. For a fresh dedicated project **run only supabase/migrations/005_launch.sql**. The same file upgrades a project already at 004. Open SQL Editor, paste the complete file, run it as the project owner, and verify it commits. Do not run the history folder on a fresh database. A project still at 001–003 must first finish the missing historical migrations through 004 on a backup or staging copy.
2. The upgrade preserves letters, private references, status history, approvals and outcomes. Results start unpublished. Old announcements and editable content reset on upgrade to remove outdated copy. Empty retired application tables are dropped. Populated retired tables move to santa_archive for restricted export and disposal. Keep this schema off the exposed API list. Review legacy files in Storage and remove obsolete objects through Storage after confirming the paths. The new app has no Storage dependency. Review legacy summaries and permissions before launch.
3. Disable open registration in Auth. In Authentication → Users create and confirm an email/password user for the organizer. Copy the user UUID and run the following in SQL Editor after replacing the placeholder.

```sql
insert into public.admin_profiles(id,role)
values ('REPLACE_WITH_AUTH_USER_UUID'::uuid,'admin')
on conflict (id) do update set role=excluded.role;
```

Only use the admin role for the organizer. A reviewer can read and moderate letters but cannot publish the results announcement, delete letters or edit campaign settings. Revoke access by removing the profile and revoking Auth sessions. The backend verifies the access token and role on every protected request. The session cookie is HTTP-only, SameSite Strict and secure outside local preview. Sign in again when it expires.

4. RLS is enabled and application tables are inaccessible to anonymous and signed-in browser database roles. The server uses a privileged database connection with validated TLS and parameterized SQL. No service-role key is required. Do not add blanket client policies.
5. Check that campaigns has the active year, published_results has December 25 and a null published_at, and wishes has no unexpected records. Schedule a daily Supabase Cron SQL job as the owner to run `select public.expire_letters();`. The app also calls this function on first campaign access and then at most hourly per running instance. Cleanup removes personal letter fields, internal notes, summaries, consent and status history 90 days after submissions close. Anonymous outcomes remain. Remove retained copies in email and backups under the same policy. Rate-limit keys expire after one day.

## Configuration

Use Node 24 and `npm ci`. Set the four variables in .env.example through an ignored local file or the hosting platform's server environment. Rebuild after changing modes. Never store secrets in Git, client components or NEXT_PUBLIC_ variables.

| Variable | Value |
| --- | --- |
| SITE_URL | Exact origin, without trailing slash. Use http://127.0.0.1:3188 locally and the assigned HTTPS workers.dev origin later. |
| DATABASE_URL | Supabase PostgreSQL transaction pooler URI with the project owner credentials, URL-encoded password and trusted TLS. Use the connection string from Connect. This is a secret. |
| SUPABASE_URL | The project API URL. |
| SUPABASE_PUBLISHABLE_KEY | Supabase publishable key for Auth. |

Use `npm run dev -- -H 127.0.0.1 -p 3188` for development. Never expose a local preview to the internet. When testing hosted Auth, use an HTTPS staging origin with matching SITE_URL. Do not run automated fixtures against a hosted project.

## Local verification without hosted credentials

Use a separate .env.local with only LOCAL_DB=true and LOCAL_PASSWORD set to a long random value. Leave DATABASE_URL unset. Generate the password using `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. This enables a development-only embedded PostgreSQL instance in .local-preview and an isolated login at admin@localhost.test. Do not collect real letters in this mode. Use a single process per embedded database. No local login or embedded database is required for a hosted build.

Run these checks from the project directory.

```text
npm run lint
npx tsc --noEmit
node check-migration.mjs
npm run build
npm test
```

The Playwright suite uses installed Chrome, port 3187 and a disposable in-memory PostgreSQL instance. It assumes the 2026 application window. Run `npm run start -- -H 127.0.0.1 -p 3188` after the build to preview the website. Tests check all public routes, six viewport widths, consent, notes, private tracking, deletion, authorization, moderation, manual publication, withdrawal, yearly separation and selected axe scans. The migration suite tests an upgrade, simulated client roles and expiration. Separately verify real Supabase Auth, SQL pooler connectivity, denial of direct client reads, owner access and cleanup in hosted staging.

## Organizer workflow

- People of all ages can receive a gift. For anyone under 18, their parent or legal guardian submits the wish using the adult’s own name and email. The existing consent checkbox records this confirmation. Do not ask for an age, birth date or identity documents. Communicate only with that parent or legal guardian, including for shortlisting, fulfilment and approval of public wording. If the contact is unclear, pause outreach. Never publish a child’s name, contact details, school, location or other identifying clues.

- The official address is naiikhgyl46@gmail.com, set centrally in lib/content.ts. Verify dates, terms, privacy and announcement copy in Campaign & policies. The initial window is December 18–31, 2026 IST. Change the closing date in settings if submissions should end before results. The FAQ editor expects one question and answer per line separated by |.
- Under Make a Wish, applicants keep a random reference and their original email. Only a hash of the reference is stored. The private controls are under Already sent a letter. No automated recovery or email service is used.
- Review privately. Search by name, email or letter and keep internal notes minimal. Save Shortlisted, use Email applicant to open your mail client, send the message manually, then confirm contact and save Contacted. The site cannot verify email delivery. Only then can you select a wish. Record Fulfilled only after delivery. Pending reviews include Submitted and Under review. The shortlist includes Contacted. Selected totals include fulfilled wishes.
- Write a separate anonymous summary. Never include identifying details or copy the original letter. Confirm moderation and enable the approval request. Ask the applicant to open /wish#manage and approve the exact wording. Approval allows an anonymous letter with a separate public reference and submission month on the wall. Nine letters appear per page. The wall does not show selection status. Only consented selected and fulfilled results appear on Results after publication. Changing wording, including an outcome, requires fresh consent. Withdraw permission in the private controls. Selection is independent of consent.
- The date is a plan, not an automatic release. Review all entries, then open Results in admin, confirm and choose Publish results. Withdraw results hides the announcement and outcomes. To remove a summary from the wall, disable its approval request separately. Already published results reflect later approved changes.
- Applicants may delete personal information themselves. For a lost reference, verify the deletion request using the original email before using the admin removal control. Never request identity files or a tracking secret.
- Creating or activating a year switches the public campaign. Finish reviews before switching.

## Future Cloudflare Workers preparation

No deployment is configured or authorized. Once approved, follow the [OpenNext Cloudflare setup](https://opennext.js.org/cloudflare/get-started). Install a compatible adapter and Wrangler, add the adapter configuration and set the Worker entry to .open-next/worker.js with assets from .open-next/assets. Enable nodejs_compat with a supported compatibility date of at least 2024-09-23. Keep the Next.js Node runtime. Use the assigned workers.dev URL. Build with LOCAL_DB and LOCAL_PASSWORD absent.

The app serves precompressed WebP images without a runtime image optimizer. Sharp is used by screenshot tests only. The embedded database and file reader are isolated behind a development build flag. Hosted PostgreSQL operations open and close their own sockets per operation to respect [Workers socket scope](https://developers.cloudflare.com/workers/runtime-apis/tcp-sockets/). The rate limiter uses CF-Connecting-IP behind Cloudflare. Ensure no alternate origin accepts spoofed proxy headers.

Before deployment, run an OpenNext build and local Worker preview, preferably on Linux or WSL. Check the installed Next.js and adapter version pair, bundle size, Workers plan limits, static assets, Supabase TLS, request latency, cookies and authentication against staging. If direct pooler networking is unsuitable, evaluate Hyperdrive or server-only Supabase RPCs. A successful Next.js build alone does not verify the Worker runtime. No Cloudflare account credentials, domain, analytics or challenge keys are needed for the current checks.

