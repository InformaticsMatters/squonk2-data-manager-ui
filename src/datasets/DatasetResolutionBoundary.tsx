import { type ReactNode } from "react";

import { Alert, Button, type SxProps, type Theme } from "@mui/material";
import NextError from "next/error";

import { classifyTransportFailure } from "../api/runtime/classifyTransportFailure";
import { AuthButton } from "../components/auth/AuthButton";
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
  classifyTransportFailure(error).kind === "token-refused" ? (
    <Alert
      action={<AuthButton color="inherit" mode="login" size="small" />}
      severity="warning"
      sx={sx}
    >
      Your session has expired, so dataset data could not be loaded. Sign in again to see it;
      nothing about your datasets has changed.
    </Alert>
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
  children: (resolution: ResolvedDatasetVersion) => ReactNode;
  error: unknown;
  errorMessage: string;
  errorSx?: SxProps<Theme>;
  onRetry: () => void;
  resolution: DatasetVersionResolution;
}

export const DatasetResolutionBoundary = ({
  children,
  error,
  errorMessage,
  errorSx,
  onRetry,
  resolution,
}: DatasetResolutionBoundaryProps) => {
  if (error) {
    return <DatasetLoadError error={error} message={errorMessage} sx={errorSx} onRetry={onRetry} />;
  }
  if (resolution.kind === "dataset-not-found") {
    return <NextError statusCode={404} title="Dataset not found" />;
  }
  if (resolution.kind === "version-not-found") {
    return <NextError statusCode={404} title="Dataset version not found" />;
  }
  return children(resolution);
};
