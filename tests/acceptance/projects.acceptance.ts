import { expect, type Page, test, type TestInfo } from "@playwright/test";

import { PROJECT_CREATION_RECOVERY_KEY } from "../../src/projects/projectCreation";
import { RECENT_PROJECTS_STORAGE_KEY } from "../../src/projects/recentProjects";
import { fixtureIds, rejectedProjectName } from "./services/fixtures";
import { acceptanceUrls } from "./environment";
import { holdReads } from "./holdReads";

test.describe.configure({ mode: "serial" });

const subjectFor = (testInfo: TestInfo) => `acceptance-worker-${testInfo.parallelIndex}`;

test.beforeEach(async ({ request }, testInfo) => {
  await request.put(`${acceptanceUrls.control}/scenario/${subjectFor(testInfo)}`);
});

const login = async (page: Page, path: string, testInfo: TestInfo) => {
  await page.route(`${acceptanceUrls.app}**`, async (route) => {
    await route.continue({
      headers: {
        ...route.request().headers(),
        "x-forwarded-for": `10.1.${testInfo.parallelIndex + 1}.${testInfo.line}`,
      },
    });
  });
  await page.goto(path);
  await expect(page.getByRole("heading", { name: "Acceptance identity provider" })).toBeVisible();
  await page.getByLabel("Username").fill(subjectFor(testInfo));
  await page.getByLabel("Password").fill("acceptance-password");
  await page.getByRole("button", { name: "Sign in" }).click();
};

test("Project index searches the current organisation and explicitly enters Files", async ({
  page,
  request,
}, testInfo) => {
  await login(page, "projects", testInfo);

  await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();
  await expect(page.getByText("Partner Project", { exact: true })).not.toBeVisible();
  await page.getByLabel("Search projects").fill("Shared");
  await expect(page).toHaveURL(`${acceptanceUrls.app}projects?search=Shared`);
  await expect(page.getByText("Shared Project", { exact: true })).toHaveCount(2);
  await expect(page.getByText("Acceptance Unit", { exact: false })).toBeVisible();
  await expect(page.getByText("Screening Unit", { exact: false })).toBeVisible();

  await page.getByLabel("Search projects").fill("");
  await page.getByRole("link", { name: /Acceptance Project/u }).click();
  await expect(page).toHaveURL(`${acceptanceUrls.app}projects/${fixtureIds.project}/files`);
  await expect(page.getByRole("heading", { name: "Files" })).toBeVisible();
  await expect(page.getByText("Acceptance Unit · Acceptance Organisation")).toBeVisible();

  const diagnostics = await request
    .get(`${acceptanceUrls.control}/scenario/${subjectFor(testInfo)}`)
    .then((response) => response.json() as Promise<{ requests: { path: string }[] }>);
  expect(diagnostics.requests.map(({ path }) => path)).toEqual(
    expect.arrayContaining([`/project/${fixtureIds.project}`, `/product/${fixtureIds.product}`]),
  );
});

test("Project index rows state role and privacy, and the unit filter narrows them", async ({
  page,
}, testInfo) => {
  await login(page, "projects", testInfo);
  await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();

  // The strongest role held, and nothing at all where none is held.
  const administered = page.getByRole("link", { name: /Acceptance Project/u });
  await expect(administered).toContainText("Administrator");
  await expect(administered.getByRole("img", { name: "Private" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Screening Project/u })).toContainText("Observer");

  // The row carries what tells one project from another beyond its name, and the organisation the
  // whole list is scoped to is named once, above it.
  // The date is the runner's local rendering of the fixture timestamp, so it is matched by shape.
  await expect(administered).toContainText(/Acceptance Unit · Bronze · Created \d\d\/\d\d\/\d\d/u);
  await expect(page.getByText("Choose a project in Acceptance Organisation")).toBeVisible();
  const unheld = page.getByRole("link", { name: /Unlisted Unit Project/u });
  await expect(unheld).not.toContainText(/Administrator|Editor|Observer/u);
  await expect(unheld.getByRole("img", { name: "Public" })).toBeVisible();

  // Exactly the units holding a project, counted — including the one the caller's own unit index
  // cannot name, which is offered under the same label its rows carry.
  await page.getByLabel("Unit").click();
  await expect(page.getByRole("option", { name: "Acceptance Unit (2)" })).toBeVisible();
  await expect(
    page.getByRole("option", { name: `Unit ${fixtureIds.unlistedUnit} (1)` }),
  ).toBeVisible();
  await page.getByRole("option", { name: "Screening Unit (2)" }).click();

  await expect(page).toHaveURL(`${acceptanceUrls.app}projects?unit=${fixtureIds.otherUnit}`);
  await expect(page.getByRole("link", { name: /Screening Project/u })).toBeVisible();
  await expect(page.getByRole("link", { name: /Acceptance Project/u })).toHaveCount(0);

  // The narrowed view is the URL's, so it survives a reload as a shared link would.
  await page.reload();
  await expect(page.getByRole("link", { name: /Screening Project/u })).toBeVisible();
  await expect(page.getByRole("link", { name: /Acceptance Project/u })).toHaveCount(0);

  // A search matching nothing inside the unit names the unit, and offers the way out where the
  // emptiness is reported.
  await page.getByLabel("Search projects").fill("Acceptance Project");
  await expect(page.getByText("No projects match this search in Screening Unit.")).toBeVisible();
  await page.getByRole("button", { name: "Show all units" }).click();
  await expect(page).toHaveURL(`${acceptanceUrls.app}projects?search=Acceptance+Project`);
  await expect(page.getByRole("link", { name: /Acceptance Project/u })).toBeVisible();

  // A link naming a unit holding no project the caller can see is the whole list, not an empty one.
  await page.goto(`projects?unit=${fixtureIds.personalUnit}`);
  await expect(page.getByRole("link", { name: /Acceptance Project/u })).toBeVisible();
  await expect(page.getByRole("link", { name: /Screening Project/u })).toBeVisible();
});

test("Project 403 and 404 share a non-disclosing result and clear recent content", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  const projectPath = `projects/${fixtureIds.project}/files`;
  await login(page, projectPath, testInfo);
  await expect(page.getByRole("heading", { name: "Files" })).toBeVisible();
  await expect
    .poll(() => page.evaluate((key) => localStorage.getItem(key), RECENT_PROJECTS_STORAGE_KEY))
    .toContain(fixtureIds.project);

  await request.post(`${acceptanceUrls.control}/scenario/${subject}/project-failure?status=403`);
  await page.reload();
  await expect(
    page.getByText("This project is unavailable or you no longer have access."),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Files" })).not.toBeVisible();
  await expect(page.getByRole("navigation", { name: "Project" })).toBeVisible();
  await expect
    .poll(() => page.evaluate((key) => localStorage.getItem(key), RECENT_PROJECTS_STORAGE_KEY))
    .not.toContain(fixtureIds.project);

  await request.delete(`${acceptanceUrls.control}/scenario/${subject}/project-failure`);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Files" })).toBeVisible();
  await expect
    .poll(() => page.evaluate((key) => localStorage.getItem(key), RECENT_PROJECTS_STORAGE_KEY))
    .toContain(fixtureIds.project);

  // A missing project is an answer, so the application logs nothing as an error (which the
  // development overlay would report as a runtime error); the browser's own line for the refused
  // request is not the application's.
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
      errors.push(message.text());
    }
  });
  await request.post(`${acceptanceUrls.control}/scenario/${subject}/project-failure?status=404`);
  await page.reload();
  await expect(
    page.getByText("This project is unavailable or you no longer have access."),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Files" })).not.toBeVisible();
  await expect
    .poll(() => page.evaluate((key) => localStorage.getItem(key), RECENT_PROJECTS_STORAGE_KEY))
    .not.toContain(fixtureIds.project);
  await expect(page).toHaveURL(`${acceptanceUrls.app}${projectPath}`);
  expect(errors).toEqual([]);
});

