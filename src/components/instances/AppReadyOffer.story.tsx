import { AppScaffold } from "../../stories/decorators";
import { AppReadyOffer } from "./AppReadyOffer";

export interface InstanceProps {
  /** The address the instance's latest read carries, absent while it is still starting. */
  url?: string;
  /** The application's own name, absent until its read answers. */
  applicationName?: string;
  /** Whether this read was fetched on this page rather than left in the cache; fetched if unset. */
  fetchedOnThisPage?: boolean;
}

/**
 * One read of an application instance named `asdf3`. Each `update` is a later read of the same
 * instance, as the result page's polling delivers them.
 */
export const Instance = ({ url, applicationName, fetchedOnThisPage }: InstanceProps) => (
  <AppScaffold>
    <AppReadyOffer
      applicationName={applicationName}
      fetchedOnThisPage={fetchedOnThisPage ?? true}
      instance={{ name: "asdf3", url }}
    />
  </AppScaffold>
);
