import {
  type OrganisationUnitsGetResponse,
  ProductDetailType,
  type ProductDmProjectTier,
  type ProductDmStorage,
  type ProductType,
  type UnitAllDetail,
  UnitProductPostBodyBodyFlavour,
} from "@/api/account-server";

import { classifyTransportFailure } from "../api/runtime/classifyTransportFailure";
import { type UnitCreationFreshness } from "../application/organisationUnits";
import { isProductId, isProjectId, isUnitId } from "../routing/identifiers";
import { type ProjectCapability } from "./capabilities";

export type ProjectCreationInput = {
  flavour: UnitProductPostBodyBodyFlavour;
  isPrivate: boolean;
  name: string;
  unitId: string;
};

const projectNamePattern = /^[A-Za-z0-9-_.][A-Za-z0-9-_. ]*[A-Za-z0-9-_.]$/u;

export const projectCreationNameIsValid = (name: string) =>
  name.length >= 2 && name.length <= 80 && projectNamePattern.test(name);

type SubscriptionOrigin = "created" | "handoff";
type Subscription = { origin: SubscriptionOrigin; productId: string };

/** A failed request whose token was refused, so signing in again is offered beside its reason. */
type Lapsable = { sessionLapsed?: true };

/** Carries a lapsed session from the event that met it to the state it leaves, and nothing else. */
const lapsed = ({ sessionLapsed }: Lapsable): Lapsable => (sessionLapsed ? { sessionLapsed } : {});

export type ProjectCreationState =
  | { kind: "cancelled" }
  | { kind: "cleaning-up"; input: ProjectCreationInput; productId: string }
  | { kind: "collecting" }
  | { kind: "completed"; productId: string; projectId: string }
  | { kind: "creating-product"; input: ProjectCreationInput }
  | { kind: "released"; productId: string }
  | (Lapsable &
      Subscription & { input: ProjectCreationInput; kind: "project-failed"; reason: string })
  | (Lapsable & {
      input: ProjectCreationInput;
      kind: "product-failed";
      reason: string;
      retryable: boolean;
    })
  | (Lapsable & { kind: "cleanup-failed"; productId: string; reason: string })
  | (Subscription & { input: ProjectCreationInput; kind: "creating-project" });

export type ProjectCreationEffect =
  | { input: ProjectCreationInput; kind: "create-product" }
  | { kind: "delete-product"; productId: string }
  | (Pick<Subscription, "productId"> & { input: ProjectCreationInput; kind: "create-project" });

type ProjectCreationEvent =
  | { input: ProjectCreationInput; kind: "submit"; subscription?: Subscription }
  | { kind: "cancel" }
  | { kind: "cleanup-succeeded" }
  | { kind: "product-created"; productId: string }
  | { kind: "project-created"; projectId: string }
  | { kind: "retry" }
  | (Lapsable & { kind: "cleanup-failed"; reason: string })
  | (Lapsable & { kind: "product-failed"; reason: string; retryable: boolean })
  | (Lapsable & { kind: "project-failed"; reason: string });

export type ProjectCreationTransition = {
  effect?: ProjectCreationEffect;
  state: ProjectCreationState;
};

export const initialProjectCreationState: ProjectCreationState = { kind: "collecting" };

/**
 * The cross-service lifecycle. The subscription identity is promoted into state before the project
 * request is allowed to begin, which makes every project retry reuse that subscription.
 */
