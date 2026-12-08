import { BadRequestException } from "@nestjs/common";

export interface ConnectionUrls {
  databaseUrl: string;
  directUrl: string;
}

export function parseConnectionUrls(output: string): ConnectionUrls {
  const databaseUrl = /^DATABASE_URL=(\S+)$/m.exec(output)?.[1];
  const directUrl = /^DIRECT_URL=(\S+)$/m.exec(output)?.[1];
  if (!databaseUrl || !directUrl) {
    throw new BadRequestException("Solopg did not return connection URLs");
  }
  return { databaseUrl, directUrl };
}
