// Shapes follow replica/architecture.md. Cell values are typed per column type.
export type Tone = 'sage' | 'amber' | 'coral' | 'sky' | 'violet' | 'rose' | 'slate' | 'teal';
export type ColumnType = 'status' | 'people' | 'date' | 'text' | 'numbers';

export interface User { id: string; name: string; initials: string; tone: Tone }
export interface StatusLabel { id: string; name: string; tone: Tone }
export interface Column {
  id: string; boardId: string; type: ColumnType; title: string;
  settings: { labels?: StatusLabel[]; unit?: string };
  position: number;
}
export interface Group { id: string; boardId: string; title: string; tone: Tone; position: number; collapsed: boolean }
export interface Item { id: string; boardId: string; groupId: string; name: string; position: number; createdAt: string }
export type CellValue = string | number | string[] | null;
export interface Board { id: string; workspaceId: string; name: string; description: string; tone: Tone }
export interface Update { id: string; itemId: string; authorId: string; body: string; mentions: string[]; createdAt: string }
export interface Activity { id: string; itemId: string; userId: string; text: string; createdAt: string }
export interface Workspace { id: string; name: string }

export interface State {
  workspaces: Workspace[];
  users: User[];
  boards: Board[];
  groups: Group[];
  columns: Column[];
  items: Item[];
  cells: Record<string, CellValue>; // key: `${itemId}:${columnId}`
  updates: Update[];
  activity: Activity[];
  currentUserId: string;
}
