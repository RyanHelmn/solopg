import { IsString, Matches, MaxLength } from "class-validator";

export class StartImportDto {
  @IsString()
  name!: string;

  @IsString()
  @MaxLength(4096)
  @Matches(/^postgres(ql)?:\/\/\S+$/, { message: "url must be a connection string starting with postgres://" })
  url!: string;
}
