import { Body, Controller, Get, Header, HttpCode, Param, Post, Query } from "@nestjs/common";
import { assertNames } from "../cli/names.js";
import { ChangesDto } from "./dto/changes.dto.js";
import { QueryDto } from "./dto/query.dto.js";
import { RowsDto } from "./dto/rows.dto.js";
import { ExplorerService } from "./explorer.service.js";

@Controller("databases/:name/explorer")
export class ExplorerController {
  constructor(private readonly explorer: ExplorerService) {}

  @Get("schema")
  @Header("Cache-Control", "no-store")
  schema(@Param("name") name: string) {
    assertNames(name);
    return this.explorer.schema(name);
  }

  @Get("rows")
  @Header("Cache-Control", "no-store")
  rows(@Param("name") name: string, @Query() query: RowsDto) {
    assertNames(name);
    return this.explorer.rows(name, query);
  }

  @Post("query")
  @Header("Cache-Control", "no-store")
  @HttpCode(200)
  query(@Param("name") name: string, @Body() body: QueryDto) {
    assertNames(name);
    return this.explorer.query(name, body.sql);
  }

  @Post("changes")
  @Header("Cache-Control", "no-store")
  @HttpCode(200)
  changes(@Param("name") name: string, @Body() body: ChangesDto) {
    assertNames(name);
    return this.explorer.changes(name, body);
  }
}
