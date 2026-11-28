# Launch plan: Weekly Horse

Prepared 2026-11-28. Order matters: the first section is a list of things that must exist before anyone outside sees the page.

## 0. Blockers: do these before the page goes public

| blocker | who | why |
| --- | --- | --- |
| Run the name checks and ask a trademark lawyer (`brand.md`) | you | the name is unchecked |
| Real logo, favicon, app icon, social image (`brand.md` brief) | you or a designer | the current mark is temporary; the pages have no social image |
| **Privacy policy and terms of service**, listing every processor (Supabase, Stripe, Resend, the host, analytics) | you, ideally with a lawyer | neither page exists and the listings, sign up and Stripe all need them. I did not draft legal text. |
| **A refund policy** (decision in `pricing.md`) | you | stated nowhere yet |
| Move the screens onto the real database and wire cancel, emails and automations (`backend.md`) | needs your Supabase, Stripe and Resend keys | five landing claims depend on it |
| **Export a board to CSV** | build | people will not trust a tool they cannot leave with their data; the FAQ deliberately says nothing about it, so add the feature before adding the sentence |
| Try the product on a real phone and a real iPad | you, or I with a device | the "same on every screen" claim |
| Fix the unreviewed colour list in `brand.json`, re-run the sweep | you / me | `brand.md` |

## 1. Before launch: a waitlist and a beta list

- **Use the product's own form.** Make a board called "Waitlist" and turn on its public form (Form button). Ask for an email and "what do you track today?". Answers land on the board, and it shows the product working. Put the link on the landing page as a secondary button until sign up is live. This needs the live database; in the demo build it saves only in one browser.
- **Beta list:** the first 10 to 20 people, below. Offer free use for the beta in return for a weekly conversation. Ask for written permission before showing any of their words anywhere.

## 2. Measure from day one

You choose and create these accounts; none exist yet.

- **Analytics that respects privacy** (for example Plausible or PostHog). Track four things only: visits to `/welcome`, clicks on Start free, workspaces created, and a second session within a week. Without those you cannot tell whether the angle works.
- **Error tracking** (for example Sentry): browser and server. The test suite catches known paths; real use finds the rest.
- Both go in the privacy policy.

## 3. Where unhappy users are, and how to show up

The research found them in three places: the App Store reviews of the original's app (I cannot post there, and should not), Hacker News, and, probably, small-business and freelance communities. I did **not** read Reddit or any forum (blocked or restricted), so the communities below are guesses to check, not findings.

- Hacker News: the reviews show people talking about tools in "show" and "ask" threads. A launch post fits there. Rules to follow: be factual, say it is yours, answer every comment, never ask for upvotes.
- To check by reading, as a person would: r/projectmanagement, r/freelance, r/smallbusiness, r/Entrepreneur. Look for threads where people ask for a tool and complain about seat minimums, and answer helpfully. Disclose that you made Weekly Horse. Do not post the link as an ad. Read each community's rules first.
- Do not message the App Store reviewers; they are anonymous in any case.

## 4. The launch posts (lead with the fix)

**Hacker News**, as "Show HN" once sign up is live:

> Show HN: Weekly Horse, a work board with no seat minimum and one-step cancel
>
> I wanted a board (table, kanban, calendar, timeline) for a team of two without paying for five seats. Weekly Horse starts at one seat, shows the total before you pay, doesn't charge for viewers or guests, and cancelling is one button that leaves your boards intact. Free plan has three boards. It's small on purpose: no AI features, no import yet (CSV export is next). I'd love to know what breaks.

**Product Hunt**, tagline: *Plan work for one person or ten. Pay for exactly that.* First comment: the same story, plus the three things it does not have yet (import, Gantt dependencies, native apps). Do not ask for upvotes or use any ranking claim.

Both posts only become true after the section 0 blockers. Do not post them before.

## 5. The first ten conversations

Find ten people who are a freelancer or in a team of two to ten and currently use a spreadsheet or a tool they find too big. Start with people you know, then communities you actually belong to. Give them free use. Talk to each by hand within their first week. Ask five things:

1. What are you tracking right now, and in what?
2. What made you look for something else?
3. Show me what you did in the first ten minutes. (Watch; do not explain.)
4. What did you expect to find that was not there?
5. What would you pay for this, and what would make you cancel?

Write down their words exactly. After ten, re-read `fixes.md` against what they said: it is a sample of App Store reviewers, and your first users are the real test of angle A.

## 6. Store listing (later)

`listing.json` is a draft that passes the linter (0 errors, 0 warnings). **Do not submit it yet.** There is no iOS or Android app; Weekly Horse is a website today.

- **Apple's review rules:** a wrapper around a website with nothing native is at risk of rejection under the minimum-functionality rule (4.2), and the copycat rule (4.1) rejects apps that look like another app. Build something native to justify the app (push notifications, a home-screen widget, working offline), and put the fixes in the first screenshots and the first lines of the description, as the draft does.
- **Still to prepare:** screenshots at the sizes the stores currently require (check App Store Connect and Play Console when you upload), privacy labels and the Play data safety form, privacy policy and support URLs, age rating, and review notes with a demo account.
- The listing contains the original's name nowhere, and no competitor names.
