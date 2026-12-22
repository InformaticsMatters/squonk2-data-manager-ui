import { type ReactNode } from "react";

import { Alert, Button, type SxProps, type Theme } from "@mui/material";
import NextError from "next/error";

import { isSessionLapse } from "../api/runtime/classifyTransportFailure";
import { SessionLapsedAlert } from "../components/auth/SessionLapse";
import { RetryIcon } from "../components/icons";
import { type DatasetVersionResolution } from "./resolveDatasetVersion";

type ResolvedDatasetVersion = Extract<DatasetVersionResolution, { kind: "resolved" }>;

export interface DatasetLoadErrorProps {
  /** The failure itself, where there is one, so a lapsed session is told apart from the rest. */
  error?: unknown;
  message: string;
  onRetry: () => void;
  sx?: SxProps<Theme>;
}

/**
 * A dataset read that failed. A refused token is the caller's session rather than the dataset, so
 * it says so and offers the sign-in that recovers it, where retrying would only be refused again.
 */
export const DatasetLoadError = ({ error, message, onRetry, sx }: DatasetLoadErrorProps) =>
  isSessionLapse(error) ? (
    <SessionLapsedAlert sx={sx}>
      Your session has expired, so dataset data could not be loaded. Sign in again to see it;
      nothing about your datasets has changed.
    </SessionLapsedAlert>
  ) : (
    <Alert
      action={
        <Button color="inherit" size="small" startIcon={<RetryIcon />} onClick={onRetry}>
          Retry
        </Button>
      }
      severity="error"
      sx={sx}
    >
      {message}
    </Alert>
  );

export interface DatasetResolutionBoundaryProps {
  /**
   * What was resolved, and — after a refresh that failed — the failure to show above it, placed by
   * the caller so it stays inside whatever dialog holds the version.
   */
  children: (resolution: ResolvedDatasetVersion, failure: ReactNode) => ReactNode;
  error: unknown;
  errorMessage: string;
  onRetry: () => void;
  resolution: DatasetVersionResolution;
}

export const DatasetResolutionBoundary = ({
  children,
  error,
  errorMessage,
  onRetry,
  resolution,
}: DatasetResolutionBoundaryProps) => {
  const failure = error ? (
    <DatasetLoadError error={error} message={errorMessage} onRetry={onRetry} />
  ) : null;
  // A refresh that failed leaves what was already resolved on screen beneath what went wrong:
  // nothing it says establishes that the version is gone (`CONTEXT.md`, **Refusal**).
  if (resolution.kind === "resolved") {
    return children(resolution, failure);
  }
  if (failure) {
    return failure;
  }
  if (resolution.kind === "dataset-not-found") {
    return <NextError statusCode={404} title="Dataset not found" />;
  }
  return <NextError statusCode={404} title="Dataset version not found" />;
};
