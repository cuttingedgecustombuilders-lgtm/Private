# Landing page: Weekly Horse

Built in the project: `/welcome` (landing) and `/pricing`, both public, in `app/(site)/`. The numbers on both pages are read from `lib/plans.ts`, the same place the product reads them, so the page and the billing screen cannot disagree. When the live site is on, signed-out visitors to `/` go to `/welcome` (middleware).

Voice: plain, steady, kind (`brand.md`). Angle A from `fixes.md`: solo workers and teams of 1 to 10 who are tired of paying for seats they do not use.

## The page, section by section

1. **Hero.** Headline: *Plan work for one person or ten. Pay for exactly that.* Line: *Weekly Horse is a board for small teams. Start with one seat, see the price before you pay, and cancel in one step.* One button: **Start free** (opens sign up). Small line: *Free to begin. No card needed.* Below it, a real screenshot of the product (table view).
2. **The problem.** Paraphrased from the two strongest hate themes and the cancelling theme, with no quotes and no product named: paying for seats you do not use; a phone app that does less than the website; a maze when you want to leave. Worded as "some tools", because that is what the research supports.
3. **How it works.** Three steps: make a board, add the work and the people, look at it your way.
4. **Built for small teams.** Four fixes, led first because parity is only the price of entry: one seat is fine; leave in one step; the same on every screen; we only email you about your work.
5. **Everything on the board.** Seven plain bullets for the parity features, with a second screenshot (lanes).
6. **Pricing.** Three small cards (Free, Starter, Team) linking to `/pricing`.
7. **Questions.** Five: seats, cancelling, phone, import ("Not yet."), who it is for.
8. **Final call to action:** *Start with one seat.*

**Proof section: left out on purpose.** There are no users, ratings, press or testimonials to show, and none are invented. Add one only with a real beta user's written permission. The original's reviewers are research, not testimonials.

The page never names another product (tested by `F13-E1`).

## Claims check: what is true today

A claim on the page must be true on the day the page goes public. "Built" means it works in the demo build that the tests cover. Several claims need the live backend first.

| claim on the page | built? | what is still needed before the page goes public |
| --- | --- | --- |
| One seat is fine, no minimum | yes in the billing screen; the live checkout route enforces the floor of editors | run it once against Stripe test mode |
| You see the full price before you pay | yes (monthly and once-a-year totals on the billing screen) | confirm Stripe Checkout shows the same total |
| Viewers and guests do not take a seat | yes in the billing screen and the checkout route; guests need a paid plan | none |
| Cancel from the billing page on any device, boards stay, move to Free | yes in the demo; the webhook downgrade and the "boards stay" rule are tested | **wire Cancel to Stripe** (a cancel route or the portal) |
| It opens in your phone's browser as the full product, no separate app | no horizontal scroll at 390px on every screen is tested; every feature is in the same web app | **try it on a real phone and a real iPad**; the board table is dense on a small screen |
| We only email you about your work: mentions, invites, a heads-up before renewal | no marketing email exists; invite email is written | **wire** the invite, mention and renewal emails to Resend and Stripe |
| Table, board, calendar and timeline views | yes | none (the timeline has no dependency lines, so the page never says Gantt) |
| Automations: when a status changes, tell someone | yes in the browser | the engine must run on a server job before this is true for real users |
| A form anyone can fill in | yes, route written | run it once against Supabase |
| A dashboard across your boards | yes | none |
| Light and dark themes, keyboard operation | yes, scanned and tested | none |
| Any board exports to a CSV file from its menu | yes in the demo (tested, including formula safety and Excel encoding); the same export builder (`lib/csv.ts`) runs on the server when the data is live | none beyond the data swap |
| Can I import from another tool? Not yet. | true | none |

The page is **ready as a draft, not ready to publish**: five rows above are waiting on the backend swap, a real-device check or wiring.
