import { Controller, Get, HttpCode, Post } from "@nestjs/common";
import { UpdateService } from "./update.service.js";

@Controller("update")
export class UpdateController {
  constructor(private readonly update: UpdateService) {}

  @Get()
  get() {
    return this.update.get();
  }

  @Post("check")
  @HttpCode(200)
  check() {
    return this.update.get(true);
  }

  @Post()
  @HttpCode(204)
  start() {
    return this.update.start();
  }
}
