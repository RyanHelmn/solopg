import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type Backup = {
  label: string;
  type: "full" | "diff" | "incr";
  started: number;
  finished: number;
  size: number;
  repoSize: number;
  ok: boolean;
};

export type Backups = {
  method: "local" | "s3" | "other";
  s3: { endpoint: string; region: string; bucket: string; path: string; key: string; secret: boolean; retentionDays: number };
  schedule: string[];
  job: "none" | "running" | "done" | "failed";
  repository: { ok: boolean; message: string; encrypted: boolean };
  backups: Backup[];
};

export type S3Body = {
  endpoint: string;
  region: string;
  bucket: string;
  path: string;
  key: string;
  secret?: string;
  retentionDays: number;
};

export function restoreFrom(backups: Backup[]): number | null {
  const finished = backups.filter((backup) => backup.ok).map((backup) => backup.finished);
  return finished.length > 0 ? Math.min(...finished) : null;
}

export function utc(seconds: number): string {
  return new Date(seconds * 1000).toISOString().slice(0, 19).replace("T", " ");
}

type SaveResult = Backups & { passphraseCreated: boolean; passphrase: string | null };

export function useBackups() {
  return useQuery({
    queryKey: ["backups"],
    queryFn: () => api<Backups>("/backups"),
    refetchInterval: (query) => (query.state.data?.job === "running" ? 3000 : false),
  });
}

export function useSaveS3() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: S3Body) => api<SaveResult>("/backups/s3", { method: "PUT", body }),
    onSuccess: ({ method, s3, schedule, job, repository, backups }) =>
      client.setQueryData<Backups>(["backups"], { method, s3, schedule, job, repository, backups }),
  });
}

export function useBackupNow() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api("/backups/now", { method: "POST" }),
    onSuccess: () => client.setQueryData<Backups>(["backups"], (data) => data && { ...data, job: "running" }),
  });
}

export function useBackupLog() {
  return useQuery({
    queryKey: ["backups", "log"],
    queryFn: () => api<{ log: string }>("/backups/log"),
    gcTime: 0,
  });
}
