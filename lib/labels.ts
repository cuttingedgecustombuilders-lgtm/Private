import type { StatusLabel, Tone } from './types';

// Rules for a status column's labels. The database function update_status_labels enforces the same rules.
export const TONES: Tone[] = ['sage', 'amber', 'coral', 'sky', 'violet', 'rose', 'slate', 'teal'];
export const TONE_NAMES: Record<Tone, string> = { sage: 'Green', amber: 'Amber', coral: 'Red', sky: 'Blue', violet: 'Purple', rose: 'Pink', slate: 'Grey', teal: 'Teal' };
export const MAX_LABELS = 12;
export const MAX_LABEL_LENGTH = 30;

/** One message per problem, keyed by label id ('*' = a problem with the whole list). Empty object = valid. */
export function validateLabels(labels: Pick<StatusLabel, 'id' | 'name' | 'tone'>[]): Record<string, string> {
  const errs: Record<string, string> = {};
  if (labels.length === 0) errs['*'] = 'Keep at least one label.';
  if (labels.length > MAX_LABELS) errs['*'] = `A column can have up to ${MAX_LABELS} labels.`;
  const seen = new Map<string, string>();
  for (const l of labels) {
    const name = l.name.trim();
    if (!name) { errs[l.id] = 'Give this label a name.'; continue; }
    if (name.length > MAX_LABEL_LENGTH) { errs[l.id] = `Use ${MAX_LABEL_LENGTH} characters or fewer.`; continue; }
    if (!TONES.includes(l.tone)) { errs[l.id] = 'Pick a colour.'; continue; }
    const key = name.toLowerCase();
    if (seen.has(key)) { errs[l.id] = 'Another label already has this name.'; errs[seen.get(key)!] ??= 'Another label already has this name.'; continue; }
    seen.set(key, l.id);
  }
  return errs;
}
