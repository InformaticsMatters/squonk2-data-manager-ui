import { type TypeSummary } from "@/api/data-manager";
import { useGetFileTypes } from "@/api/data-manager/type";

import { isSessionLapse } from "../../../api/runtime/classifyTransportFailure";
import { ReadFailureAlert } from "../../../components/auth/SessionLapse";
import { readFailureText } from "../../../hooks/enqueuedFailure";
import { AutocompleteFilter } from "./AutocompleteFilter";

export interface FileTypeFilterProps {
  /**
   * Selected file type.
   */
  fileType?: TypeSummary;
  /**
   * Function to set selected file type.
   */
  setFileType: (fileType?: TypeSummary) => void;
}

/**
 * Component which adjusts filtering of datasets according to file type.
 */
export const FileTypeFilter = ({ fileType, setFileType }: FileTypeFilterProps) => {
  const { data, error, isError, isLoading } = useGetFileTypes();

  const fileTypes = data?.types ?? [];

  // A lapsed session is said where the filter is, with the sign-in that recovers it.
  if (isSessionLapse(error)) {
    return <ReadFailureAlert error={error} />;
  }

  return (
    <AutocompleteFilter
      error={readFailureText(error)}
      getOptionLabel={(value: TypeSummary) => value.mime}
      id="datasets-file-type-filter"
      isError={isError}
      isLoading={isLoading}
      isOptionEqualToValue={(option, value) => option.mime === value.mime}
      label="Filter by file type"
      options={fileTypes}
      value={fileType}
      onChange={setFileType}
    />
  );
};
