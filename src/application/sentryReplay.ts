import { replayIntegration } from "@sentry/nextjs";

/**
 * Isolated into its own module so Session Replay (rrweb) loads asynchronously off the initial
 * render path and is omitted altogether when no DSN is configured.
 */
export const createReplayIntegration = () =>
  replayIntegration({ maskAllText: true, blockAllMedia: true });
