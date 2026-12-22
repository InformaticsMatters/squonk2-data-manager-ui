import { type TaskGetResponse } from "@/api/data-manager";

import { Grid, Typography } from "@mui/material";

import { type ResultTaskLifecycle, resultTaskStatesTimeline } from "../../projects/taskFacts";
import { FailureAlert } from "../auth/SessionLapse";
import { TimeLine } from "./TimeLine";

/**
 * A read of the task that could not be made says so instead of an outcome, and is never presented
 * as a finished task. Whether the task is running or failed is told by its States timeline.
 */
const TaskLifecycleAlert = ({ lifecycle }: { lifecycle: ResultTaskLifecycle }) => {
  switch (lifecycle.kind) {
    case "unconfirmed":
    case "unknown":
      return (
        <FailureAlert
          sessionLapsed={lifecycle.kind === "unknown" && lifecycle.sessionLapsed}
          severity="warning"
          sx={{ mb: 2 }}
        >
          {lifecycle.reason}
        </FailureAlert>
      );
    case "failed":
    case "pending":
    case "succeeded":
    case "unestablished":
      return null;
  }
};

export interface TaskProgressProps {
  lifecycle: ResultTaskLifecycle;
  task: Pick<TaskGetResponse, "events" | "states">;
}

/**
 * The states and events one task recorded, presented under what its lifecycle says about them.
 */
export const TaskProgress = ({ lifecycle, task }: TaskProgressProps) => (
  <>
    <TaskLifecycleAlert lifecycle={lifecycle} />
    <Grid container spacing={2}>
      <Grid size={{ sm: 4, xs: 12 }}>
        <Typography align="center" component="h3" variant="h6">
          <b>States</b>
        </Typography>
        <TimeLine {...resultTaskStatesTimeline(lifecycle, task.states ?? [])} />
      </Grid>
      <Grid size={{ sm: 8, xs: 12 }}>
        <Typography align="center" component="h3" variant="h6">
          <b>Events</b>
        </Typography>
        <TimeLine states={task.events ?? []} />
      </Grid>
    </Grid>
  </>
);
