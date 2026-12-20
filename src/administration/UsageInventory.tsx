import { type ReactNode, Suspense, useState } from "react";

import { type OrganisationAllDetail, type UnitAllDetail } from "@/api/account-server";
import { type InventoryProjectDetail } from "@/api/data-manager";

import {
  Alert,
  Box,
  Button,
  Chip,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { type ColumnDef, type ColumnHelper, createColumnHelper } from "@tanstack/react-table";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import Link from "next/link";

import { AuthButton } from "../components/auth/AuthButton";
import { Chips } from "../components/Chips";
import { DataTable, type DataTableFeatures } from "../components/DataTable";
import { CheckIcon, CloseIcon, PersonIcon, ProjectIcon, RetryIcon } from "../components/icons";
import { DATE_FORMAT, TIME_FORMAT } from "../constants/datetimes";
import { projectLinks } from "../projects/routes";
import { isProjectId } from "../routing/identifiers";
import { presentAdministrationFailure } from "./failures";
import {
  type InventoryProjectRow,
  type InventoryRead,
  type InventoryUserFacts,
  type OrganisationInventoryRow,
  type UnitInventoryRow,
} from "./inventoryFacts";
import { AdministrationLink, PageTitle } from "./resources";
import { administrationLinks } from "./routes";
import {
  useOrganisationInventory,
  usePrefetchOrganisationInventory,
  useUnitInventory,
} from "./useUsageInventory";

dayjs.extend(utc);

/**
 * Where a project role reported here is actually changed. An identifier the route family would
 * reject has no Manage route, which leaves the project readable in its row rather than taking the
 * whole report down with it.
 */
const projectManageHref = (projectId: string): string | undefined =>
  isProjectId(projectId) ? projectLinks.manage(projectId) : undefined;

/**
 * The activity facts the Data Manager reports about a user, which read the same whichever resource
 * the report is about.
 */
const activityColumns = <TRow extends InventoryUserFacts>(
  columnHelper: ColumnHelper<DataTableFeatures, TRow>,
) => {
  // @tanstack/react-table does not narrow a column helper through a generic row type, so the shared
  // facts are described once against the facts themselves and handed back as this row's columns.
  const facts = columnHelper as unknown as ColumnHelper<DataTableFeatures, InventoryUserFacts>;
  const columns = [
    facts.group({
      header: "Activity",
      columns: facts.columns([
        facts.accessor("firstSeen", {
          header: "First Seen",
          cell: ({ getValue, row }) =>
            `${dayjs.utc(getValue()).format(`${DATE_FORMAT} ${TIME_FORMAT}`)} (${
              row.original.activity.total_days_since_first_seen
            } days ago)`,
          sortFn: (a, b) => dayjs.utc(a.original.firstSeen).diff(dayjs.utc(b.original.firstSeen)),
        }),
      ]),
    }),
    facts.accessor("activity.total_days_active", {
      header: "Total",
      cell: ({ getValue }) => `${getValue()} days`,
    }),
    facts.accessor((row) => row.activity.period_b?.active_days, {
      id: "activity_b",
      header: "API Used",
      cell: ({ row }) =>
        row.original.activity.period_b
          ? `${row.original.activity.period_b.active_days} of last ${row.original.activity.period_b.monitoring_period}`
          : "",
    }),
    facts.accessor((row) => row.activity.period_a.active_days, {
      id: "activity_a",
      header: "",
      cell: ({ row }) =>
        `${row.original.activity.period_a.active_days} of last ${row.original.activity.period_a.monitoring_period}`,
    }),
    facts.accessor("lastSeen", {
      header: "Last Seen",
      cell: ({ getValue }) => dayjs.utc(getValue()).format(DATE_FORMAT),
      sortFn: (a, b) => dayjs.utc(a.original.lastSeen).diff(dayjs.utc(b.original.lastSeen)),
    }),
  ];

  return columns as unknown as ColumnDef<DataTableFeatures, TRow>[];
};

/** The projects one user holds a role in, each linking the route that owns that role. */
const ProjectChips = ({ projects }: { projects: InventoryProjectDetail[] }) => (
  <Chips>
    {projects.map((project) => {
      const href = projectManageHref(project.id);
      return href ? (
        <Chip
          clickable
          component={Link}
          href={href as never}
          key={project.id}
          label={project.name}
          size="small"
          variant="outlined"
        />
      ) : (
        <Chip key={project.id} label={project.name} size="small" variant="outlined" />
      );
    })}
  </Chips>
);

const UserChips = ({ users }: { users: string[] }) => (
  <Chips>
    {users.map((user) => (
      <Chip key={user} label={user} size="small" />
    ))}
  </Chips>
);

const organisationRowHelper = createColumnHelper<DataTableFeatures, OrganisationInventoryRow>();
const organisationColumns = [
  organisationRowHelper.accessor("username", { header: "User" }),
  organisationRowHelper.accessor("units", {
    header: "Units",
    enableSorting: false,
    cell: ({ getValue }) => (
      <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
        {getValue().map((unit) => (
          <li key={unit.id}>
            <AdministrationLink href={administrationLinks.unitUsage(unit.id)}>
              {`${unit.name ?? unit.id} (${unit.projectCount})`}
            </AdministrationLink>
          </li>
        ))}
      </Box>
    ),
  }),
  ...activityColumns(organisationRowHelper),
];

const unitRowHelper = createColumnHelper<DataTableFeatures, UnitInventoryRow>();
const unitUserColumns = [
  unitRowHelper.accessor("username", { header: "User" }),
  // The unit's own resource says who belongs to it, which is its members and the owner it names.
  unitRowHelper.accessor("isMember", {
    header: "Unit Member",
    cell: ({ getValue }) =>
      getValue() ? <CheckIcon titleAccess="Member" /> : <CloseIcon titleAccess="Not a member" />,
  }),
  ...activityColumns(unitRowHelper),
  unitRowHelper.group({
    header: "Datasets",
    columns: unitRowHelper.columns([
      unitRowHelper.accessor((row) => row.datasets.editor, {
        header: "Editor",
        id: "dataset-editor",
      }),
      unitRowHelper.accessor((row) => row.datasets.owner, { header: "Owner", id: "dataset-owner" }),
    ]),
  }),
  // Project roles are reported here and changed on each project's own Manage route, so every
  // membership is a link to the one place that owns it.
  unitRowHelper.group({
    header: "Project Membership",
    columns: unitRowHelper.columns([
      unitRowHelper.accessor((row) => row.projects.observer, {
        header: "Observer",
        id: "project-observer",
        enableSorting: false,
        cell: ({ getValue }) => <ProjectChips projects={getValue()} />,
      }),
      unitRowHelper.accessor((row) => row.projects.editor, {
        header: "Editor",
        id: "project-editor",
        enableSorting: false,
        cell: ({ getValue }) => <ProjectChips projects={getValue()} />,
      }),
      unitRowHelper.accessor((row) => row.projects.administrator, {
        header: "Administrator",
        id: "project-administrator",
        enableSorting: false,
        cell: ({ getValue }) => <ProjectChips projects={getValue()} />,
      }),
    ]),
  }),
];

const projectRowHelper = createColumnHelper<DataTableFeatures, InventoryProjectRow>();
const projectColumns = [
  projectRowHelper.accessor("name", { header: "Project" }),
  projectRowHelper.group({
    header: "Users",
    columns: projectRowHelper.columns([
      projectRowHelper.accessor("observers", {
        header: "Observers",
        enableSorting: false,
        cell: ({ getValue }) => <UserChips users={getValue()} />,
      }),
      projectRowHelper.accessor("editors", {
        header: "Editors",
        enableSorting: false,
        cell: ({ getValue }) => <UserChips users={getValue()} />,
      }),
      projectRowHelper.accessor("administrators", {
        header: "Administrators",
        enableSorting: false,
        cell: ({ getValue }) => <UserChips users={getValue()} />,
      }),
      // A project's roles are changed on that project's own Manage route.
      projectRowHelper.display({
        id: "manage",
        cell: ({ row }) => {
          const href = projectManageHref(row.original.projectId);
          return href ? <AdministrationLink href={href}>Manage project</AdministrationLink> : null;
        },
      }),
    ]),
  }),
];

const EmptyReport = ({ children }: { children: string }) => (
  <Alert severity="info">{children}</Alert>
);

/**
 * What one report's own read established. A report that could not be refreshed stays readable and
 * says so; a confirmed refusal or absence replaces it. Neither changes the addressed resource, and
 * both keep the same report retryable in place.
 */
const ReportBody = <TReport,>({
  children,
  read,
  refresh,
  skeleton,
}: {
  children: (report: TReport) => ReactNode;
  read: InventoryRead<TReport>;
  refresh: () => void;
  /** The report's own table, loading. */
  skeleton: ReactNode;
}) => {
  if (read.kind === "pending") {
    return skeleton;
  }
  const retry = (
    <Button color="inherit" size="small" startIcon={<RetryIcon />} onClick={refresh}>
      Retry
    </Button>
  );
  if (read.kind === "unavailable") {
    const { message, retryable, severity } = presentAdministrationFailure(read.failure);
    return (
      <Alert action={retryable ? retry : undefined} severity={severity}>
        {message}
      </Alert>
    );
  }

  return (
    <>
      {read.kind === "stale" ? (
        <Alert
          action={
            presentAdministrationFailure(read.failure).sessionLapsed ? (
              <AuthButton color="inherit" mode="login" size="small" />
            ) : (
              retry
            )
          }
          severity="warning"
          sx={{ mb: 2 }}
        >
          This report could not be refreshed and may be out of date.{" "}
          {presentAdministrationFailure(read.failure).message}
        </Alert>
      ) : null}
      {children(read.report)}
    </>
  );
};

const ActivityNote = () => (
  <Typography sx={{ mt: 1 }} variant="caption">
    A user is considered active in a given day if they have used the Data Manager API.
  </Typography>
);

const OrganisationReportBody = ({
  organisationId,
  skeleton,
}: {
  organisationId: string;
  skeleton: ReactNode;
}) => {
  const { read, refresh } = useOrganisationInventory(organisationId);

  return (
    <ReportBody read={read} refresh={refresh} skeleton={skeleton}>
      {(rows) =>
        rows.length === 0 ? (
          <EmptyReport>
            No users are accounted for in this organisation&apos;s units. A user appears here once
            they belong to one of its units or hold a role in one of their projects.
          </EmptyReport>
        ) : (
          <DataTable columns={organisationColumns} data={rows} searchLabel="Search users" />
        )
      }
    </ReportBody>
  );
};

/**
 * The usage report of the organisation in effect.
 *
 * It reads the organisation-scoped units endpoint and the inventory by organisation identifier, and
 * never the organisation's own detail, so it survives the refusal that removes the overview's
 * members and privacy. It states no owner or member list of its own either: those belong to a
 * resource one click away, and a read-only copy beside the editable one is what this restructure
 * removed.
 */
export const OrganisationReport = ({ organisationId }: { organisationId: string }) => {
  usePrefetchOrganisationInventory(organisationId);
  // The units suspend and the inventory is pending behind the same table, so the report has one
  // skeleton whichever of the two answers last.
  const skeleton = <DataTable isLoading columns={organisationColumns} searchLabel="Search users" />;

  return (
    <>
      <PageTitle>Usage &amp; Inventory</PageTitle>
      <Suspense fallback={skeleton}>
        <OrganisationReportBody organisationId={organisationId} skeleton={skeleton} />
      </Suspense>
      <ActivityNote />
    </>
  );
};

const UnitUserPivot = ({ users }: { users: UnitInventoryRow[] }) => {
  if (users.length === 0) {
    return (
      <EmptyReport>
        No users are accounted for in this unit. A user appears here once they belong to the unit or
        hold a role in one of its projects.
      </EmptyReport>
    );
  }
  return <DataTable columns={unitUserColumns} data={users} searchLabel="Search users" />;
};

const UnitProjectPivot = ({ projects }: { projects: InventoryProjectRow[] }) => {
  if (projects.length === 0) {
    return (
      <EmptyReport>
        No projects were reported for this unit. A project appears here once someone holds a role in
        it.
      </EmptyReport>
    );
  }
  return <DataTable columns={projectColumns} data={projects} searchLabel="Search projects" />;
};

/** One unit's usage and inventory, as a section of that unit rather than a report of its own. */
export const UnitReport = ({
  organisation,
  unit,
}: {
  /** Absent when the addressed unit is readable but is not among the caller's grouped units. */
  organisation?: OrganisationAllDetail;
  unit: UnitAllDetail;
}) => {
  const { read, refresh } = useUnitInventory(unit);
  const [pivot, setPivot] = useState<"projects" | "users">("users");

  return (
    <>
      {/* The pivot stays outside the table it chooses, so a report with nothing to account for can
          still be looked at the other way round. */}
      <ToggleButtonGroup
        exclusive
        aria-label="Report pivot"
        size="small"
        sx={{ mb: 2 }}
        value={pivot}
        onChange={(_, next: "projects" | "users" | null) => next && setPivot(next)}
      >
        <ToggleButton sx={{ gap: 1 }} value="users">
          <PersonIcon fontSize="small" />
          By user
        </ToggleButton>
        <ToggleButton sx={{ gap: 1 }} value="projects">
          <ProjectIcon fontSize="small" />
          By project
        </ToggleButton>
      </ToggleButtonGroup>
      {organisation ? null : (
        <Alert severity="info" sx={{ mb: 2 }}>
          This unit&apos;s organisation could not be determined, so it is reported on its own.
        </Alert>
      )}
      <ReportBody
        read={read}
        refresh={refresh}
        skeleton={
          pivot === "users" ? (
            <DataTable isLoading columns={unitUserColumns} searchLabel="Search users" />
          ) : (
            <DataTable isLoading columns={projectColumns} searchLabel="Search projects" />
          )
        }
      >
        {({ projects, users }) =>
          pivot === "users" ? (
            <UnitUserPivot users={users} />
          ) : (
            <UnitProjectPivot projects={projects} />
          )
        }
      </ReportBody>
      <ActivityNote />
    </>
  );
};
