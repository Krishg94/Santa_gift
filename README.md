# Be Someone’s Santa

A college student runs this independent Christmas initiative from a personally affordable budget. Wishes are free and fulfilment is never guaranteed. Shopping is optional. Commercial earnings never enter the wish statistics.

## Local development

Use Node 24 and npm. Install with `npm ci`. Copy .env.example to .env.local if needed. Set LOCAL_DB=true, leave DATABASE_URL blank, and set a strong random LOCAL_PASSWORD. Use `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` to generate one. Set SITE_URL to the browser origin without a trailing slash, e.g. http://127.0.0.1:3188. Run `npm run dev -- -H 127.0.0.1 -p 3188`. Webpack avoids Windows directory junction problems.

Local mode uses PGlite, a single embedded PostgreSQL database in .local-preview. Use only one server at a time. Never collect real applicant data locally. At /admin sign in as admin@localhost.test with the local password. This login is disabled on Vercel. Promotional images and private expense receipts require Supabase Storage. Never commit .env.local, databases or test output.

## Upgrade or install on Supabase

1. Back up your project and pause writes. On a new project execute 001_core.sql, 002_supabase.sql, 003_independent.sql and 004_private_letters.sql in order from supabase/migrations in SQL Editor. Apply only migrations not yet installed. For an existing 003 installation, run only 004_private_letters.sql. Keep the original migrations as immutable history.
2. Migration 003 preserves letters, reviews, consents, stories and years. It moves historical financial and commercial tables to santa_archive and saves the old campaign copy there. The announcement and editable page overrides reset to the new mission. Review and restore any relevant custom text in admin. Keep santa_archive out of exposed schemas. Historical amounts are not assumed to be personal spending. Only enter existing expenses after verifying the organizer actually paid them. An earlier status is renamed to Planning fulfilment. No personal spending is shown by default.
3. Migration 004 permanently removes expanded application fields, old verification notes and applicant file references. It preserves names, emails, letters and operational results and requires new publication approval. Old phone-only entries have no usable email. Resolve pending phone-only cases privately before migration. Existing custom privacy, terms, FAQ and selection copy resets to the updated defaults. Review in staging first.
4. In Storage, remove obsolete applicant files identified by **retired_letter_objects** after checking their bucket and path. The migration keeps this RLS-protected cleanup list because deleting SQL rows does not delete hosted objects. Remove the corresponding cleanup rows after confirming deletion. Do not remove commercial images or accounting receipts. Review older backups, private mail, logs and any legacy archive for retention.
5. RLS is enabled with no direct public policies. Use a trusted, privileged server connection. Keep both evidence and approved buckets private. Approved images are served through /api/media after the publication check. Verify anonymous API requests cannot access private data. Disable open registration. Create a confirmed Supabase Auth user and run the following with their actual UUID.

```sql
insert into admin_profiles(id,role) values ('AUTH_USER_UUID','admin');
```

Use reviewer for wish reviewers. Remove the profile and revoke sessions to remove access. The app validates the server-side session and role on private requests. Use strong credentials and additional access controls for administrators.

## Vercel deployment

Import the source as a Next.js project. Set SITE_URL to your exact HTTPS origin, DATABASE_URL to the URL-encoded Supabase PostgreSQL pooler connection with trusted TLS, SUPABASE_URL to the project URL and SUPABASE_SERVICE_ROLE_KEY to the server-only key. Never expose credentials through NEXT_PUBLIC_ variables. Leave LOCAL_DB and ADS_ENABLED false and omit LOCAL_PASSWORD and SANTA_QA. Remove obsolete secrets and external callbacks from any previous deployment. Build with npm run build. Redirect alternative domains to the configured origin. Confirm client IP forwarding for rate limits.

Before launch test login, reviewer permissions, end-to-end submission, private tracking, media uploads, private receipt link expiry, consent withdrawal, offer publishing and migration recovery in a separate staging project. Check policy wording, public contact information, age requirements, commercial authorizations and data retention. Application dates initially cover December 18–31, 2026 in India.

## Organizer operations

- Set campaign dates, introduction, announcement, contact, FAQs and policy text in /admin. FAQ format is one question and answer per line separated by |. Switching year creates a campaign if needed. Review previous years at /impact?year=2026. Commercial offers span years and expire independently.
- Search and filter private letters by status. After shortlisting, use Email applicant to open a draft in your mail app. Send only after review. Mark Contacted manually. Ask for additional information only if necessary for verification or fulfilment. Never ask for a tracking reference, ID document or sensitive evidence. There is no applicant upload facility.
- For a selected or fulfilled wish, write a separate anonymous summary and optionally a fulfilled outcome. Never copy private text or include identifying details. Confirm moderation and offer the wording for approval. Ask the applicant to use /track with the original email and reference. Only their approval of that exact wording allows public display. Changes or withdrawal reset permission. There is no automated reference recovery.
- Shortlisted and selected counts include later successful stages. Record actual personal expenses using unique references and no applicant details. Campaign settings can show the aggregate. Receipts and individual amounts stay private.
- In Commercial Management create a brand, then add an offer. Verify the HTTPS merchant URL, prices, code, image license, placement authorization and expiry independently. Leave unknown fields blank. Select Editorial, Affiliate or Sponsored, then choose publication, featured and optional Gift Guide placement. A featured non-sponsored offer may appear on the homepage. The final valid day runs through midnight India time. Review undated offers regularly. Unpublish before making substantive changes to a brand. Removing a brand removes its offers and click counts while retaining private earnings records.
- ADS_ENABLED=true permits approved sponsored offers on Deals and in assigned Guide entries only. Keep it false until authorization. Affiliate links are separately disclosed and marked sponsored. No third-party ad scripts run. The /go redirect counts requests per offer without recording applicant IDs, IPs or cookies in analytics. Counts may include bots and repeat visits. Do not use personal identifiers in merchant URLs. Record independent earnings privately per campaign. No fixed share is promised.
- Applicants can delete their letter in /track or request deletion via /contact. For a verified request use Delete personal data in admin. The database clears the letter, name, email, tracking secrets, public summaries, consent and status history. Anonymous outcomes and separate expenses remain. Handle email copies and storage separately.
- The retention period ends 90 days after applications close in India. The server runs expire_letters on campaign access at most hourly per instance. Schedule a daily database job in Supabase Cron with the privileged SQL command **select public.expire_letters();** to cover periods without traffic. Contact messages expire after 90 days. Access to archived campaigns for manual processing requires reactivating the year, so finish reviews before switching.

## Quality checks

Run `node check-migration.mjs`, `npm run lint`, `npx tsc --noEmit`, `npm run build` and `npm test`. Tests use Playwright with installed Chrome, port 3187 and a fresh in-memory database. They assume the 2026 application window, local credentials, and ADS_ENABLED=false. They exercise public routes, six viewport widths, reduced motion, axe checks, form validation, tracking, review, private spending visibility, offer controls, redirects and annual isolation. This does not substitute for staging verification against hosted Supabase.

