import { useCallback, useEffect, useRef, useState } from "react";
import useWebSocket from "react-use-websocket";

import { useCreateEventStream, useGetEventStream } from "@/api/account-server/event-stream";

import { useMediaQuery, useTheme } from "@mui/material";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import { useAtom, useAtomValue } from "jotai";

import { useASAuthorizationStatus } from "../../hooks/useIsAuthorized";
import { eventNotices } from "../../notifications";
import { getMessageFromEvent, processingType } from "../../protobuf/protobuf";
import {
  eventStreamEnabledAtom,
  eventStreamSidebarOpenAtom,
  useEventStream,
  webSocketStatusAtom,
} from "../../state/eventStream";
import { useUnreadEventCount } from "../../state/notifications";
import { EventMessage } from "../eventMessages/EventMessage";
import { describeCloseCode } from "./closeReasons";
import {
  type ConnectionHappening,
  type ConnectionState,
  reportConnection,
} from "./connectionNotices";
import { useIsEventStreamInstalled } from "./useIsEventStreamInstalled";

dayjs.extend(utc);

/**
 * Logs WebSocket connection open event
 */
const logWebSocketOpen = () => {
  console.log("[EventStream] WebSocket connection opened successfully");
};

/**
 * Logs detailed WebSocket close event information
 */
const logWebSocketClose = (event: CloseEvent) => {
  const closeInfo = {
    code: event.code,
    reason: event.reason || "No reason provided",
    wasClean: event.wasClean,
    timestamp: new Date().toISOString(),
  };

  console.log("[EventStream] WebSocket connection closed:", closeInfo);

  const description = describeCloseCode(event.code);
  if (description) {
    console.log(`[EventStream] ${description}`);
  } else {
    console.log(`[EventStream] Unknown close code: ${event.code}`);
  }
};

/**
 * Logs WebSocket error event details. An error is always followed by a close, and the close is
 * what carries the code saying why, so this is where an error is recorded and nowhere else: the
 * caller is told once, about the close, rather than twice about the same dropped connection.
 */
const logWebSocketError = (error: Event) => {
  console.error("[EventStream] WebSocket connection error:", error);
  console.error("[EventStream] Error details:", {
    type: error.type,
    target: error.target,
    timestamp: new Date().toISOString(),
  });
};

/**
 * Builds WebSocket URL
 */
const buildWebSocketUrl = (location: string): string => {
  const url = new URL(location);
  url.protocol = "wss:";

  // Add ordinal parameter to get all historical messages
  url.searchParams.set("stream_from_ordinal", "1");

  return url.toString();
};

/**
 * Manages the event stream's WebSocket connection and announces what it says as event notices
 */
export const EventStream = () => {
  const isEventStreamInstalled = useIsEventStreamInstalled();
  // The address of a stream this component has just created, held only until the read below reports
  // the same stream for itself.
  const [createdLocation, setCreatedLocation] = useState<string | null>(null);
  // The sidebar is drawn only from the `md` breakpoint up, so below it an open sidebar shows nothing.
  const isSidebarOpen = useAtomValue(eventStreamSidebarOpenAtom);
  const isDesktop = useMediaQuery(useTheme().breakpoints.up("md"));
  const isSidebarVisible = isSidebarOpen && isDesktop;
  const { incrementCount } = useUnreadEventCount();
  const asRole = useASAuthorizationStatus();
  const { addEvent, isEventNewerThanSession, initializeSession } = useEventStream();

  const { data, error: streamError } = useGetEventStream({
    query: { select: (data) => data.location, enabled: !!asRole && isEventStreamInstalled },
  });

  const { mutate: createEventStream } = useCreateEventStream({
    mutation: {
      onSuccess: (eventStreamResponse) => setCreatedLocation(eventStreamResponse.location),
    },
  });

  const [eventStreamEnabled] = useAtom(eventStreamEnabledAtom);
  const [, setWebSocketStatus] = useAtom(webSocketStatusAtom);

  const handleWebSocketMessage = useCallback(
    (event: MessageEvent) => {
      const message = getMessageFromEvent(JSON.parse(event.data));

      if (
        message &&
        addEvent(message) && // Only announce events newer than session start
        isEventNewerThanSession(message)
      ) {
        // The sidebar already shows every event it is open on.
        if (!isSidebarVisible) {
          // A processing charge links to the project it was charged to.
          eventNotices.event(<EventMessage message={message} />, {
            hasAction: message.type === processingType,
          });
        }
        incrementCount();
      }
    },
    [incrementCount, addEvent, isEventNewerThanSession, isSidebarVisible],
  );

  // What has been said about the connection so far, and whether the socket now closing is one this
  // component let go of. Neither is rendered; both only decide what the next notice says.
  const connection = useRef<ConnectionState>({ lost: false });
  const closingOnPurpose = useRef(false);

  const report = useCallback((happening: ConnectionHappening) => {
    const { notice, state } = reportConnection(connection.current, happening);
    connection.current = state;
    if (notice) {
      eventNotices.connection(notice.severity, notice.message);
    }
  }, []);

  const handleWebSocketOpen = useCallback(() => {
    logWebSocketOpen();
    closingOnPurpose.current = false;
    report({ kind: "opened" });
  }, [report]);

  const handleWebSocketClose = useCallback(
    (event: CloseEvent) => {
      logWebSocketClose(event);
      report({
        kind: "closed",
        code: event.code,
        deliberate: closingOnPurpose.current,
        wasClean: event.wasClean,
      });
    },
    [report],
  );

  const handleReconnectStop = useCallback(() => report({ kind: "gave-up" }), [report]);

  const handleWebSocketError = useCallback((error: Event) => {
    logWebSocketError(error);
  }, []);

  // Where the stream is: what the read reports, or — until it reports one — what creating a stream
  // here just answered with.
  const location = (asRole ? data : undefined) ?? createdLocation;

  // Build WebSocket URL
  const wsUrl = eventStreamEnabled && asRole && location ? buildWebSocketUrl(location) : null;

  // The socket for an address is closed by this component whenever the address changes or the
  // component goes, and that close arrives after this cleanup has run.
  useEffect(
    () => () => {
      closingOnPurpose.current = true;
    },
    [wsUrl],
  );

  const { readyState } = useWebSocket(wsUrl, {
    onOpen: handleWebSocketOpen,
    onClose: handleWebSocketClose,
    onError: handleWebSocketError,
    onMessage: handleWebSocketMessage,
    onReconnectStop: handleReconnectStop,
    retryOnError: true,
    reconnectAttempts: 5,
    reconnectInterval: 3000,
  });

  // Expose connection status for status indicator
  useEffect(() => {
    setWebSocketStatus(readyState);
  }, [readyState, setWebSocketStatus]);

  useEffect(() => {
    if (asRole && streamError?.response?.status === 404) {
      createEventStream({ data: { format: "JSON_STRING" } });
    }
  }, [asRole, streamError, createEventStream]);

  // Initialize session on client side only
  useEffect(() => {
    initializeSession();
  }, [initializeSession]);

  return null;
};
