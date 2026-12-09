import { type ReactNode, useState } from "react";

import { type InstanceGetResponse, type InstanceSummary } from "@/api/data-manager";
import { getGetInstanceSuspenseQueryOptions } from "@/api/data-manager/instance";
import { getGetJobSuspenseQueryOptions } from "@/api/data-manager/job";
import { getGetTaskSuspenseQueryOptions } from "@/api/data-manager/task";
import {
  getGetRunningWorkflowStepsSuspenseQueryOptions,
  getGetRunningWorkflowSuspenseQueryOptions,
} from "@/api/data-manager/workflow";

import { Alert, Button } from "@mui/material";
import { useRouter } from "next/router";

import { AuthButton } from "../components/auth/AuthButton";
import { CenterLoader } from "../components/CenterLoader";
import { RetryIcon } from "../components/icons";
import { ResultInstanceDetail } from "../components/instances/ResultInstanceDetail";
import { ResultTaskDetail } from "../components/tasks/ResultTaskDetail";
import { ResultWorkflowDetail } from "../components/workflows/ResultWorkflowDetail";
import { useSettledQueries } from "../hooks/useSettledQuery";
import { resultInstanceJob, resultInstanceSettlement } from "./instanceFacts";
import { type ProjectFacts } from "./projectFacts";
import { ProjectResultRerun, type RerunLaunched } from "./ProjectResultRerun";
import { resolveResultCapabilities } from "./resultCapabilities";
import {
  instanceOwner,
  ownedBy,
  type ResultItem,
  runningWorkflowOwner,
  taskOwner,
} from "./resultFacts";
import { type RerunTarget, resolveRerunTarget, resolveWorkflowRerunTarget } from "./resultRerun";
import { projectLinks, type ProjectRoute, resultsListState } from "./routes";
import { type SectionReadState } from "./sectionReads";
import { resultTaskSettlement } from "./taskFacts";
import { type ProjectResults } from "./useProjectResults";
import { useResultInstance } from "./useResultInstance";
import { useResultTask } from "./useResultTask";
import { useResultWorkflow } from "./useResultWorkflow";
import { resultWorkflowSettlement } from "./workflowFacts";

type ResultRoute = Extract<ProjectRoute, { kind: "result" }>;

/**
 * Where an answered rerun goes. A launch is only reported once the Data Manager has accepted it,
 * so the result it opens is one that exists — at its own canonical Results route, inside the
 * project that ran it, carrying the same Results list state the rerun was opened with.
 *
 * An answered rerun has spent its route, so it is replaced rather than added to: left behind, that
 * route would put a rerun of work that has just been run one Back away from the result it created,
 * offering it afresh and sendable.
 */
const useRerunNavigation = (route: ResultRoute) => {
  const router = useRouter();
  const state = resultsListState(route);
  return {
    // Leaving the rerun replaces it with the result it was opened over, carrying only the Results
    // state that result's own route owns, so Close never adds an entry Back would walk back through.
    handleClose: () =>
      void router.replace(
        projectLinks.result(route.projectId, route.collection, route.resultId, state) as never,
      ),
    handleLaunched: (target: RerunTarget, { collection, resultId }: RerunLaunched) =>
      void router.replace(
        projectLinks.result(target.projectId, collection, resultId, state) as never,
      ),
  };
};

/**
 * A result that is absent, refused, or owned by another project answers identically here. The
 * addressed project stays displayed and nothing is redirected or discovered, so pairing a valid
 * result with the wrong project reveals nothing about it.
 */
const ResultNotFound = () => (
  <Alert severity="warning">This result was not found in this project.</Alert>
);

/**
 * A result whose read was refused the token it carried. Nothing about the result is claimed, and
 * the control offered is the one that can recover it: the session lapsed, not the access.
 */
const LapsedSessionResult = () => (
  <Alert action={<AuthButton color="inherit" mode="login" size="small" />} severity="warning">
    Your session has expired, so this result could not be refreshed. Sign in again to work with it.
  </Alert>
);

const RecoverableResult = ({ onRetry }: { onRetry: () => void }) => (
  <Alert
    action={
      <Button color="inherit" size="small" startIcon={<RetryIcon />} onClick={onRetry}>
        Retry
      </Button>
    }
    severity="error"
  >
    This result could not be loaded. Retry it without leaving this project.
  </Alert>
);

