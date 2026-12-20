import { eventStreamCloseMessage } from "./closeReasons";

/** Something that happened to the event stream's socket. */
export type ConnectionHappening =
  | { kind: "closed"; code: number; deliberate: boolean; wasClean: boolean }
  | { kind: "gave-up" }
  | { kind: "opened" };

/** What has already been said about the connection. */
export interface ConnectionState {
  lost: boolean;
}

export interface ConnectionNotice {
  message: string;
  severity: "success" | "warning";
}

const lostMessage =
  "Lost connection to the event stream. New events will not appear until it reconnects.";

export const reportConnection = (
  state: ConnectionState,
  happening: ConnectionHappening,
): { notice: ConnectionNotice | null; state: ConnectionState } => {
  if (happening.kind === "gave-up") {
    return { notice: { message: lostMessage, severity: "warning" }, state: { lost: true } };
  }
  if (happening.kind === "opened") {
    return {
      notice: state.lost
        ? { message: "Reconnected to the event stream.", severity: "success" }
        : null,
      state: { lost: false },
    };
  }
  // An unclean close is retried, and is reported only once retrying gives up. A clean one is not
  // retried at all, so unless this client closed it, it is as final as giving up.
  if (happening.wasClean && !happening.deliberate) {
    return {
      notice: { message: eventStreamCloseMessage(happening), severity: "warning" },
      state: { lost: true },
    };
  }
  return { notice: null, state };
};
