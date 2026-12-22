// This file configures the initialization of Sentry on the client.
// The config you add here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import { addIntegration, init } from "@sentry/nextjs";

import { dataCollection } from "./application/sentryDataCollection";
import { withoutSessionLapses } from "./application/sentryFilter";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

init({
  // Only the release image reports: its Dockerfile sets the DSN, which `next build` inlines. Every
  // other build (acceptance, smoke, CI, local) has none, and Sentry sends nothing without a DSN.
  dsn,

  // Tracing is sampled down in production: a trace on every request buys nothing a tenth does not,
  // and the quota is finite. Everything is traced in a build served locally, where volume is one.
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1,

  // Setting this option to true will print useful information to the console while you're setting up Sentry.
  debug: false,

  dataCollection,

  beforeSend: withoutSessionLapses,

  replaysOnErrorSampleRate: 1,

  // This sets the sample rate to be 10%. You may want this to be 100% while
  // in development and sample at a lower rate in production
  replaysSessionSampleRate: 0.1,
});

const loadReplayIntegration = async () => {
  const { createReplayIntegration } = await import("./application/sentryReplay");
  addIntegration(createReplayIntegration());
};

// Load Session Replay asynchronously off the critical initial bundle, and skip it completely in
// builds without a DSN where Sentry never transmits.
if (dsn) {
  void loadReplayIntegration();
}

export { captureRouterTransitionStart as onRouterTransitionStart } from "@sentry/nextjs";
