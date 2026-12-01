import { useCallback, useDeferredValue, useMemo } from "react";

import { type GetDatasetsParams } from "@/api/data-manager";
import { getGetDatasetsSuspenseQueryOptions } from "@/api/data-manager/dataset";
import { getGetFileTypesSuspenseQueryOptions } from "@/api/data-manager/type";
import { getGetUsersSuspenseQueryOptions } from "@/api/data-manager/user";

import { Alert, Box, Button } from "@mui/material";
import { createColumnHelper, type Row } from "@tanstack/react-table";
import dynamic from "next/dynamic";
import { useRouter } from "next/router";

import { Chips } from "../../components/Chips";
import { DataTable, type DataTableFeatures } from "../../components/DataTable/DataTable";
import { DatasetIcon, RetryIcon } from "../../components/icons";
import { FileKindIcon } from "../../components/kindIcons";
import { LabelChip } from "../../components/labels/LabelChip";
import { NextLink } from "../../components/NextLink";
import { getDatasetListParams } from "../../datasets/datasetQuery";
import { datasetsColumns, DatasetUploadPlaceholder } from "../../datasets/DatasetsSkeleton";
import { resolveDatasetVersion } from "../../datasets/resolveDatasetVersion";
import {
  datasetLinks,
  type DatasetListState,
  datasetListState,
  type DatasetRoute,
  datasetRouteHref,
} from "../../datasets/routes";
import { useSettledQueries, useSettledQuery } from "../../hooks/useSettledQuery";
import { combineLabels } from "../../utils/app/labels";
import { EditorFilter } from "./filters/EditorFilter";
import { FileTypeFilter } from "./filters/FileTypeFilter";
import { LabelsFilter } from "./filters/LabelsFilter";
import { OwnerFilter } from "./filters/OwnerFilter";
import { DatasetsBulkActions } from "./DatasetsBulkActions";
import { DatasetsFilterToolbar } from "./DatasetsFilterToolbar";
import { type TableDataset } from "./types";
import { useSelectedDatasets } from "./useSelectedDatasets";

const DatasetUpload = dynamic<Record<string, never>>(
  () => import("../DatasetUpload").then((mod) => mod.DatasetUpload),
  { loading: () => <DatasetUploadPlaceholder /> },
);

const editorsSorter = (
  rowA: Row<DataTableFeatures, TableDataset>,
  rowB: Row<DataTableFeatures, TableDataset>,
) => {
  if (rowA.original.editors.join(" ") > rowB.original.editors.join(" ")) {
    return 1;
  }
  return -1;
};

const columnHelper = createColumnHelper<DataTableFeatures, TableDataset>();

/**
 * MuiTable managed by react-table that displays datasets viewable by the user with option to see
 * further details of a dataset.
 */
