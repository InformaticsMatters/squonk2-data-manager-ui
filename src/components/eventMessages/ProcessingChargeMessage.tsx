import { ProductDetailType, type ProductDmProjectTier } from "@/api/account-server";
import { type getProduct, useGetProduct } from "@/api/account-server/product";

import { Link } from "@mui/material";

import { formatCoins } from "../../utils/app/coins";
import { projectURL } from "../../utils/app/routes";
import { ProjectIcon } from "../icons";

type Product = Awaited<ReturnType<typeof getProduct>>["product"];

// Type guard function to check if a product is ProductDmProjectTier
function isProductDmProjectTier(
  product: Product | null | undefined,
): product is ProductDmProjectTier {
  return (
    !!product && // Check if product is defined
    product.product.type === ProductDetailType.DATA_MANAGER_PROJECT_TIER_SUBSCRIPTION
  );
}

export interface ProcessingChargeMessageProps {
  name: string;
  coins: string;
  product: string;
}

/** What a processing charge said, as one sentence naming the project it was charged to. */
export const ProcessingChargeMessage = ({ coins, product }: ProcessingChargeMessageProps) => {
  const { data: productData } = useGetProduct(product, {
    query: { select: (data) => data.product },
  });
  const claim = isProductDmProjectTier(productData) ? productData.claim : undefined;

  if (!claim) {
    return <>Charge of {formatCoins(coins)} applied.</>;
  }

  return (
    <>
      Charge of {formatCoins(coins)} applied to{" "}
      <Link
        color="info"
        href={projectURL(claim.id)}
        rel="noreferrer"
        sx={{ fontWeight: 600 }}
        target="_blank"
        underline="always"
      >
        <ProjectIcon fontSize="small" sx={{ mr: 0.5, verticalAlign: "text-bottom" }} />
        {claim.name}
      </Link>
      .
    </>
  );
};
