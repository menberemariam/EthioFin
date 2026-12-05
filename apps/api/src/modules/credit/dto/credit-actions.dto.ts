import { Transform, Type } from "class-transformer";
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/;
const MONEY = /^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/;

export class CreatePaymentDto {
  @IsUUID()
  accountId!: string;

  @IsString()
  @Matches(MONEY)
  amount!: string;

  @IsString()
  @Matches(ISO_DATE)
  occurredAt!: string;
}

export class CreditReasonDto {
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;
}

export class ListCreditDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 25;

  @IsOptional()
  @IsUUID()
  customerId?: string;

  @IsOptional()
  @IsUUID()
  supplierId?: string;

  @IsOptional()
  @IsIn(["OPEN", "PARTIAL", "OVERDUE", "SETTLED", "CANCELLED"])
  status?: "OPEN" | "PARTIAL" | "OVERDUE" | "SETTLED" | "CANCELLED";

  @IsOptional()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @IsOptional()
  @IsString()
  @Matches(ISO_DATE)
  from?: string;

  @IsOptional()
  @IsString()
  @Matches(ISO_DATE)
  to?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @Transform(({ value }) => value === true || value === "true")
  @IsBoolean()
  includeCancelled?: boolean;
}
