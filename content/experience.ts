/**
 * Non-secret experience settings. Safe to ship to the browser.
 */
export const EXPERIENCE = {
  title: "A Thousand Ways to Say I Love You",
  subtitle: "Different languages. One feeling.",

  /**
   * Dataset ids drawn first and largest in the heart. Must exist in data/translations.json.
   */
  featuredLanguageIds: ["english", "french", "japanese"],

  /** When the star surprise becomes available. */
  unlock: {
    /** The heart must have assembled at least once. */
    requireFirstAssembly: true,
    /** …and then either this many seconds pass… */
    secondsAfterAssembly: 6,
    /** …or the visitor interacts this many times (tapping phrases, opening the explorer). 0 disables. */
    interactions: 3,
  },

  /**
   * Optional ambient music in /public. Example: "/audio/ambient.mp3" (the GitHub Pages
   * base path is added automatically). null hides the sound control.
   */
  ambientAudioSrc: null as string | null,
};
