import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";

import {
  Alert,
  Box,
  IconButton,
  InputAdornment,
  Paper,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  type TableCellProps as MuiCellProps,
  TableContainer,
  TableHead,
  TablePagination,
  type TableProps as MuiTableProps,
  TableRow,
  type TableRowProps as MuiRowProps,
  TableSortLabel,
  TextField,
  Toolbar,
} from "@mui/material";
import { rankItem } from "@tanstack/match-sorter-utils";
import {
  type ColumnDef,
  columnFilteringFeature,
  type ColumnFiltersState,
  columnVisibilityFeature,
  createExpandedRowModel,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  type ExpandedState,
  type FilterFn,
  filterFns,
  flexRender,
  globalFilteringFeature,
  metaHelper,
  type PaginationState,
  type Row,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  type RowSelectionState,
  rowSortingFeature,
  sortFns,
  type SortingState,
  tableFeatures,
  type TableOptions,
  useTable,
} from "@tanstack/react-table";

import { CollapseIcon, ExpandIcon, SearchIcon } from "../icons";
import { IndeterminateCheckbox } from "./IndeterminateCheckbox";

const DEBUG = process.env.NODE_ENV === "development";

interface DataTableColumnMeta {
  /**
   * The column's width, as a CSS length. A table with any declared width is laid out from its
   * headings alone rather than from its rows, so it is the same width loading as loaded: the
   * columns without one share what the declared ones leave.
   */
  width?: string;
}

/**
 * Every table feature a DataTable uses. The whole built-in filter and sort registries are kept so a
 * column's `auto` filter and sort resolve as they did before features had to be registered.
 */
const features = tableFeatures({
  columnVisibilityFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowExpandingFeature,
  rowSelectionFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns,
  sortFns,
  columnMeta: metaHelper<DataTableColumnMeta>(),
});

/** The features to type a DataTable's columns with: `createColumnHelper<DataTableFeatures, Row>()`. */
export type DataTableFeatures = typeof features;

/** The leading control columns' widths: the control, and a small cell's padding either side. */
const expanderWidth = "72px";
const selectionWidth = "70px";

/** Below this a table laid out from its headings scrolls rather than crushing its columns. */
const fixedLayoutMinWidth = 900;

export interface DataTableProps<Data extends Record<string, any>> {
  /**
   * Control whether the table is wrapped inside a MuiPaper. Defaults to `true`
   */
  tableContainer?: boolean;
  /**
   * Array of columns for react-table
   */
  columns: ColumnDef<DataTableFeatures, Data, any>[];
  /**
   * Array of data, compatible with columns, for react-table.
   */
  data?: Data[];
  /**
   * Child element of the toolbar in the table header
   */
  toolbarContent?: ReactNode;
  /**
   * Toolbar with actions which sits beneath the table header toolbar with search.
   */
  ToolbarActionChild?: ReactNode;
  /**
   * Function to uniquely identify a given row of data
   */
  getRowId?: TableOptions<DataTableFeatures, Data>["getRowId"];
  /**
   * Whether the search functionality should be enabled. Defaults to true.
   */
  enableSearch?: boolean;
  /**
   * Enable column filters for the table.
   */
  enableColumnFilters?: boolean;
  /**
   * If using row selection, this sets the initial rows that should be selected on first render.
   */
  initialSelection?: string[];
  /**
   * Called when a row is selected or unselected
   */
  onSelection?: (row: Data, checked: boolean) => void;
  /**
   * Enables sub rows.
   */
  subRowsEnabled?: boolean;
  /**
   * Accessor function to row's sub rows. By default, the sub rows are located in the `subRows`
   * attribute.
   */
  getSubRows?: (row: Data, relativeIndex: number) => Data[];
  /**
   * Custom props applied to Table. Props can either be react-table props or MaterialUI props.
   */
  customTableProps?: MuiTableProps;
  /**
   * Custom props applied to TableCell. Props can either be react-table props or MaterialUI props.
   */
  customCellProps?: MuiCellProps;
  /**
   * Custom props applied to TableRow. Props can either be react-table props or MaterialUI props.
   */
  customRowProps?: MuiRowProps | ((row: Row<DataTableFeatures, Data>) => MuiRowProps);
  /**
   * If true, the body holds placeholder rows under the real headings until the data arrives.
   */
  isLoading?: boolean;
  /**
   * The height, in pixels, of the placeholder rows a loading listing shows: the height its controls
   * give its real rows, which placeholders holding no controls cannot arrive at for themselves.
   */
  loadingRowHeight?: number;
  /**
   * If truthy, displays the provided `error`.
   */
  error?: string | null;
  /** Controlled value for the global search field. */
  searchValue?: string;
  /** Called when the global search field changes. */
  onSearchChange?: (value: string) => void;
  /** Accessible label for the global search field. */
  searchLabel?: string;
}

