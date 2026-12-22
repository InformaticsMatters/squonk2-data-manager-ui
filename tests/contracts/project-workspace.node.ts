import { type ProductUnitGetResponse, type UnitsGetResponse } from "@/api/account-server";
import { getGetProductQueryKey } from "@/api/account-server/product";
import { type ProjectDetail } from "@/api/data-manager";
import { getGetProjectQueryKey, getGetProjectsQueryKey } from "@/api/data-manager/project";

import { expect, test } from "@playwright/test";
import { QueryClient } from "@tanstack/react-query";

import { resolveProjectWorkspaceFailure } from "../../src/projects/failures";
import {
  dismissProjectOnboarding,
  PROJECT_ONBOARDING_DISMISSAL_KEY,
  projectOnboardingIsDismissed,
} from "../../src/projects/onboardingDismissal";
import {
  projectContainerLabel,
  readProjectAncestry,
  requireLinkedProject,
  resolvedAncestry,
  resolveProjectAncestry,
} from "../../src/projects/projectAncestry";
import {
  removeUnavailableProject,
  settleProjectWorkspaceFailure,
} from "../../src/projects/projectCache";
import {
  buildProjectIndexList,
  buildProjectSelectorList,
  decideProjectOnboarding,
  type ProjectSelectorScope,
} from "../../src/projects/projectIndex";
import {
  readRecentProjectIds,
  recordRecentProject,
  removeRecentProject,
} from "../../src/projects/recentProjects";

const project = (overrides: Partial<ProjectDetail> = {}): ProjectDetail => ({
  administrators: [],
  created: "2026-01-02T03:04:05Z",
  creator: "user-one",
  editors: [],
  name: "Shared Project",
  observers: [],
  organisation_id: "organisation-one",
  private: true,
  product_id: "product-one",
  project_id: "project-one",
  size: 0,
  unit_id: "unit-one",
  ...overrides,
});

const units = {
  units: [
    {
      count: 2,
      organisation: { id: "organisation-one", name: "Current Organisation" },
      units: [
        { id: "unit-one", name: "Discovery" },
        { id: "unit-two", name: "Screening" },
      ],
    },
  ],
} as UnitsGetResponse;

test("project index is organisation-scoped, searchable, and labels duplicate names by unit", () => {
  const { items } = buildProjectIndexList(
    [
      project(),
      project({ project_id: "project-two", unit_id: "unit-two" }),
      project({ name: "Other", organisation_id: "organisation-two", project_id: "project-three" }),
    ],
    units,
    "organisation-one",
    { search: "screen" },
  );

  expect(items).toEqual([
    {
      flavour: undefined,
      isPrivate: true,
      project: expect.objectContaining({ project_id: "project-two" }),
      roleLabel: undefined,
      unitName: "Screening",
    },
  ]);
});

test("project index names the flavour the project listing reports, and nothing where it reports none", () => {
  const { items } = buildProjectIndexList(
    [
      project({ product_flavour: "BRONZE", project_id: "project-one" }),
      project({ project_id: "project-two" }),
    ],
    units,
    "organisation-one",
  );

  expect(items.map(({ flavour }) => flavour)).toEqual(["BRONZE", undefined]);
});

test("project index retains containing-unit identity when its name is unavailable", () => {
  const { items } = buildProjectIndexList(
    [project({ unit_id: "unit-not-listed" })],
    units,
    "organisation-one",
  );

  expect(items[0]?.unitName).toBe("Unit unit-not-listed");
});

test("project index narrows to one unit, alongside the search it already had", () => {
  const projects = [
    project({ name: "Docking", project_id: "project-one", unit_id: "unit-one" }),
    project({ name: "Docking", project_id: "project-two", unit_id: "unit-two" }),
    project({ name: "Screening", project_id: "project-three", unit_id: "unit-two" }),
  ];

  const narrowed = buildProjectIndexList(projects, units, "organisation-one", {
    unitId: "unit-two",
  });
  expect(narrowed.items.map(({ project }) => project.project_id)).toEqual([
    "project-two",
    "project-three",
  ]);
  expect(narrowed.selectedUnit).toEqual({ count: 2, unitId: "unit-two", unitName: "Screening" });

  const searched = buildProjectIndexList(projects, units, "organisation-one", {
    search: "docking",
    unitId: "unit-two",
  });
  expect(searched.items.map(({ project }) => project.project_id)).toEqual(["project-two"]);
});

