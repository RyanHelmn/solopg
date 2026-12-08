import { IsString, Matches } from "class-validator";

export class UpdateSettingDto {
  @IsString()
  @Matches(/^[A-Z_]+$/)
  key!: string;

  @IsString()
  @Matches(/^[A-Za-z0-9._:/-]*$/)
  value!: string;
}
