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
