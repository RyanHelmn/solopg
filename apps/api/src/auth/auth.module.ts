import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ENV, loadEnv } from "../startup/env.js";
import { AuthService } from "./auth.service.js";
import { OriginGuard } from "./origin.guard.js";
import { SessionGuard } from "./session.guard.js";

@Module({
  providers: [
    { provide: ENV, useFactory: () => loadEnv() },
    AuthService,
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
  exports: [AuthService, ENV],
})
export class AuthModule {}
