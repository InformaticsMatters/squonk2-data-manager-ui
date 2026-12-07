import {
  getGetOrganisationUnitsQueryKey,
  getGetPersonalUnitQueryKey,
} from "@/api/account-server/unit";
import {
  getGetDatasetsQueryKey,
  getGetSchemaQueryKey,
  getGetVersionsQueryKey,
} from "@/api/data-manager/dataset";

import { expect, test } from "@playwright/test";

// Every generated query key is the client's name, then the route split on `/` with path parameters
// as given, then the query parameters if there are any. Cache invalidation and the key predicates
// in the app read keys by this shape.
test.describe("Generated query keys", () => {
  test("lead with the client name so the two APIs never share a cache entry", () => {
    expect(getGetDatasetsQueryKey()).toEqual(["data-manager", "dataset"]);
    expect(getGetPersonalUnitQueryKey()).toEqual(["account-server", "personal-unit"]);
  });

  test("keep path parameters as separate elements with their own types", () => {
    expect(getGetOrganisationUnitsQueryKey("org-1")).toEqual([
      "account-server",
      "organisation",
      "org-1",
      "unit",
    ]);
    expect(getGetSchemaQueryKey("dataset-1", 3)).toEqual([
      "data-manager",
      "dataset",
      "dataset-1",
      "schema",
      3,
    ]);
  });

  test("end with the query parameters only when there are some", () => {
    expect(getGetVersionsQueryKey("dataset-1")).toEqual([
      "data-manager",
      "dataset",
      "dataset-1",
      "versions",
    ]);
    expect(getGetVersionsQueryKey("dataset-1", { include_deleted: true })).toEqual([
      "data-manager",
      "dataset",
      "dataset-1",
      "versions",
      { include_deleted: true },
    ]);
  });
});