test("a lapsed session keeps the project it could not read and offers the way back", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  const projectPath = `projects/${fixtureIds.project}/files`;
  await login(page, projectPath, testInfo);
  await expect(page.getByRole("heading", { name: "Files" })).toBeVisible();
  await expect
    .poll(() => page.evaluate((key) => localStorage.getItem(key), RECENT_PROJECTS_STORAGE_KEY))
    .toContain(fixtureIds.project);

  // Left and returned to, rather than reloaded, so what the client already holds for the project is
  // still there to be discarded — which is the whole of what this journey is about.
  await page.getByRole("link", { name: "Squonk Home" }).click();
  await expect(page).toHaveURL(acceptanceUrls.app.slice(0, -1));
  // The URL changes before Home replaces the project, so wait for the project to go: going back
  // only reads it again if it was unmounted.
  await expect(page.getByRole("navigation", { name: "Project" })).toBeHidden();
  await request.post(
    `${acceptanceUrls.control}/scenario/${subject}/project-failure?status=403&reason=token-refused`,
  );
  await page.goBack();

  const lapsed = page.getByRole("alert").filter({ hasText: "Your session has expired" });
  await expect(lapsed).toBeVisible();
  // The project said nothing about itself, so nothing is claimed about access to it, and the
  // control offered is the one that can actually recover it.
  await expect(
    page.getByText("This project is unavailable or you no longer have access."),
  ).toBeHidden();
  await expect(lapsed.getByRole("button", { name: "Login" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry" })).toBeHidden();
  // Nothing held for the project went: it is still recent, and still displayed as where the
  // caller is, so signing in again returns them to it rather than to a project they have lost.
  await expect
    .poll(() => page.evaluate((key) => localStorage.getItem(key), RECENT_PROJECTS_STORAGE_KEY))
    .toContain(fixtureIds.project);
  await expect(page.getByText("Acceptance Project", { exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Project" })).toBeVisible();

  await request.delete(`${acceptanceUrls.control}/scenario/${subject}/project-failure`);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Files" })).toBeVisible();
  await expect(page).toHaveURL(`${acceptanceUrls.app}${projectPath}`);
});

test("a project identifier the service rejects says so, and offers nothing to retry", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  const projectPath = `projects/${fixtureIds.project}/files`;
  await login(page, projectPath, testInfo);
  await expect(page.getByRole("heading", { name: "Files" })).toBeVisible();

  await request.post(`${acceptanceUrls.control}/scenario/${subject}/project-failure?status=400`);
  await page.reload();

  // The address is what is wrong, so the address is what the sentence names — and no control is
  // offered for a request that would be rejected identically however often it is sent.
  await expect(page.getByText(`“${fixtureIds.project}” is not a project identifier`)).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry" })).toBeHidden();
  // A rejected address is no evidence about the project, so nothing held for it is discarded.
  await expect
    .poll(() => page.evaluate((key) => localStorage.getItem(key), RECENT_PROJECTS_STORAGE_KEY))
    .toContain(fixtureIds.project);
});

test("transient Project failure retains chrome and retries without changing scope", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  const projectPath = `projects/${fixtureIds.project}/files`;
  await login(page, projectPath, testInfo);
  await expect(page.getByRole("heading", { name: "Files" })).toBeVisible();
  await page.getByRole("link", { name: "Squonk Home" }).click();
  await expect(page).toHaveURL(acceptanceUrls.app.slice(0, -1));
  // The URL changes before Home replaces the project, so wait for the project to go: going back
  // only reads it again if it was unmounted.
  await expect(page.getByRole("navigation", { name: "Project" })).toBeHidden();
  await request.post(`${acceptanceUrls.control}/scenario/${subject}/project-failure?status=503`);
  await page.goBack();

  await expect(
    page.getByText("Project data could not be loaded. Retry this project."),
  ).toBeVisible();
  await expect(page.getByText("Acceptance Project", { exact: true })).toBeVisible();
  await expect(page.getByText("Acceptance Unit · Acceptance Organisation")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Project" })).toBeVisible();
  await expect(page).toHaveURL(`${acceptanceUrls.app}${projectPath}`);

  await request.delete(`${acceptanceUrls.control}/scenario/${subject}/project-failure`);
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("heading", { name: "Files" })).toBeVisible();
  await expect(page.getByText("Acceptance Project", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(`${acceptanceUrls.app}${projectPath}`);
});

test("project creation refreshes and retries with one unclaimed subscription", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.post(
    `${acceptanceUrls.control}/scenario/${subject}/project-creation-failure?status=503`,
  );
  await login(page, "projects/new", testInfo);

  await page.getByLabel("Containing unit").click();
  await page.getByRole("option", { name: "Acceptance Organisation / Acceptance Unit" }).click();
  await page.getByLabel("Project name").fill("Recoverable Project");
  await page.getByLabel("Tier").click();
  await page.getByRole("option", { name: "Bronze" }).click();
  await page.getByRole("switch", { name: "Private project" }).click();
  await page.getByRole("button", { name: "Create project" }).click();

  await expect(page.getByText(/Subscription product-0c0c0c0c/u)).toBeVisible();
  await expect(page).toHaveURL(
    `${acceptanceUrls.app}projects/new?subscription=${fixtureIds.createdProduct}`,
  );
  let diagnostics = await request
    .get(`${acceptanceUrls.control}/scenario/${subject}`)
    .then(
      (response) => response.json() as Promise<{ requests: { method: string; path: string }[] }>,
    );
  expect(
    diagnostics.requests.filter(
      ({ method, path }) => method === "POST" && path === `/product/unit/${fixtureIds.unit}`,
    ),
  ).toHaveLength(1);
  expect(
    diagnostics.requests.filter(({ method, path }) => method === "POST" && path === "/project"),
  ).toHaveLength(1);

  await request.delete(`${acceptanceUrls.control}/scenario/${subject}/project-creation-failure`);
  await page.reload();
  await expect(page.getByLabel("Project name")).toHaveValue("Recoverable Project");
  await expect(page.getByRole("switch", { name: "Private project" })).not.toBeChecked();
  await page.getByRole("button", { name: "Retry" }).click();

  await expect(page).toHaveURL(`${acceptanceUrls.app}projects/${fixtureIds.createdProject}/files`);
  await expect(page.getByRole("heading", { name: "Files" })).toBeVisible();
  diagnostics = await request
    .get(`${acceptanceUrls.control}/scenario/${subject}`)
    .then(
      (response) => response.json() as Promise<{ requests: { method: string; path: string }[] }>,
    );
  expect(
    diagnostics.requests.filter(
      ({ method, path }) => method === "POST" && path === `/product/unit/${fixtureIds.unit}`,
    ),
  ).toHaveLength(1);
  expect(
    diagnostics.requests.filter(({ method, path }) => method === "POST" && path === "/project"),
  ).toHaveLength(2);
});

for (const cleanupFails of [false, true]) {
  test(`cancelling partial project creation ${cleanupFails ? "exposes failed cleanup" : "removes its subscription"}`, async ({
    page,
    request,
  }, testInfo) => {
    const subject = subjectFor(testInfo);
    await request.post(
      `${acceptanceUrls.control}/scenario/${subject}/project-creation-failure?status=503`,
    );
    if (cleanupFails) {
      await request.post(
        `${acceptanceUrls.control}/scenario/${subject}/cleanup-failure?status=503`,
      );
    }
    await login(page, "projects/new", testInfo);
    await page.getByLabel("Containing unit").click();
    await page.getByRole("option", { name: "Acceptance Organisation / Acceptance Unit" }).click();
    await page.getByLabel("Project name").fill("Cancelled Project");
    await page.getByLabel("Tier").click();
    await page.getByRole("option", { name: "Bronze" }).click();
    await page.getByRole("button", { name: "Create project" }).click();
    await expect(page.getByText(/will be reused/u)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/Retry it or cancel and clean up/u)).toBeVisible();

    await page.getByRole("button", { name: "Cancel" }).click();
    if (cleanupFails) {
      await expect(page.getByText(/Subscription ID: product-0c0c0c0c/u)).toBeVisible();
      await expect(page.getByRole("link", { name: "Open it in Administration" })).toHaveAttribute(
        "href",
        `/data-manager-ui/administration/subscriptions/${fixtureIds.createdProduct}`,
      );
      // A failed cleanup ends the attempt rather than outliving it: the canonical route collects a
      // new one instead of sending every later visit back to a subscription it cannot finish.
      await page.getByRole("button", { name: "Back to Projects" }).click();
      await expect(page).toHaveURL(`${acceptanceUrls.app}projects`);
      await page.goto("projects/new");
      await expect(page).toHaveURL(`${acceptanceUrls.app}projects/new`);
      await expect(page.getByLabel("Project name")).toHaveValue("");
      await expect(page.getByRole("button", { name: "Create project" })).toBeVisible();
    } else {
      await expect(page).toHaveURL(`${acceptanceUrls.app}projects`);
    }

    const diagnostics = await request
      .get(`${acceptanceUrls.control}/scenario/${subject}`)
      .then(
        (response) => response.json() as Promise<{ requests: { method: string; path: string }[] }>,
      );
    expect(
      diagnostics.requests.filter(
        ({ method, path }) =>
          method === "DELETE" && path === `/product/${fixtureIds.createdProduct}`,
      ),
    ).toHaveLength(1);
  });
}

test("cancelling a handed-off partial failure leaves its subscription to Administration", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.post(
    `${acceptanceUrls.control}/scenario/${subject}/project-creation-failure?status=503`,
  );
  await login(page, "projects/new", testInfo);
  await page.getByLabel("Containing unit").click();
  await page.getByRole("option", { name: "Acceptance Organisation / Acceptance Unit" }).click();
  await page.getByLabel("Project name").fill("Handed Off Project");
  await page.getByLabel("Tier").click();
  await page.getByRole("option", { name: "Bronze" }).click();
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByText(/will be reused/u)).toBeVisible();

  // Forgetting this session's record is what makes the next visit a genuine Administration handoff
  // rather than this workflow resuming a subscription it remembers creating.
  await page.evaluate((key) => sessionStorage.removeItem(key), PROJECT_CREATION_RECOVERY_KEY);
  await page.goto(`administration/subscriptions/${fixtureIds.createdProduct}`);
  await page.getByRole("link", { name: "Create linked project" }).click();
  await page.getByRole("button", { name: "Create linked project" }).click();
  await expect(page.getByText(/will be reused/u)).toBeVisible();

  // A subscription this workflow did not create is never cleaned up by it. Cancelling releases the
  // attempt and says so: the subscription outlived it, so its identity and the route that owns it
  // are stated before the caller leaves, and a later visit still collects a new attempt.
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText(/Subscription ID: product-0c0c0c0c/u)).toBeVisible();
  await expect(page.getByRole("link", { name: "Open it in Administration" })).toHaveAttribute(
    "href",
    `/data-manager-ui/administration/subscriptions/${fixtureIds.createdProduct}`,
  );
  await page.getByRole("button", { name: "Back to Projects" }).click();
  await expect(page).toHaveURL(`${acceptanceUrls.app}projects`);
  await page.goto("projects/new");
  await expect(page.getByLabel("Project name")).toHaveValue("");
  await expect(page.getByRole("button", { name: "Create project" })).toBeVisible();

  const diagnostics = await request
    .get(`${acceptanceUrls.control}/scenario/${subject}`)
    .then(
      (response) => response.json() as Promise<{ requests: { method: string; path: string }[] }>,
    );
  expect(
    diagnostics.requests.filter(
      ({ method, path }) => method === "DELETE" && path === `/product/${fixtureIds.createdProduct}`,
    ),
  ).toHaveLength(0);
});

