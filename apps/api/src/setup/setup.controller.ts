import { Controller, Get } from "@nestjs/common";
import { AuthService } from "../auth/auth.service.js";
import { Public } from "../auth/public.decorator.js";

@Controller("setup")
export class SetupController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Get()
  async get() {
    return { accountExists: await this.auth.accountExists() };
  }
}