test("project index offers exactly the units holding a visible project, counted and named", () => {
  const { unitOptions } = buildProjectIndexList(
    [
      project({ project_id: "project-one", unit_id: "unit-two" }),
      project({ project_id: "project-two", unit_id: "unit-two" }),
      project({ project_id: "project-three", unit_id: "unit-one" }),
      project({ project_id: "project-four", unit_id: "unit-not-listed" }),
      project({
        organisation_id: "organisation-two",
        project_id: "project-five",
        unit_id: "unit-elsewhere",
      }),
    ],
    units,
    "organisation-one",
  );

  // Sorted by name, so the unit whose name is unavailable sorts under the label the row shows it
  // by, and no option can narrow the list to nothing.
  expect(unitOptions).toEqual([
    { count: 1, unitId: "unit-one", unitName: "Discovery" },
    { count: 2, unitId: "unit-two", unitName: "Screening" },
    { count: 1, unitId: "unit-not-listed", unitName: "Unit unit-not-listed" },
  ]);
});

test("project index option list ignores the search, and a unit it cannot offer narrows nothing", () => {
  const projects = [
    project({ name: "Docking", project_id: "project-one", unit_id: "unit-one" }),
    project({ name: "Screening", project_id: "project-two", unit_id: "unit-two" }),
  ];

  const searched = buildProjectIndexList(projects, units, "organisation-one", {
    search: "docking",
  });
  expect(searched.unitOptions.map(({ unitId }) => unitId)).toEqual(["unit-one", "unit-two"]);

  // A link naming a unit with no visible project shows the whole list rather than an empty one.
  const stale = buildProjectIndexList(projects, units, "organisation-one", { unitId: "unit-gone" });
  expect(stale.items).toHaveLength(2);
  expect(stale.selectedUnit).toBeUndefined();
});

test("every unit the project index offers narrows the list to at least one project", () => {
  const projects = [
    project({ project_id: "project-one", unit_id: "unit-one" }),
    project({ project_id: "project-two", unit_id: "unit-two" }),
    project({ project_id: "project-three", unit_id: "unit-not-listed" }),
  ];
  const { unitOptions } = buildProjectIndexList(projects, units, "organisation-one");

  // The rule the option list is built by, rather than a message an empty filtered list would need.
  for (const { count, unitId } of unitOptions) {
    const narrowed = buildProjectIndexList(projects, units, "organisation-one", { unitId });
    expect(narrowed.items.length, unitId).toBe(count);
    expect(narrowed.items.length, unitId).toBeGreaterThan(0);
  }
});

test("project index reports the highest role held, and never reports creation as one", () => {
  const { items } = buildProjectIndexList(
    [
      project({
        administrators: ["caller"],
        editors: ["caller"],
        name: "Administered",
        observers: ["caller"],
        project_id: "project-one",
      }),
      project({ editors: ["caller"], name: "Edited", observers: ["caller"], project_id: "two" }),
      project({ name: "Observed", observers: ["caller"], project_id: "project-three" }),
      project({ creator: "caller", name: "Created", project_id: "project-four" }),
      project({ name: "Unheld", private: false, project_id: "project-five" }),
    ],
    units,
    "organisation-one",
    { username: "caller" },
  );

  expect(
    items.map(({ isPrivate, project: { name }, roleLabel }) => ({ isPrivate, name, roleLabel })),
  ).toEqual([
    { isPrivate: true, name: "Administered", roleLabel: "Administrator" },
    { isPrivate: true, name: "Created", roleLabel: undefined },
    { isPrivate: true, name: "Edited", roleLabel: "Editor" },
    { isPrivate: true, name: "Observed", roleLabel: "Observer" },
    { isPrivate: false, name: "Unheld", roleLabel: undefined },
  ]);
});

