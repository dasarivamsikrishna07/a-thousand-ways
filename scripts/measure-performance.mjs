#!/usr/bin/env node
/**
 * Measures real frame pacing of the running app in Chromium.
 *
 *   npm run build && node scripts/serve-out.mjs 3300 &
 *   node scripts/measure-performance.mjs http://localhost:3300 [cpuThrottle=4]
 *
 * Reports, per scenario: frames per second actually produced, p95 frame interval, and long
 * frames (> 50 ms). CPU throttling approximates a mid-range phone; it is not a substitute
 * for testing on real devices (see docs/ARCHITECTURE.md → Performance).
 */
import { chromium } from "@playwright/test";

const url = process.argv[2] ?? "http://localhost:3300";
const throttle = Number(process.argv[3] ?? 4);

const scenarios = [
  { name: "phone 390×844 @3x, medium", viewport: { width: 390, height: 844 }, dpr: 3, density: "medium" },
  { name: "phone 390×844 @3x, high", viewport: { width: 390, height: 844 }, dpr: 3, density: "high" },
  { name: "desktop 1440×900 @2x, high", viewport: { width: 1440, height: 900 }, dpr: 2, density: "high" },
];

const browser = await chromium.launch();
for (const s of scenarios) {
  for (const cpu of [1, throttle]) {
    const ctx = await browser.newContext({ viewport: s.viewport, deviceScaleFactor: s.dpr });
    await ctx.addInitScript((density) => {
      localStorage.setItem("love-heart:prefs:v1", JSON.stringify({ speed: 1, density, scale: 1, palette: "blush", muted: true }));
    }, s.density);
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
    await page.goto(url);
    await page.locator("canvas.heart-canvas[data-phase='heartbeat']").waitFor({ timeout: 60_000 });
    // Sample 6 s covering heartbeat and the start of a morph.
    const result = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const times = [];
          const start = performance.now();
          const step = (t) => {
            times.push(t);
            if (t - start < 6000) requestAnimationFrame(step);
            else resolve(times);
          };
          requestAnimationFrame(step);
        }),
    );
    const gaps = result.slice(1).map((t, i) => t - result[i]).sort((a, b) => a - b);
    const p95 = gaps[Math.floor(gaps.length * 0.95)];
    const particles = await page.locator("canvas.heart-canvas").getAttribute("data-particles");
    console.log(
      `${s.name.padEnd(30)} cpu×${cpu}  phrases=${particles}  ` +
        `rAF fps=${(gaps.length / 6).toFixed(0)}  p95=${p95.toFixed(1)}ms  long(>50ms)=${gaps.filter((g) => g > 50).length}`,
    );
    await ctx.close();
  }
}
await browser.close();
