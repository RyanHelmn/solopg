"use client";

import { Button } from "@/components/ui/button";
import { useStatus } from "../../status/_hooks/use-status";
import { usePublicDns } from "../_hooks/use-public-dns";

export function PublicHostStatus() {
  const dns = usePublicDns();
  const status = useStatus();
  const checking = dns.isFetching || status.isFetching;
  return (
    <div className="grid gap-1 text-sm" aria-live="polite">
      <p>
        DNS:{" "}
        {dns.isPending
          ? "checking…"
          : dns.error
            ? "could not be checked"
            : dns.data.pointsHere
              ? "points to this server"
              : dns.data.addresses.length
                ? `points to ${dns.data.addresses.join(", ")}, which is not this server`
                : `no record found for ${dns.data.host} yet`}
      </p>
      <p>
        Certificate:{" "}
        {status.isPending ? (
          "checking…"
        ) : status.error ? (
          "could not be checked"
        ) : status.data.pooler_tls === "yes" ? (
          "installed"
        ) : (
          <>
            not installed. Run <code className="font-mono">solopg setup-public</code> on the server as root.
          </>
        )}
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="justify-self-start"
        disabled={checking}
        onClick={() => {
          void dns.refetch();
          void status.refetch();
        }}
      >
        Check again
      </Button>
    </div>
  );
}