export const DatasetsTable = ({ route }: { route: DatasetRoute }) => {
  const router = useRouter();
  const state = datasetListState(route);
  const updateState = (change: Partial<DatasetListState>) => {
    const nextState = { ...state, ...change };
    void router.replace(datasetRouteHref(route, nextState) as never, undefined, { shallow: true });
  };
  const columns = useMemo(
    () => [
      columnHelper.accessor("fileName", {
        header: datasetsColumns.fileName.header,
        cell: ({ row }) => {
          const { datasetVersion } = row.original;
          const name = datasetVersion ? (
            <NextLink
              component="a"
              href={
                datasetLinks.version(
                  row.original.dataset_id,
                  datasetVersion.version,
                  state,
                ) as never
              }
            >
              {row.original.fileName}
            </NextLink>
          ) : (
            row.original.fileName
          );
          return (
            <Box sx={{ alignItems: "center", display: "flex", gap: 1 }}>
              {row.original.type === "row" ? (
                <DatasetIcon color="action" fontSize="small" />
              ) : (
                <FileKindIcon color="action" fileName={row.original.fileName} fontSize="small" />
              )}
              {name}
            </Box>
          );
        },
      }),
      columnHelper.accessor("labels", {
        header: datasetsColumns.labels.header,
        meta: { width: datasetsColumns.labels.width },
        cell: ({ getValue }) => (
          <Chips>
            {Object.entries(getValue()).map(([label, values]) => (
              <LabelChip key={label} label={label} values={values} />
            ))}
          </Chips>
        ),
      }),
      columnHelper.accessor("editors", {
        header: datasetsColumns.editors.header,
        meta: { width: datasetsColumns.editors.width },
        sortFn: editorsSorter,
        cell: ({ getValue }) => getValue().join(", "),
      }),
      columnHelper.accessor((row) => row.subRows.length > 0 || "", {
        id: "versions",
        header: datasetsColumns.versions.header,
        meta: { width: datasetsColumns.versions.width },
      }),
      columnHelper.accessor("numberOfProjects", {
        header: datasetsColumns.numberOfProjects.header,
        meta: { width: datasetsColumns.numberOfProjects.width },
      }),
    ],
    [state],
  );

  // A filter change is a new read, so the read is deferred: the rows already listed stay on screen
  // until the filtered ones arrive, rather than giving way to the skeleton. The parameters are
  // deferred as text, because a fresh object every render would never settle.
  const params = JSON.parse(
    useDeferredValue(JSON.stringify(getDatasetListParams(state) ?? null)),
  ) as GetDatasetsParams | null;
  const datasetsRead = getGetDatasetsSuspenseQueryOptions(params ?? undefined);
  // The filters' option lists are read with the rows, so every filter is usable once the listing
  // is there; the filters read them with their own hooks and find them answered.
  useSettledQueries([
    datasetsRead,
    getGetFileTypesSuspenseQueryOptions(),
    getGetUsersSuspenseQueryOptions(),
  ]);
  const { data, error, refetch } = useSettledQuery(datasetsRead);

  // Transform all datasets to match the data-table props
  const datasets: TableDataset[] = useMemo(
    () =>
      data?.datasets.map((dataset) => {
        const resolution = resolveDatasetVersion([dataset], dataset.dataset_id);
        const currentVersion = resolution.kind === "resolved" ? resolution.version : undefined;
        const fileName = currentVersion?.file_name ?? "No available versions";
        const numberOfProjects = new Set(
          dataset.versions.flatMap((version) => version.projects.map((project) => project)),
        ).size;

        return {
          type: "row",
          ...dataset,
          fileName,
          numberOfProjects,
          datasetSummary: dataset,
          labels: dataset.versions.length > 0 ? combineLabels(dataset.versions) : {},
          ...(currentVersion ? { datasetVersion: currentVersion } : {}),
          subRows: dataset.versions.map<TableDataset>((version) => ({
            type: "subRow",
            ...dataset,
            fileName: `Version: ${version.version}`,
            numberOfProjects: version.projects.length,
            labels: (version.labels ?? {}) as Record<string, string[] | string>,
            version: version.version,
            datasetSummary: dataset,
            datasetVersion: version,
            subRows: [],
            owner: version.owner,
          })),
        };
      }) ?? [],
    [data],
  );

  const { selectedDatasets, onSelection } = useSelectedDatasets(datasets);

  const getRowId = useCallback((row: TableDataset) => `${row.dataset_id}#${row.version}`, []);

  return (
    <>
      {error && route.kind === "index" ? (
        <Alert
          action={
            <Button
              color="inherit"
              size="small"
              startIcon={<RetryIcon />}
              onClick={() => void refetch()}
            >
              Retry
            </Button>
          }
          severity="error"
          sx={{ mb: 2 }}
        >
          Dataset list could not be loaded. Retry without changing the current Datasets view.
        </Alert>
      ) : null}
      <DataTable
        subRowsEnabled
        columns={columns}
        data={datasets}
        getRowId={getRowId}
        initialSelection={[]}
        searchLabel="Search datasets"
        searchValue={state.search ?? ""}
        ToolbarActionChild={<DatasetsBulkActions selectedDatasets={selectedDatasets} />}
        toolbarContent={
          <>
            <DatasetUpload />
            <DatasetsFilterToolbar
              fullWidthFilters={
                <LabelsFilter
                  labels={state.labels ? [...state.labels] : undefined}
                  setLabels={(labels) => updateState({ labels })}
                />
              }
              shrinkableFilters={[
                <OwnerFilter
                  key="owner"
                  owner={state.owner ? { username: state.owner } : undefined}
                  setOwner={(owner) => updateState({ owner: owner?.username })}
                />,
                <EditorFilter
                  editor={state.editor ? { username: state.editor } : undefined}
                  key="editor"
                  setEditor={(editor) => updateState({ editor: editor?.username })}
                />,
                <FileTypeFilter
                  fileType={
                    state.mimeType ? { file_extensions: [], mime: state.mimeType } : undefined
                  }
                  key="fileType"
                  setFileType={(fileType) => updateState({ mimeType: fileType?.mime })}
                />,
              ]}
            />
          </>
        }
        onSearchChange={(search) => updateState({ search: search || undefined })}
        onSelection={onSelection}
      />
    </>
  );
};
