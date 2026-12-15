import { expect, test, type Page } from "@playwright/test";

const heading = (page: Page) => page.locator(".intro h1");
const tapToContinue = (page: Page) => page.getByRole("button", { name: /Tap to (continue|see it)/ });

async function toChance(page: Page) {
  await page.goto("/");
  await tapToContinue(page).click();
  await expect(heading(page)).toHaveText("I made something for you");
  await tapToContinue(page).click();
  await expect(heading(page)).toHaveText("Just one question");
}

test("greeting follows the visitor's clock: morning", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-10T08:30:00"));
  await page.goto("/");
  await expect(heading(page)).toHaveText(/^Good morning you ☀️💗$/);
  await expect(heading(page)).toBeFocused();
  await expect(page.getByText("I have a little something for you 🥹💕")).toBeVisible();
});

test("greeting follows the visitor's clock: late night", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-10T23:30:00"));
  await page.goto("/");
  await expect(heading(page)).toHaveText(/^Hey night owl you 🌙✨💗$/);
});

test("tapping anywhere or pressing Enter moves through the story", async ({ page }) => {
  await page.goto("/");
  await expect(heading(page)).toContainText(" you ");
  await page.mouse.click(30, 120); // anywhere on the screen
  await expect(heading(page)).toHaveText("I made something for you");
  await expect(heading(page)).toBeFocused();
  await expect(page.getByText("Every single one of them is for you. 💞")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(tapToContinue(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(heading(page)).toHaveText("Just one question");
  // The page behind the story is inert: the heart controls can't be reached yet.
  expect(await page.locator(".control-bar").evaluate((el) => el.closest("[inert]") !== null)).toBe(true);
});

test("the No button runs away, pleads, and finally gives in", async ({ page }) => {
  await toChance(page);
  const no = page.locator(".chance__btn").nth(1);
  await expect(no).toHaveText("No 🙈");
  const before = await no.boundingBox();
  await no.hover({ force: true });
  await expect(page.locator(".chance__plea")).toHaveText("Are you sure? 🥺");
  await expect.poll(async () => JSON.stringify(await no.boundingBox())).not.toBe(JSON.stringify(before));
  // Let it finish sliding (0.35 s) before chasing it again, as a finger would.
  for (const plea of ["Pleaseee 😭", "It’s really cute, I promise 💕", "Just one peek… 🙏"]) {
    await page.waitForTimeout(600);
    await no.hover({ force: true });
    await expect(page.locator(".chance__plea")).toHaveText(plea);
  }
  await page.waitForTimeout(600);
  await no.hover({ force: true });
  await expect(no).toHaveText("Okay… yes 💖");
  await no.click();
  await expect(page.getByText("Yay! You just made my day 🥹💖")).toBeVisible();
  await expect(heading(page)).toHaveText("Here it comes", { timeout: 5000 });
});

test("keyboard users get the pleas without a chase", async ({ page }) => {
  await toChance(page);
  const no = page.locator(".chance__btn").nth(1);
  const centre = async () => {
    const b = (await no.boundingBox())!;
    return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
  };
  const before = await centre();
  await no.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("Enter");
  await expect(page.locator(".chance__plea")).toHaveText("Just one peek… 🙏");
  // It shrinks (and the plea text may reflow by a line), but it never runs off.
  const after = await centre();
  expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(4);
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(40);
  await page.keyboard.press("Enter");
  await expect(no).toHaveText("Okay… yes 💖");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/You just made my day/)).toBeVisible();
});

test("Yes leads to the surprise teaser and then the heart forms", async ({ page }) => {
  await toChance(page);
  await page.getByRole("button", { name: "Yes 💖" }).click();
  await expect(heading(page)).toHaveText("Here it comes", { timeout: 5000 });
  await tapToContinue(page).click();
  await expect(page.locator(".intro")).toHaveCount(0, { timeout: 5000 });
  const canvas = page.locator("canvas.heart-canvas");
  await expect(canvas).toHaveAttribute("data-phase", /scattered|assembling/);
  await expect(canvas).toHaveAttribute("data-phase", /heartbeat|morphing/, { timeout: 25_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A Thousand Ways to Say I Love You");
  // Refreshing the heart page stays on the heart.
  await expect(page).toHaveURL(/#heart$/);
  await page.reload();
  await expect(page.locator(".intro")).toHaveCount(0, { timeout: 5000 });
  await expect(canvas).toBeVisible();
});

test("every story screen fits the phone with big enough buttons", async ({ page }) => {
  await page.goto("/");
  const check = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    for (const b of await page.locator(".intro button").all()) {
      const box = (await b.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  };
  await check();
  await tapToContinue(page).click();
  await check();
  await tapToContinue(page).click();
  await check();
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("No never moves but still gives in", async ({ page }) => {
    await toChance(page);
    const no = page.locator(".chance__btn").nth(1);
    const before = await no.boundingBox();
    for (let i = 0; i < 5; i++) {
      await page.mouse.move(5, 5); // leave, so the next hover is a fresh "enter"
      await page.waitForTimeout(300);
      await no.hover({ force: true });
    }
    await expect(no).toHaveText("Okay… yes 💖");
    const after = await no.boundingBox();
    expect(Math.abs(after!.x - before!.x)).toBeLessThan(40); // only the scale changes, not the place
  });
});

test("visual: greeting screen", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-10-10T08:30:00"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(heading(page)).toContainText("Good morning");
  await page.waitForTimeout(800);
  await expect(page).toHaveScreenshot("intro-greeting.png");
});

test.describe("going back", () => {
  test("refreshing keeps the visitor on the same screen", async ({ page }) => {
    await toChance(page);
    await expect(page).toHaveURL(/#question$/);
    await page.reload();
    await expect(heading(page)).toHaveText("Just one question");
  });

  test("the Back button returns to the previous screen", async ({ page }) => {
    await toChance(page);
    await page.getByRole("button", { name: "Go back to the previous page" }).click();
    await expect(heading(page)).toHaveText("I made something for you");
    await expect(page).toHaveURL(/#note$/);
    await page.getByRole("button", { name: "Go back to the previous page" }).click();
    await expect(heading(page)).toContainText(" you ");
    await expect(page).toHaveURL(/#hello$/);
    await expect(page.getByRole("button", { name: "Go back to the previous page" })).toHaveCount(0);
  });

  test("the phone's Back gesture (browser history) works too", async ({ page }) => {
    await toChance(page);
    await page.goBack();
    await expect(heading(page)).toHaveText("I made something for you");
    await page.goForward();
    await expect(heading(page)).toHaveText("Just one question");
  });

  test("Back still works after a refresh in the middle of the story", async ({ page }) => {
    await page.goto("/#note");
    await expect(heading(page)).toHaveText("I made something for you");
    await page.getByRole("button", { name: "Go back to the previous page" }).click();
    await expect(heading(page)).toContainText(" you ");
    await expect(page).toHaveURL(/#hello$/);
  });

  test("from the heart page you can go back into the story", async ({ page }) => {
    await page.goto("/#heart");
    await expect(page.locator("canvas.heart-canvas")).toBeVisible();
    await page.getByRole("button", { name: "Back to the story" }).click();
    await expect(heading(page)).toHaveText("Here it comes");
    await tapToContinue(page).click();
    await expect(page.locator(".intro")).toHaveCount(0, { timeout: 5000 });
    await expect(page).toHaveURL(/#heart$/);
  });

  test("going back to the question asks it again", async ({ page }) => {
    await toChance(page);
    await page.getByRole("button", { name: "Yes 💖" }).click();
    await expect(heading(page)).toHaveText("Here it comes", { timeout: 5000 });
    await page.getByRole("button", { name: "Go back to the previous page" }).click();
    await expect(page.getByRole("button", { name: "Yes 💖" })).toBeVisible();
  });
});
