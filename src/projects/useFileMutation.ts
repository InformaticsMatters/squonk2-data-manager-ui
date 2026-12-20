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

  const run = async (
    action: string,
    subject: string,
    command: () => Promise<FileCommandOutcome>,
  ) => {
    setIsPending(true);
    try {
      const outcome = await command();
      const message = fileOutcomeMessage(outcome);
      outcome.kind === "unchanged" ? feedback.info(message) : feedback.success(message);
    } catch (error) {
      // Every failure is classified into the one sentence the caller shows, so a rejected command
      // is never also answered by the shared error presentation somewhere else on the page.
      const failure = classifyProjectCommandFailure(error, action, subject);
      failure.kind === "rejected"
        ? feedback.warning(failure.message)
        : feedback.error(failure.message);
    }
    setIsPending(false);
  };

  return { isPending, run };
};