test("project ancestry comes from the linked generated Product response", () => {
  const response = {
    product: {
      claim: { id: "project-one", name: "Shared Project" },
      instance: { coins: { used: 0 } },
      organisation: { id: "organisation-one", name: "Current Organisation" },
      product: { id: "product-one" },
      unit: { id: "unit-one", name: "Discovery" },
    },
  } as ProductUnitGetResponse;

  expect(resolveProjectAncestry(requireLinkedProject(project()), response)).toEqual({
    organisation: response.product.organisation,
    product: response.product,
    unit: response.product.unit,
  });
  expect(() =>
    resolveProjectAncestry(
      requireLinkedProject(project({ organisation_id: "organisation-two" })),
      response,
    ),
  ).toThrow("does not match its linked product ancestry");
  // A project is only ever linked to a project-tier subscription, so a storage one is a broken link.
  const storage = {
    product: {
      organisation: response.product.organisation,
      product: response.product.product,
      unit: response.product.unit,
    },
  } as ProductUnitGetResponse;
  expect(() => resolveProjectAncestry(requireLinkedProject(project()), storage)).toThrow(
    "does not match its linked product ancestry",
  );
  expect(() => requireLinkedProject(project({ product_id: undefined }))).toThrow(
    "does not identify a linked product",
  );
});

/** How the generated fetch client reports one refused or failing read. */
const readFailure = (status: number) => ({ data: {}, headers: new Headers(), status });

test.describe("what one product read establishes about a project", () => {
  const response = {
    product: {
      claim: { id: "project-one", name: "Shared Project" },
      instance: { coins: { used: 0 } },
      organisation: { id: "organisation-one", name: "Current Organisation" },
      product: { id: "product-one" },
      unit: { id: "unit-one", name: "Discovery" },
    },
  } as ProductUnitGetResponse;
  test("a product that answered resolves the whole ancestry", () => {
    const read = readProjectAncestry(project(), { data: response, error: null });
    expect(read.kind).toBe("resolved");
    expect(resolvedAncestry(read)).toEqual(
      expect.objectContaining({
        organisation: response.product.organisation,
        product: response.product,
        unit: response.product.unit,
      }),
    );
  });

  test("a refused or absent product leaves the project without an ancestry, not unavailable", () => {
    // The Account Server refuses a product to every caller outside its unit, which is exactly what
    // a public project opened by a non-member is. The project is still perfectly readable.
    for (const status of [403, 404]) {
      const read = readProjectAncestry(project(), { data: undefined, error: readFailure(status) });
      expect(read).toEqual({ kind: "unavailable" });
      expect(resolvedAncestry(read)).toBeUndefined();
    }
    // A project that names no subscription has none to read, rather than a broken ancestry.
    expect(
      readProjectAncestry(project({ product_id: undefined }), { data: undefined, error: null }),
    ).toEqual({ kind: "unavailable" });
  });

  test("a refused token leaves the ancestry unread for want of a session, not unavailable", () => {
    const tokenRefusal = {
      data: { detail: "Provided token does not have the required scopes. Provided: []" },
      headers: new Headers(),
      status: 403,
    };
    expect(readProjectAncestry(project(), { data: undefined, error: tokenRefusal })).toEqual({
      kind: "session-lapsed",
    });
  });

  test("a product read that merely failed stays worth retrying", () => {
    for (const status of [429, 503]) {
      expect(
        readProjectAncestry(project(), { data: undefined, error: readFailure(status) }),
      ).toEqual({ kind: "unreadable" });
    }
  });

  test("a mismatched product is a broken ancestry rather than an absent one", () => {
    expect(() =>
      readProjectAncestry(project({ organisation_id: "organisation-two" }), {
        data: response,
        error: null,
      }),
    ).toThrow("does not match its linked product ancestry");
  });

  test("a container with no readable name is still identified", () => {
    expect(projectContainerLabel("Discovery", "unit-one", "Unit")).toBe("Discovery");
    expect(projectContainerLabel(undefined, "unit-one", "Unit")).toBe("Unit unit-one");
    expect(projectContainerLabel(undefined, undefined, "Organisation")).toBe(
      "Unknown containing organisation",
    );
  });
});

