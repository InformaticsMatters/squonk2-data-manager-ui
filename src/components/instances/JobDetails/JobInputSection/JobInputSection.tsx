import { type InstanceGetResponse, type InstanceSummary } from "@/api/data-manager";

import { ReadFailureAlert } from "../../../auth/SessionLapse";
import { CenterLoader } from "../../../CenterLoader";
import { RunInputList } from "../RunInputList";
import { useGetJobInputs } from "./useGetJobInputs";

export interface JobInputSectionProps {
  /**
   * Instance of the job.
   */
  instance: InstanceGetResponse | InstanceSummary;
}

/**
 * Displays provided inputs for a task.
 */
export const JobInputSection = ({ instance }: JobInputSectionProps) => {
  const { hasRead, inputs, isLoading, isError, error } = useGetJobInputs(instance);

  if (isLoading) {
    return <CenterLoader />;
  }

  if (isError && !hasRead) {
    return <ReadFailureAlert error={error} />;
  }

  // Inputs already read stay shown beneath a refresh that failed.
  return (
    <>
      {isError ? <ReadFailureAlert error={error} sx={{ mb: 2 }} /> : null}
      <RunInputList inputs={inputs} noun="job" projectId={instance.project_id} />
    </>
  );
};