test("an unavailable subscription service retains the form without a blind retry", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.post(
    `${acceptanceUrls.control}/scenario/${subject}/product-creation-failure?status=503`,
  );
  await login(page, "projects/new", testInfo);
  await page.getByLabel("Containing unit").click();
  await page.getByRole("option", { name: "Acceptance Organisation / Acceptance Unit" }).click();
  await page.getByLabel("Project name").fill("Unavailable Subscription");
  await page.getByLabel("Tier").click();
  await page.getByRole("option", { name: "Bronze" }).click();
  await page.getByRole("button", { name: "Create project" }).click();

  // A `5xx` can be a gateway answering for a service that already committed, so its outcome is no
  // more confirmed than a timeout's and it is refused the retry a `403` is offered.
  await expect(page.getByText(/subscription service is unavailable/u)).toBeVisible();
  await expect(page.getByLabel("Project name")).toHaveValue("Unavailable Subscription");
  await expect(page.getByRole("button", { name: "Retry" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Subscriptions" })).toBeVisible();

  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page).toHaveURL(`${acceptanceUrls.app}projects`);
  await page.goto("projects/new");
  await expect(page.getByLabel("Project name")).toHaveValue("");
});

test("a rejected subscription request retains the form and retries only after a confirmed response", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.post(
    `${acceptanceUrls.control}/scenario/${subject}/product-creation-failure?status=429`,
  );
  await login(page, "projects/new", testInfo);
  await page.getByLabel("Containing unit").click();
  await page.getByRole("option", { name: "Acceptance Organisation / Acceptance Unit" }).click();
  await page.getByLabel("Project name").fill("Retained Product Form");
  await page.getByLabel("Tier").click();
  await page.getByRole("option", { name: "Silver" }).click();
  await page.getByRole("button", { name: "Create project" }).click();

  await expect(
    page.getByText("The subscription service is busy. Wait briefly and retry."),
  ).toBeVisible();
  await expect(page.getByLabel("Project name")).toHaveValue("Retained Product Form");
  await request.delete(`${acceptanceUrls.control}/scenario/${subject}/product-creation-failure`);
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page).toHaveURL(`${acceptanceUrls.app}projects/${fixtureIds.createdProject}/files`);
});

test("a claimed subscription handoff is rejected without creating anything", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await login(page, `projects/new?subscription=${fixtureIds.product}`, testInfo);
  await expect(page.getByText("This subscription is already linked to a project.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Create project" })).toBeDisabled();

  const diagnostics = await request
    .get(`${acceptanceUrls.control}/scenario/${subject}`)
    .then(
      (response) => response.json() as Promise<{ requests: { method: string; path: string }[] }>,
    );
  expect(
    diagnostics.requests.filter(({ method, path }) => method === "POST" && path === "/project"),
  ).toHaveLength(0);
});

test("first-attempt project creation enters Files only after both services succeed", async ({
  page,
}, testInfo) => {
  await login(page, "projects/new", testInfo);
  await page.getByLabel("Containing unit").click();
  await page.getByRole("option", { name: "Acceptance Organisation / Acceptance Unit" }).click();
  await page.getByLabel("Project name").fill("First Attempt Project");
  await page.getByLabel("Tier").click();
  await page.getByRole("option", { name: "Bronze" }).click();
  await page.getByRole("button", { name: "Create project" }).click();

  await expect(page).toHaveURL(`${acceptanceUrls.app}projects/${fixtureIds.createdProject}/files`);
  await expect(page.getByRole("heading", { name: "Files" })).toBeVisible();
});

test("an evaluator can create only an evaluation project in their personal unit", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.put(`${acceptanceUrls.control}/scenario/${subject}?profile=evaluator`);
  await login(page, "projects", testInfo);

  // An evaluator's only unit is the personal one, which lives in the default organisation. Project
  // creation is scoped to the organisation in effect like every other Projects screen, so the
  // organisation they are a member of holds nothing for them and says so rather than offering a
  // unit the account server would refuse them.
  await expect(page.getByRole("button", { name: "Create project" })).toBeDisabled();
  await expect(
    page.getByText("You have no unit in this organisation, and a project must go in one."),
  ).toBeVisible();
  // Refused with its reason rather than hidden: an evaluation account is told which unit it works
  // in, instead of being left with a control that silently is not there.
  await expect(page.getByRole("button", { name: "Create unit" })).toBeDisabled();
  await expect(
    page.getByText("An evaluation account works only in the personal unit it was given."),
  ).toBeVisible();

  await workAsDefaultOrganisation(page);
  await page.goto("projects/new");
  await page.getByLabel("Containing unit").click();
  await expect(
    page.getByRole("option", { name: `Default Organisation / ${subject}` }),
  ).toBeVisible();
  await expect(
    page.getByRole("option", { name: "Acceptance Organisation / Acceptance Unit" }),
  ).toHaveCount(0);
  await page.getByRole("option", { name: `Default Organisation / ${subject}` }).click();
  await page.getByLabel("Tier").click();
  await expect(page.getByRole("option", { name: "Evaluation" })).toBeEnabled();
  await expect(page.getByRole("option", { name: "Bronze" })).toHaveCount(0);
});

test("refresh during subscription creation retains the form and cannot duplicate the request", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.post(
    `${acceptanceUrls.control}/scenario/${subject}/product-creation-delay?milliseconds=1500`,
  );
  await login(page, "projects/new", testInfo);
  await page.getByLabel("Containing unit").click();
  await page.getByRole("option", { name: "Acceptance Organisation / Acceptance Unit" }).click();
  await page.getByLabel("Project name").fill("Pending Subscription");
  await page.getByLabel("Tier").click();
  await page.getByRole("option", { name: "Bronze" }).click();
  await page.getByRole("button", { name: "Create project" }).click();
  await expect
    .poll(() => page.evaluate((key) => sessionStorage.getItem(key), PROJECT_CREATION_RECOVERY_KEY))
    .toContain('"kind":"product-requested"');

  await page.reload();
  await expect(page.getByLabel("Project name")).toHaveValue("Pending Subscription");
  await expect(page.getByText(/outcome could not be confirmed/u)).toBeVisible();
  await expect(page.getByRole("button", { name: "Create project" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Retry" })).toHaveCount(0);

  await expect
    .poll(async () => {
      const diagnostics = await request
        .get(`${acceptanceUrls.control}/scenario/${subject}`)
        .then(
          (response) =>
            response.json() as Promise<{ requests: { method: string; path: string }[] }>,
        );
      return diagnostics.requests.filter(
        ({ method, path }) => method === "POST" && path === `/product/unit/${fixtureIds.unit}`,
      ).length;
    })
    .toBe(1);
});

test("refresh after a committed project response is lost reconciles its claim into Files", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.post(
    `${acceptanceUrls.control}/scenario/${subject}/project-creation-response-delay?milliseconds=1500`,
  );
  await login(page, "projects/new", testInfo);
  await page.getByLabel("Containing unit").click();
  await page.getByRole("option", { name: "Acceptance Organisation / Acceptance Unit" }).click();
  await page.getByLabel("Project name").fill("Committed Project");
  await page.getByLabel("Tier").click();
  await page.getByRole("option", { name: "Bronze" }).click();
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page).toHaveURL(
    `${acceptanceUrls.app}projects/new?subscription=${fixtureIds.createdProduct}`,
  );
  await expect
    .poll(async () => {
      const diagnostics = await request
        .get(`${acceptanceUrls.control}/scenario/${subject}`)
        .then(
          (response) =>
            response.json() as Promise<{ requests: { method: string; path: string }[] }>,
        );
      return diagnostics.requests.some(
        ({ method, path }) => method === "POST" && path === "/project",
      );
    })
    .toBe(true);

  await page.reload();
  await expect(page).toHaveURL(`${acceptanceUrls.app}projects/${fixtureIds.createdProject}/files`);
  await expect(page.getByRole("heading", { name: "Files" })).toBeVisible();
});

test("retry after a committed project response is lost reconciles before posting again", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.post(
    `${acceptanceUrls.control}/scenario/${subject}/project-creation-response-delay?milliseconds=1500`,
  );
  await login(page, "projects/new", testInfo);
  await page.getByLabel("Containing unit").click();
  await page.getByRole("option", { name: "Acceptance Organisation / Acceptance Unit" }).click();
  await page.getByLabel("Project name").fill("Reconciled Retry");
  await page.getByLabel("Tier").click();
  await page.getByRole("option", { name: "Bronze" }).click();
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByText(/project request timed out/u)).toBeVisible();

  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page).toHaveURL(`${acceptanceUrls.app}projects/${fixtureIds.createdProject}/files`);
  const diagnostics = await request
    .get(`${acceptanceUrls.control}/scenario/${subject}`)
    .then(
      (response) => response.json() as Promise<{ requests: { method: string; path: string }[] }>,
    );
  expect(
    diagnostics.requests.filter(({ method, path }) => method === "POST" && path === "/project"),
  ).toHaveLength(1);
});

test("Administration offers an omitted-claim subscription to the canonical recovery workflow", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.post(
    `${acceptanceUrls.control}/scenario/${subject}/project-creation-failure?status=503`,
  );
  await login(page, "projects/new", testInfo);
  await page.getByLabel("Containing unit").click();
  await page.getByRole("option", { name: "Acceptance Organisation / Acceptance Unit" }).click();
  await page.getByLabel("Project name").fill("Administration Handoff");
  await page.getByLabel("Tier").click();
  await page.getByRole("option", { name: "Bronze" }).click();
  await page.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByText(/will be reused/u)).toBeVisible();

  await page.goto(`administration/subscriptions/${fixtureIds.createdProduct}`);
  await page.getByRole("link", { name: "Create linked project" }).click();
  await expect(page).toHaveURL(
    `${acceptanceUrls.app}projects/new?subscription=${fixtureIds.createdProduct}`,
  );
  await expect(page.getByLabel("Project name")).toHaveValue("Administration Handoff");
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
});

