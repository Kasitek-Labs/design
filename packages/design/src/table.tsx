import type { Key, ReactNode } from "react";
import { ArrowUp, ArrowDown, ArrowUpDown } from "./icons.js";

export type Sort<KeyName extends string = string> = {
  key: KeyName;
  direction: "asc" | "desc";
};
export interface Column<Row, KeyName extends string = string> {
  key: KeyName;
  label: string;
  cell: (row: Row) => ReactNode;
  sortable?: boolean;
}
export interface DataTableProps<Row, KeyName extends string = string> {
  label: string;
  rows: readonly Row[];
  columns: readonly Column<Row, KeyName>[];
  rowKey: (row: Row) => Key;
  sort?: Sort<KeyName>;
  onSort?: (sort: Sort<KeyName>) => void;
  empty?: ReactNode;
}
// Ordering stays with the consumer so local and server-backed data use the same UI.
export function DataTable<Row, KeyName extends string = string>({
  label,
  rows,
  columns,
  rowKey,
  sort,
  onSort,
  empty = "No results",
}: DataTableProps<Row, KeyName>) {
  return (
    <div className="kt-scroll" tabIndex={0} role="region" aria-label={label}>
      <table className="kt-table" aria-label={label}>
        <thead>
          <tr>
            {columns.map(({ key, label, sortable }) => {
              const current = sort?.key === key ? sort.direction : null;
              const Icon =
                current === "asc"
                  ? ArrowUp
                  : current === "desc"
                    ? ArrowDown
                    : ArrowUpDown;
              return (
                <th
                  key={key}
                  scope="col"
                  aria-sort={
                    current
                      ? current === "asc"
                        ? "ascending"
                        : "descending"
                      : undefined
                  }
                >
                  {sortable && onSort ? (
                    <button
                      type="button"
                      onClick={() =>
                        onSort({
                          key,
                          direction: current === "asc" ? "desc" : "asc",
                        })
                      }
                    >
                      {label}
                      <Icon aria-hidden />
                    </button>
                  ) : (
                    label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((col) => (
                <td key={col.key}>{col.cell(row)}</td>
              ))}
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td className="kt-empty" colSpan={columns.length}>
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