/** What one addressed result's own read has to say for itself, where it has anything to say. */
const readNotice = (readState: SectionReadState, refetch: () => void) => {
  if (readState.kind === "recoverable") {
    return <RecoverableResult onRetry={refetch} />;
  }
  return readState.kind === "session-lapsed" ? <LapsedSessionResult /> : null;
};

/**
 * Presents one addressed result once it has answered for itself. A result that names a project
 * other than the addressed one is not found here, whatever it contains. A read that merely failed
 * to refresh keeps whatever it last loaded on screen, marked stale and offering retry, so the
 * addressed result follows the same rule its collection does.
 */
const AddressedResult = <TResource,>({
  children,
  owner,
  projectId,
  readState,
  refetch,
  resource,
}: {
  children: (resource: TResource, content: "current" | "stale") => ReactNode;
  /** The project the resource declares; `undefined` when it declares none of its own. */
  owner: (resource: TResource) => string | undefined;
  projectId: string;
  /** How this resource's own read answered, classified by the rule every section read shares. */
  readState: SectionReadState;
  refetch: () => void;
  resource: TResource | undefined;
}) => {
  if (readState.kind === "unavailable") {
    return <ResultNotFound />;
  }
  // A read that did not answer says how it failed, so a lapsed session is never left waiting on a
  // loader for a read that will be refused the same way until the caller signs in again.
  const notice = readNotice(readState, refetch);
  if (!resource) {
    return notice ?? <CenterLoader />;
  }
  const declared = owner(resource);
  if (declared !== undefined && declared !== projectId) {
    return <ResultNotFound />;
  }
  // The result keeps the same place in the tree whether or not a notice stands above it, so a read
  // that fails and recovers never remounts the result and loses what it was holding.
  return (
    <>
      {notice}
      {children(resource, notice ? "stale" : "current")}
    </>
  );
};

/**
 * The detail's reads are settled on their first answer: a failure is answered where it is shown —
 * the job's own hooks retry it there — not by holding the whole detail back through retries.
 */
const noRetry = { query: { retry: false } };

/**
 * The answer a result's detail first mounted with. A component that suspends before it mounts
 * starts afresh on every attempt, so until then this is always the latest answer; once mounted it
 * stays as it was. Reads that follow a result are settled from this, so a read learned of later — a
 * poll naming a new task, a retry that succeeded — never suspends the section, which is not a route
 * change and would give way to its skeleton; the component that shows it shows it arriving instead.
 */
const useMountedAnswer = <TResource,>(resource: TResource) => {
  // eslint-disable-next-line react/hook-use-state -- the first answer is kept, never set again.
  const [mounted] = useState(resource);
  return mounted;
};

/** The listed result the addressed one is, where the project's own collection lists it. */
const listedResult = <TKind extends ResultItem["kind"]>(
  results: ProjectResults,
  kind: TKind,
  id: string,
) =>
  results.items.find(
    (item): item is Extract<ResultItem, { kind: TKind }> => item.kind === kind && item.id === id,
  );

/**
 * What a job instance's detail reads beyond the instance: the job it ran, and its last task. A
 * listed summary names the job but not the tasks, so the job can be started alongside the instance
 * and the task only once the instance has answered.
 */
const instanceDetailReads = (
  instance:
    | (Pick<InstanceSummary, "application_type" | "job_id"> & {
        tasks?: InstanceGetResponse["tasks"];
      })
    | undefined,
) => {
  const jobId = instance && resultInstanceJob(instance);
  const lastTask = jobId === undefined ? undefined : instance?.tasks?.at(-1);
  return [
    ...(jobId === undefined ? [] : [getGetJobSuspenseQueryOptions(jobId, undefined, noRetry)]),
    ...(lastTask === undefined
      ? []
      : [getGetTaskSuspenseQueryOptions(lastTask.id, undefined, noRetry)]),
  ];
};

/**
 * One addressed instance, read for itself. An instance declares the project it belongs to, so that
 * declaration is what places it: one that names a project other than the addressed one is not found
 * here, exactly as a refused or missing one is, and its own read is never allowed to discover or
 * adopt an owner the URL did not already name.
 *
 * It is shown once, with the job it ran and that job's progress, rather than in steps: the job a
 * listed instance names is read alongside the instance, and nothing is read past an instance that
 * disowns the addressed project.
 */
