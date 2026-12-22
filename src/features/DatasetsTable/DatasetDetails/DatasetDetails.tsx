import { type FC, type ReactNode } from "react";

import { type DatasetSummary, type DatasetVersionSummary } from "@/api/data-manager";

import { Container, Typography } from "@mui/material";

import { Labels } from "../../../components/labels/Labels";
import { NewLabelButton } from "../../../components/labels/NewLabelButton";
import { ModalWrapper } from "../../../components/modals/ModalWrapper";
import { PageSection } from "../../../components/PageSection";
import {
  type DatasetFactsFreshness,
  evaluateDatasetDeletionCapability,
  evaluateDatasetEditorCapability,
  evaluateDatasetLabelCapability,
} from "../../../datasets/capabilities";
import { type DatasetDeletionDestination } from "../../../datasets/mutations";
import { latestDatasetVersion } from "../../../datasets/resolveDatasetVersion";
import { useKeycloakUser } from "../../../hooks/useKeycloakUser";
import { ManageDatasetEditorsSection } from "./ManageDatasetEditorsSection";
import { NewVersionListItem } from "./NewVersionListItem";
import { VersionActionsSection } from "./VersionActionsSection";
import { VersionInfoSection } from "./VersionInfoSection";
import { VersionViewSection } from "./VersionViewSection";
import { WorkingVersionSection } from "./WorkingVersionSection";

export interface DatasetDetailsProps {
  /**
   * A dataset `version` belongs to.
   */
  dataset: DatasetSummary;
  /**
   * A selected dataset version.
   */
  version: DatasetVersionSummary;
  /**
   * Name of the dataset.
   */
  datasetName: string;
  /** A refresh that failed, shown above the details it left in place. */
  failure?: ReactNode;
  freshness: DatasetFactsFreshness;
  onClose: () => void;
  onVersionChange: (version: DatasetVersionSummary) => void;
  onVersionDeleted: (next: DatasetDeletionDestination) => void;
}

/**
 * A component which displays details about a selected dataset version with actions related to the
 * version
 */
export const DatasetDetails: FC<DatasetDetailsProps> = ({
  dataset,
  version,
  datasetName,
  failure,
  freshness,
  onClose,
  onVersionChange,
  onVersionDeleted,
}) => {
  const { user } = useKeycloakUser();
  const capabilityFreshness: DatasetFactsFreshness = user.username ? freshness : "missing";
  const capabilityFacts = {
    caller: { username: user.username },
    dataset,
    freshness: capabilityFreshness,
    version,
  };
  const labelCapability = evaluateDatasetLabelCapability(capabilityFacts);
  const editorCapability = evaluateDatasetEditorCapability(capabilityFacts);
  const deletionCapability = evaluateDatasetDeletionCapability(capabilityFacts);

  return (
    <ModalWrapper
      open
      // The details take the place of their skeleton, which has already slid in, so they do not
      // slide in a second time.
      DialogProps={{ fullScreen: true, slotProps: { transition: { appear: false } } }}
      id={`${dataset.dataset_id}-details`}
      title={`Dataset ${datasetName}`}
      onClose={onClose}
    >
      <Container maxWidth="md">
        {failure}
        <PageSection level={2} title="Dataset Actions">
          <>
            {/* A new version succeeds the dataset's latest one, which is the same version the
                dataset's own route canonicalises to, not whichever version is being displayed. */}
            <NewVersionListItem
              caller={capabilityFacts.caller}
              dataset={dataset}
              datasetName={datasetName}
              freshness={capabilityFreshness}
              parent={latestDatasetVersion(dataset.versions)}
            />

            <PageSection title="Editors">
              <ManageDatasetEditorsSection
                capability={editorCapability}
                dataset={dataset}
                version={version}
              />
            </PageSection>

            <Typography gutterBottom component="h4" variant="h5">
              Labels{" "}
              <NewLabelButton
                capability={labelCapability}
                datasetId={dataset.dataset_id}
                datasetVersion={version.version}
              />
            </Typography>
            {labelCapability.status === "disabled" && (
              <Typography color="text.secondary" variant="body2">
                {labelCapability.reason}
              </Typography>
            )}
            <Labels
              capability={labelCapability}
              datasetId={dataset.dataset_id}
              datasetVersion={version}
            />
          </>

          <PageSection title="Working Version">
            <WorkingVersionSection
              dataset={dataset}
              version={version}
              onVersionChange={onVersionChange}
            />
          </PageSection>

          <PageSection title="Information">
            <VersionInfoSection version={version} />
          </PageSection>

          <PageSection title="View">
            <VersionViewSection dataset={dataset} version={version} />
          </PageSection>

          <PageSection title="Actions">
            <VersionActionsSection
              dataset={dataset}
              deletionCapability={deletionCapability}
              version={version}
              onVersionDeleted={onVersionDeleted}
            />
          </PageSection>

          {/* DEBUG options. This allows access of dataset-id etc without leaving the UI */}
          {process.env.NODE_ENV === "development" && (
            <PageSection title="Technical Information">
              <pre>{JSON.stringify(dataset, null, 2)}</pre>
            </PageSection>
          )}
        </PageSection>
      </Container>
    </ModalWrapper>
  );
};
