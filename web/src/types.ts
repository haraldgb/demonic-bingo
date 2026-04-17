export type ProfileId  = 'P1' | 'P2' | 'P3' | 'P4';
export type Team       = 'RED' | 'GREEN';
export type Tier       = 'EASY' | 'MEDIUM';
export type AvatarSlug = 'lukas' | 'harald' | 'fredrik' | 'oyvind';
export type CellState = 'ACTIVE' | 'COMPLETED' | 'DISABLED' | 'SCORED';
export type PoolState = 'ACTIVE' | 'COMPLETED' | 'DISABLED' | 'SCORED' | 'INACTIVE';
export type DrunkState = 'sober' | 'tipsy' | 'drunk' | 'blasted';
export type DrunkStateOverride = DrunkState | 'sleeping' | null;

export interface ProfileCompleted { easy: number; medium: number; }
export interface Profile {
  id: ProfileId; team: Team; displayName: string;
  totalLevel?: number; combatLevel?: number; rsn?: string;
  avatarSlug?: AvatarSlug | null;
  drinkUnits: number;
  drinkStateOverride?: DrunkStateOverride;
  completed: ProfileCompleted;
}
export interface Score   { team: Team; easyPoints: number; mediumPoints: number; total: number; }
export interface BoardCell { taskId: number; state: CellState; }
export interface Board {
  roundId: number; tier: Tier; team: Team;
  size: number; rerollsUsed: number; disablesUsed: number;
  cells: BoardCell[];
}
export interface PoolEntry {
  taskId: number; index: number;
  redState: PoolState; greenState: PoolState;
}
export interface PoolTier {
  tier: Tier; entries: PoolEntry[];
  divider: { red: number; green: number };
}
export interface Task {
  id: number; name: string; description: string; tier: string; area: string;
  enabledArea: boolean; banned: boolean;
}
export interface LogEntry {
  id: number; ts: string;
  actorKind: 'PROFILE' | 'ADMIN' | 'SYSTEM';
  actorProfileId: ProfileId | null;
  source: 'WEB' | 'PLUGIN' | 'SYSTEM';
  type: string; message: string;
}
export interface FirstCompleter {
  team: Team; taskId: number; profileId: ProfileId; taskName: string;
}
export interface GameState {
  profiles: Profile[];
  scores: Score[];
  boards: Board[];
  pool: PoolTier[];
  tasks: Task[];
  log: LogEntry[];
  firstCompleter?: FirstCompleter;
}
