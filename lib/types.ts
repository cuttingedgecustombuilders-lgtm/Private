// Shapes follow replica/architecture.md. Cell values are typed per column type.
export type Tone = 'sage' | 'amber' | 'coral' | 'sky' | 'violet' | 'rose' | 'slate' | 'teal';
export type ColumnType = 'status' | 'people' | 'date' | 'timeline' | 'text' | 'long_text' | 'numbers';

export interface User { id: string; name: string; initials: string; tone: Tone }
export interface StatusLabel { id: string; name: string; tone: Tone }
export interface Column {
  id: string; boardId: string; type: ColumnType; title: string;
  settings: { labels?: StatusLabel[]; unit?: string };
  position: number;
}
export interface Group { id: string; boardId: string; title: string; tone: Tone; position: number; collapsed: boolean }
export interface Item { id: string; boardId: string; groupId: string; name: string; position: number; createdAt: string; parentId?: string | null }
export type CellValue = string | number | string[] | null;
export interface Board { id: string; workspaceId: string; name: string; description: string; tone: Tone }
export interface Update { id: string; itemId: string; authorId: string; body: string; mentions: string[]; createdAt: string }
export interface Activity { id: string; itemId: string; userId: string; text: string; createdAt: string }
export type Role = 'admin' | 'member' | 'viewer' | 'guest';
export interface Member { id: string; userId: string | null; email: string; role: Role; pending: boolean }
export type Trigger =
  | { type: 'status_changed'; columnId: string; labelId: string | null }  // labelId null = any change
  | { type: 'item_created' };
export type Action =
  | { type: 'notify'; userId: string }
  | { type: 'set_status'; columnId: string; labelId: string }
  | { type: 'assign'; columnId: string; userId: string };
export interface Automation { id: string; boardId: string; name: string; enabled: boolean; trigger: Trigger; action: Action; runs: number }
export interface Notification {
  id: string; userId: string; kind: 'mention' | 'assigned' | 'automation';
  itemId: string; boardId: string; actorId: string | null; text: string; createdAt: string; readAt: string | null;
}
export type Plan = 'free' | 'basic' | 'standard' | 'pro';
export interface FormQuestion { columnId: string | 'name'; label: string; required: boolean }
export interface FormConfig { id: string; boardId: string; slug: string; title: string; intro: string; enabled: boolean; questions: FormQuestion[] }
export interface SavedViewSettings { search: string; statusIds: string[]; personIds: string[]; sortColId: string | null; sortDir: 'asc' | 'desc'; groupBy: string | null }
export interface SavedView { id: string; boardId: string; name: string; settings: SavedViewSettings; createdBy: string; createdAt: string }
export interface Workspace { id: string; name: string }

export interface State {
  workspaces: Workspace[];
  currentWorkspaceId: string;
  users: User[];
  boards: Board[];
  groups: Group[];
  columns: Column[];
  items: Item[];
  cells: Record<string, CellValue>; // key: `${itemId}:${columnId}`
  plan: Plan;
  seats: number;
  annual: boolean;
  forms: FormConfig[];
  savedViews: SavedView[];
  members: Member[];
  automations: Automation[];
  notifications: Notification[];
  updates: Update[];
  activity: Activity[];
  currentUserId: string;
}
