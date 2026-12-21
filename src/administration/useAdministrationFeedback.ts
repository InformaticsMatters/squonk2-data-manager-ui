import { feedback } from "../notifications";
import { administrationMutationFailureMessage } from "./failures";

/**
 * Every Administration command reports the same way: success is announced, an authoritative
 * rejection explains that the displayed resource is unchanged, and anything the transport cannot
 * classify falls through to the shared error presentation.
 */
export const useAdministrationCommandFeedback = () => {
  return {
    announce: feedback.success,
    /** States an already-composed failure, for a command whose rejection it explains for itself. */
    fail: feedback.error,
    /** States a failure the command has no sentence of its own for, a lapsed session included. */
    failure: feedback.failure,
    report: (error: unknown, action: string, resource: string) => {
      const message = administrationMutationFailureMessage(error, action, resource);
      message ? feedback.error(message) : feedback.failure(error);
    },
    warn: feedback.warning,
  };
};
