# Deploy checklist: Weekly Horse

Date: 2026-11-28  Commit: `736d1a0` (plus this file)  Go from user: **not asked for: the preflight fails**

## Demo deployment (2026-11-28)

The user published the app to **https://weeklyhorse.vercel.app** themselves. I did not deploy it and could not reach it from the build session, so it is **not verified by me**. Check it by hand, on desktop and phone.

This is a **demo, not a launch**. It runs on the demo data layer: no sign-in, one shared set of fake data, a "Viewing as" role switcher open to anyone, data kept only in each visitor's browser (`localStorage`), no Stripe, no email. Do not share it as a working product or collect anything from real people on it. The preflight verdict below still stands: do not launch until the open must-haves, the real backend, the logo and the legal pages are done.

Still to do for this deployment: add `weeklyhorse.com` under the Vercel project's Domains once bought, replace the temporary logo and favicon, check titles and the social image.

## Verdict: do not deploy

The preflight has **4 hard failures** and several unchecked items that need your accounts. Nothing was deployed, bought, signed up for or switched to live. Nothing in this session touches a real service.

| failing check | why it stops the deploy |
| --- | --- |
| Parity: must-haves **7 of 15** done, feature score **59.9** | the report says "not shippable" until every must-have is done (see the list below) |
| Privacy policy and terms pages | neither exists. Sign up, Stripe and the store listings all need them. I did not draft legal text. |
| Favicon, social (OG) image, app icon | none exist yet, and the sidebar mark is temporary (`brand.md`) |
| The live backend | the screens still run on browser-only demo data. Cancel, emails and automations are not wired to Stripe, Resend or a server job (`backend.md`) |

And before you buy anything: the name checks have not been run (`brand.md`), and the code only exists inside this temporary session (see "Save the work first").

## Preflight, results (run 2026-11-28)

- [x] **e2e suite green: 82 of 82** (Chromium, 75 flow and accessibility tests plus 7 public-site tests). Also green: 18 server tests and 21 database tests (access rules, plan limits, invites, forms), and `npm audit` reports 0 vulnerabilities.
- [x] **No open S1 or S2 bugs.** `bugs.md` lists 7 bugs, all fixed, each with a test.
- [ ] **Parity: not all must-haves done: 7 of 15, score 59.9.** Open must-haves: drag to reorder items and groups; filter, sort and group-by (group-by and saved views missing); column reorder; custom status labels; long text; sign up (live auth not run); invites (live email not run); a second workspace. New must-haves added by the research: cancel in one step (live wiring), no marketing email unless asked (preference page), seats from 1 and free viewers (live Stripe untested), same features on phones (real-device check).
- [x] **Rebrand sweep clean** (`sweep.py` exit 0). Caveat: the original's colour list in `brand.json` is from memory and unverified.
- [x] **Store listing passes** (`listing.py`: 0 errors, 0 warnings). It is a draft for an app that does not exist yet, so do not submit it.
- [x] **Production build passes** (`npm run build`, exit 0).
- [ ] **Privacy policy and terms live, every processor listed:** missing.
- [ ] **Account deletion works:** the database function and the route are written and the database part is tested (the sole-admin refusal, cascading data), but the route has not been run against a real Supabase project.
- [ ] **Favicon, titles, OG image, emails, app icon are yours:** page titles and emails say Weekly Horse; the favicon, OG image and app icon do not exist.
- [x] Contrast: 0 failures of 31 pairs in light and dark.
- [x] Cookie banner: not needed today. The app sets no analytics cookies, and sign-in cookies are essential. Revisit if you add analytics that sets cookies in the EU or UK.

## Save the work first

This session runs in a temporary container. **The code, tests and every file in `replica/` exist only there**, in a local git repository with 12 commits and no remote. Vercel connects to a repository on GitHub, so the code has to be pushed to one anyway. Create an **empty private GitHub repository** and tell me its name; I will ask for write access to it (you will be asked to approve) and push. Do not put `.env.local` in it; `.gitignore` already blocks it.

## Production (you create the accounts; I write the exact steps)