export const transitionProjectCreation = (
  state: ProjectCreationState,
  event: ProjectCreationEvent,
): ProjectCreationTransition => {
  if (event.kind === "submit" && state.kind === "collecting") {
    if (event.subscription) {
      return {
        effect: {
          input: event.input,
          kind: "create-project",
          productId: event.subscription.productId,
        },
        state: { input: event.input, kind: "creating-project", ...event.subscription },
      };
    }
    return {
      effect: { input: event.input, kind: "create-product" },
      state: { input: event.input, kind: "creating-product" },
    };
  }
  if (event.kind === "product-created" && state.kind === "creating-product") {
    return {
      effect: { input: state.input, kind: "create-project", productId: event.productId },
      state: {
        input: state.input,
        kind: "creating-project",
        origin: "created",
        productId: event.productId,
      },
    };
  }
  if (event.kind === "product-failed" && state.kind === "creating-product") {
    return {
      state: {
        input: state.input,
        kind: "product-failed",
        reason: event.reason,
        retryable: event.retryable,
        ...lapsed(event),
      },
    };
  }
  if (event.kind === "project-failed" && state.kind === "creating-project") {
    return { state: { ...state, kind: "project-failed", reason: event.reason, ...lapsed(event) } };
  }
  if (event.kind === "project-created" && state.kind === "creating-project") {
    return { state: { kind: "completed", productId: state.productId, projectId: event.projectId } };
  }
  if (event.kind === "retry" && state.kind === "product-failed" && state.retryable) {
    return {
      effect: { input: state.input, kind: "create-product" },
      state: { input: state.input, kind: "creating-product" },
    };
  }
  // Cancelling an ambiguous product request abandons the attempt rather than cleaning anything up:
  // no product identity was ever returned, which is why the workflow sends the caller to
  // Administration instead. Abandoning it is what stops the ambiguity outliving the attempt.
  if (event.kind === "cancel" && state.kind === "product-failed") {
    return { state: { kind: "cancelled" } };
  }
  if (event.kind === "retry" && state.kind === "project-failed") {
    return {
      effect: { input: state.input, kind: "create-project", productId: state.productId },
      state: {
        input: state.input,
        kind: "creating-project",
        origin: state.origin,
        productId: state.productId,
      },
    };
  }
  if (event.kind === "cancel" && state.kind === "project-failed" && state.origin === "created") {
    return {
      effect: { kind: "delete-product", productId: state.productId },
      state: { input: state.input, kind: "cleaning-up", productId: state.productId },
    };
  }
  // A handed-off subscription is not this workflow's to delete, so cancelling releases the attempt
  // and keeps the identity that outlives it. Discarding it silently would be the one partial failure
  // that leaves an existing subscription with neither a cleanup nor a way to reach it.
  if (event.kind === "cancel" && state.kind === "project-failed") {
    return { state: { kind: "released", productId: state.productId } };
  }
  if (event.kind === "cleanup-succeeded" && state.kind === "cleaning-up") {
    return { state: { kind: "cancelled" } };
  }
  if (event.kind === "cleanup-failed" && state.kind === "cleaning-up") {
    return {
      state: {
        kind: "cleanup-failed",
        productId: state.productId,
        reason: event.reason,
        ...lapsed(event),
      },
    };
  }
  return { state };
};

export type EligibleProjectUnit = { organisationName: string; unit: UnitAllDetail };

type ProjectCreationEligibility = {
  evaluatorPersonalUnitId?: string;
  isEvaluator: boolean;
  /**
   * The organisation in effect. Project creation is scoped to it like every other Projects screen,
   * so a unit of some other organisation is not offered: the project it would own could not appear
   * on the index the caller returns to. Nothing is eligible while it is unknown.
   */
  organisationId: string | undefined;
};

/** Unit product creation follows the generated endpoint's role and membership rules. */
export const eligibleProjectCreationUnits = (
  groups: readonly OrganisationUnitsGetResponse[],
  eligibility: ProjectCreationEligibility,
): EligibleProjectUnit[] =>
  groups
    .filter(({ organisation }) => organisation.id === eligibility.organisationId)
    .flatMap(({ organisation, units }) =>
      units
        .filter((unit) =>
          eligibility.isEvaluator
            ? unit.id === eligibility.evaluatorPersonalUnitId
            : unit.caller_is_member || organisation.caller_is_member,
        )
        .map((unit) => ({ organisationName: organisation.name, unit })),
    );

export const eligibleProjectCreationFlavours = (
  productTypes: readonly ProductType[],
  isEvaluator: boolean,
): UnitProductPostBodyBodyFlavour[] =>
  productTypes
    .filter(
      ({ flavour, type }) =>
        type === "DATA_MANAGER_PROJECT_TIER_SUBSCRIPTION" &&
        flavour !== undefined &&
        (!isEvaluator || flavour === "EVALUATION"),
    )
    .map(({ flavour }) => flavour as UnitProductPostBodyBodyFlavour);

