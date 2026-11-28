import type { Plan } from './types';

// One source of truth for plan limits, used by the browser, the server routes and the Stripe webhook.
// The database enforces the same Free limits (see enforce_board_limit and enforce_guest_plan in the migration).
export const FREE_BOARD_LIMIT = 3;
export const PLAN_INFO: Record<Plan, { name: string; seatPrice: number; boards: number | null; runs: number; guests: boolean; blurb: string }> = {
  free: { name: 'Free', seatPrice: 0, boards: FREE_BOARD_LIMIT, runs: 250, guests: false, blurb: 'For trying it out with a small crew.' },
  basic: { name: 'Starter', seatPrice: 8, boards: null, runs: 1000, guests: true, blurb: 'Unlimited boards for a growing team.' },
  standard: { name: 'Team', seatPrice: 14, boards: null, runs: 25000, guests: true, blurb: 'More automation and every view.' },
  pro: { name: 'Studio', seatPrice: 22, boards: null, runs: 250000, guests: true, blurb: 'Heavy automation and priority help.' },
};
// The three plans on sale at launch. Studio stays in the data model (and the webhook) so it can be switched on later.
export const LAUNCH_PLANS = ['free', 'basic', 'standard'] as const;
export const PAID_PLANS = ['basic', 'standard', 'pro'] as const;
export type PaidPlan = (typeof PAID_PLANS)[number];
export type Period = 'annual' | 'monthly';
