import { type ComponentType, Fragment, type ReactNode, Suspense } from "react";

import { ErrorBoundary } from "@sentry/nextjs";
import NextError from "next/error";

import { AdministrationSkeleton } from "../administration/AdministrationShell";
import { AdministrationWorkspace } from "../administration/AdministrationWorkspace";
import { AuthenticationBoundary } from "../components/auth/AuthenticationBoundary";
import { CenterLoader } from "../components/CenterLoader";
import { DatasetsSkeleton } from "../datasets/DatasetsSkeleton";
import Layout from "../layouts/Layout";
import {
  ProjectOrganisationBoundary,
  ProjectsSkeleton,
} from "../projects/ProjectOrganisationBoundary";
import { ApiClientReadyBoundary, ApiClientSetup } from "./ApiClientReadyBoundary";
import { type FamilyPagePolicy } from "./familyRoute";
import { FamilyRouteGate, FamilyRouteResolver } from "./FamilyRouteResolution";
import { type PagePolicy } from "./pagePolicy";

/**
 * What a family puts around its own content, for the families that need anything at all.
 *
 * Projects' content may not mount until the URL project's owning organisation has been adopted.
 * Administration's shell is its whole workspace, so its rail and a unit's section strip outlive the
 * page component that changes on every section change. A family with nothing to add is absent here
 * rather than named by a component that hands its children straight back, so this map says which
 * families have a boundary rather than making every family look like it has one.
 */
const familyShells: Partial<
  Record<FamilyPagePolicy["kind"], ComponentType<{ children: ReactNode }>>
> = { administration: AdministrationWorkspace, projects: ProjectOrganisationBoundary };

export const createPublicComposition = (children: ReactNode) => (
  <>
    <ApiClientSetup />
    {children}
  </>
);

/**
 * The page a family is about to show, shaped from its policy alone, for every gate it passes on the
 * way: the route, the session, the API clients, and the family's own suspense. One skeleton held
 * through all of them means the content arrives into its own shape rather than replacing a spinner.
 */
const familySkeleton = (policy: FamilyPagePolicy) => {
  switch (policy.kind) {
    case "administration":
      return <AdministrationSkeleton />;
    case "datasets":
      return <DatasetsSkeleton section={policy.section} />;
    case "projects":
      return <ProjectsSkeleton section={policy.section} />;
  }
};

export const createApplicationComposition = (children: ReactNode) => (
  <AuthenticationBoundary fallback={<CenterLoader />}>
    <ApiClientReadyBoundary fallback={<CenterLoader />}>{children}</ApiClientReadyBoundary>
  </AuthenticationBoundary>
);

export const createFamilyComposition = (policy: FamilyPagePolicy, children: ReactNode) => {
  const FamilyShell = familyShells[policy.kind] ?? Fragment;
  const skeleton = familySkeleton(policy);
  return (
    <FamilyRouteGate fallback={skeleton}>
      <AuthenticationBoundary fallback={skeleton}>
        <ApiClientReadyBoundary fallback={skeleton}>
          {/*
            Keyed on the family alone. Keeping the isolation that matters — a crashed workspace
            resets when the caller leaves it — while a section change no longer resets the
            family's subtree, its route context or its cached reads. Each section is a distinct
            page component, so React still unmounts the previous section's own content.
          */}
          <ErrorBoundary fallback={<NextError statusCode={500} />} key={policy.kind}>
            <Suspense fallback={skeleton}>
              <FamilyShell>{children}</FamilyShell>
            </Suspense>
          </ErrorBoundary>
        </ApiClientReadyBoundary>
      </AuthenticationBoundary>
    </FamilyRouteGate>
  );
};

const createPolicyBranch = (policy: PagePolicy, children: ReactNode) => {
  switch (policy.kind) {
    case "public":
      return createPublicComposition(children);
    case "application":
      return createApplicationComposition(children);
    case "projects":
    case "datasets":
    case "administration":
      return createFamilyComposition(policy, children);
  }
};

/**
 * The whole of a page: the chrome, mounted once, and the branch its policy selects beneath it.
 *
 * The chrome is above every boundary that discards content, so a navigation that changes a
 * workspace or a section changes only the region beneath it. The outermost boundary is the price
 * of that: with nothing above the chrome to catch it, a throw from the masthead, footer or event
 * stream sidebar would otherwise escape the application entirely, and the family's own failure
 * fallback now renders inside the chrome rather than in place of it. The fallback here therefore
 * renders a plain error page and no chrome — the outermost fallback must not depend on anything it
 * might be catching.
 */
export const createPageComposition = (policy: PagePolicy, children: ReactNode) => (
  <ErrorBoundary fallback={<NextError statusCode={500} />}>
    <FamilyRouteResolver policy={policy}>
      <Layout>{createPolicyBranch(policy, children)}</Layout>
    </FamilyRouteResolver>
  </ErrorBoundary>
);
