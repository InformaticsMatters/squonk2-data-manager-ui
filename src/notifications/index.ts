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

/**
 * How long a notice stays, by how much it matters. Good news needs only a glance; a warning needs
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

const say = (severity: AlertColor) => (content: ReactNode) =>
  showNotice("feedback", { content, duration: lasting[severity], severity });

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
    say("error")(message);
  },
};

export const eventNotices = {
  /** An event the stream delivered. The sidebar keeps it after the notice has gone. */
  event: (content: ReactNode, { hasAction = false }: { hasAction?: boolean } = {}) =>
    showNotice("event-notices", {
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
    showNotice("event-notices", {
      content,
      duration: severity === "warning" ? Infinity : lasting[severity],
      id: "event-stream-connection",
      severity,
    }),
};

export { NotificationRegions as Notifications } from "./sonner";
