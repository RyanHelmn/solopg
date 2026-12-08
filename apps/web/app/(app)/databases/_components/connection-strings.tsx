"use client";

import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfig } from "../../settings/_hooks/use-config";
import type { ConnectionUrls } from "../types";
import { CopyButton } from "./copy-button";

const MASK = "••••••••••••••••••••••••";

type Row = { label: string; help?: string; value: string; masked?: string };

function publicUrl(url: string, host: string, port: string, sslmode: string) {
  return url.replace(/@[^@/]+(\/[^/]*)$/, `@${host}:${port}$1?sslmode=${sslmode}`);
}

function envRows(pooled: string, direct: string): Row[] {
  const text = (p: string, d: string) => `DATABASE_URL="${p}"\nDIRECT_URL="${d}"`;
  return [{ label: ".env", help: "Both variables, ready to paste into your project's .env file.", value: text(pooled, direct), masked: text(MASK, MASK) }];
}

function stringRows(pooled: string, direct: string): Row[] {
  return [
    { label: "Pooled (DATABASE_URL)", help: "For your app. Connections are shared through the pooler.", value: pooled, masked: MASK },
    { label: "Direct (DIRECT_URL)", help: "For migrations and admin tools, which need their own connection.", value: direct, masked: MASK },
  ];
}

function credentialRows(pooled: string, direct: string): Row[] {
  const p = new URL(pooled);
  return [
    { label: "Host", value: p.hostname },
    { label: "Pooled port", value: p.port },
    { label: "Direct port", value: new URL(direct).port },
    { label: "Database", value: p.pathname.slice(1) },
    { label: "User", value: decodeURIComponent(p.username) },
    { label: "Password", value: decodeURIComponent(p.password), masked: MASK },
  ];
}

const TABS = [
  { id: "env", name: ".env", rows: envRows, compact: false },
  { id: "strings", name: "Connection strings", rows: stringRows, compact: false },
  { id: "credentials", name: "Credentials", rows: credentialRows, compact: true },
];

export function ConnectionStrings({ urls, exposed = false }: { urls: ConnectionUrls; exposed?: boolean }) {
  const [revealed, setRevealed] = useState(false);
  const config = useConfig().data;
  const host = exposed ? config?.PUBLIC_HOST : undefined;
  const groups = [
    ...(config && host
      ? [
          {
            title: "From the internet",
            pooled: publicUrl(urls.databaseUrl, host, config.POOLER_PORT, "verify-full"),
            direct: publicUrl(urls.directUrl, host, config.PG_PORT, "require"),
          },
        ]
      : []),
    { title: host ? "From the private network" : "", pooled: urls.databaseUrl, direct: urls.directUrl },
  ];
  return (
    <Tabs defaultValue="env">
      <TabsList aria-label="Format">
        {TABS.map(({ id, name }) => (
          <TabsTrigger key={id} value={id}>
            {name}
          </TabsTrigger>
        ))}
      </TabsList>
      {TABS.map(({ id, rows, compact }) => (
        <TabsContent key={id} value={id} className="grid gap-5">
          {groups.map(({ title, pooled, direct }) => (
            <section key={title} aria-label={title || undefined} className={compact ? "grid gap-2" : "grid gap-4"}>
              {title && <h3 className="text-sm font-semibold">{title}</h3>}
              {rows(pooled, direct).map(({ label, help, value, masked }) => (
                <div key={label} className={compact ? "grid grid-cols-[7rem_1fr] items-center gap-2" : "grid gap-2"}>
                  <div>
                    <p className="text-sm font-medium">{label}</p>
                    {help && <p className="text-xs text-muted-foreground">{help}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="min-w-0 flex-1 rounded-md border bg-muted px-3 py-2 font-mono text-xs break-all whitespace-pre-wrap">
                      {revealed ? value : (masked ?? value)}
                    </code>
                    <CopyButton value={value} label={title ? `${label}, ${title.toLowerCase()}` : label} />
                  </div>
                </div>
              ))}
            </section>
          ))}
        </TabsContent>
      ))}
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {!host && "These connect over the server's private address."}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={() => setRevealed((r) => !r)}>
          {revealed ? <EyeOffIcon aria-hidden /> : <EyeIcon aria-hidden />}
          {revealed ? "Hide" : "Reveal"}
        </Button>
      </div>
    </Tabs>
  );
}
