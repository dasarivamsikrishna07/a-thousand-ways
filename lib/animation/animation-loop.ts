export interface LoopHost {
  requestAnimationFrame: (cb: (t: number) => void) => number;
  cancelAnimationFrame: (id: number) => void;
  setTimeout: (cb: () => void, ms: number) => number;
  clearTimeout: (id: number) => void;
  now: () => number;
  /** Optional document for visibility handling. */
  document?: Pick<Document, "hidden" | "addEventListener" | "removeEventListener">;
}

const browserHost = (): LoopHost => ({
  requestAnimationFrame: (cb) => window.requestAnimationFrame(cb),
  cancelAnimationFrame: (id) => window.cancelAnimationFrame(id),
  setTimeout: (cb, ms) => window.setTimeout(cb, ms),
  clearTimeout: (id) => window.clearTimeout(id),
  now: () => performance.now(),
  document,
});

/**
 * requestAnimationFrame driver.
 * - `tick(dt)` returns how many ms until it next needs a frame (0 = next frame), letting
 *   static scenes sleep instead of burning battery.
 * - Stops while the document is hidden and resumes without a time jump.
 * - Optional frame cap for low-power devices.
 */
export class AnimationLoop {
  private raf: number | null = null;
  private timer: number | null = null;
  private last: number | null = null;
  private running = false;
  private host: LoopHost;
  private minFrameMs: number;
  /** Frames actually ticked; exposed for tests and the debug overlay. */
  frames = 0;

  constructor(
    private tick: (dtMs: number) => number,
    opts: { host?: LoopHost; fpsCap?: number } = {},
  ) {
    this.host = opts.host ?? browserHost();
    this.minFrameMs = opts.fpsCap ? 1000 / opts.fpsCap - 1 : 0;
    this.host.document?.addEventListener("visibilitychange", this.onVisibility);
  }

  get isRunning() {
    return this.running;
  }

  /** True when a frame or wake-up timer is pending. */
  get isScheduled() {
    return this.raf !== null || this.timer !== null;
  }

  setFpsCap(fps: number | undefined) {
    this.minFrameMs = fps ? 1000 / fps - 1 : 0;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = null;
    if (!this.host.document?.hidden) this.schedule(0);
  }

  stop() {
    this.running = false;
    this.unschedule();
  }

  /** Request an immediate frame (e.g. after a setting change while the scene sleeps). */
  wake() {
    if (!this.running || this.host.document?.hidden) return;
    this.unschedule();
    this.schedule(0);
  }

  destroy() {
    this.stop();
    this.host.document?.removeEventListener("visibilitychange", this.onVisibility);
  }

  private onVisibility = () => {
    if (!this.running) return;
    if (this.host.document?.hidden) {
      this.unschedule();
    } else {
      this.last = null; // don't count the time spent hidden
      this.schedule(0);
    }
  };

  private schedule(delay: number) {
    if (delay > 20) {
      this.timer = this.host.setTimeout(() => {
        this.timer = null;
        this.raf = this.host.requestAnimationFrame(this.frame);
      }, delay);
    } else {
      this.raf = this.host.requestAnimationFrame(this.frame);
    }
  }

  private unschedule() {
    if (this.raf !== null) this.host.cancelAnimationFrame(this.raf);
    if (this.timer !== null) this.host.clearTimeout(this.timer);
    this.raf = null;
    this.timer = null;
  }

  private frame = (t: number) => {
    this.raf = null;
    if (!this.running) return;
    if (this.last !== null && this.minFrameMs > 0 && t - this.last < this.minFrameMs) {
      this.raf = this.host.requestAnimationFrame(this.frame);
      return;
    }
    const dt = this.last === null ? 16 : t - this.last;
    this.last = t;
    this.frames++;
    const next = this.tick(dt);
    if (!this.running) return;
    this.schedule(next);
  };
}