const fuzzyFilter: FilterFn<DataTableFeatures, any> = (row, columnId, value) =>
  rankItem(row.getValue(columnId), value).passed;

const subRowsAttribute = (row: Record<string, any>) => row.subRows;

/**
 * Rows per page. A page counts only top-level rows, so a row and its sub rows share a page.
 */
const pageSize = 100;

/** Placeholder rows a loading listing previews, enough to fill a table without a scrollbar. */
const loadingRowCount = 5;

export const DataTable = <Data extends Record<string, any>>(props: DataTableProps<Data>) => {
  // The table is one stable object whose methods read state the compiler cannot see, so compiled
  // reads such as `table.getRowModel()` would be memoized stale. The component runs uncompiled.
  "use no memo";
  const {
    tableContainer = true,
    getRowId,
    enableSearch = true,
    enableColumnFilters = false,
    columns,
    data,
    ToolbarActionChild,
    toolbarContent: ToolbarChild,
    initialSelection,
    onSelection,
    subRowsEnabled,
    getSubRows = subRowsAttribute,
    customTableProps,
    customCellProps,
    customRowProps,
    error,
    isLoading,
    loadingRowHeight,
    searchLabel = "search",
    searchValue,
    onSearchChange,
  } = props;
  const tableData = useMemo(() => data ?? [], [data]);

  // Table State
  const [globalFilter, setGlobalFilter] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [expanded, setExpanded] = useState<ExpandedState>({});
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize });

  const paddedColumns = useMemo(() => {
    const workingColumns = [...columns];
    if (subRowsEnabled) {
      workingColumns.unshift({
        id: "expander",
        enableSorting: false,
        meta: { width: expanderWidth },
        header: ({ table }) => (
          <Box sx={{ display: "flex" }}>
            <IconButton onClick={table.getToggleAllRowsExpandedHandler()}>
              {table.getIsAllRowsExpanded() ? <CollapseIcon /> : <ExpandIcon />}
            </IconButton>
          </Box>
        ),
        cell: ({ row }) =>
          row.getCanExpand() ? (
            <IconButton sx={{ display: "flex" }} onClick={row.getToggleExpandedHandler()}>
              {row.getIsExpanded() ? <CollapseIcon /> : <ExpandIcon />}
            </IconButton>
          ) : null,
      });

      if (initialSelection) {
        workingColumns.unshift({
          id: "selection",
          enableSorting: false,
          meta: { width: selectionWidth },
          header: ({ table }) => (
            <IndeterminateCheckbox
              checked={table.getIsAllPageRowsSelected()}
              // "Some" now includes "all", so the indeterminate state excludes it
              indeterminate={table.getIsSomePageRowsSelected() && !table.getIsAllPageRowsSelected()}
              onChange={(event, checked) => {
                // Only the rows on this page are toggled, so everything selected was on screen
                table.getToggleAllPageRowsSelectedHandler()(event);
                table
                  .getRowModel()
                  .rows.filter((row) => row.depth === 0)
                  .forEach((row) => onSelection?.(row.original, checked));
              }}
            />
          ),
          cell: ({ row }) => (
            <IndeterminateCheckbox
              checked={row.getIsSelected()}
              indeterminate={row.getIsSomeSelected()}
              onChange={(event, checked) => {
                row.getToggleSelectedHandler()(event);
                onSelection?.(row.original, checked);
              }}
            />
          ),
        });
      }
    }

    return workingColumns;
  }, [columns, initialSelection, onSelection, subRowsEnabled]);

  const table = useTable({
    features,
    enableColumnFilters,
    getRowId,
    data: tableData,
    columns: paddedColumns,
    state: {
      sorting,
      globalFilter: searchValue ?? globalFilter,
      columnFilters,
      expanded,
      rowSelection,
      pagination,
    },
    initialState: {
      rowSelection: initialSelection
        ? Object.fromEntries(initialSelection.map((id) => [id, true]))
        : {},
    },
    getSubRows,
    onExpandedChange: setExpanded,
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnFiltersChange: setColumnFilters,
    onRowSelectionChange: setRowSelection,
    onPaginationChange: setPagination,
    autoResetPageIndex: false,
    paginateExpandedRows: false,
    globalFilterFn: fuzzyFilter,
    debugTable: DEBUG,
    debugHeaders: DEBUG,
    debugColumns: DEBUG,
  });

  // A new search, sort or filter starts again from the first page and drops the selection, since
  // each can hide or move selected rows off the page. The search may also arrive through the URL.
  const filter = searchValue ?? globalFilter;
  const view = useRef({ columnFilters, filter, sorting });
  useEffect(() => {
    const previous = view.current;
    if (
      previous.filter === filter &&
      previous.sorting === sorting &&
      previous.columnFilters === columnFilters
    ) {
      return;
    }
    view.current = { columnFilters, filter, sorting };
    setPagination((current) => ({ ...current, pageIndex: 0 }));
    table.getSelectedRowModel().flatRows.forEach((row) => onSelection?.(row.original, false));
    setRowSelection({});
  }, [columnFilters, filter, onSelection, sorting, table]);

  // A refresh keeps the page, but one the listing has shrunk away from moves back to its last page
  const lastPageIndex = Math.max(table.getPageCount() - 1, 0);
  if (pagination.pageIndex > lastPageIndex) {
    setPagination({ ...pagination, pageIndex: lastPageIndex });
  }

  const rows = table.getRowModel().rows;
  const hasDeclaredWidths = columns.some((column) => column.meta?.width !== undefined);

  const tableContents = (
    <>
      {error ? <Alert severity="error">{error}</Alert> : null}
      {!!ToolbarChild || !!enableSearch ? (
        <Toolbar sx={{ pt: 2, alignItems: "flex-start", gap: 1 }}>
          {ToolbarChild}
          {!!enableSearch && (
            <TextField
              placeholder="Search..."
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon />
                    </InputAdornment>
                  ),
                },

                htmlInput: { "aria-label": searchLabel },
              }}
              // Its own width whatever the toolbar holds beside it, so it does not narrow when that
              // content arrives after the listing's placeholder.
              sx={{ flexShrink: 0, ml: "auto" }}
              value={searchValue ?? globalFilter}
              onChange={(event) => {
                setGlobalFilter(event.target.value);
                onSearchChange?.(event.target.value);
              }}
            />
          )}
        </Toolbar>
      ) : null}
      {ToolbarActionChild ? <Toolbar>{ToolbarActionChild}</Toolbar> : null}
      <Table
        size="small"
        {...customTableProps}
        sx={[
          hasDeclaredWidths && { minWidth: fixedLayoutMinWidth, tableLayout: "fixed" },
          ...(Array.isArray(customTableProps?.sx) ? customTableProps.sx : [customTableProps?.sx]),
        ]}
      >
        <TableHead>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <TableCell
                  className={header.column.getCanSort() ? "cursor-pointer select-none" : ""}
                  colSpan={header.colSpan}
                  key={header.id}
                  sx={{ width: header.column.columnDef.meta?.width }}
                >
                  {header.isPlaceholder ? null : (
                    <Box sx={{ textWrap: "nowrap" }}>
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {header.column.getCanSort() ? (
                        <TableSortLabel
                          active={!!header.column.getIsSorted()}
                          // react-table has a unsorted state which is not treated here
                          direction={header.column.getIsSorted() || undefined}
                          onClick={header.column.getToggleSortingHandler()}
                        />
                      ) : null}
                      {header.column.getCanFilter() ? (
                        <div>
                          {/* TODO: debounce this field */}
                          <TextField
                            placeholder="Search"
                            value={header.column.getFilterValue()}
                            onChange={(event) => header.column.setFilterValue(event.target.value)}
                          />
                        </div>
                      ) : null}
                    </Box>
                  )}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableHead>
        <TableBody aria-busy={isLoading} aria-label={isLoading ? "Loading" : undefined}>
          {isLoading
            ? Array.from({ length: loadingRowCount }, (_, index) => (
                <TableRow key={index} sx={{ height: loadingRowHeight }}>
                  {table.getVisibleLeafColumns().map((column) => (
                    <TableCell {...customCellProps} key={column.id}>
                      <Skeleton />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            : rows.map((row) => {
                const rowProps =
                  typeof customRowProps === "function" ? customRowProps(row) : customRowProps;
                return (
                  <TableRow {...rowProps} key={row.id}>
                    {row.getVisibleCells().map((cell) => {
                      return (
                        <TableCell
                          {...customCellProps}
                          key={cell.id}
                          sx={(theme) => ({
                            pl: cell.column.getCanSort()
                              ? theme.spacing(2 + 2 * row.depth)
                              : undefined,
                          })}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                );
              })}
        </TableBody>
      </Table>
      {/* Held at the foot of a container taller than the listing, such as Files, and sticky so it
      stays in view there when the listing overflows */}
      <TablePagination
        component="div"
        count={table.getRowCount()}
        page={pagination.pageIndex}
        rowsPerPage={pageSize}
        rowsPerPageOptions={[]}
        sx={{
          backgroundColor: "background.paper",
          bottom: 0,
          flexShrink: 0,
          mt: "auto",
          position: "sticky",
        }}
        onPageChange={(_, page) => table.setPageIndex(page)}
      />
    </>
  );

  return tableContainer ? (
    <TableContainer component={Paper} sx={{ display: "flex", flexDirection: "column" }}>
      {tableContents}
    </TableContainer>
  ) : (
    tableContents
  );
};
