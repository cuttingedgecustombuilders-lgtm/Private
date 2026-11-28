import type { Metadata } from 'next';
import Link from 'next/link';
import { LAUNCH_PLANS, PLAN_INFO } from '@/lib/plans';

export const metadata: Metadata = {
  title: 'Pricing: Weekly Horse',
  description: 'Free, then per seat. No seat minimum, viewers and guests are free, and you can cancel in one step.',
};
const MONTHLY_PREMIUM = 1.25; // monthly billing costs 25% more per seat than yearly, so yearly saves 20%
const money = (n: number) => `$${(Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0 })}`;

export default function Pricing() {
  return (
    <>
      <section className="hero" style={{ paddingBottom: 'var(--space-6)' }}>
        <h1>Simple pricing</h1>
        <p className="lede">Free to begin. Then you pay per person who edits. One seat is fine, and you see the total before you pay.</p>
      </section>
      <section aria-label="Plans">
        <div className="plans">
          {LAUNCH_PLANS.map((id) => {
            const p = PLAN_INFO[id];
            return (
              <div key={id} className="plan card">
                <h2 className="wt" style={{ marginBottom: 0 }}>{p.name}</h2>
                <p className="sub" style={{ margin: 0 }}>{p.blurb}</p>
                <p className="price">{p.seatPrice === 0 ? 'Free' : money(p.seatPrice)}{p.seatPrice > 0 && <small> per seat a month, billed yearly</small>}</p>
                {p.seatPrice > 0 && <p className="help" style={{ margin: 0 }}>{money(p.seatPrice * MONTHLY_PREMIUM)} per seat if you pay month by month. Yearly saves 20%.</p>}
                <ul className="feat">
                  <li>{p.boards === null ? 'Unlimited boards' : `${p.boards} boards`}</li>
                  <li>{p.runs.toLocaleString('en-US')} automation runs a month</li>
                  <li>{p.guests ? 'Guest access' : 'No guest access'}</li>
                  <li>Table, board, calendar and timeline</li>
                  <li>Viewers are free</li>
                </ul>
                <Link href="/login?mode=up" className={`btn${id === 'free' ? '' : ' primary'}`} style={{ justifyContent: 'center' }}>{id === 'free' ? 'Start free' : `Start with ${p.name}`}</Link>
              </div>
            );
          })}
        </div>
      </section>
      <section aria-labelledby="bill">
        <h2 id="bill">How billing works</h2>
        <dl className="faq">
          <dt>What counts as a seat?</dt><dd>Anyone who can edit: admins and members. Viewers and guests are free.</dd>
          <dt>Is there a minimum?</dt><dd>No. You can buy one seat. The most you pay is the number you choose, never more.</dd>
          <dt>When do I see the price?</dt><dd>Before you pay: the total a month, and the amount billed once a year if you pay yearly.</dd>
          <dt>Will I be told before a renewal?</dt><dd>Yes. We email you about a week before, with the amount and how to cancel.</dd>
          <dt>How do I cancel?</dt><dd>Plans and billing, then Cancel plan. One step, any device. Your boards stay and you move to Free.</dd>
        </dl>
      </section>
    </>
  );
}
