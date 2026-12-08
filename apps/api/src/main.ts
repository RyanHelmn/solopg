import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module.js";
import { AuthService } from "./auth/auth.service.js";
import { mountAuth } from "./auth/mount-auth.js";
import { ENV, type Env } from "./startup/env.js";
import { readListenAddress } from "./startup/solopg-conf.js";

async function bootstrap() {
  const { host, port } = readListenAddress("/etc/solopg.conf");
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  app.enableShutdownHooks();
  app.enableCors({ origin: app.get<Env>(ENV).webOrigin, credentials: true });
  mountAuth(app, app.get(AuthService).auth);
  app.useBodyParser("json");
  await app.listen(port, host);
}

bootstrap().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "failed to start");
  process.exit(1);
});
