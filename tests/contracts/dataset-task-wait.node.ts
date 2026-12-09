import { expect, test } from "@playwright/test";

import { retryTaskRead } from "../../src/datasets/awaitDatasetTask";

const httpFailure = (status: number) => ({ isAxiosError: true, response: { status } });

test("a dataset task read is asked again after any server failure, unlike an ordinary read", () => {
  for (const status of [500, 502, 503, 504]) {
    expect(retryTaskRead(0, httpFailure(status)), String(status)).toBe(true);
  }
  expect(retryTaskRead(3, httpFailure(500))).toBe(false);
});

test("a refused dataset task read is the answer, and is not asked again", () => {
  for (const status of [400, 403, 404]) {
    expect(retryTaskRead(0, httpFailure(status)), String(status)).toBe(false);
  }
});
