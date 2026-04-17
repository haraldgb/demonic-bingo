import type { ProfileId, Tier, Team, AvatarSlug, DrunkStateOverride } from '../types';

async function post<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${path} ${r.status}: ${await r.text()}`);
  return r.json() as Promise<T>;
}

export const api = {
  progress: (profileId: ProfileId, taskId: number, completed: boolean) =>
    post<{ ok: true }>('/api/progress', { profileId, taskId, completed, source: 'WEB' }),

  reroll: (profileId: ProfileId, tier: Tier) =>
    post('/api/actions/reroll', { profileId, tier }),

  disableCell: (profileId: ProfileId, tier: Tier, cellIndex: number) =>
    post('/api/actions/disable-cell', { profileId, tier, cellIndex }),

  adminReset:          () => post('/api/admin/reset', {}),
  adminResetProfiles:  () => post('/api/admin/reset-profiles', {}),
  adminRerandomize: () => post('/api/admin/rerandomize-pool', {}),
  adminAddArea:     (area: string) => post('/api/admin/add-area', { area }),
  adminReroll:      (team: Team, tier: Tier) => post('/api/admin/reroll-board', { team, tier }),
  adminToggle:      (profileId: ProfileId, taskId: number) => post('/api/admin/toggle-task', { profileId, taskId }),
  adminSetAvatar:   (profileId: ProfileId, avatarSlug: AvatarSlug | null) => post('/api/admin/set-avatar', { profileId, avatarSlug }),

  drinkUnits: (profileId: ProfileId, delta: 1 | -1) =>
    post<{ ok: true; drinkUnits: number }>('/api/drink-units', { profileId, delta }),

  adminSetDrinkStateOverride: (profileId: ProfileId, state: DrunkStateOverride) =>
    post('/api/admin/set-drink-state-override', { profileId, state }),
};
