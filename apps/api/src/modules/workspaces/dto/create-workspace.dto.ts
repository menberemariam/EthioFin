import { ApiProperty } from "@nestjs/swagger";
import { WorkspaceType } from "@prisma/client";
import { IsEnum, IsString, MaxLength, MinLength } from "class-validator";

export class CreateWorkspaceDto {
  @ApiProperty({ example: "Aster Trading", maxLength: 120 })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ enum: WorkspaceType, example: WorkspaceType.BUSINESS })
  @IsEnum(WorkspaceType)
  type!: WorkspaceType;
}
