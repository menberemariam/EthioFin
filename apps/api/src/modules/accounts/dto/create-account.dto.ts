import { AccountType } from "@prisma/client";
import {
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";

export class CreateAccountDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsEnum(AccountType)
  type!: AccountType;

  @IsOptional()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  institution?: string;

  @IsOptional()
  @IsString()
  @Matches(/^-?(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/)
  openingBalance?: string;
}
