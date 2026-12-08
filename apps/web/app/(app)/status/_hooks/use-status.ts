import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function useStatus() {
  return useQuery({
    queryKey: ["status"],
    queryFn: () => api<Record<string, string>>("/status"),
  });
}
