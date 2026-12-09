import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type AlertCheck = { name: "disk" | "backup" | "certificate"; ok: boolean; detail: string };

export type Alerts = {
  webhook: boolean;
  smtpUrl: string;
  smtpUser: string;
  smtpPassword: boolean;
  mailFrom: string;
  mailTo: string;
  diskPercent: number;
  backupHours: number;
  certDays: number;
  checks: AlertCheck[];
};

export type AlertsUpdate = Omit<Alerts, "webhook" | "smtpPassword" | "checks"> & { webhook?: string; smtpPassword?: string };

export function useAlerts() {
  return useQuery({ queryKey: ["alerts"], queryFn: () => api<Alerts>("/alerts") });
}

export function useSaveAlerts() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: AlertsUpdate) => api<Alerts>("/alerts", { method: "PUT", body }),
    onSuccess: (data) => client.setQueryData(["alerts"], data),
  });
}

export function useTestAlert() {
  return useMutation({ mutationFn: () => api<void>("/alerts/test", { method: "POST" }) });
}
