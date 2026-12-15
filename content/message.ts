import type { IntroContent } from "@/lib/intro";

/**
 * ✏️  Personalise the experience here. This file holds all of the personal text.
 *
 * Note: the site is a static export, so everything in this file ships in the public
 * JavaScript bundle. Anyone who opens the page can read it, so don't put secrets here.
 *
 * Blank lines in PERSONAL_MESSAGE start a new paragraph.
 */

/**
 * The story shown before the heart, screen by screen. The greeting's first words
 * ("Good morning" / "Good evening" …) follow the visitor's clock and are put in front
 * of `greeting.name` automatically.
 */
export const INTRO: IntroContent = {
  greeting: {
    name: "you",
    emoji: "💗", // follows the time-of-day emoji (☀️ / 🌸 / 🌙)
    lines: ["I’ve been thinking about you… 🌸", "I have a little something for you 🥹💕"],
    cta: "Tap to continue 💕",
  },
  note: {
    emoji: "💌✨",
    title: "I made something for you",
    lines: [
      "It’s small, but it took a lot of love. 💗",
      "A thousand ways of saying one simple thing,",
      "gathered from all around the world. 🌍",
      "Every single one of them is for you. 💞",
    ],
    cta: "Tap to continue 💕",
  },
  chance: {
    emoji: "🥺👉👈",
    title: "Just one question",
    lines: ["It only takes a second… 💓", "and I really hope you’ll say yes. 🌹"],
    question: "Will you open it? 🎁✨",
    yes: "Yes 💖",
    no: "No 🙈",
    noPleas: ["Are you sure? 🥺", "Pleaseee 😭", "It’s really cute, I promise 💕", "Just one peek… 🙏"],
    noGivesIn: "Okay… yes 💖",
    thanks: "Yay! You just made my day 🥹💖",
  },
  teaser: {
    emoji: "🎁✨",
    title: "Here it comes",
    lines: ["Close your eyes for a second… 🙈", "Okay, open them 💫"],
    cta: "Tap to see it 💕",
  },
};

/** Shown as "For …" at the top of the hidden message. */
export const RECIPIENT_NAME = "you";

/** Shown as "— …" under the hidden message. */
export const SENDER_NAME = "me";

export const PERSONAL_MESSAGE = `
If you found this star, you’ve already seen a thousand ways of saying it, and every single one of them means the same thing: I love you. 💗

This is a demo message. Write your own here: something only the two of you would understand, a memory you share, or simply what you love about them. 🌸

In every language, in every way —
I love you. ♾️💕
`;
