# What to fix, and how to sell it: Weekly Horse

Research sample: **666 reviews from 2 sources** (500 Apple App Store reviews and 166 Hacker News comments, after removing 5 duplicates). Collected 2026-11-27. Every quote below is copied exactly from `replica/reviews.csv` (line breaks inside a quote are shown as spaces), and each links to where it was read. The App Store links point to Apple's public review feed page the review sits on, so search that page for the id shown.

## How far to trust this (read first)

- **It is mostly the iPhone and iPad app.** The App Store sample is the 500 most recent US reviews of monday.com's mobile app (Dec 2021 to Nov 2026; 2022: 126, 2023: 109, 2024: 115, 2025: 75, 2026: 69). It says a lot about the phone and tablet experience, billing and support. It says little about desktop web users, large teams or admins.
- **Hacker News adds little.** 166 comments mention the product, but only about ten are first-hand opinions of using it; the rest are job posts, product launches and lists of tools. The opinions I did find are quoted where they matter.
- **Not collected:** Google Play, G2, Capterra, Trustpilot and Reddit (blocked here, or their terms forbid automated reading), monday.com's changelog and feature-request board (`support.monday.com` answers with a bot-check page, which I did not try to get around). So I cannot tell whether a complaint has since been fixed, except from review dates. Ask for a G2 or Capterra export if you can get one.
- **Theme counts come from word patterns** (`replica/themes.json`), so they overcount: a review that says "price" is counted even when it is praise. Where a count matters I read the reviews and say so. Star averages exist only for rated sources; Hacker News has no stars.
- People who leave reviews skew angry or delighted: 39% of the App Store sample is 5 stars and 33% is 1 star.

## 1. What they hate (things the app does)

| rank | problem | reviews | sources | avg stars |
| --- | --- | --- | --- | --- |
| 1 | **Bugs, freezes and lag**, mostly on phone and tablet | 54 bugs, 24 slow (pattern counts) | 2 | 1.9, 2.1 |
| 2 | **Price surprises**: seat minimums, a trial that jumps to more seats | 8 read by hand (66 mention price or paywalls) | 1 for the 8 | 2.0 |
| 3 | **Phone and tablet app missing what the web has** | at least 12 explicit, up to 52 by pattern | 2 | 2.5 |
| 4 | **Cancelling is a dead end** | 11, all 1 star | 1 (thin) | 1.0 |
| 5 | **Support does not answer, or sends AI replies that do not match the screen** | 23 | 2 | 2.2 |
| 6 | **Lost or disappearing work** | 9 by a stricter pattern (19 by the wide one) | 2 | 2.1 |
| 7 | **Marketing email that cannot be stopped** | counted with cancelling | 1 | 1.0 |

