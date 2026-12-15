import { describe, expect, it } from "vitest";
import { EXPERIENCE } from "@/content/experience";
import data from "@/data/translations.json";
import { toParagraphs } from "@/lib/message";
import { detectDevice, parsePrefs, type Prefs } from "@/lib/prefs";
import { createStars, starOpacity } from "@/lib/starfield";
import { isUnlockAvailable, msUntilUnlock } from "@/lib/unlock";

describe("unlock threshold", () => {
  const cfg = { requireFirstAssembly: true, secondsAfterAssembly: 6, interactions: 3 };

  it("is locked before the first assembly, whatever else happens", () => {
    expect(isUnlockAvailable({ assembledAt: null, interactions: 10, now: 1e9 }, cfg)).toBe(false);
    expect(msUntilUnlock({ assembledAt: null, interactions: 0, now: 0 }, cfg)).toBeNull();
  });

  it("unlocks after the configured time following assembly", () => {
    expect(isUnlockAvailable({ assembledAt: 1000, interactions: 0, now: 6999 }, cfg)).toBe(false);
    expect(msUntilUnlock({ assembledAt: 1000, interactions: 0, now: 4000 }, cfg)).toBe(3000);
    expect(isUnlockAvailable({ assembledAt: 1000, interactions: 0, now: 7000 }, cfg)).toBe(true);
  });

  it("unlocks early after enough interactions", () => {
    expect(isUnlockAvailable({ assembledAt: 1000, interactions: 3, now: 1001 }, cfg)).toBe(true);
    expect(isUnlockAvailable({ assembledAt: 1000, interactions: 3, now: 1001 }, { ...cfg, interactions: 0 })).toBe(false);
  });

  it("ships a short, sensible default", () => {
    expect(EXPERIENCE.unlock.secondsAfterAssembly).toBeLessThanOrEqual(15);
    for (const id of EXPERIENCE.featuredLanguageIds) expect(data.entries.some((e) => e.id === id)).toBe(true);
  });
});

describe("preferences", () => {
  const defaults: Prefs = { speed: 1, density: "medium", scale: 1, palette: "blush", muted: true };

  it("parses valid stored prefs and clamps ranges", () => {
    const p = parsePrefs(JSON.stringify({ speed: 9, density: "high", scale: 0.1, palette: "lavender", muted: false }), defaults);
    expect(p).toEqual({ speed: 2, density: "high", scale: 0.6, palette: "lavender", muted: false });
  });

  it("falls back on malformed input", () => {
    expect(parsePrefs("{nope", defaults)).toEqual(defaults);
    expect(parsePrefs(JSON.stringify({ density: "extreme", palette: "neon", speed: "fast" }), defaults)).toEqual(defaults);
    expect(parsePrefs(null, defaults)).toEqual(defaults);
  });

  it("scales down on low-power devices", () => {
    expect(detectDevice({ hardwareConcurrency: 2 }, 390)).toMatchObject({ lowPower: true, defaultDensity: "low", fpsCap: 30 });
    expect(detectDevice({ hardwareConcurrency: 8 }, 390).defaultDensity).toBe("medium");
    expect(detectDevice({ hardwareConcurrency: 8 }, 1440).defaultDensity).toBe("high");
    expect(detectDevice({ hardwareConcurrency: 8, connection: { saveData: true } }, 1440).lowPower).toBe(true);
  });
});

describe("message formatting", () => {
  it("splits paragraphs on blank lines and keeps line breaks", () => {
    expect(toParagraphs("\nOne\nline two\n\n\nThree\r\n\r\nFour  \n")).toEqual(["One\nline two", "Three", "Four"]);
  });
});

describe("starfield", () => {
  it("is deterministic and scales with area", () => {
    expect(createStars(7, 390, 844, "normal")).toEqual(createStars(7, 390, 844, "normal"));
    expect(createStars(7, 1440, 900, "normal").length).toBeGreaterThan(createStars(7, 390, 844, "normal").length);
    expect(createStars(7, 1440, 900, "low").length).toBeLessThan(createStars(7, 1440, 900, "normal").length);
  });

  it("keeps stars subtle", () => {
    for (const s of createStars(3, 1440, 900, "normal")) {
      for (const t of [0, 1.3, 7]) {
        const o = starOpacity(s, t);
        expect(o).toBeGreaterThanOrEqual(0);
        expect(o).toBeLessThanOrEqual(0.9);
      }
    }
  });
});
