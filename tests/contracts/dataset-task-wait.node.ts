import { expect, test } from "@playwright/test";
import { type QueryClient } from "@tanstack/react-query";

import { isSessionLapse } from "../../src/api/runtime/classifyTransportFailure";
import { datasetAttachmentFailureMessage } from "../../src/datasets/attachment";
import { awaitDatasetTask, retryTaskRead } from "../../src/datasets/awaitDatasetTask";
import {
  datasetMutationFailureMessage,
  DatasetTaskPollingError,
} from "../../src/datasets/mutations";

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

test("a lapsed session while following an accepted task leaves it in progress, not undone", async () => {
  const tokenRefusal = {
    isAxiosError: true,
    response: {
      data: { detail: "Provided token does not have the required scopes. Provided: []" },
      status: 403,
    },
  };
  const queryClient = { fetchQuery: () => Promise.reject(tokenRefusal) } as unknown as QueryClient;
  const failure: unknown = await awaitDatasetTask(
    queryClient,
    "task-1",
    "Dataset attachment",
  ).catch((error: unknown) => error);

  expect(failure).toBeInstanceOf(DatasetTaskPollingError);
  // Still a lapsed session, so sign-in is offered beside it and Sentry is not told of it.
  expect(isSessionLapse(failure)).toBe(true);
  const scope = { datasetId: "dataset-1", datasetVersion: 1, targetName: "Partner Project" };
  const attachment = datasetAttachmentFailureMessage(failure, scope);
  expect(attachment).toContain("your session has expired");
  expect(attachment).toContain("It may still finish attaching to Partner Project");
  expect(attachment).not.toContain("Nothing was attached");
  expect(datasetMutationFailureMessage(failure, "delete", "dataset-1", 1)).toContain(
    "whether it finished could not be confirmed",
  );
});
