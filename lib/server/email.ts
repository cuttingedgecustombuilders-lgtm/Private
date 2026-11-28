import { Resend } from 'resend';

// All markup is built here with escaped values, so a person's name can never inject HTML into an email.
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const shell = (title: string, bodyHtml: string, cta?: { label: string; url: string }) => `<!doctype html>
<html><body style="margin:0;background:#fbfaf8;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1b1a17">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #e6e2db;border-radius:12px">
<tr><td style="padding:32px"><div style="font-weight:600;font-size:15px;margin-bottom:24px">Weekly Horse</div>
<h1 style="margin:0 0 12px;font-size:22px;line-height:28px">${esc(title)}</h1>${bodyHtml}
${cta ? `<p style="margin:24px 0 0"><a href="${esc(cta.url)}" style="display:inline-block;background:#0f6b5c;color:#ffffff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:500">${esc(cta.label)}</a></p>
<p style="margin:16px 0 0;font-size:12px;color:#5f5a52">If the button does not work, paste this link into your browser:<br>${esc(cta.url)}</p>` : ''}
</td></tr></table></td></tr></table></body></html>`;

export type Mail = { to: string; subject: string; html: string; text: string };

export function inviteEmail(a: { inviterName: string; accountName: string; role: string; url: string; to: string }): Mail {
  const inviter = a.inviterName || 'A teammate';
  return {
    to: a.to,
    subject: `${inviter} invited you to ${a.accountName} on Weekly Horse`,
    html: shell(`Join ${a.accountName}`, `<p style="margin:0;color:#5f5a52;line-height:22px">${esc(inviter)} invited you to work together as a <b>${esc(a.role)}</b>. The link works for 7 days.</p>`, { label: 'Accept the invite', url: a.url }),
    text: `${inviter} invited you to ${a.accountName} on Weekly Horse as a ${a.role}.\nAccept (valid for 7 days): ${a.url}`,
  };
}
export function mentionEmail(a: { actorName: string; itemName: string; boardName: string; url: string; to: string }): Mail {
  return {
    to: a.to,
    subject: `${a.actorName} mentioned you in "${a.itemName.slice(0, 60)}"`,
    html: shell('You were mentioned', `<p style="margin:0;color:#5f5a52;line-height:22px"><b>${esc(a.actorName)}</b> mentioned you on <b>${esc(a.itemName)}</b> in ${esc(a.boardName)}.</p>`, { label: 'Open the item', url: a.url }),
    text: `${a.actorName} mentioned you on "${a.itemName}" in ${a.boardName}.\nOpen it: ${a.url}`,
  };
}

// Sent about 7 days before a paid plan renews (Stripe's invoice.upcoming event). Says the amount and
// how to cancel, plainly, so a renewal is never a surprise.
export function renewalReminderEmail(a: { to: string; accountName: string; planName: string; seats: number; amount: string; renewsOn: string; billingUrl: string }): Mail {
  const seats = `${a.seats} ${a.seats === 1 ? 'seat' : 'seats'}`;
  return {
    to: a.to,
    subject: `${a.accountName}: your plan renews on ${a.renewsOn}`,
    html: shell('Your plan renews soon', `<p style="margin:0;color:#5f5a52;line-height:22px">${esc(a.accountName)} is on the <b>${esc(a.planName)}</b> plan with ${esc(seats)}. On <b>${esc(a.renewsOn)}</b> we will charge <b>${esc(a.amount)}</b>.</p><p style="margin:12px 0 0;color:#5f5a52;line-height:22px">To change seats or cancel, open Plans and billing. It takes one step and works on any device.</p>`, { label: 'Open Plans and billing', url: a.billingUrl }),
    text: `${a.accountName} is on the ${a.planName} plan with ${seats}. On ${a.renewsOn} we will charge ${a.amount}.\nTo change seats or cancel (one step, any device): ${a.billingUrl}`,
  };
}

// Sends through Resend from your own verified domain. Returns the error instead of throwing, so a failed
// email never fails the action that triggered it; callers log it.
export async function sendMail(m: Mail, env: { RESEND_API_KEY: string; EMAIL_FROM: string }): Promise<{ ok: boolean; error?: string }> {
  const r = await new Resend(env.RESEND_API_KEY).emails.send({ from: env.EMAIL_FROM, to: m.to, subject: m.subject, html: m.html, text: m.text });
  return r.error ? { ok: false, error: r.error.message } : { ok: true };
}
