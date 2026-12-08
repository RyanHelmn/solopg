import { IsBoolean, IsOptional, IsString } from "class-validator";

export class CreateBranchDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsBoolean()
  expose?: boolean;
}
