import { expect, test } from "@playwright/test";

// The task's lifecycle is told inside its States timeline rather than by a notice above it.

const story = (scenario: string) => `components/tasks/TaskProgress/${scenario}`;

test("a running task ends its States in a live row, with no notice above it", async ({ mount }) => {
  const component = await mount(story("Running"));

  await expect(component.getByText("STARTED")).toBeVisible();
  await expect(component.getByText("Running…")).toBeVisible();
  await expect(component.getByRole("alert")).toHaveCount(0);
});

test("a failed task tells its reason on the FAILURE state it recorded", async ({ mount }) => {
  const component = await mount(story("Failed"));

  await expect(
    component.getByText("FAILURE: This task failed with exit code 1.", { exact: true }),
  ).toBeVisible();
  await expect(component.getByRole("alert")).toHaveCount(0);
  await expect(component.getByText("Running…")).toHaveCount(0);
});

test("a failed task that recorded no FAILURE state tells its reason after its states", async ({
  mount,
}) => {
  const component = await mount(story("FailedUnrecorded"));

  await expect(
    component.getByText("This task finished without reporting an exit code.", { exact: true }),
  ).toBeVisible();
  await expect(component.getByRole("alert")).toHaveCount(0);
});

test("a succeeded task's States end where it recorded them", async ({ mount }) => {
  const component = await mount(story("Succeeded"));

  await expect(component.getByText("SUCCESS")).toBeVisible();
  await expect(component.getByText("Running…")).toHaveCount(0);
  await expect(component.getByRole("alert")).toHaveCount(0);
});
