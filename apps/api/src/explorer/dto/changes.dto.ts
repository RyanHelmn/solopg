import { ArrayMaxSize, IsArray, IsObject, IsOptional, IsString } from "class-validator";

export interface ChangeUpdate {
  key: Record<string, string>;
  set: Record<string, string | null>;
}

export interface ChangeDelete {
  key: Record<string, string>;
}

export class ChangesDto {
  @IsString()
  schema!: string;

  @IsString()
  table!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsObject({ each: true })
  updates?: ChangeUpdate[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsObject({ each: true })
  inserts?: Record<string, string | null>[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsObject({ each: true })
  deletes?: ChangeDelete[];
}
