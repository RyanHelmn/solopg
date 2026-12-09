import { IsIn, IsOptional, IsString, Matches } from "class-validator";

export class RowsDto {
  @IsString()
  schema!: string;

  @IsString()
  table!: string;

  @IsOptional()
  @Matches(/^\d{1,3}$/, { message: "limit must be a whole number from 1 to 500" })
  limit?: string;

  @IsOptional()
  @Matches(/^\d{1,12}$/, { message: "offset must be a whole number of 0 or more" })
  offset?: string;

  @IsOptional()
  @IsString()
  sort?: string;

  @IsOptional()
  @IsIn(["asc", "desc"])
  dir?: "asc" | "desc";

  @IsOptional()
  @IsString()
  filters?: string;
}
