import { expect, test } from "@playwright/test";

import { withoutSessionLapses } from "../../src/application/sentryFilter";

const event = { message: "captured" };
const tokenRefusal = {
  isAxiosError: true,
  response: {
    data: { detail: "Provided token does not have the required scopes. Provided: []" },
    status: 403,
  },
};

test("a lapsed session is never sent to Sentry, however it was captured", () => {
  expect(withoutSessionLapses(event, { originalException: tokenRefusal })).toBeNull();
  // A failure this client raised because of one — a task it could no longer follow — is one too.
  expect(
    withoutSessionLapses(event, {
      originalException: new Error("still in progress", { cause: tokenRefusal }),
    }),
  ).toBeNull();
});

test("everything else is sent as it was captured", () => {
  const refusal = {
    isAxiosError: true,
    response: { data: { error: "Not an editor" }, status: 403 },
  };
  expect(withoutSessionLapses(event, { originalException: refusal })).toBe(event);
  expect(withoutSessionLapses(event, { originalException: new Error("boom") })).toBe(event);
  expect(withoutSessionLapses(event, {})).toBe(event);
});
