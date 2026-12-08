import type { INestApplication } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import { toNodeHandler } from "better-auth/node";
import type { Auth } from "./auth.factory.js";

export function mountAuth(app: INestApplication, auth: Pick<Auth, "handler">): void {
  const handle = toNodeHandler(auth);
  app.getHttpAdapter().getInstance().all("/api/auth/*splat", (req: Request, res: Response, next: NextFunction) => {
    req.headers["x-forwarded-for"] ||= req.socket.remoteAddress ?? "";
    handle(req, res).catch(next);
  });
}
