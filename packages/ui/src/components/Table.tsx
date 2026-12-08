import type { ReactNode } from "react";
import { cn } from "../lib/cn";

export interface TableColumn<T> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
}

export interface TableProps<T> {
  columns: TableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  empty?: ReactNode;
  className?: string;
  onRowClick?: (row: T) => void;
}

export function Table<T>({
  columns,
  rows,
  rowKey,
  empty,
  className,
  onRowClick,
}: TableProps<T>) {
  if (rows.length === 0) {
    return <>{empty ?? null}</>;
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)]",
        className,
      )}
    >
      <table className="w-full border-collapse text-start text-sm">
        <thead className="bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)]">
          <tr>
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                className={cn(
                  "px-3 py-2 font-medium tracking-wide",
                  column.className,
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              className={cn(
                "border-t border-[var(--color-border)] bg-[var(--color-bg-elevated)] transition-colors",
                onRowClick &&
                  "cursor-pointer hover:bg-[var(--color-bg-subtle)]",
              )}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
            >
              {columns.map((column) => (
                <td
                  key={column.id}
                  className={cn("px-3 py-2.5 text-[var(--color-text)]", column.className)}
                >
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
