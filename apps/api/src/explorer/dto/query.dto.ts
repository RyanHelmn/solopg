import { IsNotEmpty, IsString, MaxLength } from "class-validator";

export class QueryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100000)
  sql!: string;
}
