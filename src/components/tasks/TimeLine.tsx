import { type ComponentProps, type ReactNode } from "react";

import {
  type TaskEvent,
  type TaskEventLevel,
  type TaskGetResponse,
  type TaskState,
} from "@/api/data-manager";

import {
  Timeline,
  TimelineConnector,
  TimelineContent,
  TimelineDot,
  type TimelineDotProps,
  TimelineItem,
  TimelineOppositeContent,
  TimelineSeparator,
} from "@mui/lab";
import { Box, keyframes, Tooltip, Typography } from "@mui/material";

import { firaMonoFont } from "../../constants/fonts";
import { type ResultTaskStatesTail } from "../../projects/taskFacts";
import { useEventDebugMode } from "../../state/eventDebugMode";
import { ErrorIcon, InfoIcon, WarningIcon } from "../icons";
import { LocalTime } from "../LocalTime";
import { timelineDotIcon } from "../results/StatusIcon";

/* When message is undefined we can guarantee that it's a TaskState */
const isEvent = (stateOrEvent: TaskEvent | TaskState): stateOrEvent is TaskEvent => {
  return !(stateOrEvent as TaskState).state;
};

const levelIcons: Partial<Record<TaskEventLevel, ReactNode>> = {
  CRITICAL: <ErrorIcon />,
  ERROR: <ErrorIcon />,
  INFO: <InfoIcon />,
  WARNING: <WarningIcon />,
};

const getColorFromEventLevel = (level: TaskEventLevel): TimelineDotProps["color"] => {
  switch (level) {
    case "CRITICAL":
      return "error";
    case "DEBUG":
      return "grey";
    case "ERROR":
      return "error";
    case "INFO":
      return "info";
    case "WARNING":
      return "warning";
    default:
      return undefined;
  }
};

export interface TimeLineProps {
  /**
   * states or events of tasks or instances
   */
  states: NonNullable<TaskGetResponse["events"] | TaskGetResponse["states"]>;
  /** What the timeline says after its last entry, where its entries leave it unsaid. */
  tail?: ResultTaskStatesTail;
}

/** A dot that pulses, for a row standing for work still under way, unless motion is reduced. */
const pulsingDot = {
  animation: `${keyframes`50% { opacity: 0.25; }`} 1.5s ease-in-out infinite`,
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
};

/**
 * Displays a timeline view of the states or events of a task or an instance
 */
export const TimeLine = ({ states, tail }: TimeLineProps) => {
  const [debug] = useEventDebugMode();

  const items = (states as (typeof states)[number][]).filter(
    (item) => !(!debug && isEvent(item) && item.level === "DEBUG"),
  );
  return (
    <Timeline sx={{ p: 0, m: 0 }}>
      {items.map((item, itemIndex) => (
        <TimelineSection
          color={
            isEvent(item)
              ? getColorFromEventLevel(item.level)
              : item.state === "FAILURE"
                ? "error"
                : undefined
          }
          icon={isEvent(item) ? levelIcons[item.level] : undefined}
          // eslint-disable-next-line react/no-array-index-key
          key={itemIndex}
          label={
            isEvent(item)
              ? item.message
              : `${item.state}${item.message ? ": " : ""}${item.message ?? ""}`
          }
          separatorLabel={isEvent(item) ? item.level : undefined}
          showConnector={itemIndex + 1 !== items.length || tail !== undefined}
          time={item.time}
        />
      ))}
      {tail?.kind === "pending" && (
        <TimelineSection
          pulse
          color="info"
          label="Running…"
          labelColor="info"
          showConnector={false}
        />
      )}
      {tail?.kind === "failed" && (
        <TimelineSection
          color="error"
          label={tail.reason}
          labelColor="error"
          showConnector={false}
        />
      )}
    </Timeline>
  );
};

export interface TimelineSectionProps {
  showConnector: boolean;
  label: string;
  /** Absent for a row that is not a recorded entry. */
  time?: string;
  color?: TimelineDotProps["color"];
  /** Whether the dot pulses, for a row standing for work still under way. */
  pulse?: boolean;
  labelColor?: TimeLineLabelProps["color"];
  /** Drawn inside the dot. */
  icon?: ReactNode;
  separatorLabel?: string;
}

const TimelineSection = ({
  showConnector,
  label,
  time,
  color = "grey",
  icon,
  labelColor,
  pulse = false,
  separatorLabel,
}: TimelineSectionProps) => {
  const dot = (
    <TimelineDot
      color={color}
      sx={{ ...(icon ? timelineDotIcon : {}), ...(pulse ? pulsingDot : {}) }}
    >
      {icon}
    </TimelineDot>
  );
  return (
    <TimelineItem sx={{ minHeight: "40px" }}>
      <TimelineOppositeContent sx={{ flex: "unset" }}>
        <TimeLineLabel color="textSecondary">
          {time === undefined ? (
            // Holds the time column's width so an untimed row lines up with the rest.
            <Box aria-hidden component="span" sx={{ visibility: "hidden" }}>
              00:00:00
            </Box>
          ) : (
            <LocalTime showTime showDate={false} utcTimestamp={time} />
          )}
        </TimeLineLabel>
      </TimelineOppositeContent>
      <TimelineSeparator>
        {separatorLabel === undefined ? dot : <Tooltip title={separatorLabel}>{dot}</Tooltip>}

        {!!showConnector && <TimelineConnector />}
      </TimelineSeparator>
      <TimelineContent sx={{ overflowX: label.includes("\n") ? "auto" : undefined }}>
        <TimeLineLabel color={labelColor}>{label}</TimeLineLabel>
      </TimelineContent>
    </TimelineItem>
  );
};

export type TimeLineLabelProps = ComponentProps<typeof Typography>;

const TimeLineLabel = ({ children, ...typographyProps }: TimeLineLabelProps) => {
  if (typeof children === "string" && children.includes("\n")) {
    return (
      <Box
        className={firaMonoFont.className}
        component="pre"
        sx={{ fontSize: "body2.fontSize", m: 0, display: "inline-block", textAlign: "left" }}
      >
        {children}
      </Box>
    );
  }
  return (
    <Typography
      className={firaMonoFont.className}
      component="code"
      sx={{ wordBreak: "break-word" }}
      variant="body2"
      {...typographyProps}
    >
      {children}
    </Typography>
  );
};
