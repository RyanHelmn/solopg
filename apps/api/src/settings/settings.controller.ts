import { Body, Controller, Get, Patch } from "@nestjs/common";
import { UpdateSettingDto } from "./dto/update-setting.dto.js";
import { SettingsService } from "./settings.service.js";

@Controller("config")
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  get() {
    return this.settings.get();
  }

  @Get("public-dns")
  publicDns() {
    return this.settings.publicDns();
  }

  @Patch()
  set(@Body() body: UpdateSettingDto) {
    return this.settings.set(body.key, body.value);
  }
}
