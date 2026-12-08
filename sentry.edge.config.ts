// This file configures the initialization of Sentry for edge features (middleware, edge routes, and so on).
// The config you add here will be used whenever one of the edge features is loaded.
// Note that this config is also required when running locally.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

import { dataCollection } from "./src/application/sentryDataCollection";

Sentry.init({
  // Only the release image reports: its Dockerfile sets the DSN, which `next build` inlines. Every
  // other build (acceptance, smoke, CI, local) has none, and Sentry sends nothing without a DSN.
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,

  // Tracing is sampled down in production: a trace on every request buys nothing a tenth does not,
  // and the quota is finite. Everything is traced in a build served locally, where volume is one.
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1,

  // Setting this option to true will print useful information to the console while you're setting up Sentry.
  debug: false,

  dataCollection,
});
