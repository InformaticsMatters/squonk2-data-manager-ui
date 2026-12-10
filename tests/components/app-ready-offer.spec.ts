import { expect, test } from "@playwright/test";

import { type Instance } from "../../src/components/instances/AppReadyOffer.story";

// MUI renders its dialog into a portal on `document.body`, outside the gallery root, so the dialog
// is addressed through `page`. `update` re-renders the same story, so the offer's state survives
// each new read of the instance, exactly as it does while the result page polls.

const story = "components/instances/AppReadyOffer/Instance";
const appUrl = "https://apps.example.com/asdf3";
const applicationName = "Jupyter Notebook";

test("an application that becomes ready while it is watched offers to open it", async ({
  mount,
  page,
}) => {
  const component = await mount<typeof Instance>(story, { applicationName });

  await expect(page.getByRole("dialog")).toBeHidden();

  await component.update({ applicationName, url: appUrl });

  const dialog = page.getByRole("dialog", { name: "asdf3 is ready" });
  await expect(dialog).toContainText("Your Jupyter Notebook has started and is ready to use.");
  // The application's name stands out from the sentence around it.
  await expect(dialog.locator("strong")).toHaveText(applicationName);

  const open = dialog.getByRole("link", { name: "Open" });
  await expect(open).toHaveAttribute("href", appUrl);
  await expect(open).toHaveAttribute("target", "_blank");
  await expect(open).toBeFocused();
});

test("an application that was already ready when first read is not offered", async ({
  mount,
  page,
}) => {
  const component = await mount<typeof Instance>(story, { applicationName, url: appUrl });

  await component.update({ url: appUrl, applicationName: "JupyterLab" });

  await expect(page.getByRole("dialog")).toBeHidden();
});

test("an offer the user declines is not made again", async ({ mount, page }) => {
  const component = await mount<typeof Instance>(story, { applicationName });
  await component.update({ applicationName, url: appUrl });

  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Not now" }).click();
  await expect(dialog).toBeHidden();

  await component.update({ url: appUrl, applicationName: "JupyterLab" });

  await expect(page.getByRole("dialog")).toBeHidden();
});

test("an application whose name is not yet known is still offered", async ({ mount, page }) => {
  const component = await mount<typeof Instance>(story, {});

  await component.update({ url: appUrl });

  await expect(page.getByRole("dialog")).toContainText(
    "Your application has started and is ready to use.",
  );
  await expect(page.getByRole("dialog").locator("strong")).toHaveCount(0);
});

test("an application that was ready before a cached read is refreshed is not offered", async ({
  mount,
  page,
}) => {
  // The page first renders the read the Results list left in the cache, from before the
  // application started, and only then the read it fetched for itself.
  const component = await mount<typeof Instance>(story, {
    applicationName,
    fetchedOnThisPage: false,
  });

  await component.update({ applicationName, fetchedOnThisPage: true, url: appUrl });

  await expect(page.getByRole("dialog")).toBeHidden();
});
