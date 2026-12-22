import { type ReactNode } from "react";

import { type AlertColor, Box, LinearProgress, Typography } from "@mui/material";
import { captureException } from "@sentry/nextjs";

import { type SessionLapseMark } from "../api/runtime/classifyTransportFailure";
import { SignInAgain } from "../components/auth/SessionLapse";
import { failureToEnqueue } from "../hooks/enqueuedFailure";
import { showNotification } from "./sonner";

/**
 * Notifications, in the two kinds `CONTEXT.md` names. **Feedback** answers what the caller just did
 * and appears bottom-left; an **event notice** announces what the event stream said and appears
 * bottom-right. Callers choose the kind and never the corner, the timing or the library.
 */

/**
 * How long feedback stays, by how much it matters. Good news needs only a glance; a warning needs
 * reading; a failure stays until it is dismissed, because whoever it was meant for may have looked
 * away. Hovering pauses every timer.
 */
const lasting: Record<AlertColor, number> = {
  success: 4000,
  info: 4000,
  warning: 8000,
  error: Infinity,
};

/** An event notice is short. One carrying something to act on gives the reader time to reach it. */
const EVENT_MS = 6000;
const EVENT_WITH_ACTION_MS = 10_000;

/** Feedback in each severity, each optionally replacing the feedback with the given id. */
const sayings = (id?: string) => {
  const say = (severity: AlertColor) => (content: ReactNode) =>
    showNotification("feedback", { content, duration: lasting[severity], id, severity });

  /**
   * A command refused the token it carried: the session lapsed, and nothing about what it
   * addressed is known to have changed. The sign-in that is the only way back is offered beside it,
   * and it stays until that is taken or dismissed.
   */
  const sessionLapsed = (message: ReactNode) =>
    showNotification("feedback", {
      content: (
        <>
          {message}
          <Box sx={{ mt: 0.5 }}>
            <SignInAgain />
          </Box>
        </>
      ),
      duration: Infinity,
      id,
      severity: "warning",
    });

  return {
    success: say("success"),
    info: say("info"),
    warning: say("warning"),
    error: say("error"),
    /**
     * A failure the caller has no sentence of its own for. It is shown in the words the failure
     * carries, and one nothing here can read is reported as a defect in this client. A refused
     * token is stated as a lapsed session.
     */
    failure: (error: unknown) => {
      const { message, report, sessionLapsed: lapsed } = failureToEnqueue(error);
      if (report) {
        console.log("Logging error object from uncaught network error:");
        console.error(error);
        captureException(error);
      }
      (lapsed ? sessionLapsed : say("error"))(message);
    },
    sessionLapsed,
    /** A failure's own sentence, stated as a lapsed session where it was one. */
    failed: ({ reason, sessionLapsed: lapsed }: SessionLapseMark & { reason: ReactNode }) =>
      (lapsed ? sessionLapsed : say("error"))(reason),
  };
};

const ProgressFeedback = ({ fraction, text }: { fraction: number; text: ReactNode }) => {
  const percent = Math.floor(fraction * 100);
  return (
    <>
      {text}
      <Box sx={{ alignItems: "center", display: "flex", gap: 1, mt: 0.5 }}>
        <LinearProgress sx={{ flexGrow: 1 }} value={percent} variant="determinate" />
        <Typography sx={{ minWidth: "4ch", textAlign: "right" }} variant="caption">
          {percent} %
        </Typography>
      </Box>
    </>
  );
};

let operations = 0;

export const feedback = {
  ...sayings(),
  /**
   * An operation that takes long enough to watch. One notification shows how far it has got and then
   * becomes its result. Dismissing it hides the progress, not the operation: its result is
   * still reported when it arrives.
   */
  progress: (text: ReactNode) => {
    operations += 1;
    const id = `operation-${operations}`;
    let hidden = false;
    let told = text;
    const show = (fraction: number) =>
      showNotification("feedback", {
        content: <ProgressFeedback fraction={fraction} text={told} />,
        duration: Infinity,
        id,
        onDismiss: () => {
          hidden = true;
        },
        severity: "info",
      });
    show(0);

    return {
      ...sayings(id),
      /** How far the operation has got, from 0 to 1, and what it is doing now if that changed. */
      update: (fraction: number, now?: ReactNode) => {
        told = now ?? told;
        if (!hidden) {
          show(fraction);
        }
      },
    };
  },
};

export const eventNotices = {
  /** An event the stream delivered. The sidebar keeps it after the notice has gone. */
  event: (content: ReactNode, { hasAction = false }: { hasAction?: boolean } = {}) =>
    showNotification("event-notices", {
      content,
      duration: hasAction ? EVENT_WITH_ACTION_MS : EVENT_MS,
      // An event names its own kind with its own icon.
      icon: false,
      severity: "info",
    }),
  /**
   * The state of the stream's own connection. There is only ever one: each replaces the last, so
   * "reconnected" takes the place of the warning it answers. A lost connection stays until it
   * comes back or is dismissed, since events stop arriving for as long as it lasts.
   */
  connection: (severity: "success" | "warning", content: ReactNode) =>
    showNotification("event-notices", {
      content,
      duration: severity === "warning" ? Infinity : lasting[severity],
      id: "event-stream-connection",
      severity,
    }),
};

export { NotificationRegions as Notifications } from "./sonner";
