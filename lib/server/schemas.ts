import { z } from 'zod';

// Every route validates its input here, on the server, before touching anything.
export const emailSchema = z.string().trim().toLowerCase().email().max(254);
export const roleSchema = z.enum(['admin', 'member', 'viewer', 'guest']);

export const inviteBody = z.object({ accountId: z.string().uuid(), email: emailSchema, role: roleSchema });
export const checkoutBody = z.object({
  accountId: z.string().uuid(),
  plan: z.enum(['basic', 'standard']),   // the plans on sale; Studio is off until switched on
  period: z.enum(['annual', 'monthly']),
  seats: z.number().int().min(1).max(500),
});
export const portalBody = z.object({ accountId: z.string().uuid() });
export const formAnswers = z.object({
  answers: z.record(z.string().max(64), z.string().max(2000)).refine((a) => Object.keys(a).length <= 40, 'too many answers'),
  website: z.string().max(200).optional(), // honeypot: real people leave it empty
});
export const slugSchema = z.string().regex(/^[a-z0-9-]{6,80}$/);
