import { type ReactNode } from "react";

import { Alert, type AlertColor, type SxProps, type Theme } from "@mui/material";

import { isSessionLapse } from "../../api/runtime/classifyTransportFailure";
import { readFailureText } from "../../hooks/enqueuedFailure";
import { AuthButton } from "./AuthButton";

/** The one way back from a lapsed session, offered beside every report of one. */
export const SignInAgain = () => <AuthButton color="inherit" mode="login" size="small" />;

/**
 * A lapsed session, reported where it was met. It reads the same everywhere: a warning about the
 * caller's session rather than an error about anything on screen, with the sign-in that recovers it.
 */
export const SessionLapsedAlert = ({
  children,
  sx,
}: {
  children: ReactNode;
  sx?: SxProps<Theme>;
}) => (
  <Alert action={<SignInAgain />} severity="warning" sx={sx}>
    {children}
  </Alert>
);

/**
 * A failure's own sentence, said as a lapsed session where it was one, so no screen decides for
 * itself how a lapse looks.
 */
export const FailureAlert = ({
  children,
  sessionLapsed = false,
  severity = "error",
  sx,
}: {
  children: ReactNode;
  sessionLapsed?: boolean;
  severity?: AlertColor;
  sx?: SxProps<Theme>;
}) =>
  sessionLapsed ? (
    <SessionLapsedAlert sx={sx}>{children}</SessionLapsedAlert>
  ) : (
    <Alert severity={severity} sx={sx}>
      {children}
    </Alert>
  );

/**
 * A failed read with no sentence of its own: the service's account of it, or a lapsed session
 * reported as one.
 */
export const ReadFailureAlert = ({
  error,
  severity = "error",
  sx,
}: {
  error: unknown;
  severity?: AlertColor;
  sx?: SxProps<Theme>;
}) => (
  <FailureAlert sessionLapsed={isSessionLapse(error)} severity={severity} sx={sx}>
    {readFailureText(error)}
  </FailureAlert>
);
