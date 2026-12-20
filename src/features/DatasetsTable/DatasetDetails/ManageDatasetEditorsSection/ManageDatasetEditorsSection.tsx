import { useState } from "react";

import { type DatasetSummary, type DatasetVersionSummary } from "@/api/data-manager";

import { ManageUsers } from "../../../../components/ManageUsers";
import { type DatasetCapability } from "../../../../datasets/capabilities";
import { datasetMutationFailureMessage } from "../../../../datasets/mutations";
import { useDatasetCommands } from "../../../../datasets/useDatasetCommands";
import { useKeycloakUser } from "../../../../hooks/useKeycloakUser";
import { feedback } from "../../../../notifications";

export interface ManageDatasetEditorsSectionProps {
  /**
   * Dataset from datasets table
   */
  dataset: DatasetSummary;
  version: DatasetVersionSummary;
  capability: DatasetCapability;
}

/**
 * MuiAutocomplete with options to add and remove editors from a dataset
 */
export const ManageDatasetEditorsSection = ({
  dataset,
  version,
  capability,
}: ManageDatasetEditorsSectionProps) => {
  const { user } = useKeycloakUser();
  const commands = useDatasetCommands();

  // Get all users except for the current user - this is added manually
  const editors = dataset.editors.filter((editor) => editor !== user.username);

  const [isLoading, setIsLoading] = useState(false);
  const [editorInput, setEditorInput] = useState("");

  return (
    <ManageUsers
      disabled={capability.status !== "enabled"}
      helperText={capability.status === "hidden" ? undefined : capability.reason}
      inputValue={editorInput}
      isLoading={isLoading}
      title="Editors"
      users={editors}
      onInputChange={setEditorInput}
      onRemove={async (_, changedUser) => {
        setIsLoading(true);
        const username = changedUser;
        if (username === undefined) {
          feedback.warning("Username doesn't exist");
        } else {
          try {
            await commands.removeEditor(dataset.dataset_id, username);
            feedback.success(`User ${username} removed successfully`);
          } catch (error) {
            const message = datasetMutationFailureMessage(
              error,
              "manage editors for",
              dataset.dataset_id,
              version.version,
            );
            message ? feedback.error(message) : feedback.failure(error);
          }
        }

        setIsLoading(false);
      }}
      onSelect={async (_, changedUser) => {
        setIsLoading(true);
        const username = changedUser;
        setEditorInput(username ?? "");
        if (username === undefined) {
          feedback.warning("Username doesn't exist");
        } else {
          try {
            await commands.addEditor(dataset.dataset_id, username);
            setEditorInput("");
            feedback.success(`User ${username} added successfully`);
          } catch (error) {
            const message = datasetMutationFailureMessage(
              error,
              "manage editors for",
              dataset.dataset_id,
              version.version,
            );
            message ? feedback.error(message) : feedback.failure(error);
          }
        }

        setIsLoading(false);
      }}
    />
  );
};
