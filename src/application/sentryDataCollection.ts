import type * as Sentry from "@sentry/nextjs";

const ipAndProxyKeys = { deny: ["forwarded", "-ip", "remote-", "via", "-user"] };

/**
 * What every Sentry runtime may send. SDK v11 replaced `sendDefaultPii` with `dataCollection`, and
 * an unset `dataCollection` collects everything: cookies (the session), request and response
 * bodies, user details. This is the v10 `sendDefaultPii: false` baseline, as Sentry's migration
 * guide gives it, so the upgrade sends nothing it did not send before.
 */
export const dataCollection = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: ipAndProxyKeys, response: ipAndProxyKeys },
  httpBodies: [],
  urlQueryParams: ipAndProxyKeys,
  genAI: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  graphQL: { document: false, variables: false },
} satisfies NonNullable<Parameters<typeof Sentry.init>[0]>["dataCollection"];