const InstanceResult = ({
  facts,
  results,
  route,
}: {
  facts: ProjectFacts;
  results: ProjectResults;
  route: Extract<ResultRoute, { collection: "instances" }>;
}) => {
  const router = useRouter();
  useSettledQueries([
    getGetInstanceSuspenseQueryOptions(route.resultId, noRetry),
    ...instanceDetailReads(listedResult(results, "instance", route.resultId)?.data),
  ]);
  const read = useResultInstance(route.resultId, route.projectId);
  const mountedInstance = useMountedAnswer(read.instance);
  useSettledQueries(
    instanceDetailReads(
      mountedInstance && ownedBy(instanceOwner(mountedInstance), route.projectId)
        ? mountedInstance
        : undefined,
    ),
  );
  const state = resultsListState(route);
  const rerunNavigation = useRerunNavigation(route);

  return (
    <AddressedResult
      owner={instanceOwner}
      projectId={route.projectId}
      readState={read.readState}
      refetch={read.refetch}
      resource={read.instance}
    >
      {(instance, content) => {
        const owningProjectId = instanceOwner(instance) ?? route.projectId;
        const capabilities = resolveResultCapabilities(facts, {
          content,
          instanceSettlement: resultInstanceSettlement(read.lifecycle),
          owningProjectId,
          routeProjectId: route.projectId,
        });
        // The one place a rerun's authority and destination are decided, from the concrete instance
        // and the project the URL verified it against. Both the control that offers the rerun and
        // the modal that sends it read this one target, so neither can name a project the other
        // would not.
        const rerunTarget = resolveRerunTarget({
          instance,
          instanceId: route.resultId,
          routeProjectId: route.projectId,
        });

        return (
          <>
            <ResultInstanceDetail
              capabilities={capabilities}
              fetchedOnThisPage={read.fetchedOnThisPage}
              instance={instance}
              instanceId={route.resultId}
              lifecycle={read.lifecycle}
              projectId={owningProjectId}
              rerunTarget={rerunTarget}
              resultsState={state}
              // The Data Manager removes an instance it terminated as well as one it deleted, so an
              // accepted request leaves no route of its own behind: the caller is returned to the
              // list of the project that owned it, with that list's own state. A rejected request
              // changes nothing about where the caller is.
              onRemoved={() =>
                void router.replace(projectLinks.results(owningProjectId, state) as never)
              }
            />
            {/* A rerun the instance itself does not offer is not opened by its route asking for
            one, so a URL cannot compose a launch the instance beneath it would refuse. */}
            {route.rerun === true && rerunTarget?.collection === "instances" ? (
              <ProjectResultRerun
                capability={capabilities.rerun}
                instance={instance}
                target={rerunTarget}
                onClose={rerunNavigation.handleClose}
                onLaunched={(launched) => rerunNavigation.handleLaunched(rerunTarget, launched)}
              />
            ) : null}
          </>
        );
      }}
    </AddressedResult>
  );
};

/**
 * One addressed running workflow, read for itself. A running workflow declares the project it
 * belongs to, so that declaration is what places it: one that names a project other than the
 * addressed one is not found here, exactly as a refused or missing one is, and its own read is
 * never allowed to discover or adopt an owner the URL did not already name.
 *
 * Its steps are shown with it. A workflow the project's own collection lists is the project's, so
 * its steps are read alongside it; any other's only once it has answered as the project's.
 */
