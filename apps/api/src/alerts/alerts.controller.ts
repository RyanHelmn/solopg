import { Body, Controller, Get, Header, HttpCode, Post, Put } from "@nestjs/common";
import { AlertsService } from "./alerts.service.js";
import { UpdateAlertsDto } from "./dto/update-alerts.dto.js";

@Controller("alerts")
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  get() {
    return this.alerts.get();
  }

  @Put()
  @Header("Cache-Control", "no-store")
  update(@Body() body: UpdateAlertsDto) {
    return this.alerts.update(body);
  }

  @Post("test")
  @HttpCode(204)
  test() {
    return this.alerts.test();
  }
}
