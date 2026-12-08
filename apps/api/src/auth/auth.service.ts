import { Inject, Injectable, type OnModuleDestroy } from "@nestjs/common";
import { ENV, type Env } from "../startup/env.js";
import { type Auth, createAuth, createPrisma } from "./auth.factory.js";

@Injectable()
export class AuthService implements OnModuleDestroy {
  private readonly prisma: ReturnType<typeof createPrisma>;
  readonly auth: Auth;

  constructor(@Inject(ENV) env: Env) {
    this.prisma = createPrisma(env);
    this.auth = createAuth(env, this.prisma);
  }

  async accountExists() {
    return (await this.prisma.user.count()) > 0;
  }

  onModuleDestroy() {
    return this.prisma.$disconnect();
  }
}
