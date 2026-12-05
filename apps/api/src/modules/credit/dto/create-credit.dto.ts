import { Type } from "class-transformer";
import {
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from "class-validator";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/;
const MONEY = /^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/;

export class InitialPaymentDto {
  @IsUUID()
  accountId!: string;

  @IsString()
  @Matches(MONEY)
  amount!: string;

  @IsOptional()
  @IsString()
  @Matches(ISO_DATE)
  occurredAt?: string;
}

export class CreateReceivableDto {
  @IsUUID()
  customerId!: string;

  @IsString()
  @Matches(MONEY)
  amount!: string;

  @IsOptional()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @IsString()
  @Matches(ISO_DATE)
  saleDate!: string;

  @IsOptional()
  @IsString()
  @Matches(ISO_DATE)
  dueDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  reference?: string;

  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => InitialPaymentDto)
  initialPayment?: InitialPaymentDto;
}

export class CreatePayableDto {
  @IsUUID()
  supplierId!: string;

  @IsString()
  @Matches(MONEY)
  amount!: string;

  @IsOptional()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @IsString()
  @Matches(ISO_DATE)
  obligationDate!: string;

  @IsOptional()
  @IsString()
  @Matches(ISO_DATE)
  dueDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  reference?: string;

  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => InitialPaymentDto)
  initialPayment?: InitialPaymentDto;
}
