/** The story shown before the heart. Pure logic only, so it can be unit tested. */

export type IntroStep = "greeting" | "note" | "chance" | "teaser" | "done";

export const INTRO_STEPS: IntroStep[] = ["greeting", "note", "chance", "teaser", "done"];

export interface IntroContent {
  greeting: { name: string; emoji: string; lines: string[]; cta: string };
  note: { emoji: string; title: string; lines: string[]; cta: string };
  chance: {
    emoji: string;
    title: string;
    lines: string[];
    question: string;
    yes: string;
    no: string;
    /** Shown one by one each time the "No" button is chased or pressed. */
    noPleas: string[];
    /** What the "No" button finally becomes. */
    noGivesIn: string;
    thanks: string;
  };
  teaser: { emoji: string; title: string; lines: string[]; cta: string };
}

export function nextStep(step: IntroStep): IntroStep {
  const i = INTRO_STEPS.indexOf(step);
  return INTRO_STEPS[Math.min(i + 1, INTRO_STEPS.length - 1)];
}

/** Greeting (and a matching sky emoji) for the visitor's local hour (0–23). */
export function greetingFor(hour: number): { text: string; emoji: string } {
  if (hour >= 5 && hour < 12) return { text: "Good morning", emoji: "☀️" };
  if (hour >= 12 && hour < 17) return { text: "Good afternoon", emoji: "🌸" };
  if (hour >= 17 && hour < 22) return { text: "Good evening", emoji: "🌙" };
  return { text: "Hey night owl", emoji: "🌙✨" };
}

export interface NoButtonStage {
  /** Plea shown above the buttons, or null before the first attempt. */
  plea: string | null;
  /** True once the "No" button has given in and become a second "Yes". */
  convinced: boolean;
  noScale: number;
  yesScale: number;
}

/** How the Yes/No pair looks after `attempts` tries at the No button. */
export function noButtonStage(attempts: number, pleas: string[]): NoButtonStage {
  const a = Math.max(0, attempts);
  return {
    plea: a === 0 ? null : pleas[Math.min(a, pleas.length) - 1] ?? null,
    convinced: a > pleas.length,
    noScale: Math.max(0.6, 1 - 0.1 * a),
    yesScale: Math.min(1.4, 1 + 0.1 * a),
  };
}

export function prevStep(step: IntroStep): IntroStep {
  const i = INTRO_STEPS.indexOf(step);
  return INTRO_STEPS[Math.max(i - 1, 0)];
}

/**
 * Each screen has its own address (#hello … #heart), so a refresh keeps the visitor on the same
 * screen and the phone's Back button / swipe goes to the previous one.
 */
export const STEP_HASH: Record<IntroStep, string> = {
  greeting: "hello",
  note: "note",
  chance: "question",
  teaser: "surprise",
  done: "heart",
};

export function stepFromHash(hash: string): IntroStep | null {
  const h = hash.replace(/^#/, "");
  return (Object.keys(STEP_HASH) as IntroStep[]).find((s) => STEP_HASH[s] === h) ?? null;
}