test("an ambiguous subscription transport failure cannot be blindly resubmitted", async ({
  page,
}, testInfo) => {
  await page.route(`**/product/unit/${fixtureIds.unit}`, async (route) => {
    if (route.request().method() === "POST") {
      await route.abort("connectionfailed");
      return;
    }
    await route.continue();
  });
  await login(page, "projects/new", testInfo);
  await page.getByLabel("Containing unit").click();
  await page.getByRole("option", { name: "Acceptance Organisation / Acceptance Unit" }).click();
  await page.getByLabel("Project name").fill("Ambiguous Product");
  await page.getByLabel("Tier").click();
  await page.getByRole("option", { name: "Bronze" }).click();
  await page.getByRole("button", { name: "Create project" }).click();

  await expect(page.getByText(/could not reach the service/u)).toBeVisible();
  await expect(page.getByLabel("Project name")).toHaveValue("Ambiguous Product");
  await expect(page.getByRole("button", { name: "Create project" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Retry" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Subscriptions" })).toBeVisible();

  // An unconfirmed request is refused a blind retry, not held onto for ever: cancelling abandons it
  // and the canonical route collects a new attempt rather than replaying the ambiguous one.
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page).toHaveURL(`${acceptanceUrls.app}projects`);
  await page.goto("projects/new");
  await expect(page.getByLabel("Project name")).toHaveValue("");
  await expect(page.getByText(/could not reach the service/u)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Create project" })).toBeVisible();
});

test("a timed-out subscription request retains its form without blind retry", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.post(
    `${acceptanceUrls.control}/scenario/${subject}/product-creation-delay?milliseconds=1500`,
  );
  await login(page, "projects/new", testInfo);
  await page.getByLabel("Containing unit").click();
  await page.getByRole("option", { name: "Acceptance Organisation / Acceptance Unit" }).click();
  await page.getByLabel("Project name").fill("Timed Out Subscription");
  await page.getByLabel("Tier").click();
  await page.getByRole("option", { name: "Bronze" }).click();
  await page.getByRole("button", { name: "Create project" }).click();

  await expect(page.getByText(/subscription request timed out/u)).toBeVisible();
  await expect(page.getByLabel("Project name")).toHaveValue("Timed Out Subscription");
  await expect(page.getByRole("button", { name: "Retry" })).toHaveCount(0);
});

test("a forbidden subscription response retains state for a deliberate retry", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.post(
    `${acceptanceUrls.control}/scenario/${subject}/product-creation-failure?status=403`,
  );
  await login(page, "projects/new", testInfo);
  await page.getByLabel("Containing unit").click();
  await page.getByRole("option", { name: "Acceptance Organisation / Acceptance Unit" }).click();
  await page.getByLabel("Project name").fill("Forbidden Subscription");
  await page.getByLabel("Tier").click();
  await page.getByRole("option", { name: "Bronze" }).click();
  await page.getByRole("button", { name: "Create project" }).click();

  await expect(page.getByText(/did not allow this subscription/u)).toBeVisible();
  await expect(page.getByLabel("Project name")).toHaveValue("Forbidden Subscription");
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page).toHaveURL(`${acceptanceUrls.app}projects`);
  await page.goto("projects/new");
  await expect(page.getByLabel("Project name")).toHaveValue("");
});

// The project leg answers with the same statuses the subscription leg does, and each has to leave
// the attempt recoverable against the one subscription that already exists.
for (const [status, reason] of [
  [403, "The server did not allow this project to be created. Review your access and retry."],
  [429, "The project service is busy. Wait briefly and retry."],
] as const) {
  test(`a ${status} project response retains the attempt against its one subscription`, async ({
    page,
    request,
  }, testInfo) => {
    const subject = subjectFor(testInfo);
    await request.post(
      `${acceptanceUrls.control}/scenario/${subject}/project-creation-failure?status=${status}`,
    );
    await login(page, "projects/new", testInfo);
    await page.getByLabel("Containing unit").click();
    await page.getByRole("option", { name: "Acceptance Organisation / Acceptance Unit" }).click();
    await page.getByLabel("Project name").fill(`Project ${status}`);
    await page.getByLabel("Tier").click();
    await page.getByRole("option", { name: "Bronze" }).click();
    await page.getByRole("button", { name: "Create project" }).click();

    await expect(page.getByText(reason)).toBeVisible();
    await expect(page.getByLabel("Project name")).toHaveValue(`Project ${status}`);
    await expect(page.getByText(/will be reused/u)).toBeVisible();
    await expect(page).toHaveURL(
      `${acceptanceUrls.app}projects/new?subscription=${fixtureIds.createdProduct}`,
    );

    // The subscription is already bought, so retrying after the service answers differently sends
    // only the project request again.
    await request.delete(`${acceptanceUrls.control}/scenario/${subject}/project-creation-failure`);
    await page.getByRole("button", { name: "Retry" }).click();
    await expect(page).toHaveURL(
      `${acceptanceUrls.app}projects/${fixtureIds.createdProject}/files`,
    );

    const diagnostics = await request
      .get(`${acceptanceUrls.control}/scenario/${subject}`)
      .then(
        (response) => response.json() as Promise<{ requests: { method: string; path: string }[] }>,
      );
    expect(
      diagnostics.requests.filter(
        ({ method, path }) => method === "POST" && path === `/product/unit/${fixtureIds.unit}`,
      ),
    ).toHaveLength(1);
  });
}

test("a name the service rejects is answered in the service's own words", async ({
  page,
}, testInfo) => {
  await login(page, "projects/new", testInfo);
  await page.getByLabel("Containing unit").click();
  await page.getByRole("option", { name: "Acceptance Organisation / Acceptance Unit" }).click();
  await page.getByLabel("Project name").fill(rejectedProjectName);
  await page.getByLabel("Tier").click();
  await page.getByRole("option", { name: "Bronze" }).click();
  await page.getByRole("button", { name: "Create project" }).click();

  // The rejection arrives as `application/problem+json`, whose `detail` carries the sentence and
  // then the schema it was validated against. The caller is shown the sentence and not the schema.
  await expect(
    page.getByText(`'${rejectedProjectName}' is not a permitted project name - 'name'`),
  ).toBeVisible();
  await expect(page.getByText(/Failed validating/u)).toHaveCount(0);
  await expect(page.getByLabel("Project name")).toHaveValue(rejectedProjectName);
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
});

test("a project domain failure keeps its subscription and exact service answer", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.post(
    `${acceptanceUrls.control}/scenario/${subject}/project-creation-failure?status=400`,
  );
  await login(page, "projects/new", testInfo);
  await page.getByLabel("Containing unit").click();
  await page.getByRole("option", { name: "Acceptance Organisation / Acceptance Unit" }).click();
  await page.getByLabel("Project name").fill("Domain Failure");
  await page.getByLabel("Tier").click();
  await page.getByRole("option", { name: "Bronze" }).click();
  await page.getByRole("button", { name: "Create project" }).click();

  await expect(page.getByText("fixture-project-domain-failure")).toBeVisible();
  await expect(page.getByText(/will be reused/u)).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
});

for (const [productId, reason] of [
  [fixtureIds.storageProduct, "This subscription is not a project-tier subscription."],
  [fixtureIds.unlistedProduct, "You cannot create a project in this subscription's unit."],
] as const) {
  test(`an invalid ${productId} handoff remains diagnosable without mutation`, async ({
    page,
    request,
  }, testInfo) => {
    const subject = subjectFor(testInfo);
    await login(page, `projects/new?subscription=${productId}`, testInfo);
    await expect(page.getByText(reason)).toBeVisible();
    await expect(page.getByRole("link", { name: "Open Subscriptions" })).toBeVisible();
    const diagnostics = await request
      .get(`${acceptanceUrls.control}/scenario/${subject}`)
      .then(
        (response) => response.json() as Promise<{ requests: { method: string; path: string }[] }>,
      );
    expect(
      diagnostics.requests.filter(({ method, path }) => method === "POST" && path === "/project"),
    ).toHaveLength(0);
  });
}

const managePath = `projects/${fixtureIds.project}/manage`;

/** Manage renders each fact as one list item whose text begins with that fact's label. */
const factRow = (page: Page, label: string) =>
  page.getByRole("listitem").filter({ hasText: new RegExp(`^${label}`, "u") });

/** Each project change Manage owns is one labelled region containing its control and its answer. */
const members = (page: Page, role: string) => page.getByRole("region", { name: role });
const privacyControl = (page: Page) => page.getByRole("region", { name: "Privacy" });
const privacySwitch = (page: Page) => privacyControl(page).getByRole("switch", { name: "Private" });

/** One member of a list, as the chip the control shows for them. */
const memberChip = (page: Page, role: string, username: string) =>
  members(page, role).getByRole("button", { name: username, exact: true });

const addMember = async (page: Page, role: string, username: string) => {
  await members(page, role).getByRole("combobox").click();
  await page.getByRole("option", { name: username, exact: true }).click();
};

/** The other way a name reaches a list: typed and committed, without choosing a listed option. */
const typeMember = async (page: Page, role: string, text: string) => {
  const combobox = members(page, role).getByRole("combobox");
  await combobox.click();
  await combobox.fill(text);
  await combobox.press("Enter");
};

