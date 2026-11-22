import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { AuthenticatedUser } from "../../common/types/authenticated-user";
import { CategoriesService } from "./categories.service";
import { CreateCategoryDto } from "./dto/create-category.dto";
import { UpdateCategoryDto } from "./dto/update-category.dto";

@ApiTags("categories")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get("workspaces/:workspaceId/categories")
  list(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query("kind") kind?: "INCOME" | "EXPENSE",
  ) {
    if (kind && kind !== "INCOME" && kind !== "EXPENSE") {
      throw new BadRequestException("kind must be INCOME or EXPENSE");
    }
    return this.categories.list(workspaceId, user, kind);
  }

  @Post("workspaces/:workspaceId/categories")
  create(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateCategoryDto,
  ) {
    return this.categories.create(workspaceId, user, dto);
  }

  @Patch("workspaces/:workspaceId/categories/:categoryId")
  update(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("categoryId", new ParseUUIDPipe()) categoryId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.categories.update(workspaceId, categoryId, user, dto);
  }

  @Post("workspaces/:workspaceId/categories/:categoryId/archive")
  archive(
    @Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
    @Param("categoryId", new ParseUUIDPipe()) categoryId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.categories.archive(workspaceId, categoryId, user);
  }
}
