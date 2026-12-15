import { describe, expect, it } from "vitest";
import { greetingFor, INTRO_STEPS, nextStep, noButtonStage, prevStep, STEP_HASH, stepFromHash } from "@/lib/intro";

describe("intro steps", () => {
  it("runs greeting → note → chance → teaser → done and stays done", () => {
    expect(INTRO_STEPS).toEqual(["greeting", "note", "chance", "teaser", "done"]);
    expect(nextStep("greeting")).toBe("note");
    expect(nextStep("note")).toBe("chance");
    expect(nextStep("chance")).toBe("teaser");
    expect(nextStep("teaser")).toBe("done");
    expect(nextStep("done")).toBe("done");
  });
});

describe("greetingFor", () => {
  it.each([
    [4, "Hey night owl", "🌙✨"],
    [5, "Good morning", "☀️"],
    [11, "Good morning", "☀️"],
    [12, "Good afternoon", "🌸"],
    [16, "Good afternoon", "🌸"],
    [17, "Good evening", "🌙"],
    [21, "Good evening", "🌙"],
    [22, "Hey night owl", "🌙✨"],
    [0, "Hey night owl", "🌙✨"],
  ])("hour %i → %s", (hour, text, emoji) => {
    expect(greetingFor(hour)).toEqual({ text, emoji });
  });
});

describe("noButtonStage", () => {
  const pleas = ["Are you sure? 🥺", "Pleaseee 😭", "It’s really cute, I promise 💕", "Just one peek… 🙏"];

  it("starts calm", () => {
    expect(noButtonStage(0, pleas)).toEqual({ plea: null, convinced: false, noScale: 1, yesScale: 1 });
  });

  it("pleads a little more on every attempt while No shrinks and Yes grows", () => {
    let prev = noButtonStage(0, pleas);
    pleas.forEach((plea, i) => {
      const s = noButtonStage(i + 1, pleas);
      expect(s.plea).toBe(plea);
      expect(s.convinced).toBe(false);
      expect(s.noScale).toBeLessThan(prev.noScale);
      expect(s.yesScale).toBeGreaterThan(prev.yesScale);
      prev = s;
    });
  });

  it("always ends with No giving in (nobody gets stuck)", () => {
    const s = noButtonStage(pleas.length + 1, pleas);
    expect(s.convinced).toBe(true);
    expect(noButtonStage(50, pleas).convinced).toBe(true);
    expect(noButtonStage(50, pleas).noScale).toBeGreaterThanOrEqual(0.6); // stays tappable
    expect(noButtonStage(50, pleas).yesScale).toBeLessThanOrEqual(1.4);
  });
});

describe("navigation", () => {
  it("steps back, stopping at the greeting", () => {
    expect(prevStep("done")).toBe("teaser");
    expect(prevStep("chance")).toBe("note");
    expect(prevStep("greeting")).toBe("greeting");
  });

  it("maps every screen to its own address and back", () => {
    for (const step of INTRO_STEPS) expect(stepFromHash(`#${STEP_HASH[step]}`)).toBe(step);
    expect(new Set(Object.values(STEP_HASH)).size).toBe(INTRO_STEPS.length);
    expect(stepFromHash("")).toBeNull();
    expect(stepFromHash("#nonsense")).toBeNull();
  });
});
