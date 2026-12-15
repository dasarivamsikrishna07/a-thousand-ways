import { PALETTE_IDS } from "./animation/palettes";
import type { Density, PaletteId } from "./animation/types";

/** Only harmless display preferences are persisted. Nothing personal. */
export interface Prefs {
  speed: number;
  density: Density;
  scale: number;
  palette: PaletteId;
  muted: boolean;
}

export const PREFS_KEY = "love-heart:prefs:v1";

export interface DeviceProfile {
  lowPower: boolean;
  defaultDensity: Density;
  fpsCap: number | undefined;
  maxDpr: number;
}

export function detectDevice(nav: Partial<Navigator> & { deviceMemory?: number; connection?: { saveData?: boolean } }, viewportWidth: number): DeviceProfile {
  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 4;
  const lowPower = cores <= 4 || memory <= 2 || nav.connection?.saveData === true;
  const defaultDensity: Density = lowPower ? "low" : viewportWidth < 700 ? "medium" : "high";
  return { lowPower, defaultDensity, fpsCap: lowPower ? 30 : undefined, maxDpr: lowPower ? 2 : 3 };
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Parses stored prefs defensively: anything malformed falls back to defaults. */
export function parsePrefs(raw: string | null, defaults: Prefs): Prefs {
  if (!raw) return defaults;
  try {
    const v = JSON.parse(raw) as Partial<Prefs>;
    return {
      speed: typeof v.speed === "number" && Number.isFinite(v.speed) ? clamp(v.speed, 0.25, 2) : defaults.speed,
      density: v.density === "low" || v.density === "medium" || v.density === "high" ? v.density : defaults.density,
      scale: typeof v.scale === "number" && Number.isFinite(v.scale) ? clamp(v.scale, 0.6, 1) : defaults.scale,
      palette: PALETTE_IDS.includes(v.palette as PaletteId) ? (v.palette as PaletteId) : defaults.palette,
      muted: typeof v.muted === "boolean" ? v.muted : defaults.muted,
    };
  } catch {
    return defaults;
  }
}
