export type Phase = "scattered" | "assembling" | "heartbeat" | "morphing";

export type Density = "low" | "medium" | "high";

export type PaletteId = "blush" | "lavender" | "moonlight";

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A phrase as the engine sees it. Independent of the translation dataset schema. */
export interface EnginePhrase {
  /** Stable language/entry id, used for hit-testing and selection. */
  id: string;
  /** Text actually drawn (native script, or romanization when no font is available). */
  text: string;
  direction: "ltr" | "rtl";
  /** CSS font-family list appropriate for the phrase's script. */
  fontFamily: string;
  /** Italic suits the Latin display face; other scripts must not be synthetically slanted. */
  fontStyle: "italic" | "normal";
  /** Line-box height as a multiple of font size (taller for scripts with stacked marks). */
  lineHeight: number;
}

/** A placed phrase inside the heart, in CSS pixels. x/y is the text centre. */
export interface Slot {
  phraseIndex: number;
  x: number;
  y: number;
  /** Font size in CSS px. */
  size: number;
  w: number;
  h: number;
  /** 0 = largest tier. Used for colour, opacity and glow emphasis. */
  tier: number;
}

export interface HeartFrame {
  /** Centre of the heart's bounding box in CSS px. */
  cx: number;
  cy: number;
  /** Size of the heart's bounding box in CSS px. */
  width: number;
  height: number;
}

export interface EngineSettings {
  /** Animation speed multiplier (0.25 – 2). */
  speed: number;
  density: Density;
  /** Heart scale relative to the largest size that fits (0.6 – 1). */
  scale: number;
  palette: PaletteId;
  reducedMotion: boolean;
}

export interface Palette {
  id: PaletteId;
  label: string;
  /** Text colours, brightest first. */
  text: string[];
  /** RGB triplet used for the heart glow, e.g. "255, 170, 205". */
  glow: string;
}

export interface EngineEvents {
  onPhaseChange?: (phase: Phase) => void;
  /** Fired the first time the heart finishes assembling after a (re)start. */
  onAssembled?: () => void;
}
