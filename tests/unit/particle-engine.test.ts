import { describe, expect, it, vi } from "vitest";
import { heartbeatCurve, ParticleEngine, TIMING } from "@/lib/animation/particle-engine";
import type { Phase } from "@/lib/animation/types";
import { testPhrases } from "./helpers";

const insets = { top: 100, bottom: 80, side: 10 };

function makeEngine(reducedMotion = false) {
  const phases: Phase[] = [];
  const onAssembled = vi.fn();
  const engine = new ParticleEngine({ onPhaseChange: (p) => phases.push(p), onAssembled });
  engine.setSettings({ reducedMotion });
  engine.setViewport(390, 844, insets);
  const { phrases, widths } = testPhrases();
  engine.setPhrases(phrases, widths, ["english"]);
  return { engine, phases, onAssembled };
}

/** Advance engine time in 16ms frames. */
function run(engine: ParticleEngine, ms: number) {
  for (let t = 0; t < ms; t += 16) engine.update(16);
}

describe("ParticleEngine state machine", () => {
  it("starts SCATTERED with one particle per slot, invisible", () => {
    const { engine, phases } = makeEngine();
    expect(engine.phase).toBe("scattered");
    expect(phases).toEqual(["scattered"]);
    expect(engine.particles.length).toBe(engine.slots.length);
    expect(engine.particles.every((p) => p.alpha === 0)).toBe(true);
  });

  it("goes SCATTERED → ASSEMBLING → HEARTBEAT → MORPHING → HEARTBEAT", () => {
    const { engine, phases, onAssembled } = makeEngine();
    run(engine, TIMING.scattered + 50);
    expect(engine.phase).toBe("assembling");
    run(engine, TIMING.assembleStagger + TIMING.assembleTravel * 1.2 + 50);
    expect(engine.phase).toBe("heartbeat");
    expect(onAssembled).toHaveBeenCalledTimes(1);
    run(engine, TIMING.heartbeat + 50);
    expect(engine.phase).toBe("morphing");
    run(engine, TIMING.morph + 50);
    expect(engine.phase).toBe("heartbeat");
    expect(phases).toEqual(["scattered", "assembling", "heartbeat", "morphing", "heartbeat"]);
    expect(onAssembled).toHaveBeenCalledTimes(1); // only on first assembly
  });

  it("assembles every particle exactly onto its slot (no teleporting mid-way)", () => {
    const { engine } = makeEngine();
    run(engine, TIMING.scattered + 50);
    const p = engine.particles[0];
    const start = { x: p.x, y: p.y };
    engine.update(16);
    // Moves gradually: one frame later it is still near where it started.
    expect(Math.hypot(p.x - start.x, p.y - start.y)).toBeLessThan(40);
    run(engine, TIMING.assembleStagger + TIMING.assembleTravel * 1.2);
    for (const q of engine.particles) {
      expect(q.x).toBeCloseTo(q.slot.x, 5);
      expect(q.y).toBeCloseTo(q.slot.y, 5);
      expect(q.alpha).toBeGreaterThan(0.5);
    }
  });

  it("keeps the heart filled through a morph (silhouette preserved)", () => {
    const { engine } = makeEngine();
    run(engine, TIMING.scattered + TIMING.assembleStagger + TIMING.assembleTravel * 1.2 + TIMING.heartbeat + 100);
    expect(engine.phase).toBe("morphing");
    const before = engine.slots.length;
    for (let t = 0; t < TIMING.morph; t += 200) {
      run(engine, 200);
      const visible = engine.particles.filter((p) => p.alpha > 0.3).length;
      expect(visible).toBeGreaterThan(before * 0.5);
    }
    // Dying particles are removed once faded.
    run(engine, TIMING.morph);
    expect(engine.particles.every((p) => !p.dying)).toBe(true);
    expect(engine.slots.length).toBeGreaterThan(before * 0.8);
  });

  it("pulses only once assembled", () => {
    const { engine } = makeEngine();
    expect(engine.pulseScale()).toBe(1);
    run(engine, TIMING.scattered + TIMING.assembleStagger + TIMING.assembleTravel * 1.2 + 2000);
    let max = 1;
    for (let i = 0; i < 100; i++) { engine.update(16); max = Math.max(max, engine.pulseScale()); }
    expect(max).toBeGreaterThan(1.005);
    expect(max).toBeLessThan(1.03); // subtle
  });

  it("restart returns to SCATTERED and fires onAssembled again later", () => {
    const { engine, onAssembled } = makeEngine();
    run(engine, 10000);
    engine.restart();
    expect(engine.phase).toBe("scattered");
    run(engine, 10000);
    expect(onAssembled).toHaveBeenCalledTimes(2);
  });

  it("speed scales engine time", () => {
    const { engine } = makeEngine();
    engine.setSettings({ speed: 2 });
    run(engine, TIMING.scattered / 2 + 50);
    expect(engine.phase).toBe("assembling");
  });

  it("clamps long frames so a stall can't skip the animation", () => {
    const { engine } = makeEngine();
    engine.update(60_000);
    expect(engine.phase).toBe("scattered");
  });

  it("relayouts smoothly on resize without restarting", () => {
    const { engine, phases } = makeEngine();
    run(engine, 9000);
    expect(engine.phase).toBe("heartbeat");
    engine.setViewport(844, 390, insets); // rotate to landscape
    expect(engine.phase).toBe("heartbeat");
    expect(phases.filter((p) => p === "scattered")).toHaveLength(1);
    run(engine, 3000);
    for (const p of engine.particles) expect(engine.mask!.contains(p.x, p.y)).toBe(true);
  });

  it("hit-tests phrases and highlights", () => {
    const { engine } = makeEngine();
    run(engine, 9000);
    const p = engine.particles.find((q) => q.slot.tier === 0)!;
    expect(engine.hitTest(p.x, p.y)).toBe(p.phraseIndex);
    expect(engine.hitTest(-100, -100)).toBeNull();
    engine.setHighlight(p.phraseIndex);
    expect(engine.highlighted).toBe(p.phraseIndex);
  });
});

