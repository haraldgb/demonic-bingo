import type { DrunkState, DrunkStateOverride } from '../types';

export type EffectiveDrunkState = DrunkState | 'sleeping';

export function derivedDrunkState(units: number): DrunkState {
  if (units <= 3) return 'sober';
  if (units <= 6) return 'tipsy';
  if (units <= 10) return 'drunk';
  return 'blasted';
}

export function effectiveDrunkState(
  units: number,
  override: DrunkStateOverride | undefined,
): EffectiveDrunkState {
  return override ?? derivedDrunkState(units);
}
