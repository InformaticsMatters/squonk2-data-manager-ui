import { captureException } from "@sentry/nextjs";
import { dehydrate, QueryClient } from "@tanstack/react-query";
import { type GetServerSideProps } from "next";

import { withPublicPagePolicy } from "../application/pagePolicy";
import { RoleWarning } from "../components/auth/RoleWarning";
import { VariantA, VariantB, VariantC } from "../components/home/HomePrototypeVariants";
import { motdQueryKey } from "../components/Motd";
import { PageHead } from "../components/PageHead";
import { PrototypeSwitcher, usePrototypeVariant } from "../components/PrototypeSwitcher";
import HomeContent from "../content/index.mdx";
import { readActiveMotd } from "./api/motd";

// The messages of the day are answered with the page, so they are painted with it rather than
// pushing Home down once a read lands.
export const getServerSideProps: GetServerSideProps = async () => {
  const queryClient = new QueryClient();
  queryClient.setQueryData(
    motdQueryKey,
    await readActiveMotd().catch((error: unknown) => {
      captureException(error);
      return [];
    }),
  );
  return { props: { dehydratedState: dehydrate(queryClient) } };
};

// PROTOTYPE — throwaway: home page variants switched on `?variant=`.
const variants = [
  { key: "current", name: "Current markdown" },
  { key: "A", name: "Hero landing" },
  { key: "B", name: "Dashboard" },
  { key: "C", name: "Feature showcase" },
] as const;

const Home = () => {
  const { key } = usePrototypeVariant(variants);
  return (
    <>
      {key === "current" ? (
        <HomeContent />
      ) : (
        <>
          <PageHead
            description="Run scientific workflows, such as virtual screening, on your data in a managed environment with the Squonk Data Manager."
            parts={[]}
          />
          <RoleWarning />
          {key === "A" && <VariantA />}
          {key === "B" && <VariantB />}
          {key === "C" && <VariantC />}
        </>
      )}
      <PrototypeSwitcher variants={variants} />
    </>
  );
};

export default withPublicPagePolicy(Home);