test("confirmed project loss removes only that project from recents", () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
  recordRecentProject(storage, "project-one");
  recordRecentProject(storage, "project-two");

  removeRecentProject(storage, "project-two");

  expect(readRecentProjectIds(storage)).toEqual(["project-one"]);
});

test("confirmed project loss removes only generated ancestry cache identities", () => {
  // The caller's index survives, because it is a list of what they can still reach rather than
  // content of the project they lost; it is only marked for a fresh read.
  const queryClient = new QueryClient();
  const storageValues = new Map<string, string>();
  const storage = {
    getItem: (key: string) => storageValues.get(key) ?? null,
    setItem: (key: string, value: string) => storageValues.set(key, value),
  };
  const linkedProject = requireLinkedProject(project({ project_id: "project-two" }));
  const projectKey = getGetProjectQueryKey(linkedProject.project_id);
  const productKey = getGetProductQueryKey(linkedProject.product_id);
  const unrelatedKey = ["unrelated", { projectId: linkedProject.project_id }] as const;
  const indexKey = getGetProjectsQueryKey();
  queryClient.setQueryData(projectKey, linkedProject);
  queryClient.setQueryData(productKey, { product: {} });
  queryClient.setQueryData(unrelatedKey, "retain me");
  queryClient.setQueryData(indexKey, [linkedProject]);
  recordRecentProject(storage, linkedProject.project_id);

  removeUnavailableProject(queryClient, storage, linkedProject.project_id);

  expect(queryClient.getQueryData(projectKey)).toBeUndefined();
  expect(queryClient.getQueryData(productKey)).toBeUndefined();
  expect(queryClient.getQueryData(unrelatedKey)).toBe("retain me");
  expect(queryClient.getQueryData(indexKey)).toEqual([linkedProject]);
  expect(queryClient.getQueryState(indexKey)?.isInvalidated).toBe(true);
  expect(readRecentProjectIds(storage)).toEqual([]);
});

test.describe("project onboarding offer", () => {
  const personalUnitId = "unit-personal";
  const caller = "user-one";
  /** A project in someone else's unit that the caller neither created nor holds a role in. */
  const other = (overrides: Partial<ProjectDetail> = {}) =>
    project({ creator: "someone-else", unit_id: "unit-one", ...overrides });

  const cases: {
    dismissible: boolean;
    name: string;
    offered: boolean;
    personalUnit?: string;
    projects: ProjectDetail[];
    step: boolean;
    username?: string;
  }[] = [
    {
      dismissible: false,
      name: "no personal unit and no projects offers onboarding from its first step",
      offered: true,
      projects: [],
      step: true,
    },
    {
      dismissible: false,
      name: "a personal unit with no projects skips the step it already satisfies",
      offered: true,
      personalUnit: personalUnitId,
      projects: [],
      step: false,
    },
    {
      dismissible: false,
      name: "a project of the caller's own in their personal unit ends the offer",
      offered: false,
      personalUnit: personalUnitId,
      projects: [other({ administrators: [caller], unit_id: personalUnitId })],
      step: false,
    },
    {
      dismissible: true,
      name: "an editor in someone else's unit is still offered a unit of their own",
      offered: true,
      projects: [other({ editors: [caller] })],
      step: true,
    },
    {
      dismissible: true,
      name: "an administrator in someone else's unit is offered the same",
      offered: true,
      projects: [other({ administrators: [caller] })],
      step: true,
    },
    {
      dismissible: false,
      name: "an observer cannot dismiss the only route to a project they can work in",
      offered: true,
      projects: [other({ observers: [caller] })],
      step: true,
    },
    {
      dismissible: true,
      name: "a personal unit holding no project keeps the offer without its first step",
      offered: true,
      personalUnit: personalUnitId,
      projects: [other({ editors: [caller] })],
      step: false,
    },
    {
      dismissible: false,
      name: "creating a project is not the same as being able to write to it",
      offered: true,
      projects: [other({ creator: caller })],
      step: true,
    },
    {
      dismissible: false,
      name: "an unresolved caller can write to no project at all",
      offered: true,
      projects: [other({ administrators: [caller], editors: [caller] })],
      step: true,
      username: undefined,
    },
  ];

  for (const testCase of cases) {
    test(testCase.name, () => {
      const username = "username" in testCase ? testCase.username : caller;
      expect(decideProjectOnboarding(testCase.projects, username, testCase.personalUnit)).toEqual({
        dismissible: testCase.dismissible,
        offered: testCase.offered,
        personalUnitStepApplies: testCase.step,
      });
    });
  }

  test("a platform administrator is answered by their project roles like any other caller", () => {
    // The decision takes no platform-privilege input at all, which is the guarantee: an
    // administrator of the application holds authority over it, never a role in a project. So the
    // answer for a privileged caller who is not a member is the same answer any other non-member
    // gets over the very same projects, rather than a shorter route into one they do not belong to.
    const projects = [
      other({ administrators: ["someone-else"], editors: ["someone-else"] }),
      other({ unit_id: personalUnitId }),
    ];

    expect(decideProjectOnboarding(projects, "platform-administrator", personalUnitId)).toEqual(
      decideProjectOnboarding(projects, "ordinary-outsider", personalUnitId),
    );
    expect(decideProjectOnboarding(projects, "platform-administrator", personalUnitId)).toEqual({
      dismissible: false,
      offered: true,
      personalUnitStepApplies: false,
    });
  });
});

