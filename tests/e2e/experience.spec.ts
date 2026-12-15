import { expect, test, type Page } from "@playwright/test";

const canvas = (page: Page) => page.locator("canvas.heart-canvas");

// These tests open the heart page directly (#heart); the story is covered in intro.spec.ts.
// Headless browsers draw the canvas without a GPU, so allow time for a full assembly.
test.describe.configure({ timeout: 120_000 });


async function waitForHeart(page: Page) {
  await expect(canvas(page)).toBeVisible();
  await expect(canvas(page)).toHaveAttribute("data-phase", /heartbeat|morphing/, { timeout: 25_000 });
}

test("loads with title, subtitle, counter and an accessible canvas", async ({ page }) => {
  await page.goto("/#heart");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A Thousand Ways to Say I Love You");
  await expect(page.getByText("Different languages. One feeling.")).toBeVisible();
  await expect(page.getByText(/206 languages/)).toBeVisible();
  await expect(page.getByRole("img", { name: /animated heart formed from the words/ })).toBeVisible();
});

test("the words assemble into a heart and keep animating", async ({ page }) => {
  await page.goto("/#heart");
  await expect(canvas(page)).toHaveAttribute("data-phase", "scattered");
  await waitForHeart(page);
  const count = Number(await canvas(page).getAttribute("data-particles"));
  expect(count).toBeGreaterThan(40);
  // The canvas is actually painted (not blank) in the middle of the heart.
  const painted = await canvas(page).evaluate((c: HTMLCanvasElement) => {
    const ctx = c.getContext("2d")!;
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4 * 97) if (d[i] > 0) n++;
    return n;
  });
  expect(painted).toBeGreaterThan(100);
});

test("pause stops the animation and play/restart resume it", async ({ page }) => {
  await page.goto("/#heart");
  await waitForHeart(page);
  await page.getByRole("button", { name: "Pause animation" }).click();
  const snap = () => canvas(page).evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const a = await snap();
  await page.waitForTimeout(800);
  expect(await snap()).toBe(a);
  await page.getByRole("button", { name: "Play animation" }).click();
  await page.waitForTimeout(500);
  expect(await snap()).not.toBe(a);

  await page.getByRole("button", { name: "Restart animation" }).click();
  await expect(canvas(page)).toHaveAttribute("data-phase", /scattered|assembling/);
  await waitForHeart(page);
});

test("settings change density, size, speed and colours", async ({ page }) => {
  await page.goto("/#heart");
  await waitForHeart(page);
  await page.getByRole("button", { name: "Settings" }).click();
  // The default depends on the device, so move to whichever extreme changes the count.
  const startHigh = await page.getByRole("radio", { name: "High" }).isChecked();
  const before = Number(await canvas(page).getAttribute("data-particles"));
  await page.getByRole("radio", { name: startHigh ? "Low" : "High" }).check();
  const count = () => canvas(page).getAttribute("data-particles").then(Number);
  if (startHigh) await expect.poll(count, { timeout: 5000 }).toBeLessThan(before);
  else await expect.poll(count, { timeout: 5000 }).toBeGreaterThan(before);

  await page.getByRole("radio", { name: "Lavender" }).check();
  await expect(page.locator("main.palette-lavender")).toBeVisible();

  const size = page.getByRole("slider", { name: /Heart size/ });
  await size.fill("0.7");
  await expect(page.getByText("70%")).toBeVisible();

  const speed = page.getByRole("slider", { name: /Speed/ });
  await speed.fill("1.5");
  await expect(page.getByText("1.5×")).toBeVisible();

  // Preferences persist (harmless display settings only).
  await page.reload();
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByRole("radio", { name: "Lavender" })).toBeChecked();
  const stored = await page.evaluate(() => Object.keys(localStorage));
  expect(stored).toEqual(["love-heart:prefs:v1"]);
});

test("language explorer lists, searches and selects phrases", async ({ page }) => {
  await page.goto("/#heart");
  await page.getByRole("button", { name: "Languages" }).click();
  const panel = page.getByRole("complementary", { name: /206 ways to say it/ });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("searchbox")).toBeFocused();
  await expect(panel.getByRole("listitem")).toHaveCount(206);
  await panel.getByRole("searchbox").fill("japan");
  await expect(panel.getByRole("listitem")).toHaveCount(1);
  await panel.getByRole("button", { name: /愛してる/ }).click();
  await expect(page.getByText("Japanese — means “I love you”")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(page.getByRole("button", { name: "Languages" })).toBeFocused();
});

test("the surprise unlocks, opens, traps focus and closes", async ({ page }) => {
  await page.goto("/#heart");
  const star = page.locator(".secret-star");
  await expect(star).toHaveAttribute("aria-disabled", "true");
  // Tapping early gives a gentle hint (force: Playwright treats aria-disabled as unclickable).
  await star.click({ force: true });
  await expect(page.getByText(/Not yet/)).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();

  await expect(page.getByRole("button", { name: "Open your surprise" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Open your surprise" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "For you" })).toBeVisible();
  await expect(dialog.getByText("— me")).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "For you" })).toBeFocused();

  // Focus stays inside while tabbing.
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Open your surprise" })).toBeFocused();

  // Close via button too.
  await page.getByRole("button", { name: "Open your surprise" }).click();
  await page.getByRole("button", { name: "Back to the heart" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("controls are reachable by keyboard", async ({ page }) => {
  await page.goto("/#heart");
  const seen = new Set<string>();
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    const label = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent ?? "");
    seen.add(label.trim());
  }
  for (const name of ["Pause animation", "Restart animation", "Languages", "Settings"]) expect([...seen]).toContain(name);
});

test("no horizontal overflow and touch targets are at least 44px", async ({ page }) => {
  await page.goto("/#heart");
  await waitForHeart(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  for (const b of await page.locator(".control-bar button, .secret-star").all()) {
    const box = (await b.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("shows the still heart immediately", async ({ page }) => {
    await page.goto("/#heart");
    await expect(canvas(page)).toHaveAttribute("data-phase", "heartbeat", { timeout: 8000 });
  });

  test("visual regression: the heart", async ({ page }) => {
    await page.goto("/#heart");
    await expect(canvas(page)).toHaveAttribute("data-phase", "heartbeat", { timeout: 8000 });
    await page.waitForTimeout(500);
    await expect(page).toHaveScreenshot("heart.png", { animations: "disabled" });
  });
});
