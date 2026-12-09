import { IsInt, IsOptional, Matches, Max, MaxLength, Min } from "class-validator";

export class UpdateS3Dto {
  @Matches(/^[A-Za-z0-9.-]{1,253}$/)
  endpoint!: string;

  @Matches(/^[a-z0-9-]{1,32}$/)
  region!: string;

  @Matches(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/)
  bucket!: string;

  @MaxLength(200)
  @Matches(/^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/)
  path!: string;

  @Matches(/^[A-Za-z0-9]{1,128}$/)
  key!: string;

  @IsOptional()
  @Matches(/^[A-Za-z0-9/+=_-]{1,128}$/)
  secret?: string;

  @IsInt()
  @Min(1)
  @Max(365)
  retentionDays!: number;
}
