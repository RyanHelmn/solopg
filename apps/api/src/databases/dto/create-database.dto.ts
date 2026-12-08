import { IsString } from "class-validator";

export class CreateDatabaseDto {
  @IsString()
  name!: string;
}
