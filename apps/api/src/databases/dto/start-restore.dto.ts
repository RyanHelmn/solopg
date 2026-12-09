import { IsBoolean, IsOptional, Matches } from "class-validator";

export class StartRestoreDto {
  @Matches(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/, { message: "time must look like 2026-01-31 14:05:00 (UTC)" })
  time!: string;

  @IsOptional()
  @IsBoolean()
  replace?: boolean;
}
