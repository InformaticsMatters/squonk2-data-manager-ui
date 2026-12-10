import { type TaskGetResponse } from "@/api/data-manager";

import { resolveResultTaskLifecycle } from "../../projects/taskFacts";
import { AppScaffold } from "../../stories/decorators";
import { TaskProgress } from "./TaskProgress";

type TaskStates = NonNullable<TaskGetResponse["states"]>;

const started: TaskStates = [
  { state: "PENDING", time: "2026-12-09T18:52:20Z" },
  { state: "STARTED", time: "2026-12-09T18:52:27Z" },
];

const initialising: NonNullable<TaskGetResponse["events"]> = [
  { level: "INFO", message: "Initialising", ordinal: 1, time: "2026-12-09T18:52:20Z" },
];

/** One task's read at each point of its lifecycle, as the Data Manager reports it. */
const tasks = {
  running: { done: false, events: initialising, states: started },
  succeeded: {
    done: true,
    events: initialising,
    exit_code: 0,
    states: [...started, { state: "SUCCESS", time: "2026-12-09T18:53:02Z" }],
  },
  failed: {
    done: true,
    events: [
      ...initialising,
      {
        level: "ERROR",
        message: "Pod terminated (OOMKilled)",
        ordinal: 2,
        time: "2026-12-09T18:53:02Z",
      },
    ],
    exit_code: 1,
    states: [...started, { state: "FAILURE", time: "2026-12-09T18:53:02Z" }],
  },
  failedUnrecorded: { done: true, events: initialising, states: started },
} satisfies Record<string, Pick<TaskGetResponse, "done" | "events" | "exit_code" | "states">>;

/** A task's progress, with its lifecycle decided from its read exactly as the result page does. */
const Task = ({ task }: { task: (typeof tasks)[keyof typeof tasks] }) => (
  <AppScaffold>
    <TaskProgress lifecycle={resolveResultTaskLifecycle({ task })} task={task} />
  </AppScaffold>
);

/** Still running: its States end in a live row. */
export const Running = () => <Task task={tasks.running} />;

/** Finished with a zero exit code and no recorded failure. */
export const Succeeded = () => <Task task={tasks.succeeded} />;

/** Failed by its exit code, with a recorded FAILURE state that says nothing of its own. */
export const Failed = () => <Task task={tasks.failed} />;

/** Done without an exit code and without ever recording a FAILURE state. */
export const FailedUnrecorded = () => <Task task={tasks.failedUnrecorded} />;
