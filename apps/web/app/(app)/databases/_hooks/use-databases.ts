import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Database } from "../types";

export function useDatabases() {
  return useQuery({
    queryKey: ["databases"],
    queryFn: () => api<Database[]>("/databases"),
  });
}
