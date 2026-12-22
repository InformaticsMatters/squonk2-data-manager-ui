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
  const { inputs, isLoading, isError, error } = useGetJobInputs(instance);

  if (isLoading) {
    return <CenterLoader />;
  }

  if (isError) {
    return <ReadFailureAlert error={error} />;
  }

  return <RunInputList inputs={inputs} noun="job" projectId={instance.project_id} />;
};
