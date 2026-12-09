import { Module, ValidationPipe } from "@nestjs/common";
import { APP_PIPE } from "@nestjs/core";
import { AlertsModule } from "./alerts/alerts.module.js";
import { BackupsModule } from "./backups/backups.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { DatabasesModule } from "./databases/databases.module.js";
import { ExplorerModule } from "./explorer/explorer.module.js";
import { ImportsModule } from "./imports/imports.module.js";
import { HealthController } from "./health/health.controller.js";
import { SettingsModule } from "./settings/settings.module.js";
import { SetupController } from "./setup/setup.controller.js";
import { StatusModule } from "./status/status.module.js";

@Module({
  imports: [AlertsModule, AuthModule, BackupsModule, DatabasesModule, ExplorerModule, ImportsModule, SettingsModule, StatusModule],
  controllers: [HealthController, SetupController],
  providers: [
    { provide: APP_PIPE, useValue: new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }) },
  ],
})
export class AppModule {}
