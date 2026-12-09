import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Extension } from "../_lib/types";

export function useExtensions(name: string) {
  return useQuery({
    queryKey: ["databases", name, "extensions"],
    queryFn: () => api<Extension[]>(`/databases/${encodeURIComponent(name)}/extensions`),
  });
}
