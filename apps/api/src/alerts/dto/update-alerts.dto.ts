import { IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from "class-validator";

const ONE_LINE = /^[^\r\n]*$/;

export class UpdateAlertsDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  @Matches(ONE_LINE)
  webhook?: string;

  @IsString()
  @MaxLength(300)
  @Matches(ONE_LINE)
  smtpUrl!: string;

  @IsString()
  @MaxLength(200)
  @Matches(ONE_LINE)
  smtpUser!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Matches(ONE_LINE)
  smtpPassword?: string;

  @IsString()
  @MaxLength(300)
  @Matches(ONE_LINE)
  mailFrom!: string;

  @IsString()
  @MaxLength(300)
  @Matches(ONE_LINE)
  mailTo!: string;

  @IsInt()
  @Min(50)
  @Max(99)
  diskPercent!: number;

  @IsInt()
  @Min(1)
  @Max(720)
  backupHours!: number;

  @IsInt()
  @Min(1)
  @Max(90)
  certDays!: number;
}