/**
 * Holds the addressed project's next privacy change until the returned release is called, so a
 * command that has been sent and not yet answered is an observable state rather than a race. This
 * is the one fixture behaviour a scenario cannot carry: what is under test is how long the browser
 * waits, which only the browser's own view of the request can decide. Releasing also stops holding,
 * so a scenario the test moves on to is answered normally.
 */
const holdPrivacyChange = async (page: Page) => {
  const projectUrl = `${acceptanceUrls.dataManager}/project/${fixtureIds.project}`;
  const held = Promise.withResolvers<undefined>();
  await page.route(projectUrl, async (route) => {
    if (route.request().method() === "PATCH") {
      await held.promise;
    }
    await route.continue();
  });
  return async () => {
    held.resolve(undefined);
    await page.unroute(projectUrl);
  };
};

test("Manage presents project facts and available actions to a project administrator", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.put(`${acceptanceUrls.control}/scenario/${subject}?profile=manage-populated`);
  await login(page, managePath, testInfo);

  await expect(page).toHaveURL(`${acceptanceUrls.app}${managePath}`);
  await expect(
    page.getByRole("heading", { level: 2, name: "KRAS G12D Lead Optimisation" }),
  ).toBeVisible();
  await expect(
    page.getByText("Northstar Therapeutics › Medicinal Chemistry & Design"),
  ).toBeVisible();
  await expect(factRow(page, "Privacy")).toContainText("Private");
  await expect(page.getByText(/You have read-only access to this project\./u)).toHaveCount(0);

  const identity = page.getByLabel("Your project roles");
  for (const role of ["Administrator", "Creator", "Editor", "Observer"]) {
    await expect(identity.getByText(role, { exact: true })).toBeVisible();
  }
  await expect(identity.getByText("Private", { exact: true })).toBeVisible();
  await expect(factRow(page, "Containing unit")).toContainText("Medicinal Chemistry & Design");
  await expect(factRow(page, "Owning organisation")).toContainText("Northstar Therapeutics");
  await expect(memberChip(page, "Administrators", subject)).toBeVisible();
  await expect(
    memberChip(page, "Administrators", "research-operations@northstar.example"),
  ).toBeVisible();
  await expect(memberChip(page, "Editors", "sophia.kim@northstar.example")).toBeVisible();
  await expect(memberChip(page, "Observers", "external-collaborator@helios.example")).toBeVisible();

  // Manage owns these changes, so an administrator is offered the controls themselves.
  await expect(privacySwitch(page)).toBeEnabled();
  for (const role of ["Administrators", "Editors", "Observers"]) {
    await expect(members(page, role).getByRole("combobox")).toBeEnabled();
  }
  const capabilitySummary = page.getByRole("region", { name: "What you can do here" });
  for (const label of ["Change files", "Run work"]) {
    await expect(capabilitySummary.getByRole("listitem").filter({ hasText: label })).toContainText(
      "Available",
    );
  }

  const usage = page.getByRole("region", { name: "Coin usage" });
  await expect(usage).toContainText("41,680 / 75,000 coins");
  await expect(usage.getByRole("progressbar", { name: "Coin usage" })).toHaveAttribute(
    "aria-valuetext",
    "41,680 of 75,000 coins used",
  );
  await expect(usage).toContainText("Included allowance: 50,000 coins");
  await expect(usage).toContainText("Billing day 1; 11 days remaining");
  const tier = usage.getByText("Project tier: Gold", { exact: true });
  await expect(tier).toBeVisible();
  await expect(tier.locator("..")).toHaveCSS("background-color", "rgb(255, 215, 0)");
  await expect(usage.getByText("DATA_MANAGER_PROJECT_TIER_SUBSCRIPTION")).toHaveCount(0);
  for (const heading of ["Burn rate", "Predicted spend", "Storage", "Instance spend"]) {
    await expect(usage.getByRole("heading", { level: 3, name: heading })).toBeVisible();
  }
  for (const value of ["1,275", "63,900", "1.84 TB", "9,420 coins", "32,260"]) {
    await expect(usage.getByText(value, { exact: true })).toBeVisible();
  }

  // Support owns every diagnostic identifier and gives each one a copy affordance.
  await expect(factRow(page, "Project ID")).toContainText(fixtureIds.project);
  await expect(factRow(page, "Product ID")).toContainText(fixtureIds.product);
  await expect(factRow(page, "Unit ID")).toContainText(fixtureIds.unit);
  await expect(factRow(page, "Organisation ID")).toContainText(fixtureIds.organisation);
  for (const label of ["project", "product", "unit", "organisation"]) {
    await expect(page.getByRole("button", { name: `Copy ${label} id identifier` })).toBeVisible();
  }
  // Manage holds the containing unit, so it links the subscription where it lives rather than at a
  // bare record with no surrounding context.
  await expect(page.getByRole("link", { name: "View subscription" })).toHaveAttribute(
    "href",
    `/data-manager-ui/administration/units/${fixtureIds.unit}/subscriptions/${fixtureIds.product}`,
  );
  await expect(page.getByRole("link", { name: "View charges" })).toHaveAttribute(
    "href",
    `/data-manager-ui/administration/units/${fixtureIds.unit}/subscriptions/${fixtureIds.product}/charges`,
  );

  await expect(page.getByRole("button", { name: "Delete project" })).toBeEnabled();
  const peopleHeading = page.getByRole("heading", { level: 2, name: "People" });
  const dangerHeading = page.getByRole("heading", { level: 2, name: "Danger zone" });
  await expect(dangerHeading).toBeVisible();
  expect(
    await peopleHeading.evaluate((people) => {
      const danger = document.querySelector("#project-danger-heading");
      return (
        danger !== null &&
        Boolean(people.compareDocumentPosition(danger) & Node.DOCUMENT_POSITION_FOLLOWING)
      );
    }),
  ).toBe(true);

  // Platform privilege has no project self-escalation action.
  await expect(page.getByRole("button", { name: "Take project administration" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Platform administration" })).toHaveCount(0);
});

test("Manage explains an at-limit subscription without withholding administration", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.put(`${acceptanceUrls.control}/scenario/${subject}?profile=manage-at-limit`);
  await login(page, managePath, testInfo);

  const usage = page.getByRole("region", { name: "Coin usage" });
  await expect(usage.getByText("This project's subscription is at its coin limit.")).toBeVisible();
  await expect(usage).toContainText("75,000 / 75,000 coins");
  await expect(usage.getByRole("progressbar", { name: "Coin usage" })).toHaveAttribute(
    "aria-valuenow",
    "100",
  );

  const capabilitySummary = page.getByRole("region", { name: "What you can do here" });
  await expect(capabilitySummary).toContainText(
    "This project's subscription is at its coin limit, so files cannot be changed.",
  );
  await expect(capabilitySummary).toContainText(
    "This project's subscription is at its coin limit, so work cannot be run.",
  );

  // The limit governs spending, while ordinary project administration still comes from membership.
  await expect(privacySwitch(page)).toBeEnabled();
  for (const role of ["Administrators", "Editors", "Observers"]) {
    await expect(members(page, role).getByRole("combobox")).toBeEnabled();
  }
  await expect(page.getByRole("button", { name: "Delete project" })).toBeEnabled();
});

test("a platform administrator without a project role remains an ordinary read-only viewer", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.put(`${acceptanceUrls.control}/scenario/${subject}?profile=platform-admin`);
  await login(page, managePath, testInfo);

  await expect(page.getByRole("heading", { level: 2, name: "Acceptance Project" })).toBeVisible();
  await expect(page.getByLabel("Your project roles")).toContainText("No project role");
  await expect(page.getByText(/You have read-only access to this project\./u)).toBeVisible();
  await expect(memberChip(page, "Administrators", `${subject}-observer`)).toBeVisible();
  await expect(privacySwitch(page)).toBeDisabled();
  await expect(privacyControl(page)).toContainText(
    "You must be a project administrator to change project privacy.",
  );
  await expect(page.getByRole("button", { name: "Delete project" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Take project administration" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Platform administration" })).toHaveCount(0);
});

