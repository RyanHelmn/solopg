import { Body, Controller, Delete, Get, Header, HttpCode, Param, Post, Put } from "@nestjs/common";
import { CreateBranchDto } from "./dto/create-branch.dto.js";
import { CreateDatabaseDto } from "./dto/create-database.dto.js";
import { StartRestoreDto } from "./dto/start-restore.dto.js";
import { DatabasesService } from "./databases.service.js";

@Controller("databases")
export class DatabasesController {
  constructor(private readonly databases: DatabasesService) {}

  @Get()
  list() {
    return this.databases.list();
  }

  @Post()
  @Header("Cache-Control", "no-store")
  create(@Body() body: CreateDatabaseDto) {
    return this.databases.create(body.name);
  }

  @Get(":name/urls")
  @Header("Cache-Control", "no-store")
  urls(@Param("name") name: string) {
    return this.databases.urls(name);
  }

  @Delete(":name")
  @HttpCode(204)
  drop(@Param("name") name: string) {
    return this.databases.drop(name);
  }

  @Post(":name/branches")
  @Header("Cache-Control", "no-store")
  branch(@Param("name") name: string, @Body() body: CreateBranchDto) {
    return this.databases.branch(name, body.name, body.expose ?? false);
  }

  @Post(":name/branches/:branch/refresh")
  @Header("Cache-Control", "no-store")
  refresh(@Param("name") name: string, @Param("branch") branch: string) {
    return this.databases.refresh(name, branch);
  }

  @Post(":name/expose")
  @HttpCode(204)
  expose(@Param("name") name: string) {
    return this.databases.expose(name);
  }

  @Delete(":name/expose")
  @HttpCode(204)
  unexpose(@Param("name") name: string) {
    return this.databases.unexpose(name);
  }

  @Get(":name/stats")
  @Header("Cache-Control", "no-store")
  stats(@Param("name") name: string) {
    return this.databases.stats(name);
  }

  @Get(":name/extensions")
  @Header("Cache-Control", "no-store")
  extensions(@Param("name") name: string) {
    return this.databases.extensions(name);
  }

  @Put(":name/extensions/:extension")
  @HttpCode(204)
  enableExtension(@Param("name") name: string, @Param("extension") extension: string) {
    return this.databases.setExtension(name, extension, true);
  }

  @Delete(":name/extensions/:extension")
  @HttpCode(204)
  disableExtension(@Param("name") name: string, @Param("extension") extension: string) {
    return this.databases.setExtension(name, extension, false);
  }

  @Post(":name/password")
  @Header("Cache-Control", "no-store")
  rotate(@Param("name") name: string) {
    return this.databases.rotate(name);
  }

  @Post(":name/restore")
  @HttpCode(204)
  startRestore(@Param("name") name: string, @Body() body: StartRestoreDto) {
    return this.databases.startRestore(name, body.time, body.replace === true);
  }

  @Get(":name/restore")
  @Header("Cache-Control", "no-store")
  restore(@Param("name") name: string) {
    return this.databases.restore(name);
  }
}
