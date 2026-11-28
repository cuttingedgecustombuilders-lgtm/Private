# Pricing: Weekly Horse

Prepared 2026-11-28. Prices change, so every figure below carries its source and the date it was read.

## What the market charges

| product | plan | per seat a month, billed yearly | notes | source |
| --- | --- | --- | --- | --- |
| **the original** | Free | $0 | "free forever", up to 2 seats, up to 3 boards, up to 3 docs, 8 column types | read directly from [monday.com/pricing](https://monday.com/pricing) on 2026-11-28 |
| the original | Basic | $9 | unlimited free viewers, unlimited items | same page, same date |
| the original | Standard | $12 | adds timeline and Gantt views, calendar view, guest access, automations (250 actions a month), integrations (250 actions a month) | same |
| the original | Pro | $19 | adds private boards and docs, advanced views, 25,000 automation actions a month, time tracking | same |
| the original | Enterprise | custom | | same |
| Trello | Standard / Premium | $5 / $10 | monthly billing $6 / $12.50. Free plan limits differ between sources. | **search summaries only**, 2026-11-28; not read from [trello.com/pricing](https://trello.com/pricing) |
| Asana | Starter / Advanced | $10.99 / $24.99 | monthly billing $13.49 / $30.49. A free "Personal" plan exists. | **search summaries only**, 2026-11-28; not read from [asana.com/pricing](https://asana.com/pricing) |
| ClickUp | Unlimited / Business | about $7 / $12 | **sources conflict**; one set of pages from October 2026 lists different tiers and prices | **search summaries only**, 2026-11-28; check [clickup.com/pricing](https://clickup.com/pricing) |

Notes on the original's page: it prices a 10-seat team by default and says the yearly price saves 18%. Its seat picker is interactive and I did not use it, so I **could not confirm whether a seat minimum still applies**. Reviewers from 2022 to 2026 describe a minimum of three seats and a jump to five after a trial (see below). Its FAQ says a yearly plan paid in the last 30 days gets a partial refund if you cancel from the Admin section. The page also sells AI credits and AI features, which Weekly Horse does not have.

The Trello, Asana and ClickUp rows come from search-result summaries, some of them third-party articles, and ClickUp's disagree with each other. Do not print them anywhere until you have read the vendors' own pages.

## What reviewers said about price and billing (from `fixes.md`)

- **Seat minimums and trial jumps:** 8 App Store reviews, 1 to 4 stars, 2022 to 2026. All from one source, so thin by the research tool's rule, but consistent.
- **Cancelling:** 11 App Store reviews, all 1 star, rising to 9 in 2025 and 2026.
- **Price and paywall mentions overall:** 66 by word pattern, which overcounts. Treat it as a pointer only.

## The model

Free, then per seat. Two paid plans. Yearly billing is the headline price; month by month costs 25% more per seat, so **paying yearly saves 20%** (the original's page says 18%).

| plan | for | per seat a month, billed yearly | month by month | boards | automation runs a month | guests |
| --- | --- | --- | --- | --- | --- | --- |
| **Free** | trying it out, or one person with light needs | $0 | n/a | 3 | 250 | no |
| **Starter** | freelancers and teams of 1 to 10 | **$8** | $10 | unlimited | 1,000 | yes |
| **Team** | small teams that automate a lot | **$14** | $17.50 | unlimited | 25,000 | yes |

- **Three tiers at most:** done. The Studio plan (250,000 runs, $22) still exists in the code and the webhook but is off at launch. Switch it on if someone needs it.
- **What counts as a seat:** admins and members. **Viewers and guests are free.** The seat floor is the number of people who edit, never more.
- **No minimum, no trial that jumps.** There is no trial at all: the Free plan is the trial, and no card is asked for. Nothing renews that the person did not choose, at the number of seats they chose.
- **Every view is on every plan.** Table, board, calendar and timeline are all in Free. Only boards (3 on Free), guests, and automation volume change with the plan. The original puts calendar, timeline and guests on its $12 plan.
- **Where Starter sits:** $8 for what the original sells at $12 (calendar, timeline, guests, more automation runs). Be careful with that comparison in public: Weekly Horse's timeline has no dependency lines, and the original's Gantt does. Do not call it Gantt.

I have **not modelled your costs** (database, email, payment fees, support). Check Stripe's current fees on its own pricing page and Supabase and Resend plan prices before you commit to $8.

## Decisions for you

1. **Cap the Free plan by people?** Today Free is limited by boards (3), not by people. The original caps Free at 2 seats. Without a cap, a ten-person team can use Free forever at three boards. Your call.
2. **A refund policy.** The original refunds the unused part of a yearly plan within 30 days. Decide yours and put it in the terms and on this page. I did not invent one.
3. **Keep Studio off?** Probably yes until someone asks.
4. **Are $8 and $14 right?** They follow the research (solo and small teams, no minimum) and are close to what the market charges, but they are my suggestion, not a measurement.

## The billing complaints, and where they stand in the product

| complaint | in the product | state |
| --- | --- | --- |
| minimum of 3 or 5 seats | any seat count from 1; floor is people who edit | built and tested in the demo billing screen; live checkout checks it too (`/api/billing/checkout`), untested against Stripe |
| trial that quietly jumps to more seats | no trial; Free plan | true by design |
| price not shown until late | total a month and billed once a year shown before confirming | built (demo); Stripe Checkout also shows the total |
| cancelling is a dead end | **Cancel plan** on the billing page, one confirm, any device; boards stay | built and tested in the demo; **live cancel is not wired yet** (needs a cancel route or the Stripe portal) |
| surprise renewals | email about a week before, with the amount and how to cancel | template written and tested; **not wired** to Stripe's `invoice.upcoming` event or Resend |
| marketing email you cannot stop | no marketing email is sent | true today; add a preference page and list-unsubscribe header before any marketing email exists |

## What to create in Stripe (you create the account and the products)

Test mode first. Two products, four prices, all recurring and charged per unit (the unit is a seat):

| product | price | amount | interval | env variable |
| --- | --- | --- | --- | --- |
| Starter | yearly | $96 per seat (shown as $8 a month) | every year | `STRIPE_PRICE_BASIC_ANNUAL` |
| Starter | monthly | $10 per seat | every month | `STRIPE_PRICE_BASIC_MONTHLY` |
| Team | yearly | $168 per seat (shown as $14 a month) | every year | `STRIPE_PRICE_STANDARD_ANNUAL` |
| Team | monthly | $17.50 per seat | every month | `STRIPE_PRICE_STANDARD_MONTHLY` |

Leave the Studio variables empty. Webhook events and the Customer Portal settings are in `replica/backend.md`.
