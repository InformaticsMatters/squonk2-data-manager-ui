import { type ReactNode } from "react";

import { type AlertColor } from "@mui/material";
import { captureException } from "@sentry/nextjs";

import { failureToEnqueue } from "../hooks/enqueuedFailure";
import { showNotice } from "./sonner";

/**
 * Notifications, in the two kinds `CONTEXT.md` names. **Feedback** answers what the caller just did
 * and appears bottom-left; an **event notice** announces what the event stream said and appears
 * bottom-right. Callers choose the kind and never the corner, the timing or the library.
 */

const FEEDBACK_DURATION_MS = 5000;
const EVENT_DURATION_MS = 10_000;
const CONNECTION_DURATION_MS = 5000;

const say = (severity: AlertColor) => (content: ReactNode) =>
  showNotice("feedback", { content, duration: FEEDBACK_DURATION_MS, severity });

export const feedback = {
  success: say("success"),
  info: say("info"),
  warning: say("warning"),
  error: say("error"),
  /**
   * A failure the caller has no sentence of its own for. It is shown in the words the failure
   * carries, and one nothing here can read is reported as a defect in this client.
   */
  failure: (error: unknown) => {
    const { message, report } = failureToEnqueue(error);
    if (report) {
      console.log("Logging error object from uncaught network error:");
      console.error(error);
      captureException(error);
    }
    showNotice("feedback", { content: message, duration: FEEDBACK_DURATION_MS, severity: "error" });
  },
};

export const eventNotices = {
  /** An event the stream delivered. The sidebar keeps it after the notice has gone. */
  event: (content: ReactNode) =>
    showNotice("event-notices", { content, duration: EVENT_DURATION_MS, severity: "info" }),
  /**
   * The state of the stream's own connection. There is only ever one: each replaces the last, so
   * "reconnected" takes the place of the warning it answers.
   */
  connection: (severity: AlertColor, content: ReactNode) =>
    showNotice("event-notices", {
      content,
      duration: CONNECTION_DURATION_MS,
      id: "event-stream-connection",
      severity,
    }),
};

export { NotificationRegions as Notifications } from "./sonner";
