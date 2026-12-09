import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { jest } from "@jest/globals";
import { AppModule } from "../app.module.js";
import { AuthService } from "../auth/auth.service.js";
import { PG_CONNECT, type PgConnect, type PgSession } from "../explorer/pg-connection.js";
import { SolopgCliService } from "../cli/solopg-cli.service.js";
import { ENV } from "../startup/env.js";

export const WEB_ORIGIN = "https://dash.example.test";

export async function createTestApp(signedIn = true) {
  const cli = { run: jest.fn<(args: string[], input?: string) => Promise<string>>() };
  const pgSession = {
    query: jest.fn<PgSession["query"]>(),
    script: jest.fn<PgSession["script"]>(),
    end: jest.fn<PgSession["end"]>(async () => undefined),
  };
  const pgConnect = jest.fn<PgConnect>(async () => pgSession);
  const getSession = jest.fn(async () => (signedIn ? { session: {}, user: {} } : null));
  const accountExists = jest.fn(async () => false);
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(ENV)
    .useValue({ databaseUrl: "", secret: "", baseUrl: "", webOrigin: WEB_ORIGIN, setupCode: "" })
    .overrideProvider(AuthService)
    .useValue({ auth: { api: { getSession } }, accountExists })
    .overrideProvider(PG_CONNECT)
    .useValue(pgConnect)
    .overrideProvider(SolopgCliService)
    .useValue(cli)
    .compile();
  const app: INestApplication = moduleRef.createNestApplication();
  await app.init();
  return { app, cli, pgConnect, pgSession, getSession, accountExists };
}
