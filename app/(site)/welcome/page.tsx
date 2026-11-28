import type { Metadata } from 'next';
import Link from 'next/link';
import { PLAN_INFO } from '@/lib/plans';

export const metadata: Metadata = {
  title: 'Weekly Horse: plan work for one person or ten',
  description: 'A board for small teams. Table, kanban, calendar and timeline in one place. Start with one seat, see the price before you pay, cancel in one step.',
};

const STEPS = [
  { n: '1', t: 'Make a board', d: 'Start from a template for projects, deals or content, or from a blank page.' },
  { n: '2', t: 'Add the work and the people', d: 'Give each item a status, an owner, a date or a timeline. Add the columns you need and nothing else.' },
  { n: '3', t: 'Look at it your way', d: 'Switch between table, board, calendar and timeline. Share a link so anyone can send you a request.' },
];
const FIXES = [
  { t: 'One seat is fine', d: 'There is no minimum number of seats. You see the full price before you pay. Viewers and guests do not take a seat.' },
  { t: 'Leave in one step', d: 'Cancel from the billing page, on any device. Your boards stay, and you move to the Free plan.' },
  { t: 'The same on every screen', d: 'It opens in your phone’s browser as the full product, so there is no cut-down app to install and no app that falls behind the website.' },
  { t: 'We only email you about your work', d: 'Mentions, invites and a heads-up before a renewal. No marketing email you did not ask for.' },
];
const FEATURES = [
  'Table, board, calendar and timeline views',
  'Status, people, date, timeline, number and text columns',
  'A detail panel for every item, with updates and @mentions',
  'Automations: “when a status changes, tell someone”',
  'A form anyone can fill in, with answers landing on your board',
  'A dashboard across all your boards',
  'Light and dark themes, and everything works from the keyboard',
];
const money = (n: number) => `$${n}`;

export default function Welcome() {
  const p = PLAN_INFO;
  return (
    <>
      <section className="hero">
        <h1>Plan work for one person or ten. Pay for exactly that.</h1>
        <p className="lede">Weekly Horse is a board for small teams. Start with one seat, see the price before you pay, and cancel in one step.</p>
        <p className="cta"><Link href="/login?mode=up" className="btn primary">Start free</Link><Link href="/pricing" className="btn ghost">See pricing</Link></p>
        <p className="fine">Free to begin. No card needed.</p>
        <figure className="shot">
          <img src="/shots/board.png" width={1440} height={900} alt="A Weekly Horse board in table view: groups of items with status, owner, due date and budget columns." />
        </figure>
      </section>

      <section className="band" aria-labelledby="problem">
        <h2 id="problem">What you should not have to put up with</h2>
        <ul className="three">
          <li><b>Paying for seats you do not use.</b> Some tools only sell plans for three or five people, which is a lot when you are one or two.</li>
          <li><b>A phone app that does less than the website.</b> If you work from a phone or a tablet, you should not get the lesser version.</li>
          <li><b>A maze when you want to leave.</b> Cancelling should take about as long as signing up.</li>
        </ul>
      </section>

      <section aria-labelledby="how">
        <h2 id="how">How it works</h2>
        <ol className="steps">{STEPS.map((s) => <li key={s.n}><span className="num2">{s.n}</span><b>{s.t}</b><span>{s.d}</span></li>)}</ol>
      </section>

      <section className="band" aria-labelledby="fixes">
        <h2 id="fixes">Built for small teams</h2>
        <div className="grid2">{FIXES.map((f) => <div key={f.t} className="fix"><h3>{f.t}</h3><p>{f.d}</p></div>)}</div>
      </section>

      <section aria-labelledby="has">
        <h2 id="has">Everything on the board</h2>
        <ul className="ticks">{FEATURES.map((f) => <li key={f}>{f}</li>)}</ul>
        <figure className="shot"><img src="/shots/kanban.png" width={1440} height={900} alt="The same board shown as lanes by status, with cards you can drag between lanes." /></figure>
      </section>

      <section className="band" aria-labelledby="price">
        <h2 id="price">Pricing</h2>
        <div className="plans">
          <div className="plan card"><h3>{p.free.name}</h3><p className="price">{money(0)}</p><p>{p.free.boards} boards, {p.free.runs} automation runs a month. For trying it out.</p></div>
          <div className="plan card"><h3>{p.basic.name}</h3><p className="price">{money(p.basic.seatPrice)}<small> per seat a month, billed yearly</small></p><p>Unlimited boards, guests, {p.basic.runs.toLocaleString('en-US')} automation runs a month.</p></div>
          <div className="plan card"><h3>{p.standard.name}</h3><p className="price">{money(p.standard.seatPrice)}<small> per seat a month, billed yearly</small></p><p>Everything in {p.basic.name}, plus {p.standard.runs.toLocaleString('en-US')} automation runs a month.</p></div>
        </div>
        <p className="fine"><Link href="/pricing">Full details and billing questions</Link></p>
      </section>

      <section aria-labelledby="faq">
        <h2 id="faq">Questions</h2>
        <dl className="faq">
          <dt>Do I have to buy several seats?</dt><dd>No. One seat is fine. You see the total before you pay, and viewers and guests are free.</dd>
          <dt>Can I cancel any time?</dt><dd>Yes. Open Plans and billing and choose Cancel plan. It works on any device, and your boards stay.</dd>
          <dt>Does it work on my phone?</dt><dd>It opens in your phone’s browser as the full product. There is no separate app.</dd>
          <dt>Can I take my data with me?</dt><dd>Yes. Any board exports to a CSV file from its menu, and it opens in any spreadsheet.</dd>
          <dt>Can I import from another tool?</dt><dd>Not yet.</dd>
          <dt>Who is it for?</dt><dd>Freelancers and teams of one to ten who want a board without the extras.</dd>
        </dl>
      </section>

      <section className="hero final">
        <h2>Start with one seat.</h2>
        <p className="cta"><Link href="/login?mode=up" className="btn primary">Start free</Link></p>
      </section>
    </>
  );
}
