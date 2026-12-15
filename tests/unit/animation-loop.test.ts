import { describe, expect, it, vi } from "vitest";
import { AnimationLoop, type LoopHost } from "@/lib/animation/animation-loop";

/** Manual clock + rAF/timeout queue so the loop can be driven deterministically. */
function fakeHost() {
  let now = 0;
  let id = 0;
  const frames = new Map<number, (t: number) => void>();
  const timers = new Map<number, { at: number; cb: () => void }>();
  const listeners = new Set<() => void>();
  const doc = {
    hidden: false,
    addEventListener: (_: string, cb: () => void) => listeners.add(cb),
    removeEventListener: (_: string, cb: () => void) => listeners.delete(cb),
  };
  const host: LoopHost = {
    requestAnimationFrame: (cb) => (frames.set(++id, cb), id),
    cancelAnimationFrame: (i) => void frames.delete(i),
    setTimeout: (cb, ms) => (timers.set(++id, { at: now + ms, cb }), id),
    clearTimeout: (i) => void timers.delete(i),
    now: () => now,
    document: doc as unknown as LoopHost["document"],
  };
  return {
    host,
    doc,
    listeners,
    pendingFrames: () => frames.size,
    pendingTimers: () => timers.size,
    /** Advance time by ms, firing due timers, then one animation frame. */
    step(ms = 16) {
      now += ms;
      for (const [k, t] of [...timers]) if (t.at <= now) { timers.delete(k); t.cb(); }
      const due = [...frames];
      frames.clear();
      for (const [, cb] of due) cb(now);
    },
    setHidden(h: boolean) {
      doc.hidden = h;
      for (const l of listeners) l();
    },
  };
}

describe("AnimationLoop", () => {
  it("uses requestAnimationFrame and passes elapsed time", () => {
    const f = fakeHost();
    const tick = vi.fn<(dt: number) => number>(() => 0);
    const loop = new AnimationLoop(tick, { host: f.host });
    loop.start();
    f.step(16);
    f.step(20);
    expect(tick).toHaveBeenCalledTimes(2);
    expect(tick.mock.calls[1][0]).toBe(20);
    loop.destroy();
  });

  it("stop cancels pending frames; start resumes without a time jump", () => {
    const f = fakeHost();
    const tick = vi.fn<(dt: number) => number>(() => 0);
    const loop = new AnimationLoop(tick, { host: f.host });
    loop.start();
    f.step();
    loop.stop();
    expect(f.pendingFrames()).toBe(0);
    f.step(5000);
    expect(tick).toHaveBeenCalledTimes(1);
    loop.start();
    f.step(16);
    expect(tick).toHaveBeenCalledTimes(2);
    expect(tick.mock.calls[1][0]).toBe(16); // not 5016
  });

  it("pauses while the document is hidden", () => {
    const f = fakeHost();
    const tick = vi.fn<(dt: number) => number>(() => 0);
    const loop = new AnimationLoop(tick, { host: f.host });
    loop.start();
    f.step();
    f.setHidden(true);
    f.step(1000);
    f.step(1000);
    expect(tick).toHaveBeenCalledTimes(1);
    f.setHidden(false);
    f.step(16);
    expect(tick).toHaveBeenCalledTimes(2);
    expect(tick.mock.calls[1][0]).toBe(16);
  });

  it("sleeps with a timer when the tick asks for a later frame", () => {
    const f = fakeHost();
    const tick = vi.fn<(dt: number) => number>(() => 500);
    const loop = new AnimationLoop(tick, { host: f.host });
    loop.start();
    f.step();
    expect(f.pendingFrames()).toBe(0);
    expect(f.pendingTimers()).toBe(1);
    f.step(400);
    expect(tick).toHaveBeenCalledTimes(1);
    f.step(200);
    expect(tick).toHaveBeenCalledTimes(2);
    expect(tick.mock.calls[1][0]).toBe(600); // real elapsed time is passed after sleeping
  });

  it("wake() interrupts a sleep", () => {
    const f = fakeHost();
    const tick = vi.fn<(dt: number) => number>(() => 10_000);
    const loop = new AnimationLoop(tick, { host: f.host });
    loop.start();
    f.step();
    loop.wake();
    f.step(16);
    expect(tick).toHaveBeenCalledTimes(2);
  });

  it("respects an fps cap", () => {
    const f = fakeHost();
    const tick = vi.fn<(dt: number) => number>(() => 0);
    const loop = new AnimationLoop(tick, { host: f.host, fpsCap: 30 });
    loop.start();
    for (let i = 0; i < 60; i++) f.step(1000 / 60);
    expect(tick.mock.calls.length).toBeGreaterThan(25);
    expect(tick.mock.calls.length).toBeLessThanOrEqual(31);
  });

  it("destroy removes listeners and pending work", () => {
    const f = fakeHost();
    const loop = new AnimationLoop(() => 0, { host: f.host });
    loop.start();
    loop.destroy();
    expect(f.listeners.size).toBe(0);
    expect(f.pendingFrames()).toBe(0);
    expect(loop.isRunning).toBe(false);
  });
});
