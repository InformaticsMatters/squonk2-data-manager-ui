import { useRef } from "react";

import { Button } from "@mui/material";

import { AppScaffold } from "../stories/decorators";
import { eventNotices, feedback, Notifications } from ".";

/**
 * Both notification regions, with a button for each kind. Every press says something new, so a
 * burst of presses is a burst of distinct notifications.
 */
export const BothRegions = () => {
  const count = useRef(0);
  const next = () => (count.current += 1);

  return (
    <AppScaffold>
      <Button onClick={() => feedback.success(`Feedback ${next()}`)}>Give feedback</Button>
      <Button onClick={() => feedback.error(`Failure ${next()}`)}>Report failure</Button>
      <Button onClick={() => eventNotices.event(`Event ${next()}`)}>Announce event</Button>
      <Notifications />
    </AppScaffold>
  );
};

/** One operation reporting its progress as feedback, moved along by hand. */
export const Progress = () => {
  const operation = useRef<ReturnType<typeof feedback.progress>>(null);

  return (
    <AppScaffold>
      <Button onClick={() => (operation.current = feedback.progress("Uploading data.sdf"))}>
        Start
      </Button>
      <Button onClick={() => operation.current?.update(0.42)}>Advance</Button>
      <Button onClick={() => operation.current?.update(0.5, "Uploading data.sdf, half way")}>
        Retell
      </Button>
      <Button onClick={() => operation.current?.success("data.sdf was uploaded.")}>Finish</Button>
      <Notifications />
    </AppScaffold>
  );
};
