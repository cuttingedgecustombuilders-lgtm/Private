'use client';
import { useState } from 'react';
import { Modal } from '@/components/Modal';
import { Icon } from '@/components/Icon';
import { PLAN_INFO, setPlan, useStore } from '@/lib/store';
import { LAUNCH_PLANS } from '@/lib/plans';
import type { Plan } from '@/lib/types';

const ORDER: Plan[] = [...LAUNCH_PLANS];
const MONTHLY_PREMIUM = 1.25; // monthly billing costs 25% more per seat than annual
const money = (n: number) => `$${(Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0 })}`;

export default function Billing() {
  const s = useStore();
  const [annual, setAnnual] = useState(s.annual);
  const [seats, setSeats] = useState(s.seats);
  const [confirm, setConfirm] = useState<Plan | null>(null);
  const me = s.members.find((m) => m.userId === s.currentUserId);
  const isAdmin = me?.role === 'admin';
  // Only people who can edit take a seat. Viewers and guests are free.
  const seatsInUse = s.members.filter((m) => !m.pending && (m.role === 'admin' || m.role === 'member')).length;
  const free = s.members.filter((m) => !m.pending && (m.role === 'viewer' || m.role === 'guest')).length;
  const price = (p: Plan) => PLAN_INFO[p].seatPrice * (annual ? 1 : MONTHLY_PREMIUM);
  const total = (p: Plan) => price(p) * seats;

  return (
    <div className="page">
      <h1>Plans and billing</h1>
      <p className="sub">You are on the <b>{PLAN_INFO[s.plan].name}</b> plan with {s.seats} {s.seats === 1 ? 'seat' : 'seats'}. {seatsInUse} in use{free > 0 ? `, plus ${free} free ${free === 1 ? 'viewer or guest' : 'viewers and guests'}` : ''}.</p>
      {!isAdmin && <p className="stubnote">Only admins can change the plan. Ask an admin to upgrade.</p>}
      {s.plan !== 'free' && isAdmin && (
        <p style={{ margin: 'var(--space-4) 0 0' }}>
          <button className="linkbtn" style={{ margin: 0 }} onClick={() => setConfirm('free')}>Cancel plan</button>
          <span className="help" style={{ marginLeft: 'var(--space-3)' }}>One step, from any device. Your boards stay.</span>
        </p>
      )}

      <div style={{ display: 'flex', gap: 'var(--space-6)', alignItems: 'flex-end', flexWrap: 'wrap', marginTop: 'var(--space-6)' }}>
        <div role="radiogroup" aria-label="Billing period" className="seg">
          <button role="radio" aria-checked={annual} className={annual ? 'on' : ''} onClick={() => setAnnual(true)}>Yearly</button>
          <button role="radio" aria-checked={!annual} className={!annual ? 'on' : ''} onClick={() => setAnnual(false)}>Monthly</button>
        </div>
        <div className="field">
          <label htmlFor="seats">Seats</label>
          <input id="seats" className="inp" type="number" min={Math.max(1, seatsInUse)} max={500} value={seats} style={{ width: 'var(--space-10)' }}
            onChange={(e) => setSeats(Math.max(1, Math.min(500, Number(e.target.value) || 1)))} aria-describedby="seats-help" />
        </div>
        <span id="seats-help" className="help" style={{ margin: 0 }}>You need at least {Math.max(1, seatsInUse)} for the people who edit. Viewers and guests are free.</span>
      </div>

      <div className="plans">
        {ORDER.map((p) => {
          const info = PLAN_INFO[p]; const current = s.plan === p;
          return (
            <section key={p} className={`plan card${current ? ' cur' : ''}`} aria-label={`${info.name} plan`}>
              <h2 className="wt" style={{ marginBottom: 'var(--space-2)' }}>{info.name} {current && <span className="you">Current</span>}</h2>
              <p className="sub" style={{ margin: 0 }}>{info.blurb}</p>
              <div className="price num"><span>{info.seatPrice === 0 ? 'Free' : money(price(p))}</span>{info.seatPrice > 0 && <small> per seat / month</small>}</div>
              <ul className="feat">
                <li><Icon name="check" /> {info.boards === null ? 'Unlimited boards' : `${info.boards} boards`}</li>
                <li><Icon name="check" /> {info.runs.toLocaleString('en-US')} automation runs a month</li>
                <li><Icon name="check" /> {info.guests ? 'Guest access' : <span style={{ color: 'var(--color-text-subtle)' }}>No guest access</span>}</li>
              </ul>
              {info.seatPrice > 0 && <p className="help">{money(total(p))} a month{annual ? `, ${money(total(p) * 12)} billed once a year` : ''} for {seats} {seats === 1 ? 'seat' : 'seats'}</p>}
              <button className={`btn${current ? '' : ' primary'}`} disabled={!isAdmin || current} style={{ justifyContent: 'center', width: '100%' }} onClick={() => (p === 'free' ? setConfirm(p) : setConfirm(p))}>
                {current ? 'Your plan' : ORDER.indexOf(p) < ORDER.indexOf(s.plan) ? `Switch to ${info.name}` : `Upgrade to ${info.name}`}
              </button>
            </section>
          );
        })}
      </div>
      <p className="stubnote">Demo build: no card is charged and no payment provider is connected. Choosing a plan only changes this browser&apos;s copy of the workspace.</p>

      {confirm && (
        <Modal title={confirm === 'free' ? 'Cancel your plan?' : `Switch to ${PLAN_INFO[confirm].name}?`} onClose={() => setConfirm(null)}>
          {(
            <>
              <p style={{ marginTop: 0 }}>
                {confirm === 'free' ? `You will move to the Free plan: ${PLAN_INFO.free.boards} boards for new work, no guests, ${PLAN_INFO.free.runs} automation runs a month.${s.boards.length > (PLAN_INFO.free.boards ?? 0) ? ` You have ${s.boards.length} boards. They all stay and stay readable; you just cannot add another until you are under ${PLAN_INFO.free.boards}.` : ' Your boards stay.'}`
                  : `${seats} ${seats === 1 ? 'seat' : 'seats'} at ${money(price(confirm))} each is ${money(total(confirm))} a month${annual ? ', billed yearly' : ''}.`}
              </p>
              <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
                <button className="btn primary" data-autofocus onClick={async () => { await setPlan(confirm, seats, annual); setConfirm(null); }}>{confirm === 'free' ? 'Cancel my plan' : 'Confirm'}</button>
                <button className="btn" onClick={() => setConfirm(null)}>{confirm === 'free' ? 'Keep my plan' : 'Cancel'}</button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
