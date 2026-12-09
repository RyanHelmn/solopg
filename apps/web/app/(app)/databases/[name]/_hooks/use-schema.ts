import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Schema } from "../_lib/types";

export function useSchema(name: string) {
  return useQuery({
    queryKey: ["explorer", name, "schema"],
    queryFn: () => api<Schema>(`/databases/${encodeURIComponent(name)}/explorer/schema`),
  });
}
