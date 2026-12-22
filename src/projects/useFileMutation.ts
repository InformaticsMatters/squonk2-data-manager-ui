import { useState } from "react";

import { feedback } from "../notifications";
import { classifyProjectCommandFailure } from "./failures";
import { type FileCommandOutcome, fileOutcomeMessage } from "./fileMutations";

/**
 * What one Files mutation is doing and what its last attempt answered. Every answer is reported
 * where the caller is working: the displayed project, the addressed directory, and the canonical
 * route are untouched, because a server response to a file command is feedback rather than a
 * navigation event. A rejection, a transport failure, and a change that was never sent each leave
 * the control usable, so the next step is always available without leaving the directory.
 */
export const useFileMutation = () => {
  const [isPending, setIsPending] = useState(false);

  /**
   * `progress` names an operation long enough to watch: its feedback shows how far the command has
   * got, from what the command passes to `onProgress`, and then becomes the answer.
   */
  const run = async (
    action: string,
    subject: string,
    command: (onProgress: (fraction: number) => void) => Promise<FileCommandOutcome>,
    progress?: string,
  ) => {
    const operation = progress === undefined ? undefined : feedback.progress(progress);
    const answer = operation ?? feedback;
    setIsPending(true);
    try {
      const outcome = await command((fraction) => operation?.update(fraction));
      const message = fileOutcomeMessage(outcome);
      outcome.kind === "unchanged" ? answer.info(message) : answer.success(message);
    } catch (error) {
      // Every failure is classified into the one sentence the caller shows, so a rejected command
      // is never also answered by the shared error presentation somewhere else on the page.
      const failure = classifyProjectCommandFailure(error, action, subject);
      const say = {
        rejected: answer.warning,
        retryable: answer.error,
        "session-lapsed": answer.sessionLapsed,
        unknown: answer.error,
      }[failure.kind];
      say(failure.message);
    }
    setIsPending(false);
  };

  return { isPending, run };
};
