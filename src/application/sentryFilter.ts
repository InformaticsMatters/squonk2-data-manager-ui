import { isSessionLapse } from "../api/runtime/classifyTransportFailure";

/**
 * Drops a lapsed session before it reaches Sentry, wherever it was captured. A section or family
 * boundary reports everything it catches, and a lapsed session is the caller's circumstance rather
 * than a defect (`CONTEXT.md`, **Refusal**), so it is filtered once here rather than at each one.
 */
export const withoutSessionLapses = <TEvent>(
  event: TEvent,
  hint: { originalException?: unknown },
): TEvent | null => (isSessionLapse(hint.originalException) ? null : event);