test("Manage stays available to a project viewer and explains every unavailable action", async ({
  page,
  request,
}, testInfo) => {
  await request.put(
    `${acceptanceUrls.control}/scenario/${subjectFor(testInfo)}?profile=manage-read-only`,
  );
  await login(page, managePath, testInfo);

  await expect(page).toHaveURL(`${acceptanceUrls.app}${managePath}`);
  await expect(
    page.getByRole("heading", { level: 2, name: "KRAS G12D Lead Optimisation" }),
  ).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Project" })).toBeVisible();
  await expect(page.getByLabel("Your project roles").getByText("Observer")).toBeVisible();
  await expect(page.getByText(/You have read-only access to this project\./u)).toBeVisible();

  // An ordinary unavailable control stays visible and disabled, with the reason beside it.
  await expect(privacySwitch(page)).toBeDisabled();
  await expect(
    privacyControl(page).getByText(
      "You must be a project administrator to change project privacy.",
    ),
  ).toBeVisible();
  for (const [role, requirement] of [
    ["Administrators", "administrators"],
    ["Editors", "editors"],
    ["Observers", "observers"],
  ]) {
    await expect(members(page, role).getByRole("combobox")).toBeDisabled();
    await expect(
      members(page, role).getByText(
        `You must be a project administrator to change project ${requirement}.`,
      ),
    ).toBeVisible();
  }
  // A viewer still reads the memberships they cannot change.
  await expect(memberChip(page, "Observers", subjectFor(testInfo))).toBeVisible();
  await expect(
    memberChip(page, "Administrators", "research-operations@northstar.example"),
  ).toBeVisible();
  await expect(memberChip(page, "Editors", "sophia.kim@northstar.example")).toBeVisible();
  await expect(
    page.getByText("You must be a project administrator to delete this project."),
  ).toBeVisible();
  await expect(
    page.getByText("You must be a project editor or administrator to change project files."),
  ).toBeVisible();
  await expect(
    page.getByText("You must be a project editor or administrator to run work in this project."),
  ).toBeVisible();
  // Readable facts remain useful even though nothing here can be changed.
  await expect(page.getByRole("region", { name: "Coin usage" })).toContainText(
    "41,680 / 75,000 coins",
  );
  await expect(page.getByRole("button", { name: "Take project administration" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Platform administration" })).toHaveCount(0);
});

test("Manage owns project privacy and every project role change", async ({ page }, testInfo) => {
  const subject = subjectFor(testInfo);
  const colleague = `${subject}-observer`;
  await login(page, managePath, testInfo);
  await expect(page.getByRole("heading", { level: 2, name: "Acceptance Project" })).toBeVisible();

  // Privacy. The project's own state answers, and the change is stated where it was made.
  await expect(privacySwitch(page)).toBeChecked();
  await privacySwitch(page).click();
  await expect(privacyControl(page).getByText("This project is now public.")).toBeVisible();
  await expect(factRow(page, "Privacy")).toContainText("Public");
  await expect(page.getByText("Public", { exact: true }).first()).toBeVisible();

  await privacySwitch(page).click();
  await expect(privacyControl(page).getByText("This project is now private.")).toBeVisible();
  await expect(factRow(page, "Privacy")).toContainText("Private");

  // Each membership list is changed here and nowhere else.
  await addMember(page, "Administrators", colleague);
  await expect(
    members(page, "Administrators").getByText(
      `${colleague} is now an administrator of this project.`,
    ),
  ).toBeVisible();
  await expect(memberChip(page, "Administrators", colleague)).toBeVisible();

  await addMember(page, "Editors", colleague);
  await expect(
    members(page, "Editors").getByText(`${colleague} is now an editor of this project.`),
  ).toBeVisible();
  await expect(memberChip(page, "Editors", colleague)).toBeVisible();

  await members(page, "Observers").getByLabel(`Remove ${colleague}`).click();
  await expect(
    members(page, "Observers").getByText(`${colleague} is no longer an observer of this project.`),
  ).toBeVisible();
  await expect(memberChip(page, "Observers", colleague)).toHaveCount(0);

  // The refreshed project is what is displayed, and the URL never moved.
  await expect(page).toHaveURL(`${acceptanceUrls.app}${managePath}`);
  await page.reload();
  await expect(memberChip(page, "Administrators", colleague)).toBeVisible();
  await expect(memberChip(page, "Editors", colleague)).toBeVisible();
  await expect(memberChip(page, "Observers", colleague)).toHaveCount(0);
  await expect(factRow(page, "Privacy")).toContainText("Private");
});

test("a typed member name is a command, and one that names nobody says so", async ({
  page,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  // Someone the directory does not list, so the name can only have arrived by being typed.
  const newcomer = `${subject}-newcomer`;
  await login(page, managePath, testInfo);
  await expect(page.getByRole("heading", { level: 2, name: "Acceptance Project" })).toBeVisible();

  await typeMember(page, "Editors", newcomer);
  await expect(
    members(page, "Editors").getByText(`${newcomer} is now an editor of this project.`),
  ).toBeVisible();
  await expect(memberChip(page, "Editors", newcomer)).toBeVisible();

  // A name that spells no user is declined where it was typed rather than silently dropped.
  await typeMember(page, "Editors", "   ");
  await expect(
    members(page, "Editors").getByText("Enter a username to add as an editor."),
  ).toBeVisible();
  await expect(memberChip(page, "Editors", newcomer)).toHaveCount(1);

  await page.reload();
  await expect(memberChip(page, "Editors", newcomer)).toBeVisible();
});

test("a sent privacy change states what it is applying until the server answers", async ({
  page,
}, testInfo) => {
  await login(page, managePath, testInfo);
  await expect(privacySwitch(page)).toBeChecked();

  const release = await holdPrivacyChange(page);
  await privacySwitch(page).click();
  // The control shows the privacy it is applying, so a sent change never reads as one that was
  // refused, and it cannot be sent twice while the first is unanswered.
  await expect(privacySwitch(page)).not.toBeChecked();
  await expect(privacySwitch(page)).toBeDisabled();
  await expect(factRow(page, "Privacy")).toContainText("Private");

  await release();
  await expect(privacyControl(page).getByText("This project is now public.")).toBeVisible();
  await expect(privacySwitch(page)).not.toBeChecked();
  await expect(privacySwitch(page)).toBeEnabled();
  await expect(factRow(page, "Privacy")).toContainText("Public");
});

test("a rejected project change is feedback alone, and restored access succeeds", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  const colleague = `${subject}-observer`;
  await request.post(
    `${acceptanceUrls.control}/scenario/${subject}/project-mutation-failure?status=403`,
  );
  await login(page, managePath, testInfo);
  await expect(privacySwitch(page)).toBeEnabled();

  await privacySwitch(page).click();
  // The Data Manager's own account of the refusal is what is stated, with this client's guarantee
  // after it. A refusal changes neither the displayed project, nor its organisation, nor the route.
  await expect(
    privacyControl(page).getByText("fixture-forbidden. The displayed project has not changed."),
  ).toBeVisible();
  await expect(page).toHaveURL(`${acceptanceUrls.app}${managePath}`);
  await expect(page.getByText("Acceptance Unit · Acceptance Organisation")).toBeVisible();
  await expect(factRow(page, "Privacy")).toContainText("Private");
  await expect(privacySwitch(page)).toBeChecked();

  await addMember(page, "Editors", colleague);
  await expect(
    members(page, "Editors").getByText("fixture-forbidden. The displayed project has not changed."),
  ).toBeVisible();
  await expect(memberChip(page, "Editors", colleague)).toHaveCount(0);

  // Restored access needs no reload: the same control is still the next step.
  await request.delete(`${acceptanceUrls.control}/scenario/${subject}/project-mutation-failure`);
  await addMember(page, "Editors", colleague);
  await expect(
    members(page, "Editors").getByText(`${colleague} is now an editor of this project.`),
  ).toBeVisible();
  await expect(memberChip(page, "Editors", colleague)).toBeVisible();
});

test("unconfirmed project facts leave changes available and defer to the server", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.post(`${acceptanceUrls.control}/scenario/${subject}/caller-account-failure`);
  await login(page, managePath, testInfo);
  await expect(page.getByRole("heading", { level: 2, name: "Acceptance Project" })).toBeVisible();

  // Facts that cannot establish the caller never claim authority, and never claim its absence.
  await expect(page.getByLabel("Your project roles")).toContainText("No project role");
  await expect(page.getByText(/You have read-only access to this project\./u)).toHaveCount(0);
  await expect(privacySwitch(page)).toBeEnabled();
  await expect(privacyControl(page)).toContainText(
    "You must be a project administrator to change project privacy. Your permission will be confirmed when you use this action.",
  );

  // A transport failure states that nothing changed and leaves the control usable.
  await request.post(
    `${acceptanceUrls.control}/scenario/${subject}/project-mutation-failure?status=503`,
  );
  await privacySwitch(page).click();
  await expect(
    privacyControl(page).getByText(
      `Could not change the privacy of project ${fixtureIds.project}. The displayed project has not changed; retry is available.`,
    ),
  ).toBeVisible();
  await expect(factRow(page, "Privacy")).toContainText("Private");
  await expect(privacySwitch(page)).toBeChecked();

  // Once the caller and the server both answer, the same control completes the change.
  await request.delete(`${acceptanceUrls.control}/scenario/${subject}/project-mutation-failure`);
  await request.delete(`${acceptanceUrls.control}/scenario/${subject}/caller-account-failure`);
  await page.reload();
  for (const role of ["Administrator", "Creator", "Editor"]) {
    await expect(
      page.getByLabel("Your project roles").getByText(role, { exact: true }),
    ).toBeVisible();
  }
  await privacySwitch(page).click();
  await expect(privacyControl(page).getByText("This project is now public.")).toBeVisible();
  await expect(factRow(page, "Privacy")).toContainText("Public");
});

const onboardingPanel = (page: Page) =>
  page.getByRole("heading", { name: "Start working in a project of your own" });

/**
 * Work as the default organisation, the way a caller does: through the switcher. Changing
 * organisation leaves the current resource for Home, so Projects is opened again afterwards.
 */
const workAsDefaultOrganisation = async (page: Page) => {
  await page.getByRole("button", { name: "Change organisation" }).click();
  await page.getByRole("option", { name: /Default Organisation/u }).click();
  await expect(page.getByRole("button", { name: "Change organisation" })).toContainText(
    "Default Organisation",
  );
  await page.goto("projects");
};

test("a caller with nothing is onboarded into a project of their own and finds it listed", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.put(`${acceptanceUrls.control}/scenario/${subject}?profile=onboarding`);
  await login(page, "projects", testInfo);

  await expect(onboardingPanel(page)).toBeVisible();
  await expect(
    page.getByText("No projects are available in the current organisation."),
  ).toHaveCount(0);

  await page.getByRole("button", { name: "Create personal unit" }).click();
  await expect(
    page.getByText(`You already have a personal unit, ${subject}, and your project can go in it.`),
  ).toBeVisible();

  await page.getByRole("link", { name: "Create project" }).click();
  await expect(page).toHaveURL(`${acceptanceUrls.app}projects/new?unit=${fixtureIds.personalUnit}`);
  // The handoff names the unit the panel meant, so nothing has to be chosen again here.
  await expect(page.getByRole("combobox", { name: "Containing unit" })).toHaveText(
    `Default Organisation / ${subject}`,
  );

  await page.getByLabel("Project name").fill("My First Project");
  await page.getByLabel("Tier").click();
  await page.getByRole("option", { name: "Bronze" }).click();
  await page.getByRole("button", { name: "Create project" }).click();

  await expect(page).toHaveURL(`${acceptanceUrls.app}projects/${fixtureIds.createdProject}/files`);
  await expect(page.getByRole("heading", { name: "Files" })).toBeVisible();

  // The point of this journey. A caller whose only unit is personal has the default organisation in
  // effect, so the screen they onboarded through lists the project they just made instead of
  // claiming they have none.
  await page.goto("projects");
  await expect(page.getByRole("button", { name: "Change organisation" })).toContainText(
    "Default Organisation",
  );
  await expect(page.getByText("My First Project", { exact: true })).toBeVisible();
  await expect(onboardingPanel(page)).toHaveCount(0);
});

test("a slow organisation index still decides which organisation the caller works as", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  // The default organisation answers from its own endpoint, so it can arrive first. Nothing may be
  // offered until the caller's own index has answered: the switcher adopts the first organisation
  // it is given, and a member of a real organisation who was handed the default one first would be
  // left working in their personal organisation, with their own projects filtered out of the index.
  await request.post(
    `${acceptanceUrls.control}/scenario/${subject}/organisations-delay?milliseconds=1500`,
  );
  await login(page, "projects", testInfo);

  await expect(page.getByRole("button", { name: "Change organisation" })).toContainText(
    "Acceptance Organisation",
  );
  await expect(page.getByText("Acceptance Project", { exact: true })).toBeVisible();
});

