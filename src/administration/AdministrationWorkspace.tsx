import { type ReactNode } from "react";

import dynamic from "next/dynamic";

import { AdministrationSkeleton } from "./AdministrationShell";

const AdministrationWorkspaceContent = dynamic(
  () =>
    import("./AdministrationWorkspaceContent").then(
      (module) => module.AdministrationWorkspaceContent,
    ),
  { loading: () => <AdministrationSkeleton /> },
);

/**
 * The Administration family's shell, which is the whole workspace: every Administration page is the
 * same frame rendering whichever section its route names. Mounting it here rather than in each
 * page is what keeps the rail, and a unit's identity and section strip, in the document across a
 * section change — a page component changes on every navigation, and React discards whatever it
 * rendered. The pages themselves render nothing.
 *
 * The workspace implementation is loaded dynamically so non-Administration routes do not download
 * Administration's tables, forms, and validation schemas in `/_app`.
 */
export const AdministrationWorkspace = (_: { children: ReactNode }) => (
  <AdministrationWorkspaceContent />
);
