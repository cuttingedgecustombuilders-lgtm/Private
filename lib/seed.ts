import type { State, StatusLabel, Tone } from './types';

const labels: StatusLabel[] = [
  { id: 'l-done', name: 'Done', tone: 'sage' },
  { id: 'l-work', name: 'In progress', tone: 'amber' },
  { id: 'l-block', name: 'Blocked', tone: 'coral' },
  { id: 'l-review', name: 'In review', tone: 'violet' },
  { id: 'l-plan', name: 'Planned', tone: 'sky' },
];

function board(id: string, name: string, description: string, tone: Tone) {
  return { id, workspaceId: 'w1', name, description, tone };
}

export function seed(): State {
  const b = 'b1';
  const cols = [
    { id: 'c-status', boardId: b, type: 'status' as const, title: 'Status', settings: { labels }, position: 1 },
    { id: 'c-owner', boardId: b, type: 'people' as const, title: 'Owner', settings: {}, position: 2 },
    { id: 'c-due', boardId: b, type: 'date' as const, title: 'Due', settings: {}, position: 3 },
    { id: 'c-time', boardId: b, type: 'timeline' as const, title: 'Timeline', settings: {}, position: 3.5 },
    { id: 'c-budget', boardId: b, type: 'numbers' as const, title: 'Budget', settings: { unit: '$' }, position: 4 },
    { id: 'c-notes', boardId: b, type: 'text' as const, title: 'Notes', settings: {}, position: 5 },
  ];
  const items: State['items'] = [];
  const cells: State['cells'] = {};
  const add = (id: string, groupId: string, pos: number, name: string,
    status: string | null, owners: string[], due: string | null, budget: number | null, notes = '', range: string[] | null = null) => {
    items.push({ id, boardId: b, groupId, name, position: pos, createdAt: '2026-11-01T09:00:00Z' });
    cells[`${id}:c-status`] = status; cells[`${id}:c-owner`] = owners; cells[`${id}:c-due`] = due;
    cells[`${id}:c-budget`] = budget; cells[`${id}:c-time`] = range; cells[`${id}:c-notes`] = notes;
  };
  add('i1', 'g1', 1, 'Finalise pricing page copy', 'l-done', ['u1'], '2026-11-18', 1200, 'Signed off by Maya', ['2026-11-09', '2026-11-18']);
  add('i2', 'g1', 2, 'Record onboarding walkthrough', 'l-work', ['u2', 'u3'], '2026-11-27', 3450, '', ['2026-11-23', '2026-11-30']);
  add('i3', 'g1', 3, 'Press kit and partner assets with a very long name that has to truncate gracefully instead of breaking the row', 'l-block', ['u4'], '2026-11-21', 860, 'Waiting on logos', ['2026-11-12', '2026-11-24']);
  add('i4', 'g1', 4, 'Legal review of terms', 'l-review', ['u5'], '2026-12-02', 2000, '', ['2026-11-26', '2026-12-02']);
  add('i5', 'g1', 5, 'Holiday email sequence', null, [], null, null);
  add('i6', 'g2', 1, 'Plan January roadmap offsite', 'l-plan', ['u1', 'u2'], '2026-12-15', 5200, '', ['2026-12-07', '2026-12-15']);
  add('i7', 'g2', 2, 'Customer interview round three', 'l-plan', ['u3'], '2026-12-10', null, '', ['2026-12-01', '2026-12-10']);
  // subitems of "Record onboarding walkthrough": same columns, always in the parent's group
  const subitem = (id: string, pos: number, name: string, status: string | null) => {
    items.push({ id, boardId: b, groupId: 'g1', parentId: 'i2', name, position: pos, createdAt: '2026-11-02T09:00:00Z' });
    cells[`${id}:c-status`] = status; cells[`${id}:c-owner`] = []; cells[`${id}:c-due`] = null; cells[`${id}:c-budget`] = null; cells[`${id}:c-notes`] = ''; cells[`${id}:c-time`] = null;
  };
  subitem('i2a', 1, 'Write the script', 'l-done');
  subitem('i2b', 2, 'Record the screen share', 'l-work');
  subitem('i2c', 3, 'Edit and upload', null);
  add('i8', 'g3', 1, 'Ship board templates', 'l-done', ['u2'], '2026-10-30', 900);

  return {
    currentUserId: 'u1',
    workspaces: [{ id: 'w1', name: 'Studio' }],
    currentWorkspaceId: 'w1',
    users: [
      { id: 'u1', name: 'Maya Rivera', initials: 'MR', tone: 'sage' },
      { id: 'u2', name: 'Jon Kessler', initials: 'JK', tone: 'violet' },
      { id: 'u3', name: 'Ana Lopes', initials: 'AL', tone: 'sky' },
      { id: 'u4', name: 'Tess Sorensen', initials: 'TS', tone: 'amber' },
      { id: 'u5', name: 'Nia Patel', initials: 'NP', tone: 'rose' },
    ],
    boards: [
      board('b1', 'Q4 launch plan', 'Everything shipping before the holiday freeze, in one place.', 'teal'),
      board('b2', 'Client onboarding', 'Steps every new client goes through.', 'amber'),
      board('b3', 'Brand refresh', 'Naming, identity and rollout.', 'violet'),
    ],
    groups: [
      { id: 'g1', boardId: b, title: 'This sprint', tone: 'sage', position: 1, collapsed: false },
      { id: 'g2', boardId: b, title: 'Next up', tone: 'sky', position: 2, collapsed: false },
      { id: 'g3', boardId: b, title: 'Shipped', tone: 'slate', position: 3, collapsed: true },
    ],
    columns: cols,
    items,
    cells,
    plan: 'free',
    seats: 5,
    annual: true,
    forms: [],
    savedViews: [],
    members: [
      { id: 'm1', userId: 'u1', email: 'maya@studio.example', role: 'admin', pending: false },
      { id: 'm2', userId: 'u2', email: 'jon@studio.example', role: 'member', pending: false },
      { id: 'm3', userId: 'u3', email: 'ana@studio.example', role: 'member', pending: false },
      { id: 'm4', userId: 'u4', email: 'tess@studio.example', role: 'viewer', pending: false },
      { id: 'm5', userId: 'u5', email: 'nia@studio.example', role: 'member', pending: false },
    ],
    automations: [
      { id: 'a1', boardId: b, name: 'Tell Maya when something is blocked', enabled: true, runs: 3,
        trigger: { type: 'status_changed', columnId: 'c-status', labelId: 'l-block' }, action: { type: 'notify', userId: 'u1' } },
    ],
    notifications: [
      { id: 'n1', userId: 'u1', kind: 'mention', itemId: 'i3', boardId: b, actorId: 'u4', text: 'mentioned you in "Press kit and partner assets…"', createdAt: '2026-11-27T08:20:00Z', readAt: null },
      { id: 'n2', userId: 'u1', kind: 'assigned', itemId: 'i6', boardId: b, actorId: 'u2', text: 'assigned you to "Plan January roadmap offsite"', createdAt: '2026-11-26T16:45:00Z', readAt: null },
      { id: 'n3', userId: 'u1', kind: 'automation', itemId: 'i3', boardId: b, actorId: null, text: 'An automation flagged "Press kit and partner assets…" as blocked', createdAt: '2026-11-25T10:00:00Z', readAt: '2026-11-25T12:00:00Z' },
    ],
    updates: [
      { id: 'up1', itemId: 'i2', authorId: 'u2', body: 'Script is locked. Recording starts after lunch, @Ana can you check the screen share setup?', mentions: ['u3'], createdAt: '2026-11-26T14:10:00Z' },
      { id: 'up2', itemId: 'i2', authorId: 'u3', body: 'Checked, all good. I added a spare mic in the studio.', mentions: [], createdAt: '2026-11-26T15:02:00Z' },
    ],
    activity: [],
  };
}