test("a caller who already has a personal unit is told so rather than offered another", async ({
  page,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await login(page, "projects", testInfo);
  // The offer is made in the organisation it would create in, so it is not on the index of the
  // organisation this caller works in by default.
  await expect(onboardingPanel(page)).toHaveCount(0);
  await workAsDefaultOrganisation(page);

  // The offer stands — this caller has no project in their own unit — and its first step reports the
  // unit they already have by name rather than silently not being there. That is the state a caller
  // who deleted the project in their personal unit comes back to.
  await expect(onboardingPanel(page)).toBeVisible();
  await expect(
    page.getByText(`You already have a personal unit, ${subject}, and your project can go in it.`),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Create personal unit" })).toHaveCount(0);
  await expect(page.getByText("Create your first project")).toBeVisible();
});

test("an editor in someone else's unit is offered a unit of their own and may put it away", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.put(`${acceptanceUrls.control}/scenario/${subject}?profile=no-personal-unit`);
  await login(page, "projects", testInfo);
  // Their collaborator's organisation is the one they work as, and the offer is not made there.
  await expect(onboardingPanel(page)).toHaveCount(0);
  await expect(page.getByText("Acceptance Project", { exact: true })).toBeVisible();

  await workAsDefaultOrganisation(page);
  await expect(onboardingPanel(page)).toBeVisible();

  // The panel reads the personal unit through the index rather than subscribing to it again. A
  // second subscription refetches on mount, which unsettles the very read the panel's visibility
  // depends on, and the offer then fetches the caller's personal unit for as long as it is on
  // screen. Counting the reads is the only thing that notices.
  await page.waitForTimeout(1000);
  const personalUnitReads = await request
    .get(`${acceptanceUrls.control}/scenario/${subject}`)
    .then((response) => response.json() as Promise<{ requests: { path: string }[] }>)
    .then(({ requests }) => requests.filter(({ path }) => path === "/personal-unit").length);
  expect(personalUnitReads).toBeLessThan(5);

  await page.getByRole("button", { name: "Not now" }).click();
  await expect(onboardingPanel(page)).toHaveCount(0);

  await page.reload();
  await expect(onboardingPanel(page)).toHaveCount(0);
  // The dismissal took the offer, not the workspace: the projects they collaborate in are still
  // exactly where they left them.
  await page.getByRole("button", { name: "Change organisation" }).click();
  await page.getByRole("option", { name: /Acceptance Organisation/u }).click();
  // The switch lands once its navigation to Home has, which a navigation of our own would cancel.
  await expect(page.getByRole("button", { name: "Change organisation" })).toContainText(
    "Acceptance Organisation",
  );
  await page.goto("projects");
  await expect(page.getByText("Acceptance Project", { exact: true })).toBeVisible();
});

test("the index offers a unit beside Create project, and project creation can then use it", async ({
  page,
}, testInfo) => {
  await login(page, "projects", testInfo);
  await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Change organisation" })).toContainText(
    "Acceptance Organisation",
  );

  await page.getByRole("button", { name: "Create unit" }).click();
  const dialog = page.getByRole("dialog");
  // A name this organisation already holds is refused here rather than by the Account Server.
  await dialog.getByLabel("Unit name").fill("Acceptance Unit");
  await expect(dialog.getByText("The name is already used for a unit")).toBeVisible();
  await expect(dialog.getByRole("button", { exact: true, name: "Create" })).toBeDisabled();

  await dialog.getByLabel("Unit name").fill("Bench Unit");
  await dialog.getByRole("button", { exact: true, name: "Create" }).click();

  // The unit is announced by name, and the caller is left exactly where they were reading.
  await expect(page.getByText("Unit Bench Unit created")).toBeVisible();
  await expect(page).toHaveURL(`${acceptanceUrls.app}projects`);
  await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();
  await expect(page.getByText("Acceptance Project", { exact: true })).toBeVisible();

  // The point of the journey: the two steps join up without a reload.
  await page.getByRole("link", { name: "Create project" }).click();
  await expect(page).toHaveURL(`${acceptanceUrls.app}projects/new`);
  await page.getByRole("combobox", { name: "Containing unit" }).click();
  await expect(
    page.getByRole("option", { name: "Acceptance Organisation / Bench Unit" }),
  ).toBeVisible();
});

test("project creation offers the unit the organisation in effect holds, and no other", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.put(`${acceptanceUrls.control}/scenario/${subject}?profile=no-personal-unit`);
  await login(page, "projects/new", testInfo);

  // A personal unit lives in the default organisation, and the header names another one. Offering
  // it here asked the caller to read the alert against an organisation they are not working as.
  await expect(page.getByRole("button", { name: "Create personal unit" })).toHaveCount(0);

  await workAsDefaultOrganisation(page);
  await page.goto("projects/new");
  await expect(page.getByRole("button", { name: "Create personal unit" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Create unit" })).toHaveCount(0);
});

test("the default organisation offers the personal unit, once, and then says it is taken", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.put(`${acceptanceUrls.control}/scenario/${subject}?profile=no-personal-unit`);
  await login(page, "projects", testInfo);
  // The offer speaks for the organisation in the header, so it is the named organisation's here.
  await expect(page.getByRole("button", { name: "Create unit" })).toBeVisible();

  await workAsDefaultOrganisation(page);
  await expect(onboardingPanel(page)).toBeVisible();
  // While the panel is up it owns the step: one screen does not ask the same thing twice.
  await expect(page.getByRole("button", { name: "Create personal unit" })).toHaveCount(1);

  // Dismissing the panel takes away the explanation, not the action.
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(onboardingPanel(page)).toHaveCount(0);
  const offer = page.getByRole("button", { name: "Create personal unit" });
  await expect(offer).toBeEnabled();
  await offer.click();

  await expect(page.getByText(`Personal unit ${subject} created`)).toBeVisible();
  await expect(page).toHaveURL(`${acceptanceUrls.app}projects`);
  // The screen agrees with what the caller just did rather than offering a second one.
  await expect(page.getByRole("button", { name: "Create personal unit" })).toBeDisabled();
  await expect(page.getByText("You already have a personal unit.")).toBeVisible();
});

test("a caller who belongs to none of the organisation is refused the unit with its reason", async ({
  page,
  request,
}, testInfo) => {
  await request.put(`${acceptanceUrls.control}/scenario/${subjectFor(testInfo)}?profile=read-only`);
  await login(page, "projects", testInfo);

  await expect(page.getByRole("button", { name: "Create unit" })).toBeDisabled();
  await expect(
    page.getByText("You must be a member or the owner of this organisation."),
  ).toBeVisible();
  // The refusal sits beside the index's main job rather than replacing it. A project goes in a
  // unit of this organisation, and they hold none here, so the action states that instead of
  // sending them to a screen with nothing to choose.
  await expect(page.getByRole("button", { name: "Create project" })).toBeDisabled();
  await expect(
    page.getByText("You have no unit in this organisation, and a project must go in one."),
  ).toBeVisible();
  await expect(page.getByText("Acceptance Project", { exact: true })).toBeVisible();
});

test("a project whose subscription is refused stays open, with the spends it cannot establish disabled", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.put(`${acceptanceUrls.control}/scenario/${subject}`);
  // What the Account Server answers every caller outside the owning unit — a public project opened
  // by a non-member. The project itself is readable throughout.
  await request.post(`${acceptanceUrls.control}/scenario/${subject}/addressed-product-failure`, {
    params: { status: 403 },
  });
  // The refusal is an answer, so the application logs nothing as an error; the browser's own line
  // for the refused request is not the application's.
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
      errors.push(message.text());
    }
  });
  await login(page, `projects/${fixtureIds.project}/files`, testInfo);

  // The project is open, named, and listing its files: a refused subscription is not a lost project.
  await expect(page.getByRole("heading", { level: 1, name: "Files" })).toBeVisible();
  await expect(page.getByText("Acceptance Project", { exact: true })).toBeVisible();
  await expect(page.getByText("Project unavailable")).toHaveCount(0);
  await expect(
    page.getByText("This project is unavailable or you no longer have access."),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { exact: true, name: "notes.txt" })).toBeVisible();

  // Nothing that would spend the subscription's coins is offered, and each says the same why.
  const filesReason =
    "You can't change files in this project because you don't have access to its subscription.";
  await expect(page.getByRole("button", { name: "Upload unmanaged file" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Create directory" })).toBeDisabled();
  await expect(page.getByText(filesReason).first()).toBeVisible();

  await page.goto(`${acceptanceUrls.app}projects/${fixtureIds.project}/manage`);
  await expect(page.getByRole("heading", { level: 2, name: "Acceptance Project" })).toBeVisible();
  await expect(
    page.getByText(
      "This project's subscription is not available to you, so its coin usage is not shown.",
    ),
  ).toBeVisible();
  const capabilitySummary = page.getByRole("region", { name: "What you can do here" });
  for (const label of ["Change files", "Run work"]) {
    await expect(capabilitySummary.getByRole("listitem").filter({ hasText: label })).toContainText(
      "Unavailable",
    );
  }
  await expect(capabilitySummary).toContainText(filesReason);
  await expect(capabilitySummary).toContainText(
    "You can't run work in this project because you don't have access to its subscription.",
  );

  // Everything the project itself answers for stays exactly as available as it was.
  await expect(privacySwitch(page)).toBeEnabled();
  await expect(members(page, "Administrators").getByRole("combobox")).toBeEnabled();
  await expect(factRow(page, "Containing unit")).toContainText(fixtureIds.unit);
  await expect(factRow(page, "Owning organisation")).toContainText(fixtureIds.organisation);
  await expect(factRow(page, "Product ID")).toContainText(fixtureIds.product);
  await expect(factRow(page, "Unit ID")).toContainText(fixtureIds.unit);
  expect(errors).toEqual([]);
});

test("a subscription read that merely failed is retried in place and the project gains its ancestry", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.put(`${acceptanceUrls.control}/scenario/${subject}`);
  await request.post(`${acceptanceUrls.control}/scenario/${subject}/addressed-product-failure`, {
    params: { status: 503 },
  });
  await login(page, `projects/${fixtureIds.project}/manage`, testInfo);

  await expect(
    page.getByText(
      "This project's subscription could not be read, so its coin usage is not shown.",
    ),
  ).toBeVisible();
  // An outage is not a refusal, so the spends it withholds say to try again rather than that the
  // caller lacks access.
  await expect(page.getByRole("region", { name: "What you can do here" })).toContainText(
    "Files can't be changed right now because this project's subscription couldn't be loaded. Try again later.",
  );

  await request.delete(`${acceptanceUrls.control}/scenario/${subject}/addressed-product-failure`);
  await page.getByRole("button", { name: "Retry" }).click();

  await expect(page.getByRole("heading", { name: "Coin usage" })).toBeVisible();
  await expect(page.getByText("This project's subscription could not be read")).toHaveCount(0);
});

