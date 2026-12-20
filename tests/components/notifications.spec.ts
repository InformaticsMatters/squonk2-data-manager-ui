import { expect, type Page, test } from "@playwright/test";

const story = "notifications/Notifications/BothRegions";

/** Stops the page's clock, so a notice's timing moves only when a test moves it. */
const freeze = async (page: Page) => {
  await page.clock.pauseAt(Date.now() + 1000);
};

test("feedback and event notices each appear in their own region", async ({ mount, page }) => {
  const component = await mount(story);

  await component.getByRole("button", { name: "Give feedback" }).click();
  await component.getByRole("button", { name: "Announce event" }).click();

  const feedback = page.getByRole("region", { name: /^Feedback/u });
  const events = page.getByRole("region", { name: /^Event notices/u });
  await expect(feedback.getByRole("alert")).toHaveText("Feedback 1");
  await expect(events.getByRole("alert")).toHaveText("Event 2");
});

test("a notice keeps the outlined Material UI alert look", async ({ mount, page }) => {
  const component = await mount(story);

  await component.getByRole("button", { name: "Give feedback" }).click();

  const alert = page.getByRole("alert").filter({ hasText: "Feedback 1" });
  await expect(alert).toHaveClass(/MuiAlert-outlined/u);
  await expect(alert).toHaveClass(/MuiAlert-colorSuccess/u);
});

test("a burst of feedback is shown at once rather than queued", async ({ mount, page }) => {
  const component = await mount(story);

  const give = component.getByRole("button", { name: "Give feedback" });
  for (let press = 0; press < 5; press += 1) {
    await give.click();
  }

  const feedback = page.getByRole("region", { name: /^Feedback/u });
  await expect(feedback.getByRole("alert")).toHaveCount(5);
  await expect(feedback.getByRole("alert").filter({ hasText: "Feedback 5" })).toBeVisible();
});

test("successful feedback goes by itself after four seconds", async ({ mount, page }) => {
  await page.clock.install();
  const component = await mount(story);
  await freeze(page);

  await component.getByRole("button", { name: "Give feedback" }).click();
  const alert = page.getByRole("alert").filter({ hasText: "Feedback 1" });

  await page.clock.runFor(3500);
  await expect(alert).toBeVisible();
  await page.clock.runFor(1000);
  await expect(alert).toHaveCount(0);
});

test("a failure stays until it is dismissed", async ({ mount, page }) => {
  await page.clock.install();
  const component = await mount(story);
  await freeze(page);

  await component.getByRole("button", { name: "Report failure" }).click();
  const alert = page.getByRole("alert").filter({ hasText: "Failure 1" });

  await page.clock.runFor(60_000);
  await expect(alert).toBeVisible();

  await alert.getByRole("button", { name: "Close" }).click();
  await page.clock.runFor(1000);
  await expect(alert).toHaveCount(0);
});

test.describe("progress", () => {
  const progressStory = "notifications/Notifications/Progress";

  test("shows how far an operation has got, then becomes its result", async ({ mount, page }) => {
    const component = await mount(progressStory);
    const feedback = page.getByRole("region", { name: /^Feedback/u });

    await component.getByRole("button", { name: "Start" }).click();
    await component.getByRole("button", { name: "Advance" }).click();
    await expect(feedback.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "42");
    await expect(feedback.getByText("Uploading data.sdf")).toBeVisible();
    await expect(feedback.getByText("42 %")).toBeVisible();

    await component.getByRole("button", { name: "Finish" }).click();
    await expect(feedback.getByRole("alert")).toHaveText("data.sdf was uploaded.");
    await expect(feedback.getByRole("progressbar")).toHaveCount(0);
  });

  test("once hidden, stays hidden while running but still reports its result", async ({
    mount,
    page,
  }) => {
    const component = await mount(progressStory);
    const feedback = page.getByRole("region", { name: /^Feedback/u });

    await component.getByRole("button", { name: "Start" }).click();
    await feedback.getByRole("button", { name: "Close" }).click();
    await expect(feedback.getByRole("alert")).toHaveCount(0);

    await component.getByRole("button", { name: "Advance" }).click();
    await expect(feedback.getByRole("alert")).toHaveCount(0);

    await component.getByRole("button", { name: "Finish" }).click();
    await expect(feedback.getByRole("alert")).toHaveText("data.sdf was uploaded.");
  });

  test("can say what it is doing now as it goes", async ({ mount, page }) => {
    const component = await mount(progressStory);
    const feedback = page.getByRole("region", { name: /^Feedback/u });

    await component.getByRole("button", { name: "Start" }).click();
    await component.getByRole("button", { name: "Retell" }).click();
    await expect(feedback.getByText("Uploading data.sdf, half way")).toBeVisible();
    await expect(feedback.getByText("50 %")).toBeVisible();
  });
});