describe("reduced motion", () => {
  it("shows the assembled heart immediately with no pulse or wobble", () => {
    const { engine, onAssembled } = makeEngine(true);
    expect(engine.phase).toBe("heartbeat");
    expect(onAssembled).toHaveBeenCalledTimes(1);
    for (const p of engine.particles) {
      expect(p.x).toBe(p.slot.x);
      expect(p.y).toBe(p.slot.y);
    }
    run(engine, 2000);
    expect(engine.pulseScale()).toBe(1);
    expect(engine.wobble(engine.particles[0])).toEqual({ x: 0, y: 0 });
  });

  it("sleeps between cross-fades instead of requesting every frame", () => {
    const { engine } = makeEngine(true);
    const next = engine.update(16);
    expect(next).toBeGreaterThan(1000);
  });

  it("cross-fades without moving any phrase", () => {
    const { engine } = makeEngine(true);
    engine.update(TIMING.reducedHold + 10); // jumps straight to the morph
    expect(engine.phase).toBe("morphing");
    for (let t = 0; t < TIMING.morph; t += 100) {
      engine.update(100);
      for (const p of engine.particles) {
        expect(p.x).toBe(p.slot.x);
        expect(p.y).toBe(p.slot.y);
      }
    }
  });

  it("switching to reduced motion mid-animation snaps to the heart", () => {
    const { engine } = makeEngine(false);
    run(engine, 500);
    engine.setSettings({ reducedMotion: true });
    expect(engine.phase).toBe("heartbeat");
  });
});

describe("heartbeatCurve", () => {
  it("has a strong first beat, a softer second and rests in between", () => {
    expect(heartbeatCurve(0.12)).toBeCloseTo(1, 1);
    expect(heartbeatCurve(0.32)).toBeGreaterThan(0.5);
    expect(heartbeatCurve(0.32)).toBeLessThan(heartbeatCurve(0.12));
    expect(heartbeatCurve(0.8)).toBeLessThan(0.01);
  });
});
