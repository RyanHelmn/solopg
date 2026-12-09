import { Body, Controller, Get, Header, HttpCode, Post, Put } from "@nestjs/common";
import { BackupsService } from "./backups.service.js";
import { UpdateS3Dto } from "./dto/update-s3.dto.js";

@Controller("backups")
export class BackupsController {
  constructor(private readonly backups: BackupsService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  get() {
    return this.backups.get();
  }

  @Put("s3")
  @Header("Cache-Control", "no-store")
  s3(@Body() body: UpdateS3Dto) {
    return this.backups.s3(body);
  }

  @Post("now")
  @HttpCode(204)
  now() {
    return this.backups.now();
  }

  @Get("log")
  @Header("Cache-Control", "no-store")
  log() {
    return this.backups.log();
  }
}
