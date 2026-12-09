import { KeyRoundIcon } from "lucide-react";
import type { SchemaColumn } from "../_lib/types";

export function ColumnsView({ columns }: { columns: SchemaColumn[] }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground">
          <tr className="border-b">
            <th scope="col" className="px-4 py-2 font-medium">Name</th>
            <th scope="col" className="px-4 py-2 font-medium">Type</th>
            <th scope="col" className="px-4 py-2 font-medium">Nullable</th>
            <th scope="col" className="px-4 py-2 font-medium">Default</th>
            <th scope="col" className="px-4 py-2 font-medium">Primary key</th>
          </tr>
        </thead>
        <tbody>
          {columns.map((column) => (
            <tr key={column.name} className="border-b hover:bg-muted/60">
              <td className="px-4 py-1.5 font-mono text-xs">{column.name}</td>
              <td className="px-4 py-1.5 font-mono text-xs text-muted-foreground">{column.type}</td>
              <td className="px-4 py-1.5 text-xs">{column.nullable ? "Yes" : "No"}</td>
              <td className="px-4 py-1.5 font-mono text-xs">
                {column.default ?? <span className="text-muted-foreground">None</span>}
              </td>
              <td className="px-4 py-1.5 text-xs">
                {column.primaryKey && (
                  <span className="inline-flex items-center gap-1">
                    <KeyRoundIcon className="size-3.5 text-primary" aria-hidden />
                    Primary key
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
