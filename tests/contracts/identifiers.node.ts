import { expect, test } from "@playwright/test";

import { appApiOrganisationGetOrgPathOrgIdRegExp } from "../../src/api/account-server/organisation/zod";
import { appApiProductGetProductPathProductIdRegExp } from "../../src/api/account-server/product/zod";
import { appApiUnitGetUnitPathUnitIdRegExp } from "../../src/api/account-server/unit/zod";
import { appApiApplicationGetApplicationPathApplicationIdRegExp } from "../../src/api/data-manager/application/zod";
import { appApiDatasetGetDatasetPathDatasetIdRegExp } from "../../src/api/data-manager/dataset/zod";
import { appApiInstanceGetInstancePathInstanceIdRegExp } from "../../src/api/data-manager/instance/zod";
import { appApiProjectGetProjectPathProjectIdRegExp } from "../../src/api/data-manager/project/zod";
import { appApiTaskGetTaskPathTaskIdRegExp } from "../../src/api/data-manager/task/zod";
import {
  appApiWorkflowGetRunningWorkflowPathRunningWorkflowIdRegExp,
  appApiWorkflowGetWorkflowPathWorkflowIdRegExp,
} from "../../src/api/data-manager/workflow/zod";
import { identifierPatterns } from "../../src/routing/identifiers";

const expected = {
  application: appApiApplicationGetApplicationPathApplicationIdRegExp,
  dataset: appApiDatasetGetDatasetPathDatasetIdRegExp,
  instance: appApiInstanceGetInstancePathInstanceIdRegExp,
  organisation: appApiOrganisationGetOrgPathOrgIdRegExp,
  product: appApiProductGetProductPathProductIdRegExp,
  project: appApiProjectGetProjectPathProjectIdRegExp,
  runningWorkflow: appApiWorkflowGetRunningWorkflowPathRunningWorkflowIdRegExp,
  task: appApiTaskGetTaskPathTaskIdRegExp,
  unit: appApiUnitGetUnitPathUnitIdRegExp,
  workflow: appApiWorkflowGetWorkflowPathWorkflowIdRegExp,
} satisfies Record<keyof typeof identifierPatterns, RegExp>;

test.describe("route identifier patterns match generated OpenAPI schemas", () => {
  for (const [name, generated] of Object.entries(expected)) {
    test(`${name} matches its generated RegExp`, () => {
      expect(identifierPatterns[name as keyof typeof identifierPatterns].source).toBe(
        generated.source,
      );
    });
  }
});