export type HandoffValidation =
  { kind: "invalid"; reason: string } | { kind: "valid"; subscription: ProductDmProjectTier };

export const isUnclaimedProjectSubscription = (
  product: ProductDmProjectTier | ProductDmStorage,
): product is ProductDmProjectTier => {
  if (product.product.type !== ProductDetailType.DATA_MANAGER_PROJECT_TIER_SUBSCRIPTION) {
    return false;
  }
  const projectProduct = product as ProductDmProjectTier;
  return projectProduct.claimable && projectProduct.claim === undefined;
};

/** A handoff is usable only while it is an unclaimed project-tier product in an eligible unit. */
export const validateProjectSubscriptionHandoff = (
  product: ProductDmProjectTier | ProductDmStorage,
  eligibleUnits: readonly EligibleProjectUnit[],
): HandoffValidation => {
  if (product.product.type !== ProductDetailType.DATA_MANAGER_PROJECT_TIER_SUBSCRIPTION) {
    return { kind: "invalid", reason: "This subscription is not a project-tier subscription." };
  }
  if (!isUnclaimedProjectSubscription(product)) {
    return { kind: "invalid", reason: "This subscription is already linked to a project." };
  }
  if (!eligibleUnits.some(({ unit }) => unit.id === product.unit.id)) {
    return { kind: "invalid", reason: "You cannot create a project in this subscription's unit." };
  }
  return { kind: "valid", subscription: product };
};

export const PROJECT_CREATION_RECOVERY_KEY = "data-manager-ui-project-creation";

export type ProjectCreationRecovery =
  | { input: ProjectCreationInput; kind: "product-failed"; reason: string; retryable: boolean }
  | { input: ProjectCreationInput; kind: "product-requested" }
  | (Subscription & { input: ProjectCreationInput; kind: "project-requested" });

/** The generated request body decides which flavours exist, so a regenerated client changes this. */
const flavours: readonly string[] = Object.values(UnitProductPostBodyBodyFlavour);

/** Only a workflow record with generated identities and complete form state can authorize cleanup. */
export const parseProjectCreationRecovery = (
  value: unknown,
): ProjectCreationRecovery | undefined => {
  if (typeof value !== "object" || value === null || !("version" in value) || value.version !== 2) {
    return undefined;
  }
  const record = value as {
    input?: Partial<ProjectCreationInput>;
    kind?: unknown;
    origin?: unknown;
    productId?: unknown;
    reason?: unknown;
    retryable?: unknown;
  };
  const input = record.input;
  if (
    !input ||
    typeof input.name !== "string" ||
    !projectCreationNameIsValid(input.name) ||
    typeof input.isPrivate !== "boolean" ||
    typeof input.unitId !== "string" ||
    !isUnitId(input.unitId) ||
    typeof input.flavour !== "string" ||
    !flavours.includes(input.flavour)
  ) {
    return undefined;
  }
  const validInput = input as ProjectCreationInput;
  if (record.kind === "product-requested") {
    return { input: validInput, kind: record.kind };
  }
  if (
    record.kind === "product-failed" &&
    typeof record.reason === "string" &&
    typeof record.retryable === "boolean"
  ) {
    return {
      input: validInput,
      kind: record.kind,
      reason: record.reason,
      retryable: record.retryable,
    };
  }
  if (
    record.kind === "project-requested" &&
    (record.origin === "created" || record.origin === "handoff") &&
    typeof record.productId === "string" &&
    isProductId(record.productId)
  ) {
    return {
      input: validInput,
      kind: record.kind,
      origin: record.origin,
      productId: record.productId,
    };
  }
  return undefined;
};

export const readProjectCreationRecovery = (
  storage: Pick<Storage, "getItem">,
): ProjectCreationRecovery | undefined => {
  try {
    const value = storage.getItem(PROJECT_CREATION_RECOVERY_KEY);
    return value === null ? undefined : parseProjectCreationRecovery(JSON.parse(value));
  } catch {
    return undefined;
  }
};

export const rememberProjectCreation = (
  storage: Pick<Storage, "setItem">,
  recovery: ProjectCreationRecovery,
): boolean => {
  try {
    storage.setItem(PROJECT_CREATION_RECOVERY_KEY, JSON.stringify({ ...recovery, version: 2 }));
    return true;
  } catch {
    return false;
  }
};