test("Manage arrives with the directory its membership lists offer", async ({
  page,
  request,
}, testInfo) => {
  await request.put(
    `${acceptanceUrls.control}/scenario/${subjectFor(testInfo)}?profile=manage-populated`,
  );
  const releaseUsers = await holdReads(page, `${acceptanceUrls.dataManager}/user`);
  await login(page, managePath, testInfo);

  await expect(page.getByRole("status", { exact: true, name: "Loading" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Manage" })).toHaveCount(0);
  await releaseUsers();

  await expect(page.getByRole("heading", { level: 1, name: "Manage" })).toBeVisible();
  for (const role of ["Administrators", "Editors", "Observers"]) {
    await expect(members(page, role).getByRole("combobox")).toBeEnabled();
  }
});

test("a project page holds the project strip's place from its first frame", async ({
  page,
}, testInfo) => {
  await login(page, "projects", testInfo);
  await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();
  // Every height the masthead takes while the page loads, from the first frame it paints.
  await page.addInitScript(() => {
    const heights: number[] = [];
    Object.assign(globalThis, { mastheadHeights: heights });
    const sample = () => {
      const height = document.querySelector("header")?.getBoundingClientRect().height;
      if (height !== undefined && heights.at(-1) !== height) {
        heights.push(height);
      }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });

  await page.goto(`projects/${fixtureIds.project}/files`);
  await expect(page.getByRole("button", { name: "Change project" })).toBeVisible();
  const heights = await page.evaluate(
    () => (globalThis as unknown as { mastheadHeights: number[] }).mastheadHeights,
  );
  expect(heights).toHaveLength(1);
});

const sessionLapse = (subject: string, on: "all" | "reads" | "writes", path?: string) =>
  `${acceptanceUrls.control}/scenario/${subject}/session-lapse?on=${on}${path ? `&path=${encodeURIComponent(path)}` : ""}`;

/** Nothing about a lapsed session is ever said as a refusal, or in the service's own words. */
const expectNoRefusal = async (page: Page) => {
  await expect(
    page.getByText(/did not allow|do not have access|don't have access|required scopes/u),
  ).toHaveCount(0);
};

test("a lapsed session during a project change offers sign-in where the change was made", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await login(page, managePath, testInfo);
  await expect(privacySwitch(page)).toBeEnabled();
  await request.post(sessionLapse(subject, "writes"));

  await privacySwitch(page).click();
  const lapsed = privacyControl(page)
    .getByRole("alert")
    .filter({ hasText: /^Your session has expired, so you could not/u });
  await expect(lapsed).toBeVisible();
  await expect(lapsed).toContainText("The displayed project has not changed.");
  await expect(lapsed.getByRole("button", { name: "Login" })).toBeVisible();
  await expectNoRefusal(page);
  await expect(page).toHaveURL(`${acceptanceUrls.app}${managePath}`);
});

test("a lapsed session during project creation keeps the form and offers sign-in", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await login(page, "projects/new", testInfo);
  await page.getByLabel("Containing unit").click();
  await page.getByRole("option", { name: "Acceptance Organisation / Acceptance Unit" }).click();
  await page.getByLabel("Project name").fill("Lapsed Subscription");
  await page.getByLabel("Tier").click();
  await page.getByRole("option", { name: "Bronze" }).click();
  await request.post(sessionLapse(subject, "writes"));
  await page.getByRole("button", { name: "Create project" }).click();

  const lapsed = page
    .getByRole("alert")
    .filter({
      hasText:
        "Your session has expired, so this subscription was not created. Sign in again, then retry.",
    });
  await expect(lapsed).toBeVisible();
  await expect(lapsed.getByRole("button", { name: "Login" })).toBeVisible();
  await expect(page.getByLabel("Project name")).toHaveValue("Lapsed Subscription");
  // A retry could only be refused again, so sign-in stands in its place.
  await expect(page.getByRole("button", { name: "Retry" })).toHaveCount(0);
  await expectNoRefusal(page);
});

test("a lapsed session during unit creation offers sign-in rather than claiming refusal", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await login(page, "projects", testInfo);
  await expect(page.getByRole("button", { name: "Create unit" })).toBeVisible();
  await request.post(sessionLapse(subject, "writes"));

  await page.getByRole("button", { name: "Create unit" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Unit name").fill("Lapsed Unit");
  await dialog.getByRole("button", { exact: true, name: "Create" }).click();

  const lapsed = page
    .locator("[data-sonner-toast]")
    .filter({ hasText: "Your session has expired, so this was not done." });
  await expect(lapsed).toBeVisible();
  await expect(lapsed.getByText("Login", { exact: true })).toBeVisible();
  await expectNoRefusal(page);
  await expect(page).toHaveURL(`${acceptanceUrls.app}projects`);
});

test("a lapsed session during personal-unit creation offers sign-in where it was asked for", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.put(`${acceptanceUrls.control}/scenario/${subject}?profile=onboarding`);
  await login(page, "projects", testInfo);
  await expect(onboardingPanel(page)).toBeVisible();
  await request.post(sessionLapse(subject, "writes"));

  await page.getByRole("button", { name: "Create personal unit" }).click();
  const lapsed = page
    .getByRole("alert")
    .filter({
      hasText:
        "Your session has expired, so your personal unit was not created. Sign in again, then retry.",
    });
  await expect(lapsed).toBeVisible();
  await expect(lapsed.getByRole("button", { name: "Login" })).toBeVisible();
  await expectNoRefusal(page);
});

test("a lapsed session on the subscription keeps the project and says nothing of access", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.post(sessionLapse(subject, "reads", `/product/${fixtureIds.product}`));
  await login(page, managePath, testInfo);

  await expect(page.getByRole("heading", { level: 2, name: "Acceptance Project" })).toBeVisible();
  const lapsed = page
    .getByRole("alert")
    .filter({ hasText: "Your session has expired, so this project's subscription could not" });
  await expect(lapsed).toBeVisible();
  await expect(lapsed.getByRole("button", { name: "Login" })).toBeVisible();
  // The spends it cannot establish say the session expired, never that access to them is gone.
  const capabilities = page.getByRole("region", { name: "What you can do here" });
  await expect(
    capabilities.getByText(
      "Work can't be run right now because your session has expired. Sign in again to run it.",
    ),
  ).toBeVisible();
  await expect(
    capabilities.getByText(
      "Files can't be changed right now because your session has expired. Sign in again to change them.",
    ),
  ).toBeVisible();
  await expectNoRefusal(page);
});

test("a lapsed session on the first read of Projects offers sign-in rather than an error page", async ({
  page,
  request,
}, testInfo) => {
  const subject = subjectFor(testInfo);
  await request.post(sessionLapse(subject, "reads", "/project"));
  await login(page, "projects", testInfo);

  const lapsed = page
    .getByRole("alert")
    .filter({ hasText: "Your session has expired, so this page could not be loaded." });
  await expect(lapsed).toBeVisible();
  await expect(lapsed.getByRole("button", { name: "Login" })).toBeVisible();
  await expect(page.getByText(/500|Internal Server Error/u)).toHaveCount(0);
  await expectNoRefusal(page);
});
