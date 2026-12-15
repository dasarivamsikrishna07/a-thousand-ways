export interface UnlockConfig {
  requireFirstAssembly: boolean;
  secondsAfterAssembly: number;
  interactions: number;
}

export interface UnlockProgress {
  /** Wall-clock ms when the heart first assembled, or null if it hasn't yet. */
  assembledAt: number | null;
  interactions: number;
  now: number;
}

/** Whether the star surprise should be available. Pure so it can be unit tested. */
export function isUnlockAvailable(p: UnlockProgress, cfg: UnlockConfig): boolean {
  if (cfg.requireFirstAssembly && p.assembledAt === null) return false;
  if (cfg.interactions > 0 && p.interactions >= cfg.interactions) return true;
  const since = p.assembledAt === null ? 0 : p.now - p.assembledAt;
  return since >= cfg.secondsAfterAssembly * 1000;
}

/** Milliseconds until the time-based condition is met (null if assembly hasn't happened). */
export function msUntilUnlock(p: UnlockProgress, cfg: UnlockConfig): number | null {
  if (isUnlockAvailable(p, cfg)) return 0;
  if (p.assembledAt === null) return null;
  return Math.max(0, p.assembledAt + cfg.secondsAfterAssembly * 1000 - p.now);
}