const WorkflowResult = ({
  facts,
  results,
  route,
}: {
  facts: ProjectFacts;
  results: ProjectResults;
  route: ResultRoute & { collection: "workflows" };
}) => {
  const router = useRouter();
  const stepsRead = getGetRunningWorkflowStepsSuspenseQueryOptions(route.resultId, noRetry);
  useSettledQueries([
    getGetRunningWorkflowSuspenseQueryOptions(route.resultId, noRetry),
    ...(listedResult(results, "workflow", route.resultId) ? [stepsRead] : []),
  ]);
  const read = useResultWorkflow(route.resultId, route.projectId);
  const mountedWorkflow = useMountedAnswer(read.workflow);
  useSettledQueries(
    mountedWorkflow && ownedBy(runningWorkflowOwner(mountedWorkflow), route.projectId)
      ? [stepsRead]
      : [],
  );
  const state = resultsListState(route);
  const rerunNavigation = useRerunNavigation(route);

  return (
    <AddressedResult
      owner={runningWorkflowOwner}
      projectId={route.projectId}
      readState={read.readState}
      refetch={read.refetch}
      resource={read.workflow}
    >
      {(workflow, content) => {
        const owningProjectId = runningWorkflowOwner(workflow) ?? route.projectId;
        const capabilities = resolveResultCapabilities(facts, {
          content,
          owningProjectId,
          routeProjectId: route.projectId,
          workflowSettlement: resultWorkflowSettlement(read.lifecycle),
        });
        // Decided once, exactly as an instance's is: the control that offers the rerun and the
        // modal that sends it read this one target.
        const rerunTarget = resolveWorkflowRerunTarget({
          routeProjectId: route.projectId,
          workflow,
        });

        return (
          <>
            <ResultWorkflowDetail
              capabilities={capabilities}
              lifecycle={read.lifecycle}
              projectId={owningProjectId}
              rerunTarget={rerunTarget}
              resultsState={state}
              steps={read.steps}
              stepsReadState={read.stepsReadState}
              workflow={workflow}
              // A deleted workflow has no route of its own left, so the caller is returned to the
              // list of the project that owned it, with that list's own state. A stop and a
              // rejected request both change nothing about where the caller is.
              onDeleted={() =>
                void router.replace(projectLinks.results(owningProjectId, state) as never)
              }
            />
            {/* A rerun the workflow itself does not offer is not opened by its route asking for
            one, so a URL cannot compose a launch the workflow beneath it would refuse. */}
            {route.rerun === true && rerunTarget?.collection === "workflows" ? (
              <ProjectResultRerun
                capability={capabilities.rerun}
                runningWorkflow={workflow}
                target={rerunTarget}
                onClose={rerunNavigation.handleClose}
                onLaunched={(launched) => rerunNavigation.handleLaunched(rerunTarget, launched)}
              />
            ) : null}
          </>
        );
      }}
    </AddressedResult>
  );
};

/**
 * One task the addressed project has already been shown to own, read for itself. Ownership is
 * settled before this mounts, so the task's own read only has to answer for the task: a refusal or
 * an absence is the same non-disclosing not-found the collection gives, and a read that merely
 * failed to refresh keeps what it last loaded, marked stale.
 */
const OwnedTaskResult = ({
  facts,
  item,
  route,
}: {
  facts: ProjectFacts;
  item: Extract<ResultItem, { kind: "task" }>;
  route: ResultRoute & { collection: "tasks" };
}) => {
  const router = useRouter();
  useSettledQueries([getGetTaskSuspenseQueryOptions(item.id, undefined, noRetry)]);
  const read = useResultTask(item.id);
  const state = resultsListState(route);

  return (
    <AddressedResult
      owner={taskOwner}
      projectId={route.projectId}
      readState={read.readState}
      refetch={read.refetch}
      resource={read.task}
    >
      {(task, content) => (
        <ResultTaskDetail
          capabilities={resolveResultCapabilities(facts, {
            content,
            owningProjectId: item.owningProjectId,
            routeProjectId: route.projectId,
            taskSettlement: resultTaskSettlement(read.lifecycle),
          })}
          lifecycle={read.lifecycle}
          projectId={item.owningProjectId}
          resultsState={state}
          summary={item.data}
          task={task}
          // A deleted task has no route of its own left, so the caller is returned to the list of
          // the project that owned it, with that list's own state. A rejected deletion changes
          // nothing and leaves the caller exactly where the rejection happened.
          onDeleted={() =>
            void router.replace(projectLinks.results(item.owningProjectId, state) as never)
          }
        />
      )}
    </AddressedResult>
  );
};

/**
 * A task resource declares no project of its own, so the project-constrained task collection is
 * the only fact that can place it. A task the addressed project's collection does not contain is
 * therefore not found here, exactly as a refused or missing one is, and no other owner is looked
 * for or adopted on its behalf.
 */
const TaskResult = ({
  facts,
  results,
  route,
}: {
  facts: ProjectFacts;
  results: ProjectResults;
  route: ResultRoute & { collection: "tasks" };
}) => {
  const item = listedResult(results, "task", route.resultId);

  if (item) {
    return <OwnedTaskResult facts={facts} item={item} route={route} />;
  }
  // Only the task collection can place a task, so only its own read decides this: a task is absent
  // here when that collection answered and did not contain it. A task collection that could not be
  // read says so through the section, which already offers the retry.
  return results.readStates.task.kind === "available" ? <ResultNotFound /> : null;
};

export const ProjectResultDetail = ({
  facts,
  results,
  route,
}: {
  facts: ProjectFacts;
  results: ProjectResults;
  route: ResultRoute;
}) => {
  switch (route.collection) {
    case "instances":
      return <InstanceResult facts={facts} results={results} route={route} />;
    case "tasks":
      return <TaskResult facts={facts} results={results} route={route} />;
    case "workflows":
      return <WorkflowResult facts={facts} results={results} route={route} />;
  }
};
