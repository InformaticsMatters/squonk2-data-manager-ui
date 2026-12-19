import { type ProductDmProjectTier } from "@/api/account-server";

import { formatTierString } from "../utils/app/products";
import { type ProjectSubscriptionState } from "./capabilities";

/** The evaluators read the subscription state; every other fact here is presented, not judged. */
export type ProjectSubscriptionFacts = ProjectSubscriptionState & {
  allowance: number;
  billingDay: number;
  burnRate: number;
  instanceCoinsUsed: number;
  limit: number;
  prediction: number;
  productId: string;
  remainingDays: number;
  storageCoinsUsed: number;
  storageSize: string;
  /** Absent when the generated product declares no flavour, rather than guessed from its type. */
  tier: string | undefined;
  used: number;
};

/** Describes the project's linked project-tier subscription from the generated product alone. */
export const describeProjectSubscription = (
  product: ProductDmProjectTier,
): ProjectSubscriptionFacts => ({
  allowance: product.coins.allowance,
  atLimit: product.coins.at_limit,
  billingDay: product.coins.billing_day,
  burnRate: product.coins.current_burn_rate,
  instanceCoinsUsed: product.instance.coins.used,
  limit: product.coins.limit,
  prediction: product.coins.billing_prediction,
  productId: product.product.id,
  remainingDays: product.coins.remaining_days,
  storageCoinsUsed: product.storage.coins.used,
  storageSize: product.storage.size.current,
  tier: product.product.flavour ? formatTierString(product.product.flavour) : undefined,
  used: product.coins.used,
});
