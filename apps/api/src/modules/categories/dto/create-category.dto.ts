import { TransactionCategoryKind } from "@prisma/client";
import { IsEnum, IsString, MaxLength, MinLength } from "class-validator";

export class CreateCategoryDto {
  @IsEnum(TransactionCategoryKind)
  kind!: TransactionCategoryKind;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;
}