export type ProjectCreationRecoveryReconciliation =
  | {
      kind: "resume";
      recovery: Extract<ProjectCreationRecovery, { kind: "project-requested" }>;
      subscription: ProductDmProjectTier;
    }
  | { kind: "completed"; projectId: string }
  | { kind: "invalid" };

/** Reconciles a persisted project request against the Account Server's current linked-product fact. */
export const reconcileProjectCreationRecovery = (
  recovery: ProjectCreationRecovery,
  product: ProductDmProjectTier | ProductDmStorage,
): ProjectCreationRecoveryReconciliation => {
  if (
    recovery.kind !== "project-requested" ||
    product.product.id !== recovery.productId ||
    product.unit.id !== recovery.input.unitId ||
    product.product.flavour !== recovery.input.flavour ||
    product.product.type !== ProductDetailType.DATA_MANAGER_PROJECT_TIER_SUBSCRIPTION
  ) {
    return { kind: "invalid" };
  }
  const projectProduct = product as ProductDmProjectTier;
  if (projectProduct.claim && isProjectId(projectProduct.claim.id)) {
    return { kind: "completed", projectId: projectProduct.claim.id };
  }
  if (isUnclaimedProjectSubscription(projectProduct)) {
    return { kind: "resume", recovery, subscription: projectProduct };
  }
  return { kind: "invalid" };
};

export const forgetProjectCreation = (storage: Pick<Storage, "removeItem">) => {
  try {
    storage.removeItem(PROJECT_CREATION_RECOVERY_KEY);
  } catch {
    // Recovery storage is best effort after server work has already completed or been cleaned up.
  }
};

/**
 * The one unnamed answer that carries a status and still leaves the outcome in doubt: a request
 * timeout says the endpoint may have gone on to finish the work, which cannot be told apart from a
 * lost response by retrying it. The other such answer is a conflict, which has a kind of its own
 * and is excluded as that kind rather than as a status.
 */
const ambiguousProductStatus = 408;

/**
 * A confirmed rejection means no product identity was hidden by a lost response; transport ambiguity
 * does not. A `4xx` the endpoint answered with is such a rejection unless it describes work that may
 * already exist. Every `5xx` is excluded because a gateway can answer it for a service that had
 * already committed, which is exactly the response a retry would duplicate.
 */
export const productCreationFailureIsRetryable = (error: unknown): boolean => {
  const failure = classifyTransportFailure(error);
  switch (failure.kind) {
    case "bad-request":
    case "forbidden":
    case "method-not-allowed":
    case "not-found":
    case "rate-limited":
    case "token-refused":
    case "unprocessable":
    case "unsupported-media-type":
      return true;
    // A conflict is the one rejection that says a subscription answering this request may already
    // exist, so it is no safer to send again than a response that never arrived.
    case "conflict":
    case "network":
    case "server":
    case "timeout":
      return false;
    case "unknown":
      return (
        failure.status !== undefined &&
        failure.status >= 400 &&
        failure.status < 500 &&
        failure.status !== ambiguousProductStatus
      );
  }
};

/**
 * Whether **Create project** is offered in the organisation in effect, and what it says when it is
 * not.
 *
 * A project goes in a unit of that organisation, so a caller holding none there has nothing to
 * create in. The reason names the missing unit rather than an authority the caller may well hold,
 * because the unit offer standing beside this action is how they get one.
 *
 * An organisation that is not yet known offers the action, and so do facts that have not settled:
 * a caller's own personal unit is among the units counted here, so withholding the control before
 * that read answers would take it away and give it back on every load. The derivation it guards
 * already refuses a submission with no unit named.
 */
export const evaluateProjectCreationCapability = ({
  eligibleUnitCount,
  freshness = "current",
  organisationId,
}: {
  eligibleUnitCount: number;
  freshness?: UnitCreationFreshness;
  organisationId: string | undefined;
}): ProjectCapability =>
  organisationId === undefined || freshness !== "current" || eligibleUnitCount > 0
    ? { status: "enabled" }
    : {
        reason: "You have no unit in this organisation, and a project must go in one.",
        status: "disabled",
      };
