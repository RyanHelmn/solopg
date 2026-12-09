import { Body, Controller, Delete, Get, Header, HttpCode, Param, Post } from "@nestjs/common";
import { StartImportDto } from "./dto/start-import.dto.js";
import { ImportsService } from "./imports.service.js";

@Controller("imports")
export class ImportsController {
  constructor(private readonly imports: ImportsService) {}

  @Post()
  @HttpCode(204)
  start(@Body() body: StartImportDto) {
    return this.imports.start(body.name, body.url);
  }

  @Get()
  list() {
    return this.imports.list();
  }

  @Delete(":name")
  @HttpCode(204)
  clear(@Param("name") name: string) {
    return this.imports.clear(name);
  }

  @Get(":name")
  @Header("Cache-Control", "no-store")
  get(@Param("name") name: string) {
    return this.imports.get(name);
  }
}
