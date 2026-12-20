import { expect, test } from "@playwright/test";

import { reportConnection } from "../../src/components/eventStream/connectionNotices";

test.describe("event stream connection notices", () => {
  test("says nothing when the stream first connects", () => {
    expect(reportConnection({ lost: false }, { kind: "opened" })).toEqual({
      notice: null,
      state: { lost: false },
    });
  });

  test("says nothing about a dropped connection that is still being retried", () => {
    expect(
      reportConnection(
        { lost: false },
        { kind: "closed", code: 1006, deliberate: false, wasClean: false },
      ),
    ).toEqual({ notice: null, state: { lost: false } });
  });

  test("warns once retrying has given up", () => {
    expect(reportConnection({ lost: false }, { kind: "gave-up" })).toEqual({
      notice: {
        message:
          "Lost connection to the event stream. New events will not appear until it reconnects.",
        severity: "warning",
      },
      state: { lost: true },
    });
  });

  test("says it reconnected after a loss it warned about", () => {
    expect(reportConnection({ lost: true }, { kind: "opened" })).toEqual({
      notice: { message: "Reconnected to the event stream.", severity: "success" },
      state: { lost: false },
    });
  });

  test("warns with the reason when the server closes the stream for good", () => {
    // A clean close is not retried, so it is as final as running out of retries.
    expect(
      reportConnection(
        { lost: false },
        { kind: "closed", code: 4403, deliberate: false, wasClean: true },
      ),
    ).toEqual({
      notice: {
        message: "Disconnected from event stream. Policy violation - forbidden.",
        severity: "warning",
      },
      state: { lost: true },
    });
  });

  test("says nothing when the stream is closed on purpose", () => {
    expect(
      reportConnection(
        { lost: false },
        { kind: "closed", code: 1005, deliberate: true, wasClean: true },
      ),
    ).toEqual({ notice: null, state: { lost: false } });
  });

  test("says nothing about the close that follows giving up", () => {
    expect(
      reportConnection(
        { lost: true },
        { kind: "closed", code: 1006, deliberate: false, wasClean: false },
      ),
    ).toEqual({ notice: null, state: { lost: true } });
  });
});
