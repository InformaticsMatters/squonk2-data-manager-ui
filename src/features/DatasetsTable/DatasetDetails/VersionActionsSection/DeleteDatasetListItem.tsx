import { type DatasetVersionSummary } from "@/api/data-manager";

import { ListItemButton, ListItemText } from "@mui/material";

import { sessionLapseOf } from "../../../../api/runtime/classifyTransportFailure";
import { DeleteIcon } from "../../../../components/icons";
import { WarningDeleteButton } from "../../../../components/WarningDeleteButton";
import { type DatasetCapability } from "../../../../datasets/capabilities";
import {
  type DatasetDeletionDestination,
  datasetMutationFailureMessage,
} from "../../../../datasets/mutations";
import { useDatasetCommands } from "../../../../datasets/useDatasetCommands";
import { feedback } from "../../../../notifications";

export interface DeleteDatasetProps {
  /**
   * ID of the dataset to delete
   */
  datasetId: string;
  /**
   * version of the dataset to delete
   */
  version: DatasetVersionSummary;
  /**
   * Called after deletion with a destination derived from refreshed dataset data.
   */
  onDeleted: (next: DatasetDeletionDestination) => void;
  capability: DatasetCapability;
}

/**
 * MuiListItem with an action that opens a modal with a confirmation to delete a dataset.
 */
export const DeleteDatasetListItem = ({
  datasetId,
  version,
  onDeleted,
  capability,
}: DeleteDatasetProps) => {
  const { deleteVersion } = useDatasetCommands();

  return (
    <WarningDeleteButton
      retainOnError
      modalId={`delete-${datasetId}`}
      title={`Delete v${version.version}`}
      tooltipText={capability.status === "disabled" ? capability.reason : undefined}
      onDelete={async () => {
        try {
          const { nextVersion } = await deleteVersion(datasetId, version.version);
          feedback.success("Dataset version deleted");
          onDeleted(nextVersion);
        } catch (error) {
          const message = datasetMutationFailureMessage(
            error,
            "delete",
            datasetId,
            version.version,
          );
          message
            ? feedback.failed({ reason: message, ...sessionLapseOf(error) })
            : feedback.failure(error);
          throw error;
        }
      }}
    >
      {({ isDeleting, openModal }) => (
        <ListItemButton
          disabled={isDeleting || capability.status !== "enabled"}
          onClick={openModal}
        >
          <ListItemText primary="Delete this Version of the Dataset" />
          <DeleteIcon color="action" />
        </ListItemButton>
      )}
    </WarningDeleteButton>
  );
};
