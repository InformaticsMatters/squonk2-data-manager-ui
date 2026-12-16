import { useMemo, useState } from "react";

import { Box, Link } from "@mui/material";
import { createColumnHelper } from "@tanstack/react-table";

import { AppScaffold } from "../../stories/decorators";
import { DataTable, type DataTableFeatures } from "./DataTable";

interface Entry {
  name: string;
  subRows: Entry[];
}

const columnHelper = createColumnHelper<DataTableFeatures, Entry>();
const columns = [columnHelper.accessor("name", { header: "Name" })];

/** A name column shaped like the Files listing's, beside a column of declared width. */
const fixedColumns = [
  columnHelper.accessor("name", {
    cell: ({ getValue }) => (
      <Box sx={{ display: "flex" }}>
        <Link component="button" sx={{ textAlign: "left" }}>
          {getValue()}
        </Link>
      </Box>
    ),
    header: "Name",
  }),
  columnHelper.accessor(() => "owner", { header: "Owner", id: "owner", meta: { width: "40%" } }),
];

const entries = (count: number) =>
  Array.from({ length: count }, (_, index) => {
    const name = `entry-${String(index + 1).padStart(3, "0")}`;
    return { name, subRows: [{ name: `${name}.schema.json`, subRows: [] }] };
  });

export interface ListingProps {
  count?: number;
  /** Fixes the height of the table's container, as the Files listing does. */
  height?: number;
  /** Holds the listing as not yet answered. */
  isLoading?: boolean;
  /** Names the first entry with one long unbroken word, beside a column of declared width. */
  longName?: boolean;
}

/**
 * A listing of `count` entries, each with one sub-row, whose selections are recorded by name.
 */
export const Listing = ({ count = 150, height, isLoading, longName }: ListingProps) => {
  const [selected, setSelected] = useState<string[]>([]);
  const data = useMemo(() => {
    const listing = entries(count);
    if (longName) {
      listing[0] = { name: `${"Substrate_".repeat(20)}.jmodel`, subRows: [] };
    }
    return listing;
  }, [count, longName]);

  return (
    <AppScaffold>
      <Box sx={{ "& .MuiPaper-root": { height } }}>
        <DataTable
          subRowsEnabled
          columns={longName ? fixedColumns : columns}
          data={data}
          getRowId={(row) => row.name}
          initialSelection={[]}
          isLoading={isLoading}
          onSelection={(row, checked) =>
            setSelected((names) =>
              checked
                ? [...new Set([...names, row.name])]
                : names.filter((name) => name !== row.name),
            )
          }
        />
      </Box>
      <form hidden>
        <input readOnly data-testid="selected" value={String(selected.length)} />
      </form>
    </AppScaffold>
  );
};