**Bugs and lag.** “I am constantly dealing with insane lag times. Takes forever for my appt list to load.” (app-store, 1★, 2024-03-29) [link](https://itunes.apple.com/us/rss/customerreviews/page=5/id=1290128888/sortBy=mostRecent/json) · id 11100212703. “Fine for desktop but freezes all the time on mobile” (app-store, 1★, 2024-02-12) [link](https://itunes.apple.com/us/rss/customerreviews/page=5/id=1290128888/sortBy=mostRecent/json) · id 10931946030. From Hacker News: “I tried using Monday.com for a building project I had and the interface become totally unusably slow... no idea if this is fixed but it seems like an issue for a billion dollar company.” ([hacker-news, 2021-05-17](https://news.ycombinator.com/item?id=27184795)).

**Price surprises** (all 8 are from the App Store, so the tool would call this thin; the pattern is consistent across 2022 to 2026). “after 14 days you will be forced into a plan with 5 seats. That’s $19 per seat. This was not disclosed anywhere” (app-store, 1★, 2026-01-11) [link](https://itunes.apple.com/us/rss/customerreviews/page=2/id=1290128888/sortBy=mostRecent/json) · id 13621524800. “at checkout you will be charged for 5 seats (5 people/users) that can only be lowered to 2 later.” (app-store, 1★, 2023-05-15) [link](https://itunes.apple.com/us/rss/customerreviews/page=7/id=1290128888/sortBy=mostRecent/json) · id 9930586310. “they had a minimum of three seats on a plan, which means we had to pay 30% more every month for a seat we don’t need” (app-store, 1★, 2022-08-15) [link](https://itunes.apple.com/us/rss/customerreviews/page=9/id=1290128888/sortBy=mostRecent/json) · id 8982002038.

**Cancelling.** “There is no way to cancel from a phone.” (app-store, 1★, 2026-07-12) [link](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1290128888/sortBy=mostRecent/json) · id 14293968669. “all I get is AI responses telling me to follow instructions that don’t match what I see in the app” (app-store, 1★, 2026-05-01) [link](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1290128888/sortBy=mostRecent/json) · id 14016402211. “I have been trying for three hours to cancel my subscription.” (app-store, 1★, 2025-02-17) [link](https://itunes.apple.com/us/rss/customerreviews/page=3/id=1290128888/sortBy=mostRecent/json) · id 12322407873. The trend matters: low-star reviews about cancelling or unsubscribing, by year, are 1 (2022), 0 (2023), 1 (2024), 4 (2025), 5 (2026). It is growing, not fading.

**Phone and tablet missing what the web has.** “this iOS app is missing a lot of functionality” (app-store, 1★, 2026-02-16) [link](https://itunes.apple.com/us/rss/customerreviews/page=2/id=1290128888/sortBy=mostRecent/json) · id 13757876480. “lacking lots of key features available on the web and has very poor offline performance” (app-store, 2★, 2024-06-04) [link](https://itunes.apple.com/us/rss/customerreviews/page=5/id=1290128888/sortBy=mostRecent/json) · id 11343613260. “the iPad is glitchy and constantly needs to be refreshed which makes it a struggle to encourage my staff members to use it” (app-store, 2★, 2026-09-09) [link](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1290128888/sortBy=mostRecent/json) · id 14530858719. Reviews of this kind appear every year (2022: 10, 2023: 10, 2024: 9, 2025: 9, 2026: 8 by pattern), so it does not look like a recently fixed problem.

**Support.** “NO CUSTOMER SUPPORT!!!” (app-store, 1★, 2026-03-14) [link](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1290128888/sortBy=mostRecent/json) · id 13848339467. “customer service is non responsive. Several issues throughout the years where it takes weeks to months for resolution” (app-store, 2★, 2024-09-29) [link](https://itunes.apple.com/us/rss/customerreviews/page=4/id=1290128888/sortBy=mostRecent/json) · id 11777656921.

**Lost work.** “tasks and subtasks entered on the mobile app randomly disappear a few minutes after creating them” (app-store, 5★, 2023-08-17) [link](https://itunes.apple.com/us/rss/customerreviews/page=6/id=1290128888/sortBy=mostRecent/json) · id 10270247662. “They never got their engineers involved to look into why the data disappeared.” (app-store, 1★, 2022-06-08) [link](https://itunes.apple.com/us/rss/customerreviews/page=9/id=1290128888/sortBy=mostRecent/json) · id 8755231191.

**Email.** “I got 3 same marketing emails in a row when i press unsubscribe it says cannot unsubscribe.” (app-store, 1★, 2026-07-30) [link](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1290128888/sortBy=mostRecent/json) · id 14366853998. From Hacker News, about advertising: “if you manage a team you've got to try monday.com” FFS I don't manage a team! ([hacker-news, 2021-05-17](https://news.ycombinator.com/item?id=27186072)).

## 2. What is missing (asked for by name)

Most requests are for parity, not new inventions. Counts are small, so treat them as pointers.

- **Everything the web has, on the phone and tablet** (see above): matching sort and filter, subitems that stay put, multi-line text fields, creating documents.
- **Working offline.** 3 reviews mention it. “it really needs to be able to work off-line” (app-store, 4★, 2026-04-09) [link](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1290128888/sortBy=mostRecent/json) · id 13940771600.
- **A home-screen widget for my tasks.** 2 reviews. “I would LOVE a home screen widget that would let me see my todo list and let me change the status of it without having to dig through the app.” (app-store, 4★, 2026-07-16) [link](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1290128888/sortBy=mostRecent/json) · id 14311233396.
- **One view of everything assigned to me across projects.** Thin: 1 clear review. “there is no overall my work view” (app-store, 1★, 2026-09-10) [link](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1290128888/sortBy=mostRecent/json) · id 14534743192.
- **Pay once instead of a subscription.** Thin: 1 review. “I wish I could buy access to the software outright vs maintain a sub.” (app-store, 3★, 2026-02-02) [link](https://itunes.apple.com/us/rss/customerreviews/page=2/id=1290128888/sortBy=mostRecent/json) · id 13705705803. Noted, not recommended: it is a different business model.

## 3. What is unsolved (people the app ignores)

1. **Solo workers and teams of two to five.** 8 reviews (App Store only), 5 of them 1 star. “But each subscription package has pricing based on a minimum of three users.” (app-store, 1★, 2023-07-01) [link](https://itunes.apple.com/us/rss/customerreviews/page=7/id=1290128888/sortBy=mostRecent/json) · id 10093181683. “For a single man operation wanting to do scheduling, etc.. 3 seats with minimum of 288.00 I did it anyways but won’t renew” (app-store, 1★, 2022-11-11) [link](https://itunes.apple.com/us/rss/customerreviews/page=8/id=1290128888/sortBy=mostRecent/json) · id 9280744220. “Either the free plan needs to expand it’s number of items or create a Small Business package that’s not predicated on seats.” (app-store, 4★, 2024-01-07) [link](https://itunes.apple.com/us/rss/customerreviews/page=6/id=1290128888/sortBy=mostRecent/json) · id 10794635739. From Hacker News, in a thread about a different tool: “as a single person, I find this a lot more intuitive than something as complex as Notion and something made for a large business like monday.com and Asana.” ([hacker-news, 2024-01-08](https://news.ycombinator.com/item?id=38908110)).
2. **Frontline staff on phones and iPads** (child care, appointments, field work). Thin: 3 to 4 reviews, for example “if they don’t work daily on a desktop and mainly on iPads” (app-store, 2★, 2026-09-09) [link](https://itunes.apple.com/us/rss/customerreviews/page=1/id=1290128888/sortBy=mostRecent/json) · id 14530858719.
3. **People who are made to use it and just want their own tasks.** Thin: 3 reviews, for example “Work makes me use this.” (app-store, 1★, 2026-03-04) [link](https://itunes.apple.com/us/rss/customerreviews/page=2/id=1290128888/sortBy=mostRecent/json) · id 13813245265.

Do not read these as the whole market. They are what App Store reviewers volunteered.

## 4. Fix plan (by evidence times how cheap to fix)

| # | build or change | size | which skill | evidence |
| --- | --- | --- | --- | --- |
| 1 | **Pricing with no seat minimum**: any seat count from 1, the total shown before paying, no trial that quietly jumps to more seats | S | `/replica-launch`, then `/replica-backend` | 8 reviews, App Store, 1 to 4 stars |
| 2 | **Cancel from any device in one click**, with a clear confirmation: no dark patterns, no bot in the way | S | `/replica-backend` (portal) + a Cancel button on the billing screen | 11 reviews, all 1 star, rising since 2025 |
| 3 | **No marketing email unless asked for; an unsubscribe that works** (list-unsubscribe header, preference page) | S | `/replica-backend` | part of the 11, plus the email reviews |
| 4 | **The same product at every screen size**: responsive and installable web app, no separate lesser app; filters, sorting, subitems and multi-line text work on a phone | M | `/replica-build` | at least 12 explicit, up to 52 by pattern, every year since 2022 |
| 5 | **Never lose work, and say so**: a visible "saved" state, automatic retry, a queue that works offline, a performance budget for the board grid | M to L | `/replica-build` + `/replica-backend` | 54 bug, 24 slow and 9 lost-work reviews (pattern counts) at 1.9 to 2.1 stars |
| 6 | **Help that matches the current screens, and a person to reach**: in-app help written from the real UI, a contact form that never times out, a stated reply time | S (product) + operations | `/replica-launch` | 23 reviews |
| 7 | **"My work" across all boards** | S | `/replica-build` | thin: 1 review. Do it only because it is cheap |

Items 1 to 3 cost almost nothing in code and answer the most vivid complaints. Item 4 is the long game.

## 5. The angle

Three options, each tied to what the reviews say.

**A. Solo workers and small teams.**
For freelancers and teams of 1 to 10 who are tired of paying for seats they do not use, Weekly Horse starts at one seat and shows the full price before you pay.
Evidence: seat and pricing surprises, 8 reviews, 1 source (thin by the tool's one-source rule, but consistent from 2022 to 2026).

**B. The same board on your phone.**
For people who work from a phone or tablet and were handed a cut-down app, Weekly Horse is the same full board on every screen.
Evidence: phone and tablet parity, at least 12 explicit reviews (up to 52 by pattern), 2 sources.

**C. Leave whenever you want.**
For anyone who ever hit a dead end trying to cancel, Weekly Horse lets you cancel in one click and sends no marketing you did not ask for.
Evidence: 11 reviews, all 1 star, rising to 9 in 2025 and 2026, 1 source.

**Recommendation: A, with B as the proof.** It names a group the reviewers describe in their own words ("a single man operation", "a freelance voice actor", "a small team of two"), it is already true in the clone (seats from one, price shown, own prices), and it costs nothing to keep. B backs it up for people on phones and iPads. C is worth doing as a feature and a promise on the billing page, but "we let you cancel" is a weak reason to choose a product. What would change this call: G2 or Capterra data from larger teams, which this sample does not contain.

Do not use the original's name in the app name, ads or store listing; a comparison page is a question for a lawyer in your country. Reviewers' words stay in the research; they do not go on the landing page.