test("the onboarding dismissal is remembered under its own account-scoped key", () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };

  expect(projectOnboardingIsDismissed(storage)).toBe(false);
  dismissProjectOnboarding(storage);

  expect(projectOnboardingIsDismissed(storage)).toBe(true);
  expect([...values.keys()]).toEqual([PROJECT_ONBOARDING_DISMISSAL_KEY]);
});

test.describe("project selector list", () => {
  const ancestry = {
    organisations: [
      { id: "organisation-one", name: "Current Organisation" },
      { id: "organisation-two", name: "Partner Organisation" },
    ],
    units: {
      units: [
        ...units.units,
        {
          count: 1,
          organisation: { id: "organisation-two", name: "Partner Organisation" },
          units: [{ id: "unit-three", name: "Partnership" }],
        },
      ],
    } as UnitsGetResponse,
  };
  const reachable = [
    project({ name: "Alpha", project_id: "project-alpha", unit_id: "unit-one" }),
    project({ name: "Beta", project_id: "project-beta", unit_id: "unit-two" }),
    project({
      name: "Gamma",
      organisation_id: "organisation-two",
      project_id: "project-gamma",
      unit_id: "unit-three",
    }),
  ];

  const everyOrganisation: ProjectSelectorScope = { kind: "every-organisation" };
  const currentOrganisation: ProjectSelectorScope = {
    kind: "organisation",
    organisationId: "organisation-one",
  };

  const cases: {
    headings: string[];
    name: string;
    projects?: ProjectDetail[];
    recent?: string[];
    rows: string[][];
    scope?: ProjectSelectorScope;
    search?: string;
    urlProject?: string;
  }[] = [
    {
      headings: ["All projects (3)"],
      name: "with nothing recent the whole list is one section ordered by project name",
      rows: [["Alpha", "Beta", "Gamma"]],
    },
    {
      headings: ["Recent (2)", "All projects (1)"],
      name: "recents are pinned in stored order and lifted out of the section below",
      recent: ["project-gamma", "project-alpha"],
      rows: [["Gamma", "Alpha"], ["Beta"]],
    },
    {
      headings: ["Recent (1)", "All projects (2)"],
      name: "the project the address bar names is left out of the recents but kept in the list",
      recent: ["project-beta", "project-alpha"],
      rows: [["Alpha"], ["Beta", "Gamma"]],
      urlProject: "project-beta",
    },
    {
      headings: ["Recent (1)", "All projects (2)"],
      name: "a recent naming a project the caller can no longer reach is dropped",
      recent: ["project-departed", "project-alpha"],
      rows: [["Alpha"], ["Beta", "Gamma"]],
    },
    {
      headings: ["1 of 3 projects"],
      name: "a search replaces the recents with one counted set of matches",
      recent: ["project-gamma"],
      rows: [["Beta"]],
      search: "beta",
    },
    {
      headings: ["1 of 3 projects"],
      name: "a search matches the containing unit",
      rows: [["Beta"]],
      search: "screening",
    },
    {
      headings: ["1 of 3 projects"],
      name: "a search matches the containing organisation",
      rows: [["Gamma"]],
      search: "partner",
    },
    {
      headings: ["2 of 3 projects"],
      name: "matching ignores case and surrounding space",
      rows: [["Alpha", "Beta"]],
      search: "  CURRENT ORGANISATION  ",
    },
    {
      headings: [],
      name: "a search matching nothing offers no section to scroll",
      rows: [],
      search: "no such project",
    },
    {
      headings: [],
      name: "a caller who can reach no project is offered no section either",
      projects: [],
      rows: [],
    },
    {
      headings: ["All projects (2)"],
      name: "the scope holds the list to the organisation in effect",
      rows: [["Alpha", "Beta"]],
      scope: currentOrganisation,
    },
    {
      headings: ["Recent (1)", "All projects (1)"],
      name: "a recent outside the scope is not offered inside it",
      recent: ["project-gamma", "project-alpha"],
      rows: [["Alpha"], ["Beta"]],
      scope: currentOrganisation,
    },
    {
      headings: ["1 of 2 projects"],
      name: "a scoped search counts the projects the scope holds, not every one reachable",
      rows: [["Beta"]],
      scope: currentOrganisation,
      search: "beta",
    },
  ];

  for (const testCase of cases) {
    test(testCase.name, () => {
      const list = buildProjectSelectorList(testCase.projects ?? reachable, ancestry, {
        recentProjectIds: testCase.recent ?? [],
        scope: testCase.scope ?? everyOrganisation,
        search: testCase.search,
        urlProjectId: testCase.urlProject,
      });

      // The sections are the whole of what this derivation answers: the flat list the keyboard
      // walks is the search menu's own, computed from these, so there is no second ordering here
      // that could disagree with the one on screen.
      expect(list.sections.map(({ heading }) => heading)).toEqual(testCase.headings);
      expect(list.sections.map(({ rows }) => rows.map(({ projectName }) => projectName))).toEqual(
        testCase.rows,
      );
    });
  }

  test("a row keeps its containing identity when the ancestry cannot name it", () => {
    const list = buildProjectSelectorList(
      [
        project({
          name: "Unlisted",
          organisation_id: "organisation-unlisted",
          project_id: "project-unlisted",
          unit_id: "unit-unlisted",
        }),
      ],
      ancestry,
      { recentProjectIds: [], scope: everyOrganisation },
    );

    expect(list.sections[0]?.rows[0]).toEqual({
      organisationName: "Organisation organisation-unlisted",
      projectId: "project-unlisted",
      projectName: "Unlisted",
      unitName: "Unit unit-unlisted",
    });
  });
});

