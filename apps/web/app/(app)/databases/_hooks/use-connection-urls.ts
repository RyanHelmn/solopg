import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { ConnectionUrls } from "../types";

export function useConnectionUrls(name: string) {
  return useQuery({
    queryKey: ["connection-urls", name],
    queryFn: () => api<ConnectionUrls>(`/databases/${name}/urls`),
    gcTime: 0,
    staleTime: 0,
  });
}
