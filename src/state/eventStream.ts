import { type ReadyState } from "react-use-websocket";

import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import { atom, useAtom } from "jotai";

import { type ChargeMessage } from "../protobuf/protobuf";

dayjs.extend(utc);

export const WIDE_DESKTOP_SIDEBAR_WIDTH = 320;

// Standard WebSocket ReadyState numeric values, matching `react-use-websocket`'s `ReadyState` enum
// without pulling the WebSocket library into `/_app`.
const WS_CONNECTING = 0 as ReadyState;
const WS_OPEN = 1 as ReadyState;
const WS_CLOSING = 2 as ReadyState;
const WS_CLOSED = 3 as ReadyState;

/**
 * Atom to store all events
 */
export const eventsAtom = atom<ChargeMessage[]>([]);

/**
 * Atom to track when the user's session started
 */
export const sessionStartTimeAtom = atom<dayjs.Dayjs | null>(null);

/**
 * Atom to track WebSocket connection status
 */
export const webSocketStatusAtom = atom<ReadyState>(WS_CLOSED);

/**
 * Utility function to derive boolean status flags from ReadyState
 */
export const getWebSocketStatusFlags = (readyState: ReadyState) => ({
  isConnected: readyState === WS_OPEN,
  isConnecting: readyState === WS_CONNECTING,
  isDisconnected: readyState === WS_CLOSED,
  isReconnecting: readyState === WS_CLOSING,
});

/**
 * Hook to manage events with deduplication and sorting
 */
export const useEventStream = () => {
  const [events, setEvents] = useAtom(eventsAtom);
  const [sessionStartTime, setSessionStartTime] = useAtom(sessionStartTimeAtom);

  const addEvent = (event: ChargeMessage) => {
    const eventId = `${event.timestamp}-${event.ordinal}`;
    const existingEventIds = events.map((e) => `${e.timestamp}-${e.ordinal}`);

    if (existingEventIds.includes(eventId)) {
      return false;
    }

    const newEvents = [...events, event]
      .toSorted((a, b) => dayjs.utc(b.timestamp).valueOf() - dayjs.utc(a.timestamp).valueOf())
      .slice(-100); // Keep last 100 events

    setEvents(newEvents);
    return true;
  };

  const isEventNewerThanSession = (event: ChargeMessage) => {
    if (!sessionStartTime) {
      return false;
    }
    return dayjs.utc(event.timestamp).isAfter(sessionStartTime);
  };

  const initializeSession = () => {
    if (!sessionStartTime) {
      setSessionStartTime(dayjs.utc());
    }
  };

  const clearEvents = () => {
    setEvents([]);
  };

  return {
    events,
    addEvent,
    isEventNewerThanSession,
    initializeSession,
    clearEvents,
    sessionStartTime,
  };
};

/**
 * Atom to control event stream enablement
 */
export const eventStreamEnabledAtom = atom(true);

/**
 * Atom to control visibility of the event stream sidebar
 */
export const eventStreamSidebarOpenAtom = atom(false);
