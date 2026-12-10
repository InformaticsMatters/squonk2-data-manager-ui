const uuidSuffix = "[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}";
const prefixedUuid = (prefix: string) => new RegExp(`^${prefix}-${uuidSuffix}$`, "u");

// Defined directly rather than imported from the generated `*.zod.ts` modules so `/_app` does not
// pull `zod` and nine generated schema files into every page for ten regular expressions.
// `tests/contracts/identifiers.node.ts` holds every pattern equal to its generated OpenAPI RegExp.
export const identifierPatterns = {
  application: /^[a-z][a-z0-9\-.]*$/u,
  dataset: prefixedUuid("dataset"),
  instance: prefixedUuid("instance"),
  organisation: prefixedUuid("org"),
  product: prefixedUuid("product"),
  project: prefixedUuid("project"),
  runningWorkflow: prefixedUuid("r-workflow"),
  task: prefixedUuid("task"),
  unit: prefixedUuid("unit"),
  workflow: prefixedUuid("workflow"),
} as const;

const positiveIntegerRegExp = /^[1-9]\d*$/u;

declare const routeIdBrand: unique symbol;
type RouteId<TName extends string> = string & { readonly [routeIdBrand]: TName };

export type ApplicationId = RouteId<"ApplicationId">;
export type DatasetId = RouteId<"DatasetId">;
export type InstanceId = RouteId<"InstanceId">;
export type OrganisationId = RouteId<"OrganisationId">;
export type PositiveIntegerString = RouteId<"PositiveIntegerString">;
export type ProductId = RouteId<"ProductId">;
export type ProjectId = RouteId<"ProjectId">;
export type RunningWorkflowId = RouteId<"RunningWorkflowId">;
export type TaskId = RouteId<"TaskId">;
export type UnitId = RouteId<"UnitId">;
export type WorkflowId = RouteId<"WorkflowId">;

export const isProjectId = (value: string): value is ProjectId =>
  identifierPatterns.project.test(value);
export const isProductId = (value: string): value is ProductId =>
  identifierPatterns.product.test(value);
export const isTaskId = (value: string): value is TaskId => identifierPatterns.task.test(value);
export const isInstanceId = (value: string): value is InstanceId =>
  identifierPatterns.instance.test(value);
export const isWorkflowId = (value: string): value is WorkflowId =>
  identifierPatterns.workflow.test(value);
export const isRunningWorkflowId = (value: string): value is RunningWorkflowId =>
  identifierPatterns.runningWorkflow.test(value);
export const isDatasetId = (value: string): value is DatasetId =>
  identifierPatterns.dataset.test(value);
export const isApplicationId = (value: string): value is ApplicationId =>
  value.length <= 253 && identifierPatterns.application.test(value);
export const isOrganisationId = (value: string): value is OrganisationId =>
  identifierPatterns.organisation.test(value);
export const isUnitId = (value: string): value is UnitId => identifierPatterns.unit.test(value);
export const isPositiveInteger = (value: string): value is PositiveIntegerString =>
  positiveIntegerRegExp.test(value);

export const isDatasetVersion = (value: string): boolean => {
  if (!isPositiveInteger(value)) {
    return false;
  }
  return Number.isSafeInteger(Number(value));
};
