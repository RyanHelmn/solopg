import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

type Update = { installed: string; latest: string; available: boolean; updating: boolean };

export function useUpdate(watch: boolean) {
  return useQuery({
    queryKey: ["update"],
    queryFn: () => api<Update>("/update"),
    refetchInterval: (query) => (watch || query.state.data?.updating ? 5000 : false),
  });
}

export function useStartUpdate() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api("/update", { method: "POST" }),
    onSuccess: () => client.setQueryData<Update>(["update"], (data) => data && { ...data, updating: true }),
  });
}

export function useCheckUpdate() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api<Update>("/update/check", { method: "POST" }),
    onSuccess: (data) => client.setQueryData<Update>(["update"], data),
  });
}
