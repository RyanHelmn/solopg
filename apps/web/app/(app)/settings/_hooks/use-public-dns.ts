import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function usePublicDns() {
  return useQuery({
    queryKey: ["config", "public-dns"],
    queryFn: () => api<{ host: string; addresses: string[]; pointsHere: boolean }>("/config/public-dns"),
  });
}