- [ ] **Separate production Supabase project**, never the dev one. Turn on daily backups (a paid plan; the free tier has none). Run the migration by the deploy, not by hand: link the project once (`npx supabase link --project-ref <ref>`), then run `npx supabase db push` from the deploy step so each release applies new files in `supabase/migrations/`. Do not run `supabase/seed.sql` in production.
- [ ] **Env vars set in the host** for production, names exactly as in `.env.example`: the three Supabase values (the service role key as a server-only secret), `NEXT_PUBLIC_SITE_URL` set to the real https address, the Stripe secret key, webhook secret and the four price ids, `RESEND_API_KEY` and `EMAIL_FROM`. Live keys go only here, typed by you.
- [ ] **Stripe live mode:** recreate the two products and four prices from `launch/pricing.md` (live mode has its own copies), add a webhook endpoint at `https://weeklyhorse.com/api/stripe/webhook` for `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed` (and `invoice.upcoming` once the renewal email is wired), paste its signing secret into `STRIPE_WEBHOOK_SECRET`, set the Customer Portal to allow cancelling. Then make **one real purchase on the cheapest plan and refund it**, and check the account's plan changes and returns to Free after cancelling.
- [ ] **Auth:** in Supabase Auth set the Site URL to the production address and add `https://weeklyhorse.com/auth/callback` to the redirect URLs; turn on "Confirm email". If you enable Google sign-in, add the production domain to the authorised origins and redirect URI in your own Google Cloud project. Basic profile and email scopes need no Google verification.
- [ ] **Email:** verify the sending domain in Resend (DNS below), and set Supabase's auth emails to send through it (Auth > SMTP).

## Host and domain

Chosen domain: **weeklyhorse.com** (decided 2026-11-28, availability not yet checked, not yet bought).

Default host: **Vercel**. Import the GitHub repository so `main` deploys and pull requests get preview URLs; add the env vars above for both Production and Preview (Preview should use the dev Supabase project and Stripe test keys, never live ones). Framework is detected automatically; build command `npm run build`.

After you buy the domain at any registrar (I never buy it):

| record | name | value |
| --- | --- | --- |
| A | `@` | the apex address Vercel shows under Domains for your project |
| CNAME | `www` | `cname.vercel-dns.com` (or the exact value Vercel shows) |
| TXT | `@` or as asked | Vercel's verification value, only if it asks |
| TXT (SPF), CNAME or TXT (DKIM) | as shown | the exact values Resend shows after you add the domain |
| TXT (DMARC) | `_dmarc` | `v=DMARC1; p=none; rua=mailto:you@weeklyhorse.com` (tighten to `quarantine` once the reports look clean) |

- [ ] Pick one canonical host (suggest the apex, `weeklyhorse.com`) and redirect `www` to it.
- [ ] Check HTTPS is valid on both. Vercel issues it automatically.
- [ ] Set `NEXT_PUBLIC_SITE_URL` to the canonical address, so emails, Stripe return links and sign-in redirects match.

## Watch

You choose and create these; none exist yet.

- [ ] **Error tracking** (Sentry, or the host's), browser and server.
- [ ] **Uptime checks** on the landing page and on the board page's API calls, alerting your email or phone.
- [ ] **Logs kept**: the routes log only ids and error codes, never customer data.
- [ ] **Analytics**: a privacy-friendly one (Plausible or similar) avoids a cookie banner. Track visits to `/welcome`, clicks on Start free, workspaces created, and a second visit within a week (`launch/launch-plan.md`).
- [ ] **Core flow on the live site, desktop and phone:** sign up, confirm the email, make a board, add and change an item, invite a person (check the email arrives and the link works), upgrade, cancel. Do it yourself on your phone too.

## Mobile

No app exists, so there is nothing to build or submit. Do not submit `launch/listing.json` as it stands (Apple's minimum-functionality rule, `launch-plan.md`). If you later wrap or rebuild the product as an app, the developer accounts are yours ($99 a year for Apple, $25 once for Google), and beta (TestFlight and Play internal testing) comes before review.

## What has to happen before the go, in order

1. Save the code: create the empty private GitHub repository and tell me its name.
2. Run the name checks and get the trademark look (`brand.md`); then the logo, favicon and social image.
3. Write the privacy policy, the terms and the refund policy.
4. Create the Supabase, Stripe and Resend accounts and put the keys in `.env.local` (never in chat). I then move the screens onto the database, wire cancel, emails and automations, and run the flows against the real services.
5. Finish the open must-haves (above), starting with the ones that touch money and sign in. Aim for parity of 80 or more.
6. Re-run this preflight. When every box above the line is ticked, I will ask for your go, and you do the account steps.
