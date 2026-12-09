import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Stats } from "../_lib/types";

export function useStats(name: string) {
  return useQuery({
    queryKey: ["databases", name, "stats"],
    queryFn: () => api<Stats>(`/databases/${encodeURIComponent(name)}/stats`),
    staleTime: 0,
  });
}
