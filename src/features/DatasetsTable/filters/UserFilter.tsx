import { type UserSummary } from "@/api/data-manager";
import { useGetUsers } from "@/api/data-manager/user";

import { Typography } from "@mui/material";

import { isSessionLapse } from "../../../api/runtime/classifyTransportFailure";
import { ReadFailureAlert } from "../../../components/auth/SessionLapse";
import { readFailureText } from "../../../hooks/enqueuedFailure";
import { AutocompleteFilter } from "./AutocompleteFilter";

export interface UserFilterProps {
  /**
   * Selected user.
   */
  user?: UserSummary;
  /**
   * Function to set selected user.
   */
  setUser: (user?: UserSummary) => void;
  /**
   * ID of the filter.
   */
  id?: string;
  /**
   * Label which displays filter's functionality.
   */
  label: string;
}

/**
 * Component which adjusts filtering of datasets according to user. Used as a base for owner and
 * editor filters.
 */
export const UserFilter = ({ user, setUser, id, label }: UserFilterProps) => {
  const { data, error, isError, isLoading } = useGetUsers();

  const users = data?.users ?? [];

  if (isSessionLapse(error)) {
    return <ReadFailureAlert error={error} />;
  }
  if (isError) {
    return <Typography color="error">{readFailureText(error)}</Typography>;
  }

  return (
    <AutocompleteFilter
      error={readFailureText(error)}
      getOptionLabel={(value: UserSummary) => value.username}
      id={id}
      isError={isError}
      isLoading={isLoading}
      isOptionEqualToValue={(option, value) => option.username === value.username}
      label={label}
      options={users}
      value={user}
      onChange={setUser}
    />
  );
};