/**
 * What is left of one project after a failed read of it has been settled: everything a workspace
 * is assembled from, and the place it holds in the caller's recents.
 */
const heldAfterFailure = (error: unknown, addressed: string) => {
  const queryClient = new QueryClient();
  const storageValues = new Map<string, string>();
  const storage = {
    getItem: (key: string) => storageValues.get(key) ?? null,
    setItem: (key: string, value: string) => storageValues.set(key, value),
  };
  const linkedProject = requireLinkedProject(project({ project_id: addressed }));
  queryClient.setQueryData(getGetProjectQueryKey(addressed), linkedProject);
  queryClient.setQueryData(getGetProductQueryKey(linkedProject.product_id), { product: {} });
  recordRecentProject(storage, addressed);

  settleProjectWorkspaceFailure(
    resolveProjectWorkspaceFailure(error, addressed),
    queryClient,
    storage,
    addressed,
  );

  return {
    product: queryClient.getQueryData(getGetProductQueryKey(linkedProject.product_id)),
    project: queryClient.getQueryData(getGetProjectQueryKey(addressed)),
    recents: readRecentProjectIds(storage),
  };
};

test.describe("what one failed project read establishes", () => {
  /** The project the address named, in the form the Data Manager accepts. */
  const addressed = "project-two";
  /** How the services answer a token that has expired or lost the scopes they require. */
  const tokenRefusal = {
    data: {
      detail:
        "Provided token does not have the required scopes. Provided: []; Required: ['data-manager-user']",
    },
    headers: new Headers(),
    status: 403,
  };
  /** A refusal about the resource: the caller's token was accepted and the project was not given. */
  const resourceRefusal = {
    data: { error: "Not an Observer (odudgeon)" },
    headers: new Headers(),
    status: 403,
  };
  /** What Connexion answers for a path parameter that is not a project identifier at all. */
  const malformedAddress = {
    data: {
      detail:
        "'nonsense' does not match '^project-[a-z0-9-]+$'\n\nFailed validating 'pattern' in schema:\n    {'pattern': '^project-[a-z0-9-]+$', 'type': 'string'}",
    },
    headers: new Headers(),
    status: 400,
  };

  test("a refusal about the project reads as access that is gone, with nothing to retry", () => {
    for (const error of [resourceRefusal, readFailure(404)]) {
      expect(resolveProjectWorkspaceFailure(error, addressed)).toEqual({
        discardsProject: true,
        kind: "unavailable",
        message: "This project is unavailable or you no longer have access.",
        remedy: "none",
        severity: "warning",
      });
    }
  });

  test("a refused token reads as a session that lapsed, and offers the way back", () => {
    const failure = resolveProjectWorkspaceFailure(tokenRefusal, addressed);

    expect(failure.kind).toBe("session-lapsed");
    expect(failure.remedy).toBe("reauthenticate");
    // The project said nothing about itself, so nothing is claimed about access to it.
    expect(failure.message).not.toContain("no longer have access");
    expect(failure.message).toContain("session");
    expect(failure.discardsProject).toBe(false);
  });

  test("an address that is not a project identifier says so, and offers no retry", () => {
    const failure = resolveProjectWorkspaceFailure(malformedAddress, "nonsense");

    expect(failure.kind).toBe("malformed-address");
    // Naming what is wrong is the whole point: the identifier is in the address, not in the data.
    expect(failure.message).toContain("“nonsense”");
    expect(failure.remedy).toBe("none");
    expect(failure.discardsProject).toBe(false);
  });

  test("a read that merely failed is still worth retrying", () => {
    for (const status of [429, 500, 503]) {
      expect(resolveProjectWorkspaceFailure(readFailure(status), addressed)).toEqual({
        discardsProject: false,
        kind: "unreadable",
        message: "Project data could not be loaded. Retry this project.",
        remedy: "retry",
        severity: "error",
      });
    }
    // An answer with no transport fact at all is retried rather than believed.
    expect(resolveProjectWorkspaceFailure(new Error("no status"), addressed).kind).toBe(
      "unreadable",
    );
  });

  test("only a refusal about the project discards what is held for it", () => {
    // A refusal about the project, and an absence, are answers about the project itself.
    for (const error of [resourceRefusal, readFailure(404)]) {
      const left = heldAfterFailure(error, addressed);
      expect(left.project).toBeUndefined();
      expect(left.product).toBeUndefined();
      expect(left.recents).toEqual([]);
    }

    // A refused token, a malformed address and a failed read said nothing about the project, so
    // what is held for it survives and is there again once the caller signs back in.
    for (const error of [tokenRefusal, malformedAddress, readFailure(503)]) {
      const left = heldAfterFailure(error, addressed);
      expect(left.project).toBeDefined();
      expect(left.product).toBeDefined();
      expect(left.recents).toEqual([addressed]);
    }
  });
});
